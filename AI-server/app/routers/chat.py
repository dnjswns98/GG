from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from app.core.rag_chain import get_rag_chain
from app.core.chat_memory import get_memory_manager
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
        try:
            user_id_int = int(payload.user_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="user_id must be numeric")
        result = await rag_chain.recommend_games(
            query=payload.message,
            user_id=user_id_int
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


@router.delete("/chat/history/{user_id}")
async def clear_chat_history(user_id: str):
    """특정 사용자의 채팅 기록 삭제"""
    try:
        memory_manager = get_memory_manager()
        memory_manager.clear_session(user_id)
        logger.info(f"Cleared chat history for user: {user_id}")
        return {"message": f"Chat history cleared for user {user_id}"}
    except Exception as e:
        logger.exception(f"Failed to clear chat history for user {user_id}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/chat/history/{user_id}")
async def get_chat_history(user_id: str):
    """특정 사용자의 채팅 기록 조회 (디버깅용)"""
    try:
        memory_manager = get_memory_manager()
        messages = memory_manager.get_messages(user_id)
        
        formatted_messages = [
            {
                "type": "human" if msg.__class__.__name__ == "HumanMessage" else "ai",
                "content": msg.content
            }
            for msg in messages
        ]
        
        return {
            "user_id": user_id,
            "message_count": len(formatted_messages),
            "messages": formatted_messages
        }
    except Exception as e:
        logger.exception(f"Failed to get chat history for user {user_id}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/chat/sessions/stats")
async def get_sessions_stats():
    """현재 활성 세션 통계 (디버깅용)"""
    try:
        memory_manager = get_memory_manager()
        return {
            "active_sessions": memory_manager.get_session_count(),
            "max_messages_per_session": memory_manager.max_messages
        }
    except Exception as e:
        logger.exception("Failed to get session stats")
        raise HTTPException(status_code=500, detail=str(e))