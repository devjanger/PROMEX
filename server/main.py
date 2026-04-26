from fastapi import FastAPI
from dotenv import load_dotenv

from api.attack import router as attack_router
from api.judge import router as judge_router

load_dotenv()

app = FastAPI(title="InjectionScan API", version="0.1.0")

app.include_router(attack_router, prefix="/api/attack", tags=["attack"])
app.include_router(judge_router, prefix="/api/judge", tags=["judge"])


@app.on_event("startup")
def log_server_version() -> None:
    print(f"[InjectionScan] Server started - version {app.version}")


@app.get("/")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "InjectionScan"}
