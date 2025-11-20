import asyncpg
from app.core.config import settings

_pool: asyncpg.Pool | None = None

async def get_pool() -> asyncpg.Pool:
    """PostgreSQL 연결 풀 반환 (싱글톤)"""
    global _pool
    if _pool is None:
        _pool = await asyncpg.create_pool(
            host=settings.DB_HOST,
            port=settings.DB_PORT,
            user=settings.DB_USER,
            password=settings.DB_PASSWORD,
            database=settings.DB_NAME,
            min_size=2,
            max_size=10,
        )
    return _pool

async def close_pool():
    """연결 풀 종료"""
    global _pool
    if _pool:
        await _pool.close()
        _pool = None

async def load_game_ids(limit: int | None = None, offset: int = 0, by_player_count: bool = False, exclude_ids: list[int] | None = None) -> list[int]:
    """
    games 테이블에서 game_id 목록 조회
    
    Args:
        limit: 조회할 게임 수 (None이면 전체)
        offset: 오프셋
        by_player_count: True면 player_count 기준 내림차순, False면 game_id 순서
        exclude_ids: 제외할 game_id 목록
    """
    pool = await get_pool()
    
    params = []
    param_idx = 1
    
    if by_player_count:
        # player_count 기준으로 상위 N개 조회
        query = """
            SELECT gp.game_id 
            FROM game_players gp
            INNER JOIN games g ON gp.game_id = g.game_id
            WHERE g.is_deleted = false
        """
        if exclude_ids:
            query += f" AND gp.game_id != ALL(${param_idx}::int[])"
            params.append(exclude_ids)
            param_idx += 1
        query += " ORDER BY gp.player_count DESC NULLS LAST, gp.game_id"
    else:
        # game_id 순서로 조회
        query = """
            SELECT game_id 
            FROM games 
            WHERE is_deleted = false
        """
        if exclude_ids:
            query += f" AND game_id != ALL(${param_idx}::int[])"
            params.append(exclude_ids)
            param_idx += 1
        query += " ORDER BY game_id"
    
    if limit:
        query += f" LIMIT ${param_idx}"
        params.append(limit)
        param_idx += 1
    if offset > 0:
        query += f" OFFSET ${param_idx}"
        params.append(offset)
    
    async with pool.acquire() as conn:
        rows = await conn.fetch(query, *params)
        return [row['game_id'] for row in rows]

async def check_need_full_collection() -> bool:
    """
    전체 수집이 필요한지 확인
    - game_players가 비어있거나
    - games의 행 수와 game_players의 행 수가 다르면 True
    """
    pool = await get_pool()
    async with pool.acquire() as conn:
        # games 테이블의 행 수 (is_deleted = false)
        games_count = await conn.fetchval("""
            SELECT COUNT(*) 
            FROM games 
            WHERE is_deleted = false
        """)
        
        # game_players 테이블의 행 수
        players_count = await conn.fetchval("""
            SELECT COUNT(*) 
            FROM game_players
        """)
        
        # 비어있거나 행 수가 다르면 전체 수집 필요
        return players_count == 0 or games_count != players_count


async def save_player_counts(results: list[tuple[int, int]]):
    """game_players 테이블에 플레이어 수 저장 (UPSERT) - 배치 처리로 최적화"""
    if not results:
        return
    
    pool = await get_pool()
    async with pool.acquire() as conn:
        # None 값을 0으로 변환
        processed_results = [
            (game_id, player_count if player_count is not None else 0)
            for game_id, player_count in results
        ]
        
        # 배치 크기 설정 (한 번에 1000개씩 처리)
        batch_size = 1000
        total = len(processed_results)
        
        for i in range(0, total, batch_size):
            batch = processed_results[i:i + batch_size]
            
            # executemany를 사용한 배치 처리
            await conn.executemany("""
                INSERT INTO game_players (game_id, player_count, updated_at)
                VALUES ($1, $2, NOW())
                ON CONFLICT (game_id) 
                DO UPDATE SET 
                    player_count = EXCLUDED.player_count,
                    updated_at = NOW()
            """, batch)


async def load_player_counts(limit: int | None = None) -> list[tuple[int, int]]:
    """
    game_players 테이블에서 플레이어 수 목록 조회
    player_count 기준 내림차순으로 정렬 (동일하면 game_id 오름차순)
    """
    pool = await get_pool()
    query = """
        SELECT game_id, COALESCE(player_count, 0) AS player_count
        FROM game_players
        ORDER BY player_count DESC, game_id
    """
    params = []
    if limit is not None:
        query += " LIMIT $1"
        params.append(limit)

    async with pool.acquire() as conn:
        rows = await conn.fetch(query, *params)
        return [(int(row["game_id"]), int(row["player_count"])) for row in rows]
