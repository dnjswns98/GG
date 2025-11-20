import heapq
from typing import Optional, List
from app.services.loader import ArtifactLoader
from app.services.features import freshness

# (선택) 보유 게임 제외를 위해 DB 조회가 필요하면 ranker.py의 _owned_game_ids 재활용
try:
    from app.services.ranker import _owned_game_ids  # 이미 구현해둔 경우
except Exception:
    _owned_game_ids = None  # 없으면 제외 기능 비활성

def popular_items(
    topn: int = 40,
    gamma: float = 1.0,      # pop_z 가중치
    delta: float = 0.5,      # engage_z 가중치
    beta: float = 0.0,       # freshness 가중치(원하면 사용)
    exclude_owned_user_id: Optional[int] = None
) -> List[int]:
    """
    인기 지표만으로 게임 TOP N 반환 (힙 기반 최적화).
    exclude_owned_user_id 가 있으면 해당 유저 보유 게임은 제외.
    """
    meta = ArtifactLoader.get("item_meta")  # CB 행 순서의 메타 리스트
    
    # 보유 게임 제외 (필요한 경우)
    owned = set()
    if exclude_owned_user_id and _owned_game_ids:
        owned = _owned_game_ids(exclude_owned_user_id)
    
    # 힙 기반 Top-N 선택 (O(n log k) vs O(n log n))
    heap = []  # 최소 힙: (-score, game_id) 형태로 저장하여 최대 힙처럼 동작
    
    for m in meta:
        gid = int(m["game_id"])
        if gid in owned:
            continue
        
        pop = float(m.get("pop_z", 0.0))
        eng = float(m.get("engage_z", 0.0))
        dsr = m.get("days_since_release")  # None 가능
        fresh = freshness(dsr)

        # 인기 전용 스코어 (필요시 beta로 신선도 가점)
        s = gamma * pop + delta * eng + beta * fresh
        
        if len(heap) < topn:
            heapq.heappush(heap, (s, gid))
        elif s > heap[0][0]:  # 현재 최소값보다 크면 교체
            heapq.heapreplace(heap, (s, gid))
    
    # 힙에서 점수 높은 순으로 추출 (내림차순)
    result = sorted(heap, key=lambda x: -x[0])
    return [gid for _, gid in result]
