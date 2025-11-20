import asyncio
import logging
from typing import Optional
import redis.asyncio as aioredis
from redis.asyncio import ConnectionPool, Redis
from app.core.config import settings

logger = logging.getLogger(__name__)

_pool: Optional[ConnectionPool] = None
_redis: Optional[Redis] = None
_health_check_task: Optional[asyncio.Task] = None


async def get_redis() -> Redis:
    """Redis 연결 반환 (싱글톤, 연결 풀 사용)"""
    global _pool, _redis
    
    # 연결이 없거나 끊어진 경우 재연결
    need_reconnect = False
    if _redis is None:
        need_reconnect = True
    else:
        try:
            await _redis.ping()
        except Exception:
            need_reconnect = True
    
    if need_reconnect:
        try:
            # 기존 연결 정리
            if _redis:
                try:
                    await _redis.aclose()
                except Exception:
                    pass
            
            if _pool:
                try:
                    await _pool.disconnect()
                except Exception:
                    pass
            
            # 연결 풀 생성
            # 비밀번호가 없거나 빈 문자열이면 URL에 포함하지 않음
            if settings.REDIS_PASSWORD and settings.REDIS_PASSWORD.strip():
                redis_url = f"redis://:{settings.REDIS_PASSWORD}@{settings.REDIS_HOST}:{settings.REDIS_PORT}/{settings.REDIS_DB}"
            else:
                redis_url = f"redis://{settings.REDIS_HOST}:{settings.REDIS_PORT}/{settings.REDIS_DB}"
            
            _pool = ConnectionPool.from_url(
                redis_url,
                encoding="utf-8",
                decode_responses=True,
                max_connections=settings.REDIS_MAX_CONNECTIONS,
                socket_timeout=settings.REDIS_SOCKET_TIMEOUT,
                socket_connect_timeout=settings.REDIS_SOCKET_CONNECT_TIMEOUT,
                retry_on_timeout=settings.REDIS_RETRY_ON_TIMEOUT,
                health_check_interval=settings.REDIS_HEALTH_CHECK_INTERVAL,
            )
            
            # Redis 클라이언트 생성
            _redis = Redis(connection_pool=_pool)
            
            # 연결 테스트
            await _redis.ping()
            logger.info("Redis 연결 성공")
            
            # 헬스체크 태스크 시작
            _start_health_check()
            
        except Exception as e:
            logger.error(f"Redis 연결 실패: {e}")
            _redis = None
            _pool = None
            raise
    
    return _redis


def _start_health_check():
    """Redis 헬스체크 백그라운드 태스크 시작"""
    global _health_check_task
    
    if _health_check_task is None or _health_check_task.done():
        _health_check_task = asyncio.create_task(_health_check_loop())


async def _health_check_loop():
    """주기적으로 Redis 연결 상태 확인"""
    global _redis
    
    while True:
        try:
            await asyncio.sleep(settings.REDIS_HEALTH_CHECK_INTERVAL)
            if _redis:
                await _redis.ping()
        except Exception as e:
            logger.warning(f"Redis 헬스체크 실패: {e}")
            # 연결 재시도
            try:
                await get_redis()
            except Exception:
                pass


async def close_redis():
    """Redis 연결 및 풀 종료 (Graceful shutdown)"""
    global _redis, _pool, _health_check_task
    
    # 헬스체크 태스크 종료
    if _health_check_task and not _health_check_task.done():
        _health_check_task.cancel()
        try:
            await _health_check_task
        except asyncio.CancelledError:
            pass
        _health_check_task = None
    
    # Redis 클라이언트 종료
    if _redis:
        try:
            await _redis.aclose()
            logger.info("Redis 클라이언트 종료 완료")
        except Exception as e:
            logger.warning(f"Redis 클라이언트 종료 중 오류: {e}")
        finally:
            _redis = None
    
    # 연결 풀 종료
    if _pool:
        try:
            await _pool.disconnect()
            logger.info("Redis 연결 풀 종료 완료")
        except Exception as e:
            logger.warning(f"Redis 연결 풀 종료 중 오류: {e}")
        finally:
            _pool = None


async def ping_redis() -> bool:
    """Redis 연결 상태 확인"""
    try:
        redis = await get_redis()
        await redis.ping()
        return True
    except Exception as e:
        logger.error(f"Redis ping 실패: {e}")
        return False

async def update_ranking_cache(rankings: list[tuple[int, int]], ttl: int = 3600, replace: bool = False):
    """
    Redis에 통합 랭킹 캐시 업데이트 (재시도 로직 포함)
    - Sorted Set(player_rankings)에 통합 저장
    - 개별 게임의 player_count도 별도로 캐싱

    Args:
        rankings: (game_id, player_count) 리스트
        ttl: 캐시 TTL (초)
        replace: True이면 기존 랭킹을 삭제 후 전체 갱신
    """
    max_retries = 3
    retry_delay = 1.0
    
    for attempt in range(max_retries):
        try:
            redis = await get_redis()
            key = "player_rankings"

            if replace:
                await redis.delete(key)
            
            # Sorted Set에 추가 (score = player_count, member = game_id)
            # 개별 게임의 player_count도 별도로 캐싱
            if rankings:
                pipe = redis.pipeline()
                for game_id, player_count in rankings:
                    # Sorted Set에 추가
                    pipe.zadd(key, {str(game_id): player_count})
                    # 개별 게임의 player_count 캐싱
                    player_count_key = f"game_player_count:{game_id}"
                    pipe.setex(player_count_key, ttl, str(player_count))
                if ttl > 0:
                    pipe.expire(key, ttl)
                await pipe.execute()
            
            return
            
        except Exception as e:
            logger.warning(f"Redis 캐시 업데이트 실패 (시도 {attempt + 1}/{max_retries}): {e}")
            if attempt < max_retries - 1:
                await asyncio.sleep(retry_delay * (attempt + 1))
                # 연결 재시도
                try:
                    await get_redis()
                except Exception:
                    pass
            else:
                logger.error(f"Redis 캐시 업데이트 최종 실패: {e}")
                raise

async def get_ranking_cache(limit: int = 100) -> list[tuple[int, int]]:
    """
    Redis에서 랭킹 캐시 조회 (재시도 로직 포함)
    
    Returns:
        (game_id, player_count) 리스트 (내림차순)
    """
    max_retries = 3
    retry_delay = 1.0
    
    for attempt in range(max_retries):
        try:
            redis = await get_redis()
            key = "player_rankings"
            
            # ZREVRANGE: score 내림차순으로 조회
            results = await redis.zrevrange(key, 0, limit - 1, withscores=True)
            return [(int(game_id), int(score)) for game_id, score in results]
            
        except Exception as e:
            logger.warning(f"Redis 캐시 조회 실패 (시도 {attempt + 1}/{max_retries}): {e}")
            if attempt < max_retries - 1:
                await asyncio.sleep(retry_delay * (attempt + 1))
                # 연결 재시도
                try:
                    await get_redis()
                except Exception:
                    pass
            else:
                logger.error(f"Redis 캐시 조회 최종 실패: {e}")
                # 실패 시 빈 리스트 반환 (서비스 중단 방지)
                return []

