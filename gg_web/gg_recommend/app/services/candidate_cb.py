import numpy as np
from scipy import sparse
from sklearn.metrics.pairwise import cosine_similarity
from app.services.loader import ArtifactLoader

def user_profile_vector(positive_rows: list[int], negative_rows: list[int] | None = None, lam: float = 0.3):
    """
    사용자 프로필 벡터 생성 (선호 게임들의 임베딩 평균)
    
    Returns:
        scipy sparse matrix (1 x d) 또는 None
    """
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
    """
    콘텐츠 기반 검색: 프로필 벡터와 유사한 게임 찾기
    
    Args:
        profile_vec: 사용자 프로필 벡터 (sparse matrix 또는 numpy array)
        topM: 반환할 최대 게임 수
    
    Returns:
        {cb_row: similarity_score} 딕셔너리
    """
    X = ArtifactLoader.get("cb_vec")
    n_items = X.shape[0]
    topM_eff = min(topM, n_items - 1)   # 안전 보정

    # profile_vec를 sparse matrix로 변환 (필요시)
    if not isinstance(profile_vec, sparse.spmatrix):
        profile_vec = sparse.csr_matrix(np.asarray(profile_vec))
    
    # 전치 행렬: sparse matrix의 transpose 사용 (.T 대신 .transpose() 사용)
    profile_vec_T = profile_vec.transpose()
    
    # 행렬 곱셈: X (n_items x d) @ profile_vec_T (d x 1) = (n_items x 1)
    sims_result = X @ profile_vec_T
    
    # sparse matrix를 numpy array로 변환
    if isinstance(sims_result, sparse.spmatrix):
        sims = sims_result.toarray().ravel()
    else:
        # numpy array인 경우 그대로 사용
        sims = np.asarray(sims_result).ravel()
    
    top_idx = np.argpartition(-sims, topM_eff)[:topM_eff]
    top_scores = sims[top_idx]
    return dict(zip(top_idx.tolist(), top_scores.tolist()))
