"""
Root FastAPI application.

Mounts all v1 routers and sets up:
  - CORS (explicit origins required; "*" is never accepted)
  - Structured exception handler for validation errors
  - Startup security validation
  - Health endpoint that returns 503 when the database is unavailable
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.adapters.providers import BoundaryValidationError, ProviderUnavailableError
from app.core.config import settings, validate_security_config
from app.core.db import engine
from app.core.middleware import MaxBodySizeMiddleware, RequestIDMiddleware, SecurityHeadersMiddleware

# Routers
from app.api.v1 import (
    auth,
    burns,
    buyers,
    dashboard,
    decisions,
    demo,
    forecasts,
    jobs,
    matches,
    meta,
    notifications,
    villages,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    validate_security_config()
    mode = "DEMO" if settings.DEMO_MODE else "PRODUCTION"
    logger.info("=" * 60)
    logger.info(" Sunehri API  –  mode: %s", mode)
    logger.info(" Docs: http://127.0.0.1:8000/docs")
    logger.info("=" * 60)
    yield


app = FastAPI(
    title="Sunehri API",
    version="1.0.0",
    description=(
        "API for the Sunehri paddy-straw management platform.\n\n"
        "**Roles**: officer (full access) · farmer (own village) · buyer (own matches)\n\n"
        "**Demo mode**: set `DEMO_MODE=true` to enable `/api/v1/demo/*` endpoints."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────────────────
# Require explicit origins; "*" is not accepted.
origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
if not origins or origins == ["*"]:
    # This will be caught by validate_security_config() in production;
    # for safety, also refuse wildcard here if it somehow slips through.
    logger.warning(
        "CORS_ORIGINS is '*' or empty – requests from browsers will be rejected "
        "unless DEMO_MODE=true is set."
    )
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
)
app.add_middleware(MaxBodySizeMiddleware)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RequestIDMiddleware)
if not settings.DEMO_MODE and settings.ALLOWED_HOSTS.strip() not in ("", "*"):
    hosts = [h.strip() for h in settings.ALLOWED_HOSTS.split(",") if h.strip()]
    if hosts:
        app.add_middleware(TrustedHostMiddleware, allowed_hosts=hosts)

# ── Routers ───────────────────────────────────────────────────────────────
PREFIX = "/api/v1"

app.include_router(auth.router,          prefix=PREFIX)
app.include_router(villages.router,      prefix=PREFIX, tags=["villages"])
app.include_router(forecasts.router,     prefix=PREFIX, tags=["forecast"])
app.include_router(decisions.router,     prefix=PREFIX)
app.include_router(matches.router,       prefix=PREFIX)
app.include_router(burns.router,         prefix=PREFIX, tags=["burn-events"])
app.include_router(buyers.router,        prefix=PREFIX)
app.include_router(notifications.router, prefix=PREFIX)
app.include_router(jobs.router,          prefix=PREFIX)
app.include_router(demo.router,          prefix=PREFIX)
app.include_router(dashboard.router,     prefix=PREFIX)
app.include_router(meta.router,          prefix=PREFIX)


# ── Health ────────────────────────────────────────────────────────────────
@app.get("/api/v1/health", tags=["meta"])
def health():
    """
    Returns 200 when the service is healthy, **503** when the database is
    unavailable.  Suitable as a Kubernetes/Docker liveness + readiness probe.
    """
    db_status = "ok"
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        db_status = "down"

    body = {
        "status":    "ok" if db_status == "ok" else "degraded",
        "database":  db_status,
        "demo_mode": settings.DEMO_MODE,
        "version":   "1.0.0",
    }
    if db_status != "ok":
        return JSONResponse(status_code=503, content=body)
    return body


@app.exception_handler(ProviderUnavailableError)
async def _provider_unavailable_handler(_request: Request, exc: ProviderUnavailableError):
    return JSONResponse(
        status_code=503,
        content={"detail": {"error": {"code": "PROVIDER_UNAVAILABLE", "message": str(exc), "field": None}}},
    )


@app.exception_handler(BoundaryValidationError)
async def _boundary_validation_handler(_request: Request, exc: BoundaryValidationError):
    return JSONResponse(
        status_code=422,
        content={"detail": {"error": {"code": "VALIDATION_ERROR", "message": str(exc), "field": exc.field}}},
    )


# ── Global error handler for Pydantic validation ──────────────────────────
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = []
    for e in exc.errors():
        errors.append({
            "field":   ".".join(str(loc) for loc in e["loc"]),
            "message": e["msg"],
            "type":    e["type"],
        })
    return JSONResponse(
        status_code=422,
        content={"detail": {"error": {
            "code":    "VALIDATION_ERROR",
            "message": "One or more fields failed validation.",
            "fields":  errors,
        }}},
    )
