import numpy as np
from app.services.loader import ArtifactLoader

def cf_candidates_for_user(user_recent_item_ids: list[int], top_k_each: int = 200) -> dict[int, float]:
    """
    최근 상호작용 아이템들의 CF 이웃을 합집합으로 모아 점수를 누적
    
    Args:
        user_recent_item_ids: 사용자의 최근 상호작용 게임 ID 리스트
        top_k_each: 각 아이템당 가져올 이웃 수 (사용되지 않음, CF 모델에서 이미 K=200으로 고정)
    
    Returns:
        {cf_row: accumulated_score} 딕셔너리
    """
    # CF 매핑: game_id -> CF row index
    cf_item_to_row = ArtifactLoader.get("cf_item_to_row")
    neigh = ArtifactLoader.get("cf_neighbors")  # csr: (n_items_cf, K) - 이웃 인덱스
    sims = ArtifactLoader.get("cf_sims")        # csr: (n_items_cf, K) - 유사도

    scores: dict[int, float] = {}
    for gid in user_recent_item_ids:
        # CF 매핑 확인
        gid_str = str(gid)
        if gid_str not in cf_item_to_row:
            continue
        
        cf_row = cf_item_to_row[gid_str]
        # 해당 아이템의 Top-K 이웃과 유사도 조회
        neigh_rows = neigh.getrow(cf_row).toarray().ravel()
        sim_vals = sims.getrow(cf_row).toarray().ravel()
        
        # 이웃들의 점수 누적
        for neighbor_row, similarity in zip(neigh_rows, sim_vals):
            if neighbor_row < 0:  # 유효하지 않은 인덱스 스킵
                continue
            scores[neighbor_row] = scores.get(neighbor_row, 0.0) + float(similarity)
    
    return scores  # key: CF row index, val: accumulated similarity score
