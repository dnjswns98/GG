from fastapi import APIRouter, HTTPException, Query
from typing import Optional
from app.services.player_collector import collect_players

router = APIRouter(tags=["ingester"])


@router.post("/collect/{group}")
async def trigger_collection(
    group: str,
    limit: Optional[int] = Query(None, description="수집할 게임 수 (None이면 전체)"),
):
    """
    수동으로 플레이어 수 수집 트리거
    
    - group: top100, top500, top1000, all
    - limit: 수집할 게임 수 (None이면 해당 그룹 전체)
    """
    if group not in ["top100", "top500", "top1000", "all"]:
        raise HTTPException(status_code=400, detail="Invalid group. Use: top100, top500, top1000, all")

    try:
        # 그룹별 limit 설정
        if limit is None:
            limit_map = {
                "top100": 100,
                "top500": 500,
                "top1000": 1000,
                "all": None,
            }
            limit = limit_map[group]

        result = await collect_players(limit=limit, group=group)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/health")
async def health():
    """헬스 체크"""
    return {"status": "ok", "service": "gg_ingester"}

