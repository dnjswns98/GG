from pydantic import BaseModel
from typing import List, Optional

class GameDto(BaseModel):
    gameId: int
    gameName: Optional[str] = None
    gameInitialPrice: Optional[int] = None
    gameDiscount: Optional[int] = None
    gameFinalPrice: Optional[int] = None
    rating: Optional[float] = None
    headerImage: Optional[str] = None
    genres: List[str] = []
    explanation: Optional[str] = None  # 추천 이유 설명

class GameListResponse(BaseModel):
    title: str
    page: int
    size: int
    total: int
    items: List[GameDto]
