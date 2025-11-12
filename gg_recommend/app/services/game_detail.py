from typing import List, Optional
from sqlalchemy import text
from functools import lru_cache
from app.core.config import settings
from app.models.game_dto import GameDto
from app.db.session import engine, SessionLocal


@lru_cache(maxsize=1000)
def _get_tag_filter_enabled_cached(user_id: int) -> bool:
    """사용자의 tag_filter_enabled 값을 조회 (LRU 캐시 사용)"""
    with SessionLocal() as db:
        result = db.execute(
            text("SELECT tag_filter_enabled FROM users WHERE user_id = :uid"),
            {"uid": user_id}
        )
        row = result.fetchone()
        # 기본값은 True (필터 적용)
        return bool(row[0]) if row and row[0] is not None else True


def get_tag_filter_enabled(user_id: Optional[int]) -> bool:
    """
    사용자의 tag_filter_enabled 값을 조회합니다.
    
    Args:
        user_id: 사용자 ID (None이면 True 반환, 비로그인 사용자는 필터 적용)
    
    Returns:
        tag_filter_enabled 값 (기본값: True)
    """
    if user_id is None:
        return True  # 비로그인 사용자는 필터 적용
    return _get_tag_filter_enabled_cached(user_id)


def _build_filter_condition(apply_filter: bool) -> Optional[str]:
    """
    GameFilterPredicates.java의 필터 로직을 SQL 조건으로 변환합니다.
    
    필터 조건:
    1. attribute_id가 128661, 128634, 128708 중 2개 이상을 가진 게임 제외
    2. 금칙어가 포함된 게임 이름을 가진 게임 제외
    
    Args:
        apply_filter: 필터를 적용할지 여부
    
    Returns:
        SQL WHERE 조건 문자열 (필터 미적용 시 None)
    """
    if not apply_filter:
        return None
    
    # 1. attribute_id가 128661, 128634, 128708 중 2개 이상을 가진 게임 제외
    exclude_two_tags_subquery = """
        g.game_id IN (
            SELECT ga.game_id
            FROM game_attributes ga
            WHERE ga.attribute_id IN (128661, 128634, 128708)
            GROUP BY ga.game_id
            HAVING COUNT(DISTINCT ga.attribute_id) >= 2
        )
    """
    
    # 2. 금칙어가 포함된 게임 이름
    bad_name_condition = """
        (
            LOWER(g.game_name) LIKE '%sex%'
            OR LOWER(g.game_name) LIKE '%hentai%'
            OR LOWER(g.game_name) LIKE '%ero%'
            OR LOWER(g.game_name) LIKE '%girl%'
            OR LOWER(g.game_name) LIKE '%pretty%'
            OR LOWER(g.game_name) LIKE '%dominatrixes%'
            OR LOWER(g.game_name) LIKE '%live2d%'
            OR LOWER(g.game_name) LIKE '%playtest%'
            OR LOWER(g.game_name) LIKE '%av%'
        )
    """
    
    # (excludeTwoTags OR badNamePredicate).NOT()
    # 즉, 두 조건 중 하나라도 만족하면 제외
    return f"NOT ({exclude_two_tags_subquery} OR {bad_name_condition})"


def fetch_game_details(game_ids: List[int], user_id: Optional[int] = None) -> List[GameDto]:
    """
    게임 상세 정보를 조회합니다.
    
    Args:
        game_ids: 조회할 게임 ID 리스트
        user_id: 사용자 ID (None이면 비로그인 사용자로 간주, 필터 적용)
    
    Returns:
        GameDto 리스트 (입력 순서 보장)
    """
    if not game_ids:
        return []

    # 사용자의 tag_filter_enabled 값 확인
    apply_filter = get_tag_filter_enabled(user_id)
    filter_condition = _build_filter_condition(apply_filter)
    
    # 입력 순서 보장을 위해 딕셔너리 사용
    where_clause = "g.game_id = ANY(:ids)"
    if filter_condition:
        where_clause = f"{where_clause} AND {filter_condition}"
    
    sql = text(f"""
        SELECT 
            g.game_id,
            g.game_name,
            g.game_initial_price,
            g.game_discount,
            g.game_final_price,
            COALESCE(AVG(r.rating), 0) AS avg_rating,
            g.header_image,
            -- ✅ 장르만 모으기: attributes.type = 'genre'
            ARRAY_AGG(DISTINCT a.name ORDER BY a.name) FILTER (WHERE a.name IS NOT NULL) AS genres
        FROM games g
        LEFT JOIN game_attributes ga ON ga.game_id = g.game_id
        LEFT JOIN attributes a 
               ON a.attribute_id = ga.attribute_id 
              AND lower(a.type) = 'genre'
        LEFT JOIN reviews r ON r.game_id = g.game_id
        WHERE {where_clause}
        GROUP BY g.game_id
    """)

    with engine.connect() as conn:
        rows = conn.execute(sql, {"ids": game_ids}).fetchall()
    
    # 딕셔너리로 변환하여 입력 순서 보장
    game_dict = {}
    for row in rows:
        game_dict[row.game_id] = GameDto(
            gameId=row.game_id,
            gameName=row.game_name,
            gameInitialPrice=row.game_initial_price,
            gameDiscount=row.game_discount,
            gameFinalPrice=row.game_final_price,
            rating=float(row.avg_rating) if row.avg_rating is not None else None,
            headerImage=row.header_image,
            genres=row.genres or []
        )
    
    # 입력 순서대로 반환
    result = []
    for gid in game_ids:
        if gid in game_dict:
            result.append(game_dict[gid])
    
    return result