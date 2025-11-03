# app/services/ranker.py
import random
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
    with SessionLocal() as db:
        result = db.execute(
            text("SELECT game_id FROM owned_games WHERE user_id = :uid"),
            {"uid": user_id}
        )
        return {int(row[0]) for row in result.fetchall()}

# ------------------------------
# 헬퍼: 최근 상호작용(실서비스에선 DB 조회)
# ------------------------------
def _user_recent_items(user_id: int) -> list[int]:
    return []

# ------------------------------
# 헬퍼: 매핑 (CB/CF 분리)
# ------------------------------
def _game_to_cb_row(game_id: int) -> int | None:
    m = ArtifactLoader.get("item_to_row")    # CB: 전체 게임
    v = m.get(str(game_id))
    return int(v) if v is not None else None

def _game_to_cf_row(game_id: int) -> int | None:
    m = ArtifactLoader.get("cf_item_to_row") # CF: 신호 게임만
    v = m.get(str(game_id))
    return int(v) if v is not None else None

def _row_to_game_cb(row_idx: int) -> int:
    # item_meta는 CB 행 순서(전체 게임)로 정렬되어 있음
    meta = ArtifactLoader.get("item_meta")
    return int(meta[row_idx]["game_id"])

# CF row -> game_id -> CB row 브릿지 (캐시)
_cf_row_to_game_cache = None
def _cf_row_to_game(cf_row: int) -> int | None:
    global _cf_row_to_game_cache
    if _cf_row_to_game_cache is None:
        cf_map = ArtifactLoader.get("cf_item_to_row")  # {game_id: cf_row}
        # 역맵 만들기: cf_row -> game_id
        inv = {}
        for gid_str, r in cf_map.items():
            inv[int(r)] = int(gid_str)
        _cf_row_to_game_cache = inv
    return _cf_row_to_game_cache.get(int(cf_row))

def _cf_row_to_cb_row(cf_row: int) -> int | None:
    gid = _cf_row_to_game(cf_row)
    if gid is None:
        return None
    return _game_to_cb_row(gid)

def _meta(row_idx: int) -> dict:
    return ArtifactLoader.get("item_meta")[row_idx]

# ------------------------------
# 추천 메인
# ------------------------------
def recommend_for_user(user_id: int, topn: int | None = None, seed: int | None = None):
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
    def zvals(d: dict[int, float]):
        if not d: return (0.0, 1.0)
        v = np.array(list(d.values()))
        sd = v.std()
        return float(v.mean()), float(sd if sd > 0 else 1.0)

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

    # 상위 일부 셔플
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
