from fastapi import APIRouter, HTTPException, Query
from typing import List
from app.services.ranker import recommend_for_user, similar_items, _generate_explanation
from app.models.response import RecommendResponse, SimilarResponse, PopularResponse
from app.services.popular import popular_items
from app.services.game_detail import fetch_game_details

router = APIRouter(tags=["recommend"])

def _paginate(ids: List[int], page: int, size: int):
    total = len(ids)
    start = (page - 1) * size
    end = start + size
    return ids[start:end], total

@router.get("/recommend/{user_id}", response_model=RecommendResponse)
def recommend(
    user_id: int,
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    seed: int | None = None
):
    """
    개인화 추천을 DTO+페이징으로 응답.
    - 내부 ranker는 충분한 후보를 뽑도록 topn을 크게 요청한 뒤, 여기서 페이징 적용.
    - 결과가 인기 폴백이어도 동일한 DTO로 내려줌.
    """
    try:
        # 넉넉히 뽑아와서 페이지 슬라이스 (2x 버퍼)
        want = page * size * 2
        data = recommend_for_user(user_id, topn=want, seed=seed)

        # sections[0].items 형태 -> id 리스트로 정규화
        ids = []
        if isinstance(data, dict) and "sections" in data and data["sections"]:
            ids = list(map(int, data["sections"][0].get("items", [])))
            title = data["sections"][0].get("title", "추천")
        else:
            title = "추천"

        paged_ids, total = _paginate(ids, page, size)
        # fetch_game_details가 입력 순서를 보장하므로 재정렬 불필요
        items = fetch_game_details(paged_ids, user_id=user_id)
        
        # 추천 이유 설명 추가 (순서는 이미 점수 순으로 정렬됨)
        score_details = data.get("score_details", {})
        recent_games = data.get("recent_games", [])
        interaction_types = data.get("interaction_types", {})
        
        for item in items:
            if item.gameId in score_details:
                score_info = score_details[item.gameId]
                related_games = score_info.get("related_games", [])
                item.explanation = _generate_explanation(
                    score_info, 
                    recent_games,
                    related_games,
                    interaction_types
                )
        
        return {
            "title": title,
            "page": page,
            "size": size,
            "total": total,
            "items": items
        }
    except Exception as e:
        raise HTTPException(500, str(e))

@router.get("/similar/{game_id}", response_model=SimilarResponse)
def similar(
    game_id: int,
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100)
):
    """
    유사 게임을 DTO+페이징으로 응답.
    - 내부 similar_items는 k개 id를 반환 → 여기서 페이징.
    """
    try:
        want = page * size * 2
        data = similar_items(game_id, k=want)  # { game_id, items: [...] }
        ids = list(map(int, data.get("items", [])))
        paged_ids, total = _paginate(ids, page, size)
        # similar 엔드포인트는 user_id가 없으므로 None 전달 (비로그인 사용자로 간주, 필터 적용)
        items = fetch_game_details(paged_ids, user_id=None)
        return {
            "title": "유사 게임",
            "page": page,
            "size": size,
            "total": total,
            "items": items
        }
    except Exception as e:
        raise HTTPException(500, str(e))

@router.get("/popular", response_model=PopularResponse)
def popular(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    gamma: float = Query(1.0),   # pop 가중치
    delta: float = Query(0.5),   # engage 가중치
    beta: float = Query(0.0),    # freshness 가중치(원하면 사용)
):
    """
    인기 전용 DTO+페이징 응답.
    - popular_items는 점수순 정렬된 id 리스트 반환
    - 여기서 페이지 슬라이스 후 DTO 조립
    """
    try:
        # 넉넉히 뽑아두기(최대 5000개 정도) → 필요시 환경변수로 조절
        # popular 엔드포인트는 user_id가 없으므로 None 전달 (비로그인 사용자로 간주, 필터 적용)
        all_ids = popular_items(topn=5000, gamma=gamma, delta=delta, beta=beta)
        paged_ids, total = _paginate(all_ids, page, size)
        items = fetch_game_details(paged_ids, user_id=None)
        return {
            "title": "지금 인기 급상승",
            "page": page,
            "size": size,
            "total": total,
            "items": items
        }
    except Exception as e:
        raise HTTPException(500, str(e))
