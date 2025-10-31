from fastapi import FastAPI
from app.api.routes_reco import router as reco_router
from app.api.routes_admin import router as admin_router

app = FastAPI(
    title="Game Reco Service",
    docs_url="/py/docs",              # Swagger UI 경로
    openapi_url="/py/openapi.json",   # OpenAPI 스키마 경로
    redoc_url=None
)


app.include_router(reco_router, prefix="/py")
app.include_router(admin_router, prefix="/py")

@app.get("/health")
def health():
    return {"ok": True}
