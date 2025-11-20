import math

def log1p_norm(x, s=1.0):        # 간단 정규화 헬퍼
    return math.log1p(max(0.0, x)) / s

def freshness(days_since_release, half_life=180):
    # 최근일수 가점(지수감쇠)
    if days_since_release is None: return 0.0
    return 2 ** ( - max(0, days_since_release) / half_life )

def zscore(x, mean, std):
    return 0.0 if std == 0 else (x - mean) / std
