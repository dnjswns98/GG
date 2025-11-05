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
    각 소스에서 최대 limit개씩 조회 후 중복 제거하여 최대 limit개 반환.
    
    Args:
        user_id: 사용자 ID
        limit: 반환할 최대 게임 수 (기본값: 20)
    
    Returns:
        최근 상호작용 게임 ID 리스트 (우선순위순)
    """
    with SessionLocal() as db:
        # 단일 쿼리로 모든 소스에서 데이터 조회 (UNION으로 통합)
        query = text("""
            WITH ranked_items AS (
                SELECT game_id, 1 as priority, created_at
                FROM owned_games
                WHERE user_id = :uid
                
                UNION ALL
                
                SELECT game_id, 2 as priority, created_at
                FROM like_games
                WHERE user_id = :uid
                
                UNION ALL
                
                SELECT game_id, 3 as priority, created_at
                FROM reviews
                WHERE user_id = :uid AND rating >= 4
            )
            SELECT DISTINCT ON (game_id) game_id, priority, created_at
            FROM ranked_items
            ORDER BY game_id, priority ASC, created_at DESC NULLS LAST
            LIMIT :lim
        """)
        
        try:
            result = db.execute(query, {"uid": user_id, "lim": limit})
            return [int(row[0]) for row in result.fetchall()]
        except Exception:
            # created_at 컬럼이 없는 경우 대비: 간단한 방식으로 폴백
            return _user_recent_items_fallback(user_id, limit)

def _user_recent_items_fallback(user_id: int, limit: int = 20) -> list[int]:
    """
    created_at 컬럼이 없는 경우를 위한 폴백 함수
    """
    with SessionLocal() as db:
        owned_query = text("SELECT DISTINCT game_id FROM owned_games WHERE user_id = :uid LIMIT :lim")
        liked_query = text("SELECT DISTINCT game_id FROM like_games WHERE user_id = :uid LIMIT :lim")
        reviewed_query = text("""
            SELECT DISTINCT game_id FROM reviews 
            WHERE user_id = :uid AND rating >= 4 LIMIT :lim
        """)
        
        owned_ids = [int(row[0]) for row in db.execute(owned_query, {"uid": user_id, "lim": limit}).fetchall()]
        liked_ids = [int(row[0]) for row in db.execute(liked_query, {"uid": user_id, "lim": limit}).fetchall()]
        reviewed_ids = [int(row[0]) for row in db.execute(reviewed_query, {"uid": user_id, "lim": limit}).fetchall()]
        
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
# 추천 메인
# ------------------------------
def recommend_for_user(user_id: int, topn: Optional[int] = None, seed: Optional[int] = None) -> dict:
    alpha = settings.ALPHA; beta = settings.BETA
    gamma = settings.GAMMA; delta = settings.DELTA; kappa = settings.KAPPA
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
        return {
            "user_id": user_id,
            "sections": [{"title": "지금 인기 급상승", "items": [int(m["game_id"]) for m in popular]}]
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

    scored.sort(key=lambda x: -x[0])

    # 상위 일부 셔플 (다양성 향상)
    if seed is not None and len(scored) >= 10:
        head = scored[:10]
        random.Random(seed).shuffle(head)
        scored = head + scored[10:]

    # 보유 게임 제외
    owned = _owned_game_ids(user_id)
    top_ids = []
    for _, r in scored:
        gid = _row_to_game_cb(r)
        if gid in owned:
            continue
        top_ids.append(gid)
        if len(top_ids) >= TOPN:
            break

    return {"user_id": user_id, "sections": [{"title": "하이브리드 추천", "items": top_ids}]}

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
