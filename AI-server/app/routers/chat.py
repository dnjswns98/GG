from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from app.core.rag_chain import get_rag_chain
from loguru import logger


router = APIRouter()


class ChatRequest(BaseModel):
    user_id: str
    message: str


class ChatResponse(BaseModel):
    user_id: str
    answer: str
    source_games: list

@router.post("/chat", response_model=ChatResponse)
async def chat(payload: ChatRequest):
    """일반 방식 채팅 (JSON 응답)"""
    try:
        rag_chain = get_rag_chain()
        result = await rag_chain.recommend_games(payload.message)

        return ChatResponse(
            user_id=payload.user_id,
            answer=result["answer"],
            source_games=result["source_games"]
        )
    except Exception as e:
        logger.exception("Chat failed")
        raise HTTPException(status_code=500, detail=str(e))