import logging
from fastapi import FastAPI
from app.api.routes_reco import router as reco_router
from app.api.routes_admin import router as admin_router
from fastapi.middleware.cors import CORSMiddleware

# 로깅 설정
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

origins = [
    "http://localhost:5173",
    "https://goodgamefinder.xyz",  # 배포 프론트가 같은 도메인에서 칠 때 대비
]

app = FastAPI(
    title="Game Reco Service",
    version="1.0.0",
    docs_url="/py/docs",                # ✅ 문서 URL을 /py로
    openapi_url="/py/openapi.json",     # ✅ 스키마 URL을 /py로
    redoc_url=None,
    swagger_ui_parameters={"url": "/py/openapi.json"}  # ✅ UI가 참조할 스키마도 /py로
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,           # 와일드카드(*) 금지 - 크리덴셜 사용 시
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(reco_router, prefix="/py")
app.include_router(admin_router, prefix="/py")

@app.get("/health")
def health():
    return {"ok": True}
