import os, joblib, json
from scipy import sparse
from app.core.config import settings

class ArtifactLoader:
    _art = {}

    @classmethod
    def load(cls):
        base = settings.ART_DIR
        cls._art["tfidf"] = joblib.load(os.path.join(base, "tfidf.pkl"))
        cls._art["svd"]   = joblib.load(os.path.join(base, "svd.pkl"))
        cls._art["cb_vec"]= sparse.load_npz(os.path.join(base, "cb_vectors.npz"))
        cls._art["item_to_row"] = json.load(open(os.path.join(base, "item_to_row.json")))
        cls._art["item_meta"]   = joblib.load(os.path.join(base, "item_meta.pkl"))
        cls._art["cf_item_to_row"] = json.load(open(os.path.join(base, "cf_item_to_row.json")))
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
