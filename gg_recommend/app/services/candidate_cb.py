import numpy as np
from sklearn.metrics.pairwise import cosine_similarity
from app.services.loader import ArtifactLoader

def user_profile_vector(positive_rows: list[int], negative_rows: list[int] | None = None, lam: float = 0.3):
    X = ArtifactLoader.get("cb_vec")
    if not positive_rows:
        return None
    pos = X[positive_rows].mean(axis=0)
    if negative_rows:
        neg = X[negative_rows].mean(axis=0)
        prof = pos - lam * neg
    else:
        prof = pos
    return prof  # 1 x d sparse vector

def cb_search(profile_vec, topM: int = 200):
    X = ArtifactLoader.get("cb_vec")
    n_items = X.shape[0]

    topM_eff = min(topM, n_items - 1)   # 안전 보정

    sims = (X @ profile_vec.T).toarray().ravel()
    top_idx = np.argpartition(-sims, topM_eff)[:topM_eff]
    top_scores = sims[top_idx]
    return dict(zip(top_idx.tolist(), top_scores.tolist()))
