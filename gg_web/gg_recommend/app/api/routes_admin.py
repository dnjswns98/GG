import logging
import asyncio
import subprocess
import sys
from pathlib import Path
from fastapi import APIRouter, HTTPException
from app.services.loader import ArtifactLoader

logger = logging.getLogger(__name__)
router = APIRouter(tags=["admin"])

@router.post("/reload")
def reload_artifacts():
    """아티팩트 수동 리로드"""
    try:
        ArtifactLoader.reload_all()
        return {"status": "reloaded"}
    except Exception as e:
        logger.error(f"아티팩트 리로드 실패: {e}")
        raise HTTPException(status_code=500, detail=str(e))


def _execute_training_sync():
    """학습 파이프라인 실행 (동기 함수 - 스레드에서 실행)"""
    try:
        logger.info("🔄 수동 학습 파이프라인 시작...")
        
        # train_pipeline.py 경로
        train_script = Path(__file__).parent.parent / "offline" / "train_pipeline.py"
        
        # 경로 확인
        if not train_script.exists():
            logger.error(f"학습 스크립트를 찾을 수 없습니다: {train_script}")
            return
        
        logger.info(f"학습 스크립트 경로: {train_script}")
        logger.info(f"작업 디렉토리: {Path(__file__).parent.parent}")
        
        # 환경 변수 가져오기
        from app.core.config import settings
        import os
        
        env = os.environ.copy()
        
        # ART_DIR을 절대 경로로 변환
        app_dir = Path(__file__).parent.parent  # app 디렉토리
        if Path(settings.ART_DIR).is_absolute():
            art_dir = Path(settings.ART_DIR)
        elif settings.ART_DIR.startswith("app/"):
            art_dir = (app_dir / settings.ART_DIR[4:]).resolve()  # "data/artifacts"
        else:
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
        
        # 동기 subprocess 실행 (스레드에서 실행되므로 블로킹되지 않음)
        result = subprocess.run(
            [sys.executable, str(train_script)],
            capture_output=True,
            text=True,
            cwd=str(Path(__file__).parent.parent),  # app 디렉토리
            env=env
        )
        
        # 에러 출력 로깅
        if result.stderr:
            logger.error(f"stderr 출력: {result.stderr}")
        if result.stdout:
            logger.info(f"stdout 출력 (마지막 500자): {result.stdout[-500:]}")
        
        if result.returncode == 0:
            logger.info("✅ 학습 파이프라인 완료")
            
            # 학습 완료 후 아티팩트 리로드
            try:
                ArtifactLoader.reload_all()
                logger.info("✅ 아티팩트 리로드 완료")
            except Exception as e:
                logger.error(f"❌ 아티팩트 리로드 실패: {e}")
        else:
            error_detail = {
                "status": "failed",
                "returncode": result.returncode,
                "error": result.stderr[-2000:] if result.stderr else "에러 메시지 없음",
                "stdout": result.stdout[-1000:] if result.stdout else ""
            }
            logger.error(f"❌ 학습 파이프라인 실패 (코드: {result.returncode})")
            logger.error(f"에러 상세: {error_detail}")
            
    except Exception as e:
        logger.error(f"❌ 학습 파이프라인 실행 중 오류: {e}", exc_info=True)


@router.post("/train")
async def run_training():
    """오프라인 학습 파이프라인 수동 실행 (비동기 - 스레드 풀 사용)"""
    try:
        # 학습 스크립트 경로 확인
        train_script = Path(__file__).parent.parent / "offline" / "train_pipeline.py"
        
        if not train_script.exists():
            error_msg = f"학습 스크립트를 찾을 수 없습니다: {train_script}"
            logger.error(error_msg)
            raise HTTPException(status_code=500, detail=error_msg)
        
        # 스레드 풀에서 비동기로 학습 실행 (Windows 호환)
        # asyncio.to_thread()는 Python 3.9+에서 사용 가능
        # 동기 함수를 별도 스레드에서 실행하여 이벤트 루프를 블로킹하지 않음
        asyncio.create_task(asyncio.to_thread(_execute_training_sync))
        
        return {
            "status": "started",
            "message": "학습 파이프라인이 비동기로 시작되었습니다. 완료까지 약 2-3분 소요됩니다.",
            "note": "학습 진행 상황은 서버 로그를 확인하세요."
        }
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ 학습 파이프라인 시작 중 오류: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))
