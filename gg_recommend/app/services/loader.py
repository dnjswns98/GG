import os, joblib, json
from scipy import sparse
from app.core.config import settings

class ArtifactLoader:
    _art = {}

    @classmethod
    def load(cls):
        base = settings.ART_DIR
        # 참고: tfidf와 svd는 더 이상 사용하지 않음 (속성과 설명을 분리하여 처리)
        # 파일이 있을 경우에만 로드 (하위 호환성)
        tfidf_path = os.path.join(base, "tfidf.pkl")
        svd_path = os.path.join(base, "svd.pkl")
        if os.path.exists(tfidf_path):
            cls._art["tfidf"] = joblib.load(tfidf_path)
        if os.path.exists(svd_path):
            cls._art["svd"] = joblib.load(svd_path)
        
        cls._art["cb_vec"]= sparse.load_npz(os.path.join(base, "cb_vectors.npz"))
        
        # JSON 파일을 컨텍스트 매니저로 안전하게 로드
        with open(os.path.join(base, "item_to_row.json"), "r", encoding="utf-8") as f:
            cls._art["item_to_row"] = json.load(f)
        
        cls._art["item_meta"]   = joblib.load(os.path.join(base, "item_meta.pkl"))
        
        with open(os.path.join(base, "cf_item_to_row.json"), "r", encoding="utf-8") as f:
            cls._art["cf_item_to_row"] = json.load(f)
        
        cls._art["cf_neighbors"] = sparse.load_npz(os.path.join(base, "cf_neighbors.npz"))
        cls._art["cf_sims"]      = sparse.load_npz(os.path.join(base, "cf_sims.npz"))

        # (추가) 설문 기반 초기 프로필
        seed_path = os.path.join(base, "user_seed_profile.pkl")
        cls._art["user_seed_profile"] = joblib.load(seed_path) if os.path.exists(seed_path) else {}

        return cls._art

    @classmethod
    def get(cls, key):
        if not cls._art:
            cls.load()
        return cls._art[key]

    @classmethod
    def reload_all(cls):
        cls._art.clear()
        cls.load()
