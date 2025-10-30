import os, joblib, json
from scipy import sparse
from app.core.config import settings

class ArtifactLoader:
    _art = {}

    @classmethod
    def load(cls):
        base = settings.ART_DIR
        cls._art["tfidf"] = joblib.load(os.path.join(base, "tfidf.pkl"))
        cls._art["svd"]   = joblib.load(os.path.join(base, "svd.pkl"))       # optional
        cls._art["cb_vec"]= sparse.load_npz(os.path.join(base, "cb_vectors.npz"))
        cls._art["cb_map"]= json.load(open(os.path.join(base, "item_to_row.json")))
        cls._art["cf_neighbors"] = sparse.load_npz(os.path.join(base, "cf_neighbors.npz"))  # (item,row_of_neighbors)
        cls._art["cf_sims"]      = sparse.load_npz(os.path.join(base, "cf_sims.npz"))       # sims aligned
        cls._art["item_meta"]    = joblib.load(os.path.join(base, "item_meta.pkl"))         # like_count, peak_ccu...
        cls._art["user_profiles"]= joblib.load(os.path.join(base, "user_profiles.pkl"))     # optional cache
        cls._art["user_dislikes"]= joblib.load(os.path.join(base, "user_dislikes.pkl"))     # tag->weight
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
