from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api import accounts, analytics, auth, followers, growth, simulation, tasks
from app.config import settings
from app.database import SessionLocal
from app.engines.scheduler_engine import shutdown_scheduler, start_scheduler
from app.models.user import User
from app.utils.logger import get_logger, setup_logging
from app.utils.security import hash_password

setup_logging()
log = get_logger("app")


def seed_admin() -> None:
    with SessionLocal() as db:
        if not db.query(User).first():
            db.add(User(username=settings.admin_username, password_hash=hash_password(settings.admin_password)))
            db.commit()
            log.info("created admin user '%s' — change the password in Settings", settings.admin_username)


@asynccontextmanager
async def lifespan(app: FastAPI):
    seed_admin()
    if settings.scheduler_enabled:
        start_scheduler()
    yield
    shutdown_scheduler()


_docs = settings.docs_enabled and not settings.is_production
app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    lifespan=lifespan,
    docs_url="/docs" if _docs else None,
    redoc_url="/redoc" if _docs else None,
    openapi_url="/openapi.json" if _docs else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,  # auth uses a Bearer header, not cookies
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception):
    log.exception("unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


for r in (auth, accounts, followers, growth, simulation, analytics, tasks):
    app.include_router(r.router)


@app.get("/api/health", tags=["system"])
def health():
    with SessionLocal() as db:
        db.execute(text("SELECT 1"))
    return {"status": "ok"}
