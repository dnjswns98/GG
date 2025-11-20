import logging
import subprocess
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from app.api.routes_reco import router as reco_router
from app.api.routes_admin import router as admin_router
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from app.core.config import settings
from app.services.loader import ArtifactLoader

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


def run_training_pipeline():
    """오프라인 학습 파이프라인 실행"""
    try:
        logger.info("🔄 오프라인 학습 파이프라인 시작...")
        
        # train_pipeline.py 경로
        # main.py는 app/main.py
        # train_pipeline.py는 app/offline/train_pipeline.py
        train_script = Path(__file__).parent / "offline" / "train_pipeline.py"
        
        # 경로 확인
        if not train_script.exists():
            logger.error(f"학습 스크립트를 찾을 수 없습니다: {train_script}")
            return
        
        # 환경 변수 가져오기
        import os
        env = os.environ.copy()
        
        # ART_DIR을 절대 경로로 변환
        # cwd가 app 디렉토리이므로, "app/data/artifacts" -> "data/artifacts" 또는 절대 경로로 변환
        app_dir = Path(__file__).parent  # app 디렉토리
        if Path(settings.ART_DIR).is_absolute():
            art_dir = Path(settings.ART_DIR)
        elif settings.ART_DIR.startswith("app/"):
            # "app/data/artifacts" -> app 디렉토리 기준으로 절대 경로
            art_dir = (app_dir / settings.ART_DIR[4:]).resolve()  # "data/artifacts"
        else:
            # 상대 경로인 경우
            art_dir = (app_dir / settings.ART_DIR).resolve()
        
        env.update({
            "ART_DIR": str(art_dir),
            "DB_HOST": settings.DB_HOST,
            "DB_PORT": str(settings.DB_PORT),
            "DB_NAME": settings.DB_NAME,
            "DB_USER": settings.DB_USER,
            "DB_PASSWORD": settings.DB_PASSWORD,
        })
        
        logger.info(f"ART_DIR 설정: {art_dir}")
        
        # Python 스크립트 실행
        result = subprocess.run(
            [sys.executable, str(train_script)],
            capture_output=True,
            text=True,
            cwd=Path(__file__).parent,  # app 디렉토리
            env=env
        )
        
        if result.returncode == 0:
            logger.info("✅ 오프라인 학습 파이프라인 완료")
            if result.stdout:
                logger.info(f"출력 (마지막 500자): {result.stdout[-500:]}")
            
            # 학습 완료 후 아티팩트 리로드
            try:
                logger.info("🔄 아티팩트 리로드 시작...")
                ArtifactLoader.reload_all()
                logger.info("✅ 아티팩트 리로드 완료")
            except Exception as e:
                logger.error(f"❌ 아티팩트 리로드 실패: {e}")
        else:
            logger.error(f"❌ 오프라인 학습 파이프라인 실패 (코드: {result.returncode})")
            if result.stderr:
                logger.error(f"에러 출력: {result.stderr[-2000:]}")
            if result.stdout:
                logger.error(f"표준 출력: {result.stdout[-1000:]}")
            
    except Exception as e:
        logger.error(f"❌ 오프라인 학습 파이프라인 실행 중 오류: {e}", exc_info=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """앱 시작/종료 시 리소스 관리"""
    # 시작 시
    logger.info("🚀 Game Reco Service 시작...")
    
    # 아티팩트 초기 로드
    try:
        logger.info("📦 아티팩트 초기 로드 중...")
        ArtifactLoader.load()
        logger.info("✅ 아티팩트 초기 로드 완료")
    except Exception as e:
        logger.error(f"❌ 아티팩트 초기 로드 실패: {e}")
    
    # 스케줄러 시작
    scheduler = AsyncIOScheduler(timezone="Asia/Seoul")
    
    # 매일 지정된 시간에 학습 실행
    scheduler.add_job(
        run_training_pipeline,
        CronTrigger(
            hour=settings.TRAIN_SCHEDULE_HOUR,
            minute=settings.TRAIN_SCHEDULE_MINUTE,
            timezone="Asia/Seoul"
        ),
        id="train_pipeline",
        replace_existing=True,
    )
    
    scheduler.start()
    logger.info("✅ 스케줄러 시작됨")
    logger.info(f"  - 오프라인 학습: 매일 {settings.TRAIN_SCHEDULE_HOUR:02d}:{settings.TRAIN_SCHEDULE_MINUTE:02d} KST")
    
    yield
    
    # 종료 시
    logger.info("🛑 Game Reco Service 종료 중...")
    
    # 스케줄러 종료
    try:
        scheduler.shutdown(wait=True)
        logger.info("✅ 스케줄러 종료 완료")
    except Exception as e:
        logger.warning(f"⚠️ 스케줄러 종료 중 오류: {e}")


app = FastAPI(
    title="Game Reco Service",
    version="1.0.0",
    docs_url="/py/docs",                # ✅ 문서 URL을 /py로
    openapi_url="/py/openapi.json",     # ✅ 스키마 URL을 /py로
    redoc_url=None,
    swagger_ui_parameters={"url": "/py/openapi.json"},  # ✅ UI가 참조할 스키마도 /py로
    lifespan=lifespan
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
