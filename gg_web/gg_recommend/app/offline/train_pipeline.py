import os, json, math, joblib
import numpy as np
import pandas as pd
from datetime import datetime, timezone
from dotenv import load_dotenv
from scipy import sparse
from scipy import stats
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.decomposition import TruncatedSVD

load_dotenv()

# ---------- 환경설정 ----------
ART = os.environ.get("ART_DIR")
os.makedirs(ART, exist_ok=True)

DB_HOST = os.environ.get("DB_HOST")
DB_PORT = os.environ.get("DB_PORT")
DB_NAME = os.environ.get("DB_NAME")
DB_USER = os.environ.get("DB_USER")
DB_PASSWORD = os.environ.get("DB_PASSWORD")

SQLALCHEMY_URL = f"postgresql+psycopg://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"

# ---------- 공용 헬퍼 ----------
def zscore(s: pd.Series) -> pd.Series:
    m, sd = s.mean(), s.std(ddof=0)
    if sd == 0 or np.isnan(sd): sd = 1.0
    return (s - m) / sd

def to_days_since(d):
    if pd.isna(d): return None
    dt = pd.to_datetime(d).to_pydatetime().replace(tzinfo=timezone.utc)
    return int((datetime.now(timezone.utc) - dt).days)

def bayesian_review_score(positive, negative, min_votes=10, prior_mean=0.7):
    """
    베이지안 평균으로 리뷰 점수 계산
    표본이 적으면 전체 평균에 가깝게, 많을수록 실제 비율에 가까워짐
    
    Args:
        positive: 긍정 리뷰 수 (rating >= 4)
        negative: 부정 리뷰 수 (rating <= 2)
        min_votes: 신뢰할 수 있는 최소 리뷰 수 (C 값)
        prior_mean: 사전 평균 (전체 게임의 평균 긍정 비율)
    
    Returns:
        0.0 ~ 1.0 사이의 점수
    """
    total = positive + negative
    if total == 0:
        return prior_mean  # 리뷰가 없으면 사전 평균 반환
    
    # 실제 비율
    observed_ratio = positive / total
    
    # 베이지안 평균 = (C * prior_mean + total * observed_ratio) / (C + total)
    # C가 클수록 사전 평균에 더 가까워짐
    bayesian_score = (min_votes * prior_mean + total * observed_ratio) / (min_votes + total)
    
    return bayesian_score

# ---------- DB → DataFrame ----------
from sqlalchemy import create_engine, text
engine = create_engine(SQLALCHEMY_URL, pool_pre_ping=True)

# 1) signals (user-item 신호)
SQL_SIGNALS = """
WITH helpful_signed AS (
  SELECT
      rh.user_id,
      r.game_id,
      SUM(
        CASE
          WHEN r.rating >= 4 THEN 1
          WHEN r.rating <= 2 THEN -1
          ELSE 0
        END
      ) AS h_sum
  FROM review_helpfuls rh
  JOIN reviews r ON r.review_id = rh.review_id
  GROUP BY rh.user_id, r.game_id
),
pairs AS (
  SELECT user_id, game_id FROM like_games
  UNION
  SELECT user_id, game_id FROM owned_games
  UNION
  SELECT user_id, game_id FROM helpful_signed
)
SELECT
    p.user_id,
    p.game_id,
    CASE WHEN lg.user_id IS NOT NULL THEN 1 ELSE 0 END AS liked,
    COALESCE(og.playtime_2weeks,   0) AS play2w,
    COALESCE(og.playtime_forever,  0) AS playforever,
    COALESCE(h.h_sum,              0) AS h_sum
FROM pairs p
LEFT JOIN like_games   lg ON lg.user_id = p.user_id AND lg.game_id = p.game_id
LEFT JOIN owned_games  og ON og.user_id = p.user_id AND og.game_id = p.game_id
LEFT JOIN helpful_signed h ON h.user_id = p.user_id AND h.game_id = p.game_id
;
"""

# 2) items_meta (전역 메타 + 텍스트)
# 속성(장르/태그)과 설명을 분리하여 가중치를 다르게 적용
# reviews 테이블에서 rating을 기반으로 긍정/부정 개수 계산
SQL_ITEMS_META = """
SELECT
    g.game_id,
    g.like_count,
    g.peak_ccu,
    g.average_playtime_2weeks,
    g.average_playtime_forever,
    g.release_date,
    COALESCE(gp.player_count, 0) AS player_count,
    COALESCE(SUM(CASE WHEN r.rating >= 4 THEN 1 ELSE 0 END), 0) AS positive,
    COALESCE(SUM(CASE WHEN r.rating <= 2 THEN 1 ELSE 0 END), 0) AS negative,
    COALESCE( string_agg(DISTINCT a.name, ' ' ORDER BY a.name)
              FILTER (WHERE a.name IS NOT NULL), '' ) AS attributes_text,
    COALESCE(g.game_description, '') AS description_text
FROM games g
LEFT JOIN game_attributes ga ON ga.game_id = g.game_id
LEFT JOIN attributes a       ON a.attribute_id = ga.attribute_id
LEFT JOIN game_players gp    ON gp.game_id = g.game_id
LEFT JOIN reviews r          ON r.game_id = g.game_id
GROUP BY g.game_id, g.like_count, g.peak_ccu,
         g.average_playtime_2weeks, g.average_playtime_forever, g.release_date,
         gp.player_count
;
"""

# 3) 설문 → 사용자 선호 속성
SQL_USER_LIKED_ATTRS = """
WITH ua AS (
  SELECT ua.user_id, lower(trim(a2.content)) AS answer_txt
  FROM user_answers ua
  JOIN answers a2 ON a2.answer_id = ua.answer_id
),
match_attr AS (
  SELECT ua.user_id, ga.attribute_id
  FROM ua
  JOIN attributes at ON lower(at.name) = ua.answer_txt
  JOIN game_attributes ga ON ga.attribute_id = at.attribute_id
  GROUP BY ua.user_id, ga.attribute_id
)
SELECT user_id, array_agg(attribute_id ORDER BY attribute_id) AS liked_attribute_ids
FROM match_attr
GROUP BY user_id
;
"""

# 4) 속성→게임 매핑
SQL_ATTR2GAME = "SELECT attribute_id, game_id FROM game_attributes;"

print("[1/6] Loading data from PostgreSQL...")
signals = pd.read_sql(SQL_SIGNALS, engine)
items_meta = pd.read_sql(SQL_ITEMS_META, engine)
user_liked_attrs = pd.read_sql(SQL_USER_LIKED_ATTRS, engine)
attr2game = pd.read_sql(SQL_ATTR2GAME, engine)

# ---------- r_ui 계산 ----------
print("[2/6] Computing r_ui...")
w_like, w_own, w_2w, w_forever, w_help = 3.0, 1.0, 0.7, 0.3, 2.0
signals = signals.fillna({"liked":0, "play2w":0, "playforever":0, "h_sum":0})

signals["r_ui"] = (
    w_like    * signals["liked"].astype(int)
  + w_own     * (signals["playforever"] > 0).astype(int)
  + w_2w      * np.log1p(signals["play2w"])
  + w_forever * np.log1p(signals["playforever"])
  + w_help    * signals["h_sum"]
)

# 사용자/아이템 인덱스 매핑
users = {u:i for i,u in enumerate(sorted(signals["user_id"].unique()))}
items_cf = {g:i for i,g in enumerate(sorted(signals["game_id"].unique()))}

ui = sparse.coo_matrix(
    (signals["r_ui"].values,
     ([users[u] for u in signals["user_id"].values],
      [items_cf[g] for g in signals["game_id"].values])),
    shape=(len(users), len(items_cf))
).tocsr()

# ---------- CF: item-item KNN (간단 코사인) ----------
print("[3/6] Building CF item-kNN...")
item_norms = np.sqrt(ui.power(2).sum(axis=0)).A1 + 1e-9
ui_norm = ui @ sparse.diags(1.0 / item_norms)

S = ui_norm.T @ ui_norm              # 주의: 대규모면 ANN/부분 계산으로 개선 필요
S_dense = S.toarray()
np.fill_diagonal(S_dense, 0.0)

K = 200
n_items = S_dense.shape[0]
K_eff = min(K, n_items-1)

top_idx = np.argpartition(-S_dense, K_eff, axis=1)[:, :K_eff]
top_val = np.take_along_axis(S_dense, top_idx, axis=1)

# 행/열 인덱스 맞춰주기
rows = np.repeat(np.arange(n_items), K_eff)
cols = np.tile(np.arange(K_eff), n_items)

cf_neighbors = sparse.csr_matrix((top_idx.ravel(), (rows, cols)),
                                 shape=(n_items, K_eff))
cf_sims      = sparse.csr_matrix((top_val.ravel(), (rows, cols)),
                                 shape=(n_items, K_eff))

# ---------- 콘텐츠 임베딩: TF-IDF → SVD (속성 우선) ----------
print("[4/6] Building CB embeddings (TF-IDF -> SVD, attributes prioritized)...")
items_meta = items_meta.fillna({"attributes_text":"", "description_text":""})

# 속성(장르/태그)과 설명을 각각 벡터화
tfidf_attr = TfidfVectorizer(ngram_range=(1,2), min_df=2, max_features=100_000)
tfidf_desc = TfidfVectorizer(ngram_range=(1,2), min_df=3, max_features=100_000)

Xtf_attr = tfidf_attr.fit_transform(items_meta["attributes_text"])
Xtf_desc = tfidf_desc.fit_transform(items_meta["description_text"])

# 속성에 더 높은 가중치 적용 (속성:설명 = 3:1 기본)
# 태그(속성)가 비어 있는 게임은 설명 가중치를 높여 정보 손실 보완
attr_weight = 3.0
desc_weight_base = 1.0

# 먼저 각각 SVD로 차원 축소
svd_attr = TruncatedSVD(n_components=96, random_state=42)  # 속성에 더 많은 차원 할당
svd_desc = TruncatedSVD(n_components=32, random_state=42)   # 설명에 적은 차원 할당

X_attr = svd_attr.fit_transform(Xtf_attr)  # (n_items, 96)
X_desc = svd_desc.fit_transform(Xtf_desc)   # (n_items, 32)

# 게임별 설명 가중치 계산 (속성이 없으면 attr_weight와 동일한 가중치 적용)
has_attributes = items_meta["attributes_text"].str.strip() != ""
desc_weight_vec = np.where(has_attributes, desc_weight_base, attr_weight).astype(np.float32)

# 가중치 적용
X_attr_weighted = X_attr * attr_weight
X_desc_weighted = X_desc * desc_weight_vec[:, None]

# 최종 임베딩 결합 (총 128차원)
X = np.hstack([X_attr_weighted, X_desc_weighted])  # (n_items, 128)

# item 정렬(행 인덱스) 일치
items_all = {g:i for i,g in enumerate(sorted(items_meta["game_id"].unique()))}
items_meta["row"] = items_meta["game_id"].map(items_all)
items_meta = items_meta.dropna(subset=["row"]).sort_values("row").reset_index(drop=True)
# items_meta의 인덱스 순서에 맞춰 X 재정렬
X = X[items_meta.index.values]  # numpy array 인덱싱
X = sparse.csr_matrix(X)  # 최종적으로 sparse matrix로 변환

# ---------- 전역 메타(pop_z, engage_z, days_since_release, player_count_z, review_score_z) ----------
print("[5/6] Computing global meta features...")
for c in ["like_count","peak_ccu","average_playtime_2weeks","average_playtime_forever","player_count","positive","negative"]:
    items_meta[c] = items_meta[c].fillna(0)

# peak_ccu는 역대 최고 동접이라 과거 데이터일 수 있어 현재 인기 계산에서 제외
pop_raw = np.log1p(items_meta["like_count"]) + np.log1p(items_meta["player_count"])
eng_raw = np.log1p(items_meta["average_playtime_2weeks"] + items_meta["average_playtime_forever"])

# 전체 게임의 평균 긍정 비율 계산 (사전 평균)
total_positive = items_meta["positive"].sum()
total_negative = items_meta["negative"].sum()
prior_mean = total_positive / (total_positive + total_negative) if (total_positive + total_negative) > 0 else 0.7

# 베이지안 평균으로 리뷰 점수 계산
items_meta["review_score"] = items_meta.apply(
    lambda row: bayesian_review_score(
        int(row.get("positive", 0)),
        int(row.get("negative", 0)),
        min_votes=10,
        prior_mean=prior_mean
    ),
    axis=1
)

items_meta["pop_z"] = zscore(pop_raw)
items_meta["engage_z"] = zscore(eng_raw)
items_meta["player_count_z"] = zscore(np.log1p(items_meta["player_count"]))
items_meta["review_score_z"] = zscore(items_meta["review_score"])
items_meta["days_since_release"] = items_meta["release_date"].apply(to_days_since)

item_meta = []
for _, r in items_meta.iterrows():
    item_meta.append({
        "game_id": int(r["game_id"]),
        "pop_z": float(r["pop_z"]),
        "engage_z": float(r["engage_z"]),
        "player_count_z": float(r["player_count_z"]),
        "review_score": float(r["review_score"]),  # 베이지안 평균 (0.0~1.0)
        "review_score_z": float(r["review_score_z"]),  # Z-score 정규화
        "positive": int(r["positive"]),  # 설명 생성용
        "negative": int(r["negative"]),  # 설명 생성용
        "days_since_release": None if pd.isna(r["days_since_release"]) else int(r["days_since_release"])
    })

# ---------- 설문 기반 초기 프로필 ----------
print("[6/6] Building user seed profiles from survey...")
# attr→game rows 매핑
attr2game["row"] = attr2game["game_id"].map(items_all)
attr2game = attr2game.dropna(subset=["row"])
attr2game["row"] = attr2game["row"].astype(int)

seed_profiles = {}
if not user_liked_attrs.empty:
    for _, rec in user_liked_attrs.iterrows():
        uid = int(rec["user_id"])
        raw = str(rec["liked_attribute_ids"]).strip("{}")
        if not raw:
            continue
        liked_attrs = [int(x) for x in raw.split(",") if x.strip().isdigit()]
        rows = attr2game[attr2game["attribute_id"].isin(liked_attrs)]["row"].unique().tolist()
        if not rows:
            continue
        vec = X[rows].mean(axis=0)  # 1 x d
        seed_profiles[str(uid)] = vec.A.tolist()[0]

# ---------- 저장 ----------
print("Saving artifacts to:", ART)
# CF
sparse.save_npz(os.path.join(ART, "cf_neighbors.npz"), cf_neighbors)
sparse.save_npz(os.path.join(ART, "cf_sims.npz"), cf_sims)
with open(os.path.join(ART, "cf_item_to_row.json"), "w") as f:
    json.dump({int(g): int(i) for g,i in items_cf.items()}, f)

# CB (가중치가 적용된 최종 임베딩만 저장)
# 참고: tfidf와 svd는 분리되어 있어서 더 이상 단일 모델로 저장하지 않음
# 최종 임베딩 X에는 속성(3배 가중치)과 설명(1배 가중치)이 결합되어 있음
sparse.save_npz(os.path.join(ART, "cb_vectors.npz"), X)
with open(os.path.join(ART, "item_to_row.json"), "w") as f:  # ★ CB 전용(전체 게임)
    json.dump({int(g): int(i) for g,i in items_all.items()}, f)

# 매핑/메타
joblib.dump(item_meta, os.path.join(ART, "item_meta.pkl"))

# 설문 시드
joblib.dump(seed_profiles, os.path.join(ART, "user_seed_profile.pkl"))

print("Done.")
