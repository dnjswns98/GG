import random
import numpy as np
from app.core.config import settings
from app.services.loader import ArtifactLoader
from app.services.candidate_cf import cf_candidates_for_user
from app.services.candidate_cb import user_profile_vector, cb_search
from app.services.features import freshness, zscore

def _user_recent_items(user_id: int) -> list[int]:
    """
    실제 서비스에서는 DB에서 최근 좋아요/리뷰/플레이 기록 TopN을 조회.
    여기서는 아티팩트 캐시에 있다고 가정하거나, DB 쿼리로 교체.
    """
    profiles = ArtifactLoader.get("user_profiles")
    return profiles.get("recent_items", {}).get(str(user_id), [])  # 예시

def _user_dislikes(user_id: int) -> list[int]:
    return ArtifactLoader.get("user_dislikes").get(str(user_id), [])

def _meta(row_idx: int):
    meta = ArtifactLoader.get("item_meta")
    return meta[row_idx]  # dict: {game_id, like_count, peak_ccu, avg_playtime_2w, avg_playtime_forever, days_since_release, ...}

def _row_to_game(row_idx: int) -> int:
    # 역맵: row->id
    inv = ArtifactLoader.get("item_meta")  # 구조에 따라 조정
    return inv[row_idx]["game_id"]

def similar_items(game_id: int, k: int = 20):
    # 간단히 CB 임베딩에서 nearest 검색 (CF 이웃을 사용해도 OK)
    m = ArtifactLoader.get("cb_map")
    if str(game_id) not in m:
        return {"game_id": game_id, "items": []}
    row = m[str(game_id)]
    prof = ArtifactLoader.get("cb_vec")[row]
    cand = cb_search(prof, topM=max(200, k*10))
    ids = sorted(cand.items(), key=lambda x: -x[1])
    # 자기 자신 제거
    out = [ _row_to_game(i) for i,_ in ids if i != row ][:k]
    return {"game_id": game_id, "items": out}

def recommend_for_user(user_id: int, topn: int | None = None, seed: int | None = None):
    alpha = settings.ALPHA; beta = settings.BETA
    gamma = settings.GAMMA; delta = settings.DELTA; kappa = settings.KAPPA
    TOPN = topn or settings.FINAL_TOPN

    recent = _user_recent_items(user_id)
    if not recent:
        # 콜드스타트: 전역 인기/신작 조합
        meta = ArtifactLoader.get("item_meta")
        popular = sorted(meta, key=lambda x: x["like_count"] + x["peak_ccu"], reverse=True)[:TOPN]
        return {
            "user_id": user_id,
            "sections": [
                {"title": "지금 인기 급상승", "items": [m["game_id"] for m in popular]}
            ]
        }

    # 1) CF 후보
    cf_raw = cf_candidates_for_user(recent, top_k_each=settings.CF_K)

    # 2) CB 후보
    m = ArtifactLoader.get("cb_map")
    pos_rows = [ m[str(g)] for g in recent if str(g) in m ]
    neg_rows = _user_dislikes(user_id)
    prof = user_profile_vector(pos_rows, neg_rows, lam=0.3)
    cb_raw = cb_search(prof, topM=settings.CB_TOPM)

    # 3) 하이브리드 재랭킹
    # 스케일 정렬을 위해 간단 정규화(z-score 파라미터는 사전 계산값을 쓰면 더 좋음)
    cf_vals = np.array(list(cf_raw.values()) or [0.0]); cf_mu, cf_sd = cf_vals.mean(), cf_vals.std() or 1.0
    cb_vals = np.array(list(cb_raw.values()) or [0.0]); cb_mu, cb_sd = cb_vals.mean(), cb_vals.std() or 1.0

    union_rows = set(cf_raw.keys()) | set(cb_raw.keys())
    scores = []
    for r in union_rows:
        cf = (cf_raw.get(r, 0.0) - cf_mu) / cf_sd
        cb = (cb_raw.get(r, 0.0) - cb_mu) / cb_sd

        meta = _meta(r)
        pop = meta.get("pop_z", 0.0)      # like_count/peak_ccu 가공값 (사전 계산 권장)
        eng = meta.get("engage_z", 0.0)   # avg_playtime 가공값
        fresh = freshness(meta.get("days_since_release"))

        # 디슬라이크 패널티(간단 예시: 교집합 태그 수 * weight)
        dpen = meta.get("dislike_overlap", 0.0)

        final = alpha*cf + (1-alpha)*cb + beta*fresh + gamma*pop + delta*eng - kappa*dpen
        scores.append( (final, r) )

    scores.sort(key=lambda x: -x[0])
    # 4) 시드 셔플(탐험성)
    if seed is not None:
        random.Random(seed).shuffle(scores[:10])  # 상위 일부만 살짝 섞기

    top_rows = [r for _,r in scores[:TOPN]]
    top_ids  = [ _row_to_game(r) for r in top_rows ]

    return {
        "user_id": user_id,
        "sections": [
            {"title": "하이브리드 추천", "items": top_ids}
        ]
    }
