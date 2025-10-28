from __future__ import annotations

from typing import Any, AsyncGenerator

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from loguru import logger
from pydantic import BaseModel, Field, AnyHttpUrl
from pydantic_settings import BaseSettings
import uvicorn


class Settings(BaseSettings):
    llm_endpoint: AnyHttpUrl = Field(..., env="LLM_ENDPOINT")
    request_timeout_seconds: float = Field(default=30.0)
    llm_model_name: str = Field(default="Qwen3-8B-Q4_K_M.gguf")
    llm_temperature: float = Field(default=0.7)

    class Config:
        # env_file = ".env"
        extra = "ignore"


settings = Settings()

app = FastAPI(title="Chat Relay API", version="1.0.0")

# CORS 설정 - 2번 서버(프론트엔드)에서 접근 가능하도록
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    user_id: str
    message: str


class ChatResponse(BaseModel):
    user_id: str
    response: Any


class HealthResponse(BaseModel):
    status: str


@app.post("/chat")
async def relay_chat(payload: ChatRequest):
    llm_body = {
        "model": settings.llm_model_name,
        "messages": [
            {"role": "user", "content": payload.message}
        ],
        "temperature": settings.llm_temperature,
        "stream": True,
    }

    async def event_generator() -> AsyncGenerator[str, None]:
        async with httpx.AsyncClient(timeout=settings.request_timeout_seconds) as client:
            try:
                async with client.stream("POST", str(settings.llm_endpoint), json=llm_body) as response:
                    response.raise_for_status()
                    async for line in response.aiter_lines():
                        if line.strip():
                            yield f"data: {line}\n\n"
            except httpx.HTTPError as exc:
                logger.exception("LLM server request failed")
                yield f'data: {{"error": "Upstream LLM server error"}}\n\n'

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        }
    )


@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(status="ok")


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000)
