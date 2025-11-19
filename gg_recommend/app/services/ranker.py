# app/services/ranker.py
import random
import logging
from typing import Optional
from functools import lru_cache
import numpy as np
from app.core.config import settings
from app.services.loader import ArtifactLoader
from app.services.candidate_cb import user_profile_vector, cb_search
from app.services.features import freshness
from app.services.game_detail import get_tag_filter_enabled, _get_excluded_developer_ids
from sqlalchemy import text
from app.db.session import SessionLocal

logger = logging.getLogger(__name__)


# ------------------------------
# 사용자 보유 게임 ID 집합 조회 (owned_games 테이블 기준, LRU 캐시)
# ------------------------------
@lru_cache(maxsize=1000)  # 최대 1000명의 사용자 캐싱
def _owned_game_ids_cached(user_id: int) -> tuple:
    """사용자가 보유한 게임 ID 집합 반환 (캐시용, tuple로 변환)"""
    with SessionLocal() as db:
        result = db.execute(
            text("SELECT game_id FROM owned_games WHERE user_id = :uid"),
            {"uid": user_id}
        )
        return tuple(int(row[0]) for row in result.fetchall())

def _owned_game_ids(user_id: int) -> set[int]:
    """사용자가 보유한 게임 ID 집합 반환 (LRU 캐시 래퍼)"""
    return set(_owned_game_ids_cached(user_id))

# ------------------------------
# 헬퍼: 부정 피드백 조회
# ------------------------------
def _user_negative_feedback(user_id: int) -> set[int]:
    """
    사용자가 부정적 리뷰를 남긴 게임 ID 집합 반환 (rating < 3)
    
    Args:
        user_id: 사용자 ID
    
    Returns:
        부정 피드백 게임 ID 집합
    """
    with SessionLocal() as db:
        result = db.execute(
            text("SELECT DISTINCT game_id FROM reviews WHERE user_id = :uid AND rating < 3"),
            {"uid": user_id}
        )
        return set(int(row[0]) for row in result.fetchall())

# ------------------------------
# 헬퍼: 최근 상호작용
# ------------------------------
def _user_recent_items(user_id: int, limit: int = 20, apply_time_weight: bool = True) -> tuple[list[int], dict[int, list[str]], dict[int, float]]:
    """
    사용자의 최근 상호작용 게임 ID 리스트와 상호작용 유형 반환.
    
    우선순위: owned_games > like_games > reviews (rating >= 4)
    - owned_games: playtime_2weeks DESC, playtime_forever DESC 순으로 정렬
    - 단일 쿼리로 최적화하여 DB 왕복 최소화
    - 시간 가중치 적용 가능 (최근 상호작용에 더 높은 가중치)
    
    Args:
        user_id: 사용자 ID
        limit: 반환할 최대 게임 수 (기본값: 20)
        apply_time_weight: 시간 가중치 적용 여부 (기본값: True)
    
    Returns:
        (최근 상호작용 게임 ID 리스트, {game_id: [interaction_types]}, {game_id: time_weight}) 튜플
        interaction_types: 'owned', 'liked', 'reviewed' 중 하나 이상
        time_weight: 시간 가중치 (1.0 ~ 2.0, 최근일수록 높음)
    """
    with SessionLocal() as db:
        # 단일 쿼리로 통합: UNION ALL + ROW_NUMBER()로 우선순위 적용
        unified_query = text("""
            WITH owned_ranked AS (
                SELECT 
                    game_id,
                    MAX(COALESCE(playtime_2weeks, 0)) as max_pt2w,
                    MAX(COALESCE(playtime_forever, 0)) as max_ptf,
                    1 as priority
                FROM owned_games 
                WHERE user_id = :uid 
                GROUP BY game_id
            ),
            liked_ranked AS (
                SELECT DISTINCT game_id, 2 as priority
                FROM like_games 
                WHERE user_id = :uid
            ),
            reviewed_ranked AS (
                SELECT DISTINCT game_id, 3 as priority, MAX(created_at) as last_reviewed
                FROM reviews 
                WHERE user_id = :uid AND rating >= 4
                GROUP BY game_id
            ),
            combined AS (
                SELECT game_id, priority, 
                       COALESCE(max_pt2w, 0) as max_pt2w,
                       COALESCE(max_ptf, 0) as max_ptf,
                       NULL::timestamp as last_interaction
                FROM owned_ranked
                UNION ALL
                SELECT game_id, priority, 0, 0, NULL::timestamp
                FROM liked_ranked
                UNION ALL
                SELECT game_id, priority, 0, 0, last_reviewed
                FROM reviewed_ranked
            ),
            ranked AS (
                SELECT 
                    game_id,
                    priority,
                    MAX(CASE WHEN priority = 1 THEN 1 ELSE 0 END) as has_owned,
                    MAX(CASE WHEN priority = 2 THEN 1 ELSE 0 END) as has_liked,
                    MAX(CASE WHEN priority = 3 THEN 1 ELSE 0 END) as has_reviewed,
                    MAX(max_pt2w) as max_pt2w,
                    MAX(max_ptf) as max_ptf,
                    MAX(last_interaction) as last_interaction,
                    ROW_NUMBER() OVER (
                        PARTITION BY game_id 
                        ORDER BY priority, max_pt2w DESC, max_ptf DESC
                    ) as rn
                FROM combined
                GROUP BY game_id, priority, max_pt2w, max_ptf, last_interaction
            )
            SELECT 
                game_id,
                has_owned,
                has_liked,
                has_reviewed,
                last_interaction
            FROM ranked
            WHERE rn = 1
            ORDER BY 
                CASE WHEN has_owned = 1 THEN 1 ELSE 2 END,
                max_pt2w DESC,
                max_ptf DESC,
                game_id DESC
            LIMIT :lim
        """)
        
        result = db.execute(unified_query, {"uid": user_id, "lim": limit})
        rows = result.fetchall()
        
        recent = []
        interaction_types: dict[int, list[str]] = {}
        time_weights: dict[int, float] = {}
        
        # 최신 상호작용 시간 찾기 (시간 가중치 계산용)
        max_timestamp = None
        if apply_time_weight and rows:
            timestamps = [row[4] for row in rows if row[4] is not None]
            if timestamps:
                max_timestamp = max(timestamps)
        
        for row in rows:
            gid = int(row[0])
            recent.append(gid)
            types = []
            if row[1] == 1:  # has_owned
                types.append("owned")
            if row[2] == 1:  # has_liked
                types.append("liked")
            if row[3] == 1:  # has_reviewed
                types.append("reviewed")
            interaction_types[gid] = types
            
            # 시간 가중치 계산 (최근일수록 높음, 1.0 ~ 2.0)
            if apply_time_weight and max_timestamp and row[4]:
                from datetime import datetime, timezone
                if isinstance(row[4], datetime):
                    days_diff = (max_timestamp - row[4]).days
                    # 180일 기준으로 지수 감쇠, 최근일수록 2.0에 가까움
                    time_weights[gid] = 1.0 + (1.0 * (2.0 ** (-days_diff / 180.0)))
                else:
                    time_weights[gid] = 1.0
            else:
                time_weights[gid] = 1.0
        
        return recent, interaction_types, time_weights

# ------------------------------
# 헬퍼: 매핑 (CB/CF 분리)
# ------------------------------
def _game_to_cb_row(game_id: int) -> Optional[int]:
    """게임 ID를 CB 행 인덱스로 변환 (전체 게임 매핑)"""
    m = ArtifactLoader.get("item_to_row")
    v = m.get(str(game_id))
    return int(v) if v is not None else None

def _game_to_cf_row(game_id: int) -> Optional[int]:
    """게임 ID를 CF 행 인덱스로 변환 (신호 게임만 매핑)"""
    m = ArtifactLoader.get("cf_item_to_row")
    v = m.get(str(game_id))
    return int(v) if v is not None else None

def _row_to_game_cb(row_idx: int) -> int:
    """CB 행 인덱스를 게임 ID로 변환"""
    # item_meta는 CB 행 순서(전체 게임)로 정렬되어 있음
    meta = ArtifactLoader.get("item_meta")
    return int(meta[row_idx]["game_id"])

# CF row -> game_id -> CB row 브릿지 (캐시)
_cf_row_to_game_cache: Optional[dict[int, int]] = None

def _cf_row_to_game(cf_row: int) -> Optional[int]:
    """CF 행 인덱스를 게임 ID로 변환 (캐시 사용)"""
    global _cf_row_to_game_cache
    if _cf_row_to_game_cache is None:
        cf_map = ArtifactLoader.get("cf_item_to_row")  # {game_id: cf_row}
        # 역맵 만들기: cf_row -> game_id
        _cf_row_to_game_cache = {int(r): int(gid_str) for gid_str, r in cf_map.items()}
    return _cf_row_to_game_cache.get(int(cf_row))

def _cf_row_to_cb_row(cf_row: int) -> Optional[int]:
    """CF 행 인덱스를 CB 행 인덱스로 변환"""
    gid = _cf_row_to_game(cf_row)
    if gid is None:
        return None
    return _game_to_cb_row(gid)

def _meta(row_idx: int) -> dict:
    """CB 행 인덱스에 해당하는 게임 메타데이터 반환"""
    return ArtifactLoader.get("item_meta")[row_idx]

# ------------------------------
# 게임 이름 조회 (LRU 캐시)
# ------------------------------

# LRU 캐시: 최대 10000개 게임 이름 캐싱
@lru_cache(maxsize=10000)
def _get_game_name_cached(game_id: int) -> str:
    """게임 ID로 게임 이름 조회 (LRU 캐시 사용, 내부 함수)"""
    with SessionLocal() as db:
        result = db.execute(
            text("SELECT game_name FROM games WHERE game_id = :gid"),
            {"gid": game_id}
        )
        row = result.fetchone()
        if row and row[0]:
            return str(row[0])
        return f"게임 #{game_id}"

def _get_game_name(game_id: int) -> str:
    """게임 ID로 게임 이름 조회 (LRU 캐시 래퍼)"""
    return _get_game_name_cached(game_id)

def _batch_get_game_names(game_ids: list[int]) -> dict[int, str]:
    """여러 게임의 이름을 배치로 조회 (캐시 활용)"""
    if not game_ids:
        return {}
    
    result = {}
    missing_ids = []
    
    # 캐시에서 먼저 확인
    for gid in game_ids:
        try:
            # lru_cache는 캐시 히트 시 바로 반환
            result[gid] = _get_game_name_cached(gid)
        except Exception:
            # 캐시 미스인 경우 (실제로는 발생하지 않지만 안전장치)
            missing_ids.append(gid)
    
    # 캐시에 없는 것만 DB에서 배치 조회
    if missing_ids:
        with SessionLocal() as db:
            query = text("""
                SELECT game_id, game_name 
                FROM games 
                WHERE game_id = ANY(:ids)
            """)
            rows = db.execute(query, {"ids": missing_ids}).fetchall()
            for row in rows:
                gid = int(row[0])
                name = str(row[1]) if row[1] else f"게임 #{gid}"
                result[gid] = name
                # 캐시에 추가 (다음 호출 시 캐시 히트)
                _get_game_name_cached(gid)
    
    # 모든 게임 ID에 대해 결과 보장
    for gid in game_ids:
        if gid not in result:
            result[gid] = _get_game_name_cached(gid)
    
    return result

# ------------------------------
# 게임 장르 조회 (LRU 캐시)
# ------------------------------
@lru_cache(maxsize=10000)
def _get_game_genres_cached(game_id: int) -> tuple:
    """게임 ID로 장르 리스트 조회 (LRU 캐시 사용, 내부 함수, tuple로 변환)"""
    with SessionLocal() as db:
        result = db.execute(
            text("""
                SELECT ARRAY_AGG(DISTINCT a.name ORDER BY a.name) 
                FROM game_attributes ga
                JOIN attributes a ON a.attribute_id = ga.attribute_id
                WHERE ga.game_id = :gid AND lower(a.type) = 'genre'
            """),
            {"gid": game_id}
        )
        row = result.fetchone()
        if row and row[0]:
            genres = list(row[0]) if isinstance(row[0], (list, tuple)) else []
            return tuple(genres)  # tuple로 변환하여 hashable하게
        return tuple()

def _get_game_genres(game_id: int) -> list[str]:
    """게임 ID로 장르 리스트 조회 (LRU 캐시 래퍼)"""
    return list(_get_game_genres_cached(game_id))

def _batch_get_game_genres(game_ids: list[int]) -> dict[int, list[str]]:
    """여러 게임의 장르를 배치로 조회"""
    if not game_ids:
        return {}
    
    result = {}
    missing_ids = []
    
    # 캐시에서 먼저 확인
    for gid in game_ids:
        try:
            result[gid] = list(_get_game_genres_cached(gid))
        except Exception:
            missing_ids.append(gid)
    
    # 캐시에 없는 것만 DB에서 배치 조회
    if missing_ids:
        with SessionLocal() as db:
            query = text("""
                SELECT 
                    ga.game_id,
                    ARRAY_AGG(DISTINCT a.name ORDER BY a.name) as genres
                FROM game_attributes ga
                JOIN attributes a ON a.attribute_id = ga.attribute_id
                WHERE ga.game_id = ANY(:ids) AND lower(a.type) = 'genre'
                GROUP BY ga.game_id
            """)
            rows = db.execute(query, {"ids": missing_ids}).fetchall()
            
            # 조회된 게임 처리
            found_ids = set()
            for row in rows:
                gid = int(row[0])
                genres = list(row[1]) if row[1] else []
                result[gid] = genres
                found_ids.add(gid)
                # 캐시에 추가
                _get_game_genres_cached(gid)
            
            # 장르가 없는 게임 처리 (한 번에)
            for gid in missing_ids:
                if gid not in found_ids:
                    result[gid] = []
                    _get_game_genres_cached(gid)  # 빈 리스트도 캐시에 추가
    
    return result

def _check_genre_overlap(recent_games: list[int], candidate_game_id: int, min_overlap: float = 0.3) -> bool:
    """
    사용자가 좋아한 게임들과 추천 게임 간 장르 일치도 확인 (배치 조회 최적화)
    
    Args:
        recent_games: 사용자가 좋아한/플레이한 게임 ID 리스트
        candidate_game_id: 추천 후보 게임 ID
        min_overlap: 최소 장르 일치도 (0.0~1.0, 기본값 0.3 = 30%)
    
    Returns:
        장르가 일치하면 True, 아니면 False
    """
    if not recent_games:
        return False
    
    # 배치로 장르 조회
    all_game_ids = recent_games + [candidate_game_id]
    genres_dict = _batch_get_game_genres(all_game_ids)
    
    # 추천 게임의 장르
    candidate_genres = set(genres_dict.get(candidate_game_id, []))
    if not candidate_genres:
        return False  # 장르 정보가 없으면 일치하지 않음으로 간주
    
    # 사용자가 좋아한 게임들의 장르 집합
    recent_genres_set = set()
    for gid in recent_games:
        genres = genres_dict.get(gid, [])
        recent_genres_set.update(genres)
    
    if not recent_genres_set:
        return False  # 사용자 게임에 장르 정보가 없으면 일치하지 않음으로 간주
    
    # Jaccard 유사도 계산: 교집합 / 합집합
    intersection = candidate_genres & recent_genres_set
    union = candidate_genres | recent_genres_set
    
    if not union:
        return False
    
    overlap_ratio = len(intersection) / len(union)
    return overlap_ratio >= min_overlap

# ------------------------------
# 필터링: GameFilterPredicates.java와 동기화
# ------------------------------
@lru_cache(maxsize=10000)
def _is_game_filtered_cached(game_id: int, apply_filter: bool) -> bool:
    """
    게임이 필터 조건에 해당하는지 확인 (캐시 사용)
    
    Args:
        game_id: 게임 ID
        apply_filter: 필터를 적용할지 여부
    
    Returns:
        필터 조건에 해당하면 True (제외해야 함), 아니면 False
    """
    if not apply_filter:
        return False
    
    with SessionLocal() as db:
        # 1. attribute_id가 128661, 128634, 128708 중 2개 이상을 가진 게임 확인
        exclude_two_tags_query = text("""
            SELECT COUNT(DISTINCT ga.attribute_id) as cnt
            FROM game_attributes ga
            WHERE ga.game_id = :gid
                AND ga.attribute_id IN (128661, 128634, 128708)
            GROUP BY ga.game_id
            HAVING COUNT(DISTINCT ga.attribute_id) >= 2
        """)
        result = db.execute(exclude_two_tags_query, {"gid": game_id}).fetchone()
        if result:
            return True
        
        # 2. 금칙어가 포함된 게임 이름 확인
        bad_name_query = text("""
            SELECT game_name
            FROM games
            WHERE game_id = :gid
                AND (
                    LOWER(game_name) LIKE '%sex%'
                    OR LOWER(game_name) LIKE '%hentai%'
                    OR LOWER(game_name) LIKE '%ero%'
                    OR LOWER(game_name) LIKE '%girl%'
                    OR LOWER(game_name) LIKE '%pretty%'
                    OR LOWER(game_name) LIKE '%dominatrixes%'
                    OR LOWER(game_name) LIKE '%live2d%'
                    OR LOWER(game_name) LIKE '%playtest%'
                    OR LOWER(game_name) LIKE '%av%'
                    OR LOWER(game_name) LIKE '%fucker%'
                    OR LOWER(game_name) LIKE '%헨타이%'
                    OR LOWER(game_name) LIKE '%섹스%'
                )
        """)
        result = db.execute(bad_name_query, {"gid": game_id}).fetchone()
        if result:
            return True
        
        # 3. 특정 developer attribute_id를 가진 게임 확인
        excluded_dev_ids = _get_excluded_developer_ids()
        if excluded_dev_ids:
            exclude_dev_query = text("""
                SELECT 1
                FROM game_attributes ga
                JOIN attributes a ON a.attribute_id = ga.attribute_id
                WHERE ga.game_id = :gid
                    AND a.type = 'developer'
                    AND a.attribute_id = ANY(:dev_ids)
                LIMIT 1
            """)
            result = db.execute(exclude_dev_query, {"gid": game_id, "dev_ids": excluded_dev_ids}).fetchone()
            if result:
                return True
    
    return False

def _is_game_filtered(game_id: int, user_id: Optional[int]) -> bool:
    """
    게임이 필터 조건에 해당하는지 확인 (사용자 설정 반영)
    
    Args:
        game_id: 게임 ID
        user_id: 사용자 ID (None이면 필터 적용)
    
    Returns:
        필터 조건에 해당하면 True (제외해야 함), 아니면 False
    """
    apply_filter = get_tag_filter_enabled(user_id)
    return _is_game_filtered_cached(game_id, apply_filter)

# ------------------------------
# 자연어 설명 생성
# ------------------------------
def _get_interaction_text(game_id: int, interaction_types: list[str]) -> str:
    """상호작용 유형에 따른 텍스트 반환"""
    if "owned" in interaction_types:
        return "플레이하신"
    elif "liked" in interaction_types:
        return "좋아요하신"
    elif "reviewed" in interaction_types:
        return "긍정적으로 리뷰하신"
    return "선호하신"

def _generate_explanation(score_info: dict, recent_games: list[int] = None, related_games: list[int] = None, interaction_types: dict[int, list[str]] = None) -> str:
    """
    점수 구성 요소를 분석하여 자연어 설명 생성
    
    Args:
        score_info: 점수 정보 딕셔너리
        recent_games: 사용자의 최근 상호작용 게임 리스트 (선택적)
        related_games: 이 추천과 연관된 게임 ID 리스트 (선택적)
        interaction_types: {game_id: [interaction_types]} 딕셔너리 (선택적)
    
    Returns:
        자연어 설명 문자열
    """
    if not score_info:
        return "인기 게임으로 추천되었습니다."
    
    explanations = []
    related_game_names = []
    
    # 연관 게임 이름 가져오기 (배치 조회로 최적화)
    if related_games:
        name_dict = _batch_get_game_names(related_games[:3])
        for gid in related_games[:3]:
            name = name_dict.get(gid)
            if name and name not in related_game_names:
                related_game_names.append(name)
    
    # CF 점수 기여도 확인 (가장 강한 신호 우선)
    cf_zscore = score_info.get("cf_zscore", 0.0)
    cb_zscore = score_info.get("cb_zscore", 0.0)
    
    # CF와 CB 중 더 강한 신호를 우선적으로 설명
    if cf_zscore > 0.5 and cb_zscore > 0.5:
        if cf_zscore > cb_zscore:
            # CF가 더 강한 경우
            if recent_games and len(recent_games) > 0 and related_game_names:
                name_dict = _batch_get_game_names([recent_games[0]]) if recent_games else {}
                recent_name = name_dict.get(recent_games[0]) if recent_games else None
                if recent_name:
                    explanations.append(f"당신이 좋아한 '{recent_name}'를 좋아한 사용자들도 이 게임을 좋아합니다")
                elif len(related_game_names) == 1:
                    explanations.append(f"'{related_game_names[0]}'를 좋아한 사용자들도 이 게임을 좋아합니다")
                else:
                    games_str = ", ".join(related_game_names[:2])
                    explanations.append(f"'{games_str}' 등을 좋아한 사용자들도 이 게임을 좋아합니다")
            elif related_game_names:
                if len(related_game_names) == 1:
                    explanations.append(f"'{related_game_names[0]}'를 좋아한 사용자들도 이 게임을 좋아합니다")
                else:
                    games_str = ", ".join(related_game_names[:-1]) + f", {related_game_names[-1]}"
                    explanations.append(f"'{games_str}' 등을 좋아한 사용자들도 이 게임을 좋아합니다")
            else:
                explanations.append("당신과 비슷한 취향의 사용자들이 좋아하는 게임입니다")
            
            # CB 부분 설명 제거 (유사한 콘텐츠 설명 완전 제거)
        else:
            # CB가 더 강한 경우 - 유사한 콘텐츠 설명 제거, CF 설명만 사용
            if related_game_names:
                if len(related_game_names) == 1:
                    explanations.append(f"'{related_game_names[0]}'를 좋아한 사용자들도 이 게임을 좋아합니다")
                else:
                    games_str = ", ".join(related_game_names[:2])
                    explanations.append(f"'{games_str}' 등을 좋아한 사용자들도 이 게임을 좋아합니다")
            else:
                explanations.append("당신과 비슷한 취향의 사용자들도 좋아하는 게임입니다")
    elif cf_zscore > 0.5:
        # CF 기반: 사용자가 상호작용한 게임을 좋아한 다른 사용자들도 이 게임을 좋아함
        if recent_games and len(recent_games) > 0 and related_game_names:
            # 사용자가 좋아한 게임과 연관된 추천
            if len(related_game_names) == 1:
                name_dict = _batch_get_game_names([recent_games[0]]) if recent_games else {}
                recent_name = name_dict.get(recent_games[0]) if recent_games else None
                if recent_name:
                    explanations.append(f"당신이 좋아한 '{recent_name}'를 좋아한 사용자들도 이 게임을 좋아합니다")
                else:
                    explanations.append(f"'{related_game_names[0]}'를 좋아한 사용자들도 이 게임을 좋아합니다")
            else:
                games_str = ", ".join(related_game_names[:2])
                explanations.append(f"'{games_str}' 등을 좋아한 사용자들도 이 게임을 좋아합니다")
        elif related_game_names:
            if len(related_game_names) == 1:
                explanations.append(f"'{related_game_names[0]}'를 좋아한 사용자들도 이 게임을 좋아합니다")
            else:
                games_str = ", ".join(related_game_names[:-1]) + f", {related_game_names[-1]}"
                explanations.append(f"'{games_str}' 등을 좋아한 사용자들도 이 게임을 좋아합니다")
        else:
            explanations.append("당신과 비슷한 취향의 사용자들이 좋아하는 게임")
    elif cb_zscore > 0.5:
        # CB 기반: 콘텐츠 유사도가 높은 경우
        # 장르 일치도 기반 설명 추가
        candidate_game_id = score_info.get("game_id")
        if recent_games and len(recent_games) > 0 and candidate_game_id:
            has_genre_overlap = _check_genre_overlap(recent_games, candidate_game_id, min_overlap=0.2)
            if has_genre_overlap:
                # 장르 일치 기반 설명
                recent_genres = set()
                for gid in recent_games[:3]:
                    recent_genres.update(_get_game_genres(gid))
                candidate_genres = set(_get_game_genres(candidate_game_id))
                common_genres = recent_genres & candidate_genres
                if common_genres:
                    # 장르 설명이 나오려면 인기도나 플레이어 수가 충분히 높아야 함
                    # (CF 점수가 낮고 인기도/플레이어 수가 낮으면 추천 품질이 낮음)
                    popularity = score_info.get("popularity", 0.0)
                    player_count_z = score_info.get("player_count_z", 0.0)
                    cf_zscore = score_info.get("cf_zscore", 0.0)
                    
                    # 장르 설명이 나오려면 다음 중 하나를 만족해야 함:
                    # 1. CF 점수가 높거나 (0.3 이상)
                    # 2. 인기도가 높거나 (0.5 이상)
                    # 3. 플레이어 수가 많거나 (0.5 이상)
                    has_minimum_quality = (
                        cf_zscore > 0.3 or  # CF 점수가 충분히 높거나
                        popularity > 0.5 or  # 인기도가 높거나
                        player_count_z > 0.5  # 플레이어 수가 많거나
                    )
                    
                    if has_minimum_quality:
                        genre_list = list(common_genres)[:2]
                        if len(genre_list) == 1:
                            explanations.append(f"선호하시는 '{genre_list[0]}' 장르의 게임")
                        else:
                            explanations.append(f"선호하시는 '{', '.join(genre_list)}' 장르의 게임")
                    else:
                        # 최소 품질 기준을 만족하지 않으면 일반적인 설명 사용
                        explanations.append("선호하시는 게임과 유사한 특징을 가진 게임")
                else:
                    explanations.append("선호하시는 게임과 유사한 특징을 가진 게임")
            else:
                explanations.append("선호하시는 게임과 유사한 특징을 가진 게임")
        else:
            explanations.append("선호하시는 게임과 유사한 특징을 가진 게임")
    elif cf_zscore > 0:
        explanations.append("다른 사용자들의 평가와 유사한 게임")
    elif cb_zscore > 0:
        # CB 점수가 낮지만 양수인 경우 - 장르 일치도 확인
        candidate_game_id = score_info.get("game_id")
        has_genre_overlap = False
        if recent_games and len(recent_games) > 0 and candidate_game_id:
            has_genre_overlap = _check_genre_overlap(recent_games, candidate_game_id, min_overlap=0.1)  # 최소 10% 일치
        
        if has_genre_overlap:
            explanations.append("선호하시는 게임과 비슷한 특징을 가진 게임")
        # 장르가 완전히 다르면 설명 추가 안 함
    
    # 인기도 확인
    popularity = score_info.get("popularity", 0.0)
    if popularity > 1.0:
        explanations.append("현재 매우 인기 있는 게임")
    elif popularity > 0.5:
        explanations.append("인기 있는 게임")
    
    # 참여도 확인 (플레이타임 + 플레이어 수 모두 고려)
    engagement = score_info.get("engagement", 0.0)
    player_count_z = score_info.get("player_count_z", 0.0)
    
    # 많은 사용자들이 즐기고 있는 게임: 플레이어 수와 플레이타임 모두 높아야 함
    if engagement > 1.5 and player_count_z > 1.0:
        explanations.append("많은 사용자들이 즐기고 있는 게임")
    elif engagement > 0.8 and player_count_z > 0.5:
        explanations.append("활발히 플레이되는 게임")
    elif engagement > 1.0:
        # 플레이타임만 높은 경우
        explanations.append("오래 즐기는 게임")
    elif player_count_z > 1.0:
        # 플레이어 수만 많은 경우
        explanations.append("많은 사용자들이 플레이하는 게임")
    
    # 신선도 확인
    fresh = score_info.get("freshness", 0.0)
    if fresh > 0.5:
        days = score_info.get("days_since_release", None)
        if days is not None and days < 90:
            explanations.append("최근 출시된 신작")
        elif days is not None and days < 180:
            explanations.append("최근 출시된 게임")
    
    # 부정 피드백 반영 설명 (점수가 낮은 경우)
    if score_info.get("negative_feedback", False):
        explanations.insert(0, "이전에 부정적 평가를 남기신 게임과 유사한 게임은 제외되었습니다")
    
    # 최종 설명 조합
    if explanations:
        if len(explanations) == 1:
            # 문장이 이미 "입니다"나 "게임"으로 끝나는지 확인
            explanation = explanations[0]
            if explanation.endswith("입니다") or explanation.endswith("게임"):
                return explanation
            elif explanation.endswith("합니다"):
                return explanation
            else:
                return f"{explanation}입니다."
        elif len(explanations) == 2:
            first = explanations[0]
            second = explanations[1]
            # 첫 번째 문장 끝 처리
            if first.endswith("입니다"):
                first = first[:-3]  # "입니다" 제거
            elif first.endswith("합니다"):
                first = first[:-3]  # "합니다" 제거
            # 두 번째 문장 끝 처리
            if second.endswith("입니다"):
                second = second[:-3]  # "입니다" 제거
            elif second.endswith("게임"):
                pass  # 그대로 유지
            return f"{first}이고, {second}입니다."
        else:
            # 첫 번째는 주 이유, 나머지는 부가 설명
            main = explanations[0]
            # main 문장 끝 처리
            if main.endswith("입니다"):
                main = main[:-3]  # "입니다" 제거
            elif main.endswith("합니다"):
                main = main[:-3] + "하며"  # "합니다"를 "하며"로 변경
            
            # 나머지 문장들 처리
            others_list = []
            for exp in explanations[1:]:
                if exp.endswith("입니다"):
                    others_list.append(exp[:-3])  # "입니다" 제거
                elif exp.endswith("게임"):
                    others_list.append(exp)
                else:
                    others_list.append(exp)
            
            others = ", ".join(others_list)
            # main이 이미 "하며"로 끝나면 "이며"를 붙이지 않음
            if main.endswith("하며"):
                return f"{main}, {others}입니다."
            else:
                return f"{main}이며, {others}입니다."
    else:
        return "개인화된 추천 게임입니다."

# ------------------------------
# 추천 메인
# ------------------------------
def recommend_for_user(user_id: int, topn: Optional[int] = None, seed: Optional[int] = None) -> dict:
    alpha = settings.ALPHA; beta = settings.BETA
    gamma = settings.GAMMA; delta = settings.DELTA; kappa = settings.KAPPA
    TOPN = topn or settings.FINAL_TOPN

    # 1) 최근 상호작용 (시간 가중치 포함)
    recent, interaction_types, time_weights = _user_recent_items(user_id, apply_time_weight=True)
    
    # 2) 부정 피드백 수집
    negative_feedback = _user_negative_feedback(user_id)

    # 3) 설문 시드
    seed_profiles = ArtifactLoader.get("user_seed_profile")
    seed_vec = seed_profiles.get(str(user_id))  # list | None

    # 후보 컨테이너(CB row 공간으로 통일)
    cf_raw_cbspace: dict[int, float] = {}
    cb_raw: dict[int, float] = {}
    # 연관 게임 추적: {cb_row: [related_game_ids]}
    cf_related_games: dict[int, list[int]] = {}
    cb_related_games: dict[int, list[int]] = {}

    # -------- CF 후보 (있을 때만) --------
    if recent:
        # CF 매핑이 존재하고 부정 피드백이 아닌 recent만 사용
        recent_cf = [g for g in recent if _game_to_cf_row(g) is not None and g not in negative_feedback]
        if recent_cf:
            # CF 이웃 추적을 위해 각 recent 게임별로 이웃 조회
            cf_item_to_row = ArtifactLoader.get("cf_item_to_row")
            neigh = ArtifactLoader.get("cf_neighbors")
            sims = ArtifactLoader.get("cf_sims")
            
            # 배치 처리로 성능 개선: 모든 recent 게임의 이웃을 한 번에 처리
            cf_rows_to_process = []
            for recent_gid in recent_cf:
                cf_row_src = cf_item_to_row.get(str(recent_gid))
                if cf_row_src is not None:
                    cf_rows_to_process.append((recent_gid, cf_row_src))
            
            # 각 CF row의 이웃을 배치로 가져오기
            for recent_gid, cf_row_src in cf_rows_to_process:
                # sparse matrix의 getrow는 효율적이지만, toarray()는 비용이 큼
                # 필요한 경우에만 dense로 변환
                neigh_row = neigh.getrow(cf_row_src)
                sim_row = sims.getrow(cf_row_src)
                
                # 시간 가중치 적용
                time_weight = time_weights.get(recent_gid, 1.0)
                
                # nonzero()를 사용하여 유효한 이웃만 처리 (더 효율적)
                neigh_nnz = neigh_row.nonzero()[1]  # 열 인덱스
                for col_idx in neigh_nnz:
                    neighbor_cf_row = int(neigh_row[0, col_idx])
                    similarity = float(sim_row[0, col_idx]) * time_weight  # 시간 가중치 적용
                    
                    if neighbor_cf_row < 0:
                        continue
                    
                    cb_row = _cf_row_to_cb_row(neighbor_cf_row)
                    if cb_row is None:
                        continue
                    
                    # 부정 피드백 게임 제외
                    neighbor_gid = _cf_row_to_game(neighbor_cf_row)
                    if neighbor_gid and neighbor_gid in negative_feedback:
                        continue
                    
                    # 점수 누적 (max 방식)
                    prev = cf_raw_cbspace.get(cb_row, float("-inf"))
                    if similarity > prev:
                        cf_raw_cbspace[cb_row] = similarity
                        # 연관 게임 추적 (점수가 더 높을 때만 업데이트, 최대 3개)
                        if cb_row not in cf_related_games:
                            cf_related_games[cb_row] = []
                        if recent_gid not in cf_related_games[cb_row] and len(cf_related_games[cb_row]) < 3:
                            cf_related_games[cb_row].append(recent_gid)

    # -------- CB 후보 --------
    if recent:
        # 최근 선호로 사용자 CB 프로필
        # 부정 피드백 제외
        pos_rows = [ _game_to_cb_row(g) for g in recent if g not in negative_feedback ]
        pos_rows = [ r for r in pos_rows if r is not None ]
        
        # 부정 피드백을 negative_rows로 변환
        neg_rows = [ _game_to_cb_row(g) for g in negative_feedback ]
        neg_rows = [ r for r in neg_rows if r is not None ]
        
        if pos_rows:
            # 부정 피드백 반영 (lam=0.5로 증가하여 부정 피드백 영향력 강화)
            prof = user_profile_vector(pos_rows, negative_rows=neg_rows if neg_rows else None, lam=0.5)
            cb_raw = cb_search(prof, topM=settings.CB_TOPM)  # {cb_row: score}
            
            # 시간 가중치를 CB 점수에 반영
            for cb_row in list(cb_raw.keys()):
                gid = _row_to_game_cb(cb_row)
                # 부정 피드백 게임 제외
                if gid in negative_feedback:
                    del cb_raw[cb_row]
                    continue
                # 시간 가중치 적용 (해당 게임과 유사한 recent 게임들의 가중치 평균)
                avg_time_weight = 1.0
                related_recent = [g for g in recent[:5] if g not in negative_feedback]
                if related_recent:
                    weights = [time_weights.get(g, 1.0) for g in related_recent]
                    avg_time_weight = sum(weights) / len(weights) if weights else 1.0
                cb_raw[cb_row] = cb_raw[cb_row] * avg_time_weight
            
            # CB의 경우 모든 recent 게임이 기여
            for cb_row in cb_raw.keys():
                cb_related_games[cb_row] = [g for g in recent[:5] if g not in negative_feedback]

    if not recent and seed_vec is not None:
        # 콜드: 설문 시드
        from scipy import sparse
        prof = sparse.csr_matrix(np.asarray(seed_vec).reshape(1, -1))
        cb_raw = cb_search(prof, topM=settings.CB_TOPM)

    if not recent and seed_vec is None and not cb_raw:
        # 완전 콜드: 전역 인기 폴백 (장르별 다양성 보장)
        meta = ArtifactLoader.get("item_meta")
        owned = _owned_game_ids(user_id)
        
        # 부정 피드백 제외
        negative_feedback = _user_negative_feedback(user_id)
        
        # 점수 순으로 정렬
        scored_meta = []
        for m in meta:
            gid = int(m["game_id"])
            if gid in owned or gid in negative_feedback:
                continue
            score = m.get("pop_z", 0.0) + 0.5 * m.get("engage_z", 0.0)
            scored_meta.append((score, m))
        
        scored_meta.sort(key=lambda x: -x[0])
        
        # 장르별 다양성 보장
        popular = []
        popular_details = {}
        genre_counts: dict[str, int] = {}
        max_per_genre = 4
        
        for score, m in scored_meta:
            gid = int(m["game_id"])
            
            # 보유 게임 제외
            if gid in owned:
                continue
            
            # 필터링: GameFilterPredicates.java와 동기화된 필터 적용
            if _is_game_filtered(gid, user_id):
                continue
            
            genres = _get_game_genres(gid)
            
            # 다양성 체크 (최소한의 게임이 선택된 후에만 적용)
            if len(popular) >= max_per_genre * 2 and genres:
                genre_full = all(genre_counts.get(genre, 0) >= max_per_genre for genre in genres)
                if genre_full:
                    continue
            
            popular.append(m)
            popular_details[gid] = {
                "cf_score": 0.0,
                "cb_score": 0.0,
                "cf_zscore": 0.0,
                "cb_zscore": 0.0,
                "freshness": freshness(m.get("days_since_release")),
                "popularity": m.get("pop_z", 0.0),
                "engagement": m.get("engage_z", 0.0),
                "final_score": score,
                "days_since_release": m.get("days_since_release"),
                "related_games": [],
                "negative_feedback": False
            }
            
            # 장르 카운트 업데이트
            for genre in genres:
                genre_counts[genre] = genre_counts.get(genre, 0) + 1
            
            if len(popular) >= TOPN:
                break
        
        return {
            "user_id": user_id,
            "sections": [{"title": "지금 인기 급상승", "items": [int(m["game_id"]) for m in popular]}],
            "score_details": popular_details,
            "recent_games": [],  # 콜드 스타트
            "interaction_types": {}  # 콜드 스타트
        }

    # -------- 하이브리드 재랭킹 (CB row 공간) --------
    def zvals(d: dict[int, float]) -> tuple[float, float]:
        """딕셔너리 값들의 평균과 표준편차 계산 (Z-score 정규화용)"""
        if not d:
            return (0.0, 1.0)
        v = np.array(list(d.values()))
        mean_val = float(v.mean())
        std_val = float(v.std()) if v.std() > 0 else 1.0
        return (mean_val, std_val)

    cf_mu, cf_sd = zvals(cf_raw_cbspace)
    cb_mu, cb_sd = zvals(cb_raw)

    union_rows = set(cf_raw_cbspace.keys()) | set(cb_raw.keys())
    scored = []
    score_details = {}  # 게임별 점수 구성 요소 저장
    
    for r in union_rows:
        gid = _row_to_game_cb(r)
        
        # 부정 피드백 게임 강한 패널티 (제외에 가까움)
        negative_penalty = 0.0
        if gid in negative_feedback:
            negative_penalty = -10.0  # 매우 큰 음수로 사실상 제외
        
        cfz = (cf_raw_cbspace.get(r, 0.0) - cf_mu) / cf_sd
        cbz = (cb_raw.get(r, 0.0) - cb_mu) / cb_sd

        m = _meta(r)
        fresh = freshness(m.get("days_since_release"))
        pop = m.get("pop_z", 0.0)
        eng = m.get("engage_z", 0.0)
        dislike_pen = m.get("dislike_overlap", 0.0)  # 있다면 ETL에서 주입

        final = alpha*cfz + (1-alpha)*cbz + beta*fresh + gamma*pop + delta*eng - kappa*dislike_pen + negative_penalty
        scored.append((final, r))
        
        # 점수 구성 요소 저장 (자연어 설명용)
        # 연관 게임 수집 (CF 우선, 없으면 CB)
        related = cf_related_games.get(r, []) or cb_related_games.get(r, [])
        score_details[gid] = {
            "game_id": gid,  # 추천 게임 ID (장르 일치도 확인용)
            "cf_score": cf_raw_cbspace.get(r, 0.0),
            "cb_score": cb_raw.get(r, 0.0),
            "cf_zscore": cfz,
            "cb_zscore": cbz,
            "freshness": fresh,
            "popularity": pop,
            "engagement": eng,
            "player_count_z": m.get("player_count_z", 0),  # 플레이어 수 z-score
            "final_score": final,
            "days_since_release": m.get("days_since_release"),  # 신선도 설명용
            "related_games": related,  # 연관 게임 ID 리스트
            "negative_feedback": gid in negative_feedback  # 부정 피드백 여부
        }

    # 점수 높은 순으로 정렬 (추천도 높은 순)
    scored.sort(key=lambda x: -x[0])

    # 보유 게임 및 부정 피드백 게임 제외하면서 점수 순서 유지
    owned = _owned_game_ids(user_id)
    top_ids = []
    top_details = {}  # 최종 추천 게임의 점수 정보
    
    # 다양성 보장: 장르별로 최대 3개씩만 선택
    genre_counts: dict[str, int] = {}
    max_per_genre = 3
    
    for score, r in scored:
        gid = _row_to_game_cb(r)
        
        # 보유 게임 제외
        if gid in owned:
            continue
        
        # 부정 피드백 게임 제외 (패널티로도 처리했지만 확실히 제외)
        if gid in negative_feedback:
            continue
        
        # 필터링: GameFilterPredicates.java와 동기화된 필터 적용
        if _is_game_filtered(gid, user_id):
            continue
        
        # 최소 품질 기준: CB 점수만 높고 CF 점수가 낮고 인기도/플레이어 수가 낮은 게임 제외
        if gid in score_details:
            detail = score_details[gid]
            cf_zscore = detail.get("cf_zscore", 0.0)
            cb_zscore = detail.get("cb_zscore", 0.0)
            popularity = detail.get("popularity", 0.0)
            player_count_z = detail.get("player_count_z", 0.0)
            
            # CB 점수만 높고 다른 지표가 모두 낮은 경우 제외
            # (CF 점수가 낮고, 인기도와 플레이어 수가 모두 낮으면 추천 품질이 낮음)
            if cb_zscore > 0.5 and cf_zscore <= 0.3 and popularity <= 0.3 and player_count_z <= 0.3:
                continue
        
        # 다양성 보장: 장르별 제한
        genres = _get_game_genres(gid)
        if genres:
            # 이미 해당 장르의 게임이 충분히 선택되었는지 확인
            genre_full = all(genre_counts.get(genre, 0) >= max_per_genre for genre in genres)
            if genre_full and len(top_ids) >= max_per_genre * 3:  # 최소한의 다양성 확보 후에만 적용
                continue
        
        top_ids.append(gid)
        if gid in score_details:
            top_details[gid] = score_details[gid]
        
        # 장르 카운트 업데이트
        for genre in genres:
            genre_counts[genre] = genre_counts.get(genre, 0) + 1
        
        if len(top_ids) >= TOPN:
            break

    return {
        "user_id": user_id, 
        "sections": [{"title": "하이브리드 추천", "items": top_ids}],
        "score_details": top_details,  # 점수 정보 포함
        "recent_games": recent,  # 설명 생성용
        "interaction_types": interaction_types  # 상호작용 유형 정보
    }

# ------------------------------
# 유사 게임 (콘텐츠 기반, 상호작용 불필요)
# ------------------------------
def similar_items(game_id: int, k: int = 20):
    m = ArtifactLoader.get("item_to_row")  # CB 매핑(전체 게임)
    row = m.get(str(game_id))
    if row is None:
        return {"game_id": int(game_id), "items": []}

    X = ArtifactLoader.get("cb_vec")
    prof = X[row]
    cand = cb_search(prof, topM=max(200, k*10))   # {cb_row: score}
    ranked = sorted(cand.items(), key=lambda x: -x[1])

    items_out = []
    meta = ArtifactLoader.get("item_meta")
    for r, _ in ranked:
        if r == row:
            continue
        gid = int(meta[r]["game_id"])
        items_out.append(gid)
        if len(items_out) >= k:
            break
    return {"game_id": int(game_id), "items": items_out}
