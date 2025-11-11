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
def _user_recent_items(user_id: int, limit: int = 20) -> list[int]:
    """
    사용자의 최근 상호작용 게임 ID 리스트 반환.
    
    우선순위: owned_games > like_games > reviews (rating >= 4)
    - owned_games: playtime_2weeks DESC, playtime_forever DESC 순으로 정렬
    - 각 소스에서 최대 limit개씩 조회 후 중복 제거하여 최대 limit개 반환.
    
    Args:
        user_id: 사용자 ID
        limit: 반환할 최대 게임 수 (기본값: 20)
    
    Returns:
        최근 상호작용 게임 ID 리스트 (우선순위순)
    """
    with SessionLocal() as db:
        # 1) 보유한 게임 (playtime_2weeks, playtime_forever 순으로 정렬)
        # 각 game_id별 최대 playtime을 구하고 그것으로 정렬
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
        
        # 4) 중복 제거하면서 순서 유지 (owned > liked > reviewed 우선순위)
        seen = set()
        recent = []
        for gid in owned_ids + liked_ids + reviewed_ids:
            if gid not in seen:
                seen.add(gid)
                recent.append(gid)
                if len(recent) >= limit:
                    break
        
        return recent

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
# 자연어 설명 생성
# ------------------------------
def _generate_explanation(score_info: dict, recent_games: list[int] = None) -> str:
    """
    점수 구성 요소를 분석하여 자연어 설명 생성
    
    Args:
        score_info: 점수 정보 딕셔너리
        recent_games: 사용자의 최근 상호작용 게임 리스트 (선택적)
    
    Returns:
        자연어 설명 문자열
    """
    if not score_info:
        return "인기 게임으로 추천되었습니다."
    
    explanations = []
    
    # CF 점수 기여도 확인 (가장 강한 신호 우선)
    cf_zscore = score_info.get("cf_zscore", 0.0)
    cb_zscore = score_info.get("cb_zscore", 0.0)
    
    # CF와 CB 중 더 강한 신호를 우선적으로 설명
    if cf_zscore > 0.5 and cb_zscore > 0.5:
        if cf_zscore > cb_zscore:
            explanations.append("비슷한 취향의 사용자들이 좋아하는 게임이며")
            explanations.append("플레이하신 게임과 유사한 콘텐츠를 가지고 있습니다")
        else:
            explanations.append("플레이하신 게임과 유사한 콘텐츠이며")
            explanations.append("비슷한 취향의 사용자들도 좋아하는 게임입니다")
    elif cf_zscore > 0.5:
        explanations.append("비슷한 취향의 사용자들이 좋아하는 게임")
    elif cb_zscore > 0.5:
        explanations.append("플레이하신 게임과 유사한 콘텐츠를 가진 게임")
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
    
    # 리뷰 점수 확인 (베이지안 평균)
    review_score = score_info.get("review_score", 0.0)
    positive = score_info.get("positive", 0)
    negative = score_info.get("negative", 0)
    total_reviews = positive + negative
    
    if total_reviews > 0:
        if review_score >= 0.95:
            explanations.append("압도적으로 긍정적인 평가를 받은 게임")
        elif review_score >= 0.80:
            explanations.append("매우 긍정적인 평가를 받은 게임")
        elif review_score >= 0.70:
            explanations.append("대체로 긍정적인 평가를 받은 게임")
        elif review_score < 0.40:
            explanations.append("부정적인 평가가 많은 게임")
        elif review_score < 0.50:
            explanations.append("복합적인 평가를 받은 게임")
    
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
    zeta = settings.ZETA  # review_score_z 가중치
    TOPN = topn or settings.FINAL_TOPN

    # 1) 최근 상호작용
    recent = _user_recent_items(user_id)

    # 2) 설문 시드
    seed_profiles = ArtifactLoader.get("user_seed_profile")
    seed_vec = seed_profiles.get(str(user_id))  # list | None

    # 후보 컨테이너(CB row 공간으로 통일)
    cf_raw_cbspace: dict[int, float] = {}
    cb_raw: dict[int, float] = {}

    # -------- CF 후보 (있을 때만) --------
    if recent:
        # CF 매핑이 존재하는 recent만 사용
        recent_cf = [g for g in recent if _game_to_cf_row(g) is not None]
        if recent_cf:
            # 주의: cf_candidates_for_user가 반환하는 키는 보통 "CF row"
            cf_raw = cf_candidates_for_user(recent_cf, top_k_each=settings.CF_K)  # {cf_row: score}
            # CF row -> CB row로 브릿지 변환
            for cf_row, score in cf_raw.items():
                cb_row = _cf_row_to_cb_row(cf_row)
                if cb_row is None:
                    continue
                # 같은 CB row가 여러 CF에서 올 수 있으므로 max로 합침
                prev = cf_raw_cbspace.get(cb_row, float("-inf"))
                cf_raw_cbspace[cb_row] = score if score > prev else prev

    # -------- CB 후보 --------
    if recent:
        # 최근 선호로 사용자 CB 프로필
        pos_rows = [ _game_to_cb_row(g) for g in recent ]
        pos_rows = [ r for r in pos_rows if r is not None ]
        if pos_rows:
            prof = user_profile_vector(pos_rows, negative_rows=None, lam=0.3)
            cb_raw = cb_search(prof, topM=settings.CB_TOPM)  # {cb_row: score}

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
                "review_score": m.get("review_score", 0.0),
                "review_score_z": m.get("review_score_z", 0.0),
                "positive": m.get("positive", 0),
                "negative": m.get("negative", 0),
                "final_score": 0.0,
                "days_since_release": m.get("days_since_release")
            }
        return {
            "user_id": user_id,
            "sections": [{"title": "지금 인기 급상승", "items": [int(m["game_id"]) for m in popular]}],
            "score_details": popular_details,
            "recent_games": []  # 콜드 스타트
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
        review_score_z = m.get("review_score_z", 0.0)  # 베이지안 평균 z-score
        dislike_pen = m.get("dislike_overlap", 0.0)  # 있다면 ETL에서 주입

        final = alpha*cfz + (1-alpha)*cbz + beta*fresh + gamma*pop + delta*eng + zeta*review_score_z - kappa*dislike_pen
        scored.append((final, r))
        
        # 점수 구성 요소 저장 (자연어 설명용)
        gid = _row_to_game_cb(r)
        score_details[gid] = {
            "cf_score": cf_raw_cbspace.get(r, 0.0),
            "cb_score": cb_raw.get(r, 0.0),
            "cf_zscore": cfz,
            "cb_zscore": cbz,
            "freshness": fresh,
            "popularity": pop,
            "engagement": eng,
            "review_score": m.get("review_score", 0.0),  # 베이지안 평균 (0.0~1.0)
            "review_score_z": review_score_z,
            "positive": m.get("positive", 0),  # 설명 생성용
            "negative": m.get("negative", 0),  # 설명 생성용
            "final_score": final,
            "days_since_release": m.get("days_since_release")  # 신선도 설명용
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
        "recent_games": recent  # 설명 생성용
    }

# ------------------------------
# 헬퍼: 게임의 장르 ID 집합 조회 (장르만)
# ------------------------------
def _game_genre_ids(game_id: int) -> set[int]:
    """게임의 장르(genre) ID 집합 반환 (태그 제외)"""
    with SessionLocal() as db:
        result = db.execute(
            text("""
                SELECT DISTINCT ga.attribute_id 
                FROM game_attributes ga
                JOIN attributes a ON a.attribute_id = ga.attribute_id
                WHERE ga.game_id = :gid
                  AND LOWER(a.type) = 'genre'
            """),
            {"gid": game_id}
        )
        return {int(row[0]) for row in result.fetchall()}

def _game_tag_ids(game_id: int) -> set[int]:
    """게임의 태그(tag) ID 집합 반환 (장르 제외)"""
    with SessionLocal() as db:
        result = db.execute(
            text("""
                SELECT DISTINCT ga.attribute_id 
                FROM game_attributes ga
                JOIN attributes a ON a.attribute_id = ga.attribute_id
                WHERE ga.game_id = :gid
                  AND LOWER(a.type) != 'genre'
            """),
            {"gid": game_id}
        )
        return {int(row[0]) for row in result.fetchall()}

def _batch_game_genre_ids(game_ids: list[int]) -> dict[int, set[int]]:
    """여러 게임의 장르 ID 집합을 한 번에 조회 (성능 최적화, 장르만)"""
    if not game_ids:
        return {}
    
    with SessionLocal() as db:
        result = db.execute(
            text("""
                SELECT ga.game_id, ga.attribute_id 
                FROM game_attributes ga
                JOIN attributes a ON a.attribute_id = ga.attribute_id
                WHERE ga.game_id = ANY(:ids)
                  AND LOWER(a.type) = 'genre'
            """),
            {"ids": game_ids}
        )
        genres_dict: dict[int, set[int]] = {}
        for row in result.fetchall():
            gid = int(row[0])
            genre_id = int(row[1])
            if gid not in genres_dict:
                genres_dict[gid] = set()
            genres_dict[gid].add(genre_id)
        
        return genres_dict

def _batch_game_tag_ids(game_ids: list[int]) -> dict[int, set[int]]:
    """여러 게임의 태그 ID 집합을 한 번에 조회 (성능 최적화, 태그만)"""
    if not game_ids:
        return {}
    
    with SessionLocal() as db:
        result = db.execute(
            text("""
                SELECT ga.game_id, ga.attribute_id 
                FROM game_attributes ga
                JOIN attributes a ON a.attribute_id = ga.attribute_id
                WHERE ga.game_id = ANY(:ids)
                  AND LOWER(a.type) != 'genre'
            """),
            {"ids": game_ids}
        )
        tags_dict: dict[int, set[int]] = {}
        for row in result.fetchall():
            gid = int(row[0])
            tag_id = int(row[1])
            if gid not in tags_dict:
                tags_dict[gid] = set()
            tags_dict[gid].add(tag_id)
        
        return tags_dict

# ------------------------------
# 헬퍼: 두 게임의 장르/태그 겹침 정도 계산
# ------------------------------
def _genre_overlap(genres1: set[int], genres2: set[int]) -> tuple[float, bool]:
    """두 게임의 장르 겹침 정도 계산"""
    if not genres1 or not genres2:
        return (0.0, False)
    
    intersection = genres1 & genres2
    if not intersection:
        return (0.0, False)
    
    union = genres1 | genres2
    overlap_ratio = len(intersection) / len(union) if union else 0.0
    
    return (overlap_ratio, True)

def _tag_overlap(tags1: set[int], tags2: set[int]) -> tuple[float, bool]:
    """두 게임의 태그 겹침 정도 계산"""
    if not tags1 or not tags2:
        return (0.0, False)
    
    intersection = tags1 & tags2
    if not intersection:
        return (0.0, False)
    
    union = tags1 | tags2
    overlap_ratio = len(intersection) / len(union) if union else 0.0
    
    return (overlap_ratio, True)

# ------------------------------
# 유사 게임 (콘텐츠 기반, 상호작용 불필요)
# ------------------------------
def similar_items(game_id: int, k: int = 20):
    m = ArtifactLoader.get("item_to_row")  # CB 매핑(전체 게임)
    row = m.get(str(game_id))
    if row is None:
        return {"game_id": int(game_id), "items": []}

    # 기준 게임의 장르와 태그 조회
    base_genres = _game_genre_ids(game_id)
    base_tags = _game_tag_ids(game_id)
    
    X = ArtifactLoader.get("cb_vec")
    prof = X[row]
    cand = cb_search(prof, topM=max(200, k*10))   # {cb_row: score}

    # 속성 겹침을 고려한 점수 계산
    meta = ArtifactLoader.get("item_meta")
    
    # 후보 게임들의 ID 수집 (배치 조회용)
    candidate_gids = []
    for r, _ in cand.items():
        if r == row:
            continue
        gid = int(meta[r]["game_id"])
        candidate_gids.append(gid)
    
    # 배치로 장르/태그 정보 조회 (성능 최적화)
    batch_genres = _batch_game_genre_ids(candidate_gids)
    batch_tags = _batch_game_tag_ids(candidate_gids)
    
    scored_with_overlap = []
    for r, cb_score in cand.items():
        if r == row:
            continue
        gid = int(meta[r]["game_id"])
        
        # 장르와 태그 겹침 확인
        candidate_genres = batch_genres.get(gid, set())
        candidate_tags = batch_tags.get(gid, set())
        
        # 장르가 하나도 겹치지 않으면 제외 (장르 우선 필터링)
        if base_genres:
            if not candidate_genres:
                continue
            genre_intersection = base_genres & candidate_genres
            if not genre_intersection:
                # 장르가 전혀 겹치지 않으면 제외
                continue
            genre_overlap_count = len(genre_intersection)
            genre_overlap_ratio, _ = _genre_overlap(base_genres, candidate_genres)
        else:
            genre_overlap_count = 0
            genre_overlap_ratio = 0.0
        
        # 태그 겹침 확인 (부가적)
        if base_tags:
            tag_intersection = base_tags & candidate_tags
            tag_overlap_count = len(tag_intersection)
            tag_overlap_ratio, _ = _tag_overlap(base_tags, candidate_tags)
        else:
            tag_overlap_count = 0
            tag_overlap_ratio = 0.0
        
        # 겹치는 개수를 우선적으로 반영한 보너스 계산
        # 장르 겹침 개수가 더 중요하므로 가중치를 다르게 적용
        # 겹치는 개수가 많을수록 더 높은 보너스 (제곱근 사용으로 증가율 조절)
        genre_count_bonus = 1.0 + (genre_overlap_count ** 0.7) * 0.3  # 장르 개수: 1개=1.3, 2개=1.48, 3개=1.64, ...
        tag_count_bonus = 1.0 + (tag_overlap_count ** 0.5) * 0.1        # 태그 개수: 1개=1.1, 2개=1.24, 3개=1.37, ...
        
        # 겹침 비율도 추가 보너스로 반영 (개수 보너스에 추가)
        genre_ratio_bonus = 1.0 + genre_overlap_ratio * 0.5  # 장르 비율: 최대 1.5
        tag_ratio_bonus = 1.0 + tag_overlap_ratio * 0.2      # 태그 비율: 최대 1.2
        
        overlap_bonus = genre_count_bonus * tag_count_bonus * genre_ratio_bonus * tag_ratio_bonus
        
        final_score = cb_score * overlap_bonus
        
        # 정렬을 위한 값 계산 (겹치는 개수 우선)
        total_overlap_count = genre_overlap_count * 10 + tag_overlap_count  # 장르를 10배 가중치
        total_overlap_ratio = genre_overlap_ratio + tag_overlap_ratio * 0.3  # 태그는 30% 가중치
        
        scored_with_overlap.append((final_score, gid, total_overlap_count, genre_overlap_count, genre_overlap_ratio))
    
    # 최종 점수로 정렬 (겹치는 개수가 많은 게 우선)
    # 정렬 우선순위: 점수 > 전체 겹침 개수 > 장르 겹침 개수 > 장르 겹침 비율
    scored_with_overlap.sort(key=lambda x: (-x[0], -x[2], -x[3], -x[4]))

    items_out = []
    for _, gid, _, _, _ in scored_with_overlap:
        items_out.append(gid)
        if len(items_out) >= k:
            break
    
    return {"game_id": int(game_id), "items": items_out}
