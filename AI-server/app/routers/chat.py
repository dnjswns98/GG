from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from app.core.rag_chain import get_rag_chain
from loguru import logger
import time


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
    start_time = time.time()
    logger.info(f"[TIMING] /chat REQUEST - user_id: {payload.user_id}, query: {payload.message[:50]}")

    try:
        rag_chain = get_rag_chain()
        result = await rag_chain.recommend_games(
            query=payload.message,
            user_id=payload.user_id
        )

        elapsed = time.time() - start_time
        logger.info(f"[TIMING] /chat RESPONSE - COMPLETED in {elapsed:.3f}s")

        return ChatResponse(
            user_id=payload.user_id,
            answer=result["answer"],
            source_games=result["source_games"]
        )
    except Exception as e:
        elapsed = time.time() - start_time
        logger.exception(f"[TIMING] /chat RESPONSE - FAILED after {elapsed:.3f}s")
        raise HTTPException(status_code=500, detail=str(e))