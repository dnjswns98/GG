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

def cb_search(profile_vec, topM=500):
    X = ArtifactLoader.get("cb_vec")
    # 빠른 ANN을 쓰려면 Annoy/FAISS 인덱스를 로딩해서 사용.
    sim = cosine_similarity(profile_vec, X).ravel()
    idx = np.argpartition(-sim, topM)[:topM]
    return {int(i): float(sim[i]) for i in idx}
