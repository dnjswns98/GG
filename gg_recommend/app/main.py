from fastapi import FastAPI
from app.api.routes_reco import router as reco_router
from app.api.routes_admin import router as admin_router

app = FastAPI(title="Game Reco Service")

app.include_router(reco_router, prefix="/py")
app.include_router(admin_router, prefix="/py")

@app.get("/health")
def health():
    return {"ok": True}
