from pydantic import BaseModel
from typing import List, Dict, Any

class Section(BaseModel):
    title: str
    items: List[int]

class RecommendResponse(BaseModel):
    user_id: int
    sections: List[Section]

class SimilarResponse(BaseModel):
    game_id: int
    items: List[int]
