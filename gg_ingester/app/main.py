from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger

import logging
from app.api.routes import router
from app.core.config import settings
from app.services.player_collector import collect_players
from app.db.connection import get_pool, close_pool, check_need_full_collection, load_game_ids
from app.redis.connection import get_redis, close_redis, ping_redis, update_ranking_cache

# 로깅 설정
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

origins = [
    "http://localhost:5173",
    "https://goodgamefinder.xyz",
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    """앱 시작/종료 시 리소스 관리"""
    # 시작 시
    logger.info("🚀 gg_ingester 시작 중...")
    
    # DB/Redis 연결 초기화
    try:
        await get_pool()
        logger.info("PostgreSQL 연결 풀 초기화 완료")
    except Exception as e:
        logger.error(f"PostgreSQL 연결 실패: {e}")
        raise
    
    try:
        await get_redis()
        # Redis 연결 테스트
        if await ping_redis():
            logger.info("Redis 연결 초기화 완료")
        else:
            logger.warning("Redis 연결 테스트 실패")
    except Exception as e:
        logger.error(f"Redis 연결 실패: {e}")
        # Redis는 선택적이므로 실패해도 계속 진행
        pass
    
    # 초기 전체 수집 체크
    need_full_collection = await check_need_full_collection()
    if need_full_collection:
        logger.info("⚠️ DB 상태 확인: 전체 수집이 필요합니다. 초기 전체 수집을 시작합니다...")
        try:
            await collect_players(limit=None, group="all")
            logger.info("✅ 초기 전체 수집 완료")
        except Exception as e:
            logger.error(f"❌ 초기 전체 수집 실패: {e}")
    
    # 첫 실행 시 all 캐시 업데이트 (전체 수집이 필요하지 않아도 실행)
    try:
        logger.info("🔄 첫 실행 시 Redis all 캐시 업데이트 시작...")
        # DB에서 모든 게임의 player_count 조회
        pool = await get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch("""
                SELECT game_id, player_count 
                FROM game_players 
                WHERE player_count > 0 
                ORDER BY player_count DESC
            """)
            if rows:
                ranking_results = [(row['game_id'], row['player_count']) for row in rows]
                await update_ranking_cache(ranking_results, ttl=settings.SCHEDULE_ALL, replace=True)
                logger.info(f"✅ Redis all 캐시 업데이트 완료: {len(ranking_results)}건")
            else:
                logger.warning("⚠️ DB에 player_count > 0인 게임이 없습니다.")
    except Exception as e:
        logger.error(f"❌ Redis all 캐시 업데이트 실패: {e}")
    
    # 스케줄러 시작
    scheduler = AsyncIOScheduler()
    
    # 상위 100: 5분마다
    scheduler.add_job(
        collect_players,
        IntervalTrigger(seconds=settings.SCHEDULE_TOP100),
        kwargs={"limit": 100, "group": "top100"},
        id="collect_top100",
        replace_existing=True,
    )
    
    # 상위 500: 15분마다
    scheduler.add_job(
        collect_players,
        IntervalTrigger(seconds=settings.SCHEDULE_TOP500),
        kwargs={"limit": 500, "group": "top500"},
        id="collect_top500",
        replace_existing=True,
    )
    
    # 상위 1000: 1시간마다
    scheduler.add_job(
        collect_players,
        IntervalTrigger(seconds=settings.SCHEDULE_TOP1000),
        kwargs={"limit": 1000, "group": "top1000"},
        id="collect_top1000",
        replace_existing=True,
    )
    
    # 전체: 24시간마다
    scheduler.add_job(
        collect_players,
        IntervalTrigger(seconds=settings.SCHEDULE_ALL),
        kwargs={"limit": None, "group": "all"},
        id="collect_all",
        replace_existing=True,
    )
    
    scheduler.start()
    logger.info("✅ 스케줄러 시작됨")
    logger.info(f"  - 상위 100: {settings.SCHEDULE_TOP100}초마다")
    logger.info(f"  - 상위 500: {settings.SCHEDULE_TOP500}초마다")
    logger.info(f"  - 상위 1000: {settings.SCHEDULE_TOP1000}초마다")
    logger.info(f"  - 전체: {settings.SCHEDULE_ALL}초마다")
    
    yield
    
    # 종료 시
    logger.info("🛑 gg_ingester 종료 중...")
    
    # 스케줄러 종료
    try:
        scheduler.shutdown(wait=True)
        logger.info("스케줄러 종료 완료")
    except Exception as e:
        logger.warning(f"스케줄러 종료 중 오류: {e}")
    
    # Redis 종료
    try:
        await close_redis()
    except Exception as e:
        logger.warning(f"Redis 종료 중 오류: {e}")
    
    # PostgreSQL 종료
    try:
        await close_pool()
        logger.info("PostgreSQL 연결 풀 종료 완료")
    except Exception as e:
        logger.warning(f"PostgreSQL 종료 중 오류: {e}")
    
    logger.info("✅ 리소스 정리 완료")


app = FastAPI(
    title="Game Player Ingester Service",
    version="1.0.0",
    docs_url="/ingester/docs",
    openapi_url="/ingester/openapi.json",
    redoc_url=None,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/ingester")


@app.get("/health")
def health():
    return {"ok": True}

