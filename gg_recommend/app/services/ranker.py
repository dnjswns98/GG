# app/services/ranker.py
import random
from typing import Optional
import numpy as np
from app.core.config import settings
from app.services.loader import ArtifactLoader
from app.services.candidate_cf import cf_candidates_for_user
from app.services.candidate_cb import user_profile_vector, cb_search
from app.services.features import freshness
from sqlalchemy import text
from app.db.session import SessionLocal


# ------------------------------
# 사용자 보유 게임 ID 집합 조회 (owned_games 테이블 기준)
# ------------------------------
def _owned_game_ids(user_id: int) -> set[int]:
    """사용자가 보유한 게임 ID 집합 반환"""
    with SessionLocal() as db:
        result = db.execute(
            text("SELECT game_id FROM owned_games WHERE user_id = :uid"),
            {"uid": user_id}
        )
        return {int(row[0]) for row in result.fetchall()}

# ------------------------------
# 헬퍼: 최근 상호작용
# ------------------------------
def _user_recent_items(user_id: int, limit: int = 20) -> tuple[list[int], dict[int, list[str]]]:
    """
    사용자의 최근 상호작용 게임 ID 리스트와 상호작용 유형 반환.
    
    우선순위: owned_games > like_games > reviews (rating >= 4)
    - owned_games: playtime_2weeks DESC, playtime_forever DESC 순으로 정렬
    - 각 소스에서 최대 limit개씩 조회 후 중복 제거하여 최대 limit개 반환.
    
    Args:
        user_id: 사용자 ID
        limit: 반환할 최대 게임 수 (기본값: 20)
    
    Returns:
        (최근 상호작용 게임 ID 리스트, {game_id: [interaction_types]}) 튜플
        interaction_types: 'owned', 'liked', 'reviewed' 중 하나 이상
    """
    with SessionLocal() as db:
        # 1) 보유한 게임 (playtime_2weeks, playtime_forever 순으로 정렬)
        owned_query = text("""
            SELECT game_id,
                   MAX(COALESCE(playtime_2weeks, 0)) as max_pt2w,
                   MAX(COALESCE(playtime_forever, 0)) as max_ptf
            FROM owned_games 
            WHERE user_id = :uid 
            GROUP BY game_id
            ORDER BY max_pt2w DESC, max_ptf DESC, game_id DESC
            LIMIT :lim
        """)
        owned_result = db.execute(owned_query, {"uid": user_id, "lim": limit})
        owned_ids = [int(row[0]) for row in owned_result.fetchall()]
        
        # 2) 좋아요한 게임
        liked_query = text("""
            SELECT DISTINCT game_id 
            FROM like_games 
            WHERE user_id = :uid 
            LIMIT :lim
        """)
        liked_result = db.execute(liked_query, {"uid": user_id, "lim": limit})
        liked_ids = [int(row[0]) for row in liked_result.fetchall()]
        
        # 3) 리뷰에서 rating >= 4인 게임
        reviewed_query = text("""
            SELECT DISTINCT game_id 
            FROM reviews 
            WHERE user_id = :uid AND rating >= 4
            LIMIT :lim
        """)
        reviewed_result = db.execute(reviewed_query, {"uid": user_id, "lim": limit})
        reviewed_ids = [int(row[0]) for row in reviewed_result.fetchall()]
        
        # 4) 중복 제거하면서 순서 유지 및 상호작용 유형 추적
        seen = set()
        recent = []
        interaction_types: dict[int, list[str]] = {}
        
        # owned 게임 추가
        for gid in owned_ids:
            if gid not in seen:
                seen.add(gid)
                recent.append(gid)
                interaction_types[gid] = ["owned"]
                if len(recent) >= limit:
                    break
        
        # liked 게임 추가
        for gid in liked_ids:
            if gid not in seen:
                seen.add(gid)
                recent.append(gid)
                interaction_types[gid] = ["liked"]
                if len(recent) >= limit:
                    break
            elif gid in interaction_types and "liked" not in interaction_types[gid]:
                interaction_types[gid].append("liked")
        
        # reviewed 게임 추가
        for gid in reviewed_ids:
            if gid not in seen:
                seen.add(gid)
                recent.append(gid)
                interaction_types[gid] = ["reviewed"]
                if len(recent) >= limit:
                    break
            elif gid in interaction_types and "reviewed" not in interaction_types[gid]:
                interaction_types[gid].append("reviewed")
        
        return recent, interaction_types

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
# 게임 이름 조회 (캐시)
# ------------------------------
_game_name_cache: dict[int, str] = {}

def _get_game_name(game_id: int) -> str:
    """게임 ID로 게임 이름 조회 (DB 캐시 사용)"""
    if game_id in _game_name_cache:
        return _game_name_cache[game_id]
    
    with SessionLocal() as db:
        result = db.execute(
            text("SELECT game_name FROM games WHERE game_id = :gid"),
            {"gid": game_id}
        )
        row = result.fetchone()
        if row and row[0]:
            name = str(row[0])
            _game_name_cache[game_id] = name
            return name
        return f"게임 #{game_id}"

# ------------------------------
# 게임 장르 조회 (캐시)
# ------------------------------
_game_genres_cache: dict[int, list[str]] = {}

def _get_game_genres(game_id: int) -> list[str]:
    """게임 ID로 장르 리스트 조회 (DB 캐시 사용)"""
    if game_id in _game_genres_cache:
        return _game_genres_cache[game_id]
    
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
            _game_genres_cache[game_id] = genres
            return genres
        _game_genres_cache[game_id] = []
        return []

def _check_genre_overlap(recent_games: list[int], candidate_game_id: int, min_overlap: float = 0.3) -> bool:
    """
    사용자가 좋아한 게임들과 추천 게임 간 장르 일치도 확인
    
    Args:
        recent_games: 사용자가 좋아한/플레이한 게임 ID 리스트
        candidate_game_id: 추천 후보 게임 ID
        min_overlap: 최소 장르 일치도 (0.0~1.0, 기본값 0.3 = 30%)
    
    Returns:
        장르가 일치하면 True, 아니면 False
    """
    if not recent_games:
        return False
    
    # 추천 게임의 장르
    candidate_genres = set(_get_game_genres(candidate_game_id))
    if not candidate_genres:
        return False  # 장르 정보가 없으면 일치하지 않음으로 간주
    
    # 사용자가 좋아한 게임들의 장르 집합
    recent_genres_set = set()
    for gid in recent_games:
        genres = _get_game_genres(gid)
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
    
    # 연관 게임 이름 가져오기 (최대 3개)
    if related_games:
        for gid in related_games[:3]:
            name = _get_game_name(gid)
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
                recent_name = _get_game_name(recent_games[0]) if recent_games else None
                if recent_name:
                    explanations.append(f"당신이 좋아한 '{recent_name}'를 좋아한 사용자들도 이 게임을 좋아하며")
                elif len(related_game_names) == 1:
                    explanations.append(f"'{related_game_names[0]}'를 좋아한 사용자들도 이 게임을 좋아하며")
                else:
                    games_str = ", ".join(related_game_names[:2])
                    explanations.append(f"'{games_str}' 등을 좋아한 사용자들도 이 게임을 좋아하며")
            elif related_game_names:
                if len(related_game_names) == 1:
                    explanations.append(f"'{related_game_names[0]}'를 좋아한 사용자들도 이 게임을 좋아하며")
                else:
                    games_str = ", ".join(related_game_names[:-1]) + f", {related_game_names[-1]}"
                    explanations.append(f"'{games_str}' 등을 좋아한 사용자들도 이 게임을 좋아하며")
            else:
                explanations.append("당신과 비슷한 취향의 사용자들이 좋아하는 게임이며")
            
            # CB 부분: 장르 일치도 확인
            candidate_game_id = score_info.get("game_id")
            has_genre_overlap = False
            if recent_games and len(recent_games) > 0 and candidate_game_id:
                has_genre_overlap = _check_genre_overlap(recent_games, candidate_game_id, min_overlap=0.3)
            
            if has_genre_overlap:
                # 장르가 일치하면 "유사한 콘텐츠" 설명 사용
                if recent_games and len(recent_games) > 0:
                    game_descriptions = []
                    for gid in recent_games[:2]:
                        name = _get_game_name(gid)
                        if name:
                            interaction_text = _get_interaction_text(gid, interaction_types.get(gid, [])) if interaction_types else "플레이하신"
                            game_descriptions.append(f"{interaction_text} '{name}'")
                    
                    if game_descriptions:
                        if len(game_descriptions) == 1:
                            explanations.append(f"{game_descriptions[0]}와 유사한 콘텐츠를 가지고 있습니다")
                        else:
                            explanations.append(f"{game_descriptions[0]}, {game_descriptions[1]} 등과 유사한 콘텐츠를 가지고 있습니다")
                    else:
                        explanations.append("플레이하신 게임과 유사한 콘텐츠를 가지고 있습니다")
                else:
                    explanations.append("플레이하신 게임과 유사한 콘텐츠를 가지고 있습니다")
            else:
                # 장르가 일치하지 않으면 다른 설명 사용
                explanations.append("콘텐츠 특성이 유사합니다")
        else:
            # CB가 더 강한 경우 - 장르 일치도 확인
            candidate_game_id = score_info.get("game_id")
            has_genre_overlap = False
            if recent_games and len(recent_games) > 0 and candidate_game_id:
                has_genre_overlap = _check_genre_overlap(recent_games, candidate_game_id, min_overlap=0.6)
            
            if has_genre_overlap:
                # 장르가 일치하면 "유사한 콘텐츠" 설명 사용
                if recent_games and len(recent_games) > 0:
                    game_descriptions = []
                    for gid in recent_games[:2]:
                        name = _get_game_name(gid)
                        if name:
                            interaction_text = _get_interaction_text(gid, interaction_types.get(gid, [])) if interaction_types else "플레이하신"
                            game_descriptions.append(f"{interaction_text} '{name}'")
                    
                    if game_descriptions:
                        if len(game_descriptions) == 1:
                            explanations.append(f"{game_descriptions[0]}와 유사한 콘텐츠이며")
                        else:
                            explanations.append(f"{game_descriptions[0]}, {game_descriptions[1]} 등과 유사한 콘텐츠이며")
                    else:
                        explanations.append("플레이하신 게임과 유사한 콘텐츠이며")
                else:
                    explanations.append("플레이하신 게임과 유사한 콘텐츠이며")
            else:
                # 장르가 일치하지 않으면 다른 설명 사용
                if recent_games and len(recent_games) > 0:
                    game_descriptions = []
                    for gid in recent_games[:2]:
                        name = _get_game_name(gid)
                        if name:
                            interaction_text = _get_interaction_text(gid, interaction_types.get(gid, [])) if interaction_types else "플레이하신"
                            game_descriptions.append(f"{interaction_text} '{name}'")
                    
                    if game_descriptions:
                        if len(game_descriptions) == 1:
                            explanations.append(f"{game_descriptions[0]}와 비슷한 특징을 가지고 있으며")
                        else:
                            explanations.append(f"{game_descriptions[0]}, {game_descriptions[1]} 등과 비슷한 특징을 가지고 있으며")
                    else:
                        explanations.append("플레이하신 게임과 비슷한 특징을 가지고 있으며")
                else:
                    explanations.append("플레이하신 게임과 비슷한 특징을 가지고 있으며")
            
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
                recent_name = _get_game_name(recent_games[0]) if recent_games else None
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
        # 단, 장르가 어느 정도 일치해야만 "유사한 콘텐츠" 설명 사용
        candidate_game_id = score_info.get("game_id")  # 추천 게임 ID (추가 필요)
        
        # 장르 일치도 확인 (최소 30% 일치 필요)
        has_genre_overlap = False
        if recent_games and len(recent_games) > 0 and candidate_game_id:
            has_genre_overlap = _check_genre_overlap(recent_games, candidate_game_id, min_overlap=0.3)
        
        if has_genre_overlap:
            # 장르가 일치하면 "유사한 콘텐츠" 설명 사용
            if recent_games and len(recent_games) > 0:
                game_descriptions = []
                for gid in recent_games[:2]:
                    name = _get_game_name(gid)
                    if name:
                        interaction_text = _get_interaction_text(gid, interaction_types.get(gid, [])) if interaction_types else "플레이하신"
                        game_descriptions.append(f"{interaction_text} '{name}'")
                
                if game_descriptions:
                    if len(game_descriptions) == 1:
                        explanations.append(f"{game_descriptions[0]}와 유사한 콘텐츠를 가진 게임")
                    else:
                        explanations.append(f"{game_descriptions[0]}, {game_descriptions[1]} 등과 유사한 콘텐츠를 가진 게임")
                else:
                    explanations.append("플레이하신 게임과 유사한 콘텐츠를 가진 게임")
            else:
                explanations.append("플레이하신 게임과 유사한 콘텐츠를 가진 게임")
        else:
            # 장르가 일치하지 않으면 다른 설명 사용
            explanations.append("선호하시는 게임과 비슷한 특징을 가진 게임")
    elif cf_zscore > 0:
        explanations.append("다른 사용자들의 평가와 유사한 게임")
    elif cb_zscore > 0:
        explanations.append("선호하시는 게임과 비슷한 특징을 가진 게임")
    
    # 인기도 확인
    popularity = score_info.get("popularity", 0.0)
    if popularity > 1.0:
        explanations.append("현재 매우 인기 있는 게임")
    elif popularity > 0.5:
        explanations.append("인기 있는 게임")
    
    # 참여도 확인
    engagement = score_info.get("engagement", 0.0)
    if engagement > 1.0:
        explanations.append("많은 사용자들이 즐기고 있는 게임")
    elif engagement > 0.5:
        explanations.append("활발히 플레이되는 게임")
    
    # 신선도 확인
    fresh = score_info.get("freshness", 0.0)
    if fresh > 0.5:
        days = score_info.get("days_since_release", None)
        if days is not None and days < 90:
            explanations.append("최근 출시된 신작")
        elif days is not None and days < 180:
            explanations.append("최근 출시된 게임")
    
    # 최종 설명 조합
    if explanations:
        if len(explanations) == 1:
            return f"{explanations[0]}입니다."
        elif len(explanations) == 2:
            return f"{explanations[0]}이고, {explanations[1]}입니다."
        else:
            # 첫 번째는 주 이유, 나머지는 부가 설명
            main = explanations[0]
            others = ", ".join(explanations[1:])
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

    # 1) 최근 상호작용
    recent, interaction_types = _user_recent_items(user_id)

    # 2) 설문 시드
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
        # CF 매핑이 존재하는 recent만 사용
        recent_cf = [g for g in recent if _game_to_cf_row(g) is not None]
        if recent_cf:
            # CF 이웃 추적을 위해 각 recent 게임별로 이웃 조회
            cf_item_to_row = ArtifactLoader.get("cf_item_to_row")
            neigh = ArtifactLoader.get("cf_neighbors")
            sims = ArtifactLoader.get("cf_sims")
            
            for recent_gid in recent_cf:
                cf_row_src = cf_item_to_row[str(recent_gid)]
                neigh_rows = neigh.getrow(cf_row_src).toarray().ravel()
                sim_vals = sims.getrow(cf_row_src).toarray().ravel()
                
                for neighbor_cf_row, similarity in zip(neigh_rows, sim_vals):
                    if neighbor_cf_row < 0:
                        continue
                    cb_row = _cf_row_to_cb_row(neighbor_cf_row)
                    if cb_row is None:
                        continue
                    
                    # 점수 누적 (max 방식)
                    prev = cf_raw_cbspace.get(cb_row, float("-inf"))
                    new_score = float(similarity)
                    if new_score > prev:
                        cf_raw_cbspace[cb_row] = new_score
                        # 연관 게임 추적 (점수가 더 높을 때만 업데이트, 최대 3개)
                        if cb_row not in cf_related_games:
                            cf_related_games[cb_row] = []
                        if recent_gid not in cf_related_games[cb_row] and len(cf_related_games[cb_row]) < 3:
                            cf_related_games[cb_row].append(recent_gid)

    # -------- CB 후보 --------
    if recent:
        # 최근 선호로 사용자 CB 프로필
        pos_rows = [ _game_to_cb_row(g) for g in recent ]
        pos_rows = [ r for r in pos_rows if r is not None ]
        if pos_rows:
            prof = user_profile_vector(pos_rows, negative_rows=None, lam=0.3)
            cb_raw = cb_search(prof, topM=settings.CB_TOPM)  # {cb_row: score}
            # CB의 경우 모든 recent 게임이 기여
            for cb_row in cb_raw.keys():
                cb_related_games[cb_row] = recent[:5]  # 최대 5개만 저장

    if not recent and seed_vec is not None:
        # 콜드: 설문 시드
        from scipy import sparse
        prof = sparse.csr_matrix(np.asarray(seed_vec).reshape(1, -1))
        cb_raw = cb_search(prof, topM=settings.CB_TOPM)

    if not recent and seed_vec is None and not cb_raw:
        # 완전 콜드: 전역 인기 폴백
        meta = ArtifactLoader.get("item_meta")
        popular = sorted(meta, key=lambda x: (x["pop_z"] + 0.5*x["engage_z"]), reverse=True)[:TOPN]
        popular_details = {}
        for m in popular:
            gid = int(m["game_id"])
            popular_details[gid] = {
                "cf_score": 0.0,
                "cb_score": 0.0,
                "cf_zscore": 0.0,
                "cb_zscore": 0.0,
                "freshness": freshness(m.get("days_since_release")),
                "popularity": m.get("pop_z", 0.0),
                "engagement": m.get("engage_z", 0.0),
                "final_score": 0.0,
                "days_since_release": m.get("days_since_release")
            }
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
        cfz = (cf_raw_cbspace.get(r, 0.0) - cf_mu) / cf_sd
        cbz = (cb_raw.get(r, 0.0) - cb_mu) / cb_sd

        m = _meta(r)
        fresh = freshness(m.get("days_since_release"))
        pop = m.get("pop_z", 0.0)
        eng = m.get("engage_z", 0.0)
        dislike_pen = m.get("dislike_overlap", 0.0)  # 있다면 ETL에서 주입

        final = alpha*cfz + (1-alpha)*cbz + beta*fresh + gamma*pop + delta*eng - kappa*dislike_pen
        scored.append((final, r))
        
        # 점수 구성 요소 저장 (자연어 설명용)
        gid = _row_to_game_cb(r)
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
            "final_score": final,
            "days_since_release": m.get("days_since_release"),  # 신선도 설명용
            "related_games": related  # 연관 게임 ID 리스트
        }

    scored.sort(key=lambda x: -x[0])

    # 상위 일부 셔플 (다양성 향상)
    if seed is not None and len(scored) >= 10:
        head = scored[:10]
        random.Random(seed).shuffle(head)
        scored = head + scored[10:]

    # 보유 게임 제외
    owned = _owned_game_ids(user_id)
    top_ids = []
    top_details = {}  # 최종 추천 게임의 점수 정보
    
    for _, r in scored:
        gid = _row_to_game_cb(r)
        if gid in owned:
            continue
        top_ids.append(gid)
        if gid in score_details:
            top_details[gid] = score_details[gid]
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
