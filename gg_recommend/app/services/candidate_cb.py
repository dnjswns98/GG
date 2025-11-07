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

def cb_search(profile_vec, topM: int = 200, use_cosine: bool = True):
    """
    콘텐츠 기반 검색: 프로필 벡터와 유사한 게임 찾기
    
    Args:
        profile_vec: 사용자 프로필 벡터 (sparse matrix 또는 numpy array)
        topM: 반환할 최대 게임 수
        use_cosine: 코사인 유사도 사용 여부 (기본값: True)
    
    Returns:
        {cb_row: similarity_score} 딕셔너리
    """
    X = ArtifactLoader.get("cb_vec")
    n_items = X.shape[0]
    topM_eff = min(topM, n_items - 1)   # 안전 보정

    # profile_vec를 sparse matrix로 변환 (필요시)
    if not isinstance(profile_vec, sparse.spmatrix):
        profile_vec = sparse.csr_matrix(np.asarray(profile_vec))
    
    if use_cosine:
        # 코사인 유사도 사용 (벡터 크기 정규화 후 내적)
        # 코사인 유사도 = (A · B) / (||A|| * ||B||)
        # sklearn의 cosine_similarity 함수 사용 (최적화됨)
        
        # profile_vec를 (1, d) 형태로 변환
        if profile_vec.shape[0] != 1:
            profile_vec = profile_vec.reshape(1, -1)
        
        # X와 profile_vec의 코사인 유사도 계산
        # cosine_similarity는 (n_samples_X, n_samples_Y) 형태의 결과 반환
        sims_result = cosine_similarity(X, profile_vec)
        
        # (n_items, 1) -> (n_items,) 형태로 변환
        if isinstance(sims_result, sparse.spmatrix):
            sims_result = sims_result.toarray().ravel()
        else:
            sims_result = np.asarray(sims_result).ravel()
    else:
        # 기존 방식: 내적 유사도 (벡터 크기 영향받음)
        profile_vec_T = profile_vec.transpose()
        sims_result = X @ profile_vec_T
        
        # sparse matrix를 numpy array로 변환
        if isinstance(sims_result, sparse.spmatrix):
            sims_result = sims_result.toarray().ravel()
        else:
            sims_result = np.asarray(sims_result).ravel()
    
    # use_cosine이 True면 이미 array로 변환됨
    if not use_cosine:
        # sparse matrix를 numpy array로 변환
        if isinstance(sims_result, sparse.spmatrix):
            sims = sims_result.toarray().ravel()
        else:
            sims = np.asarray(sims_result).ravel()
    else:
        sims = sims_result
    
    top_idx = np.argpartition(-sims, topM_eff)[:topM_eff]
    top_scores = sims[top_idx]
    return dict(zip(top_idx.tolist(), top_scores.tolist()))
