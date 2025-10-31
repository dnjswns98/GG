from fastapi import FastAPI
from app.api.routes_reco import router as reco_router
from app.api.routes_admin import router as admin_router

app = FastAPI(
    title="Game Reco Service",
    version="1.0.0",
    docs_url="/py/docs",                # ✅ 문서 URL을 /py로
    openapi_url="/py/openapi.json",     # ✅ 스키마 URL을 /py로
    redoc_url=None,
    swagger_ui_parameters={"url": "/py/openapi.json"}  # ✅ UI가 참조할 스키마도 /py로
)


app.include_router(reco_router, prefix="/py")
app.include_router(admin_router, prefix="/py")

@app.get("/health")
def health():
    return {"ok": True}
