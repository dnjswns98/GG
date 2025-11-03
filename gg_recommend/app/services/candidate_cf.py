import numpy as np
from app.services.loader import ArtifactLoader

def cf_candidates_for_user(user_recent_item_ids: list[int], top_k_each=200) -> dict[int, float]:
    """
    최근 상호작용 아이템들의 이웃을 합집합으로 모아 점수를 누적
    """
    item_to_row = ArtifactLoader.get("cb_map")        # id->row (공유 매핑)
    neigh = ArtifactLoader.get("cf_neighbors")        # csr: itemRow x K (neighbor itemRow)
    sims  = ArtifactLoader.get("cf_sims")             # csr: itemRow x K (similarity)

    scores = {}
    for gid in user_recent_item_ids:
        if str(gid) not in item_to_row:  # 매핑 없으면 스킵
            continue
        r = item_to_row[str(gid)]
        neigh_rows = neigh.getrow(r).toarray().ravel()
        sim_vals   = sims.getrow(r).toarray().ravel()
        for nr, s in zip(neigh_rows, sim_vals):
            if nr < 0: 
                continue
            scores[nr] = scores.get(nr, 0.0) + float(s)
    return scores  # key: itemRow, val: score
