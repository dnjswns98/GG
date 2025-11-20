from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from prometheus_fastapi_instrumentator import Instrumentator
from app.core.database import connect_to_mongodb, close_mongodb_connection
from app.core.postgres import postgres_db
from app.routers import chat
from loguru import logger
import uvicorn

# 커스텀 메트릭 임포트 (메트릭 등록을 위해)
from app.core import metrics


@asynccontextmanager
async def lifespan(app: FastAPI):
    """애플리케이션 시작/종료 시 실행"""
    # 시작 시
    logger.info("Starting Game Recommendation AI Server...")
    await connect_to_mongodb()
    await postgres_db.connect()  # PostgreSQL 연결 추가
    yield
    # 종료 시
    logger.info("Shutting down...")
    await close_mongodb_connection()
    await postgres_db.close()


app = FastAPI(
    title="Game Recommendation AI Server",
    version="2.0.0",
    lifespan=lifespan
)

# CORS 설정
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://goodgamefinder.xyz", "https://localhost:8443",  "http://localhost:8443",  "https://3.38.180.144:8443",],
    allow_credentials=True,
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)

# Prometheus Instrumentator 추가
instrumentator = Instrumentator(
    should_group_status_codes=False,
    should_ignore_untemplated=True,
    should_respect_env_var=True,
    should_instrument_requests_inprogress=True,
    excluded_handlers=["/metrics", "/health"],
    env_var_name="ENABLE_METRICS",
    inprogress_name="http_requests_inprogress",
    inprogress_labels=True,
)

instrumentator.instrument(app).expose(app, endpoint="/metrics")

# 라우터 등록
app.include_router(chat.router, prefix="/api/v1", tags=["chat"])

@app.get("/")
async def root():
    return {
        "message": "Game Recommendation AI Server",
        "version": "2.0.0",
        "features": ["RAG", "Hybrid Search", "JSON Response", "Prometheus Metrics"]
    }


@app.get("/health")
async def health():
    return {"status": "healthy"}


if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8443, reload=True)