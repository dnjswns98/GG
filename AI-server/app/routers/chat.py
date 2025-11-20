from fastapi import APIRouter, HTTPException, Header
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from app.core.rag_chain import get_rag_chain
from app.core.chat_memory import get_memory_manager
from loguru import logger
import time
import json
import asyncio
from typing import Optional


router = APIRouter()


class ChatRequest(BaseModel):
    user_id: str
    message: str


class ChatResponse(BaseModel):
    user_id: str
    answer: str
    source_games: list

@router.post("/chat")
async def chat(payload: ChatRequest, accept: Optional[str] = Header(None)):
    """통합 채팅 엔드포인트 (SSE 또는 JSON)"""
    start_time = time.time()
    
    # Accept 헤더로 스트리밍 여부 판단
    is_streaming = accept and "text/event-stream" in accept
    
    logger.info(f"[TIMING] /chat REQUEST (stream={is_streaming}) - user_id: {payload.user_id}, query: {payload.message[:50]}")

    try:
        rag_chain = get_rag_chain()
        try:
            user_id_int = int(payload.user_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="user_id must be numeric")
        
        if is_streaming:
            # SSE 스트리밍 응답
            async def event_generator():
                try:
                    async for chunk in rag_chain.recommend_games(
                        query=payload.message,
                        user_id=user_id_int,
                        stream=True
                    ):
                        # SSE 형식: "data: {json}\n\n"
                        yield f"data: {json.dumps(chunk, ensure_ascii=False)}\n\n"
                        await asyncio.sleep(0.01)  # 버퍼링 방지
                    
                    # 종료 신호
                    yield "data: [DONE]\n\n"
                    
                    elapsed = time.time() - start_time
                    logger.info(f"[TIMING] /chat STREAM - COMPLETED in {elapsed:.3f}s")
                    
                except Exception as e:
                    logger.exception(f"[SSE] Error: {e}")
                    yield f"data: {json.dumps({'type': 'error', 'data': {'message': str(e)}}, ensure_ascii=False)}\n\n"
            
            return StreamingResponse(
                event_generator(),
                media_type="text/event-stream",
                headers={
                    "Cache-Control": "no-cache",
                    "Connection": "keep-alive",
                    "X-Accel-Buffering": "no",
                }
            )
        else:
            # 일반 JSON 응답 (하위 호환성)
            result = None
            async for chunk in rag_chain.recommend_games(
                query=payload.message,
                user_id=user_id_int,
                stream=False
            ):
                result = chunk
                break  # 첫 번째(유일한) 결과만 사용
            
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