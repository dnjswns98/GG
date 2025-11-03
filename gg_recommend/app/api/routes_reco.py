from fastapi import APIRouter, HTTPException, Query
from app.services.ranker import recommend_for_user, similar_items
from app.models.response import RecommendResponse, SimilarResponse, PopularResponse
from app.services.popular import popular_items

router = APIRouter(tags=["recommend"])

@router.get("/recommend/{user_id}", response_model=RecommendResponse)
def recommend(user_id: int, topn: int | None = None, seed: int | None = None):
    try:
        data = recommend_for_user(user_id, topn=topn, seed=seed)
        return data
    except Exception as e:
        raise HTTPException(500, str(e))

@router.get("/similar/{game_id}", response_model=SimilarResponse)
def similar(game_id: int, k: int = 20):
    try:
        return similar_items(game_id, k=k)
    except Exception as e:
        raise HTTPException(500, str(e))

@router.get("/popular", response_model=PopularResponse)
def popular(
    topn: int = Query(40, ge=1, le=200),
    gamma: float = Query(1.0),   # pop 가중치
    delta: float = Query(0.5),   # engage 가중치
    beta: float = Query(0.0),    # freshness 가중치(원하면 사용)
):
    ids = popular_items(
        topn=topn,
        gamma=gamma,
        delta=delta,
        beta=beta,
    )
    return {"title": "지금 인기 급상승", "items": ids}