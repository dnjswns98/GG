from fastapi import APIRouter
from app.services.loader import ArtifactLoader

router = APIRouter(tags=["admin"])

@router.post("/reload")
def reload_artifacts():
    ArtifactLoader.reload_all()
    return {"status": "reloaded"}
