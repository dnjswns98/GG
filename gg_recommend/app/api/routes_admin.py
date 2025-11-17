import logging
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

@router.post("/train")
def run_training():
    """오프라인 학습 파이프라인 수동 실행"""
    try:
        logger.info("🔄 수동 학습 파이프라인 시작...")
        
        # train_pipeline.py 경로
        # routes_admin.py는 app/api/routes_admin.py
        # train_pipeline.py는 app/offline/train_pipeline.py
        train_script = Path(__file__).parent.parent / "offline" / "train_pipeline.py"
        
        # 경로 확인
        if not train_script.exists():
            error_msg = f"학습 스크립트를 찾을 수 없습니다: {train_script}"
            logger.error(error_msg)
            raise HTTPException(status_code=500, detail=error_msg)
        
        logger.info(f"학습 스크립트 경로: {train_script}")
        logger.info(f"작업 디렉토리: {Path(__file__).parent.parent}")
        
        # 환경 변수 가져오기
        from app.core.config import settings
        import os
        
        env = os.environ.copy()
        
        # ART_DIR을 절대 경로로 변환
        # cwd가 app 디렉토리이므로, "app/data/artifacts" -> "data/artifacts" 또는 절대 경로로 변환
        app_dir = Path(__file__).parent.parent  # app 디렉토리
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
            cwd=Path(__file__).parent.parent,  # app 디렉토리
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
                return {
                    "status": "training_completed",
                    "reload_status": "failed",
                    "reload_error": str(e),
                    "output": result.stdout[-1000:]  # 마지막 1000자
                }
            
            return {
                "status": "completed",
                "output": result.stdout[-1000:]  # 마지막 1000자
            }
        else:
            error_detail = {
                "status": "failed",
                "returncode": result.returncode,
                "error": result.stderr[-2000:] if result.stderr else "에러 메시지 없음",
                "stdout": result.stdout[-1000:] if result.stdout else ""
            }
            logger.error(f"❌ 학습 파이프라인 실패 (코드: {result.returncode})")
            logger.error(f"에러 상세: {error_detail}")
            raise HTTPException(status_code=500, detail=error_detail)
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ 학습 파이프라인 실행 중 오류: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))
