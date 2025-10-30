from fastapi import APIRouter, HTTPException
from app.services.ranker import recommend_for_user, similar_items
from app.models.response import RecommendResponse, SimilarResponse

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
