"""
Central settings – read from environment / .env file.
All other modules import *only* from here; never read os.environ directly.
"""
from pydantic_settings import BaseSettings, SettingsConfigDict

_KNOWN_INSECURE_SECRETS = {
    "",
    "change_me",
    "change_me_in_production_min_32_chars",
    "change_me_to_a_long_random_string_before_deploy",
    "secret",
    "dev",
}


class Settings(BaseSettings):
    # ── Runtime Environment ──────────────────────────────────────────────────
    ENVIRONMENT: str = "development"            # development | production

    # ── Database ────────────────────────────────────────────────────────────
    DATABASE_URL: str = "postgresql://rc:rc_pass@localhost:5432/residue"

    # ── Redis / Celery ───────────────────────────────────────────────────────
    REDIS_URL: str = "redis://localhost:6379/0"

    # ── Auth ─────────────────────────────────────────────────────────────────
    # Must be set via environment / .env (min 32 chars in production).
    SECRET_KEY: str = ""
    JWT_SECRET_KEY: str = ""                    # optional alias for SECRET_KEY
    JWT_ALGORITHM: str = "HS256"
    JWT_ISSUER: str = "sunehri-api"
    JWT_AUDIENCE: str = "sunehri-clients"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60       # 1 hour
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    OTP_PROVIDER: str = "log"                   # log | twilio
    ALLOWED_HOSTS: str = "*"
    MAX_REQUEST_BODY_BYTES: int = 2 * 1024 * 1024  # 2 MiB

    # ── Feature flags ────────────────────────────────────────────────────────
    # When True the API allows demo endpoints; production must set DEMO_MODE=false.
    DEMO_MODE: bool = False

    # ── Notification channels ────────────────────────────────────────────────
    # Supported: "log" | "twilio_sms" | "twilio_whatsapp"
    NOTIFIER_CHANNEL: str = "log"
    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_FROM_NUMBER: str = ""   # e.g. "+14155238886" for WhatsApp sandbox

    # ── CORS ─────────────────────────────────────────────────────────────────
    # Comma-separated list; tighten before production.
    ALLOWED_ORIGINS: str = ""
    CORS_ORIGINS: str = "http://localhost:5173"

    # ── Scheduler ────────────────────────────────────────────────────────────
    # Standard 5-field cron for Celery beat harvest refresh task.
    # Defaults to 02:00 UTC daily during the Oct-Nov Punjab harvest window.
    HARVEST_REFRESH_CRON: str = "0 2 * 10,11 *"

    # ── Observability & DB Pool ──────────────────────────────────────────────
    LOG_FORMAT: str = "json"
    ENABLE_METRICS: bool = False
    SENTRY_DSN: str = ""
    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 20
    DB_POOL_TIMEOUT: int = 30
    DB_STATEMENT_TIMEOUT_MS: int = 30000

    model_config = SettingsConfigDict(env_file="../.env", env_file_encoding="utf-8")


settings = Settings()

# Support JWT_SECRET_KEY alias and ALLOWED_ORIGINS alias cleanly
if not settings.SECRET_KEY and settings.JWT_SECRET_KEY:
    settings.SECRET_KEY = settings.JWT_SECRET_KEY

if settings.ALLOWED_ORIGINS.strip():
    settings.CORS_ORIGINS = settings.ALLOWED_ORIGINS.strip()


def is_production() -> bool:
    return (settings.ENVIRONMENT or "").strip().lower() == "production"


def get_allowed_origins() -> list[str]:
    raw = settings.ALLOWED_ORIGINS.strip() or settings.CORS_ORIGINS or "http://localhost:5173"
    return [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]


def validate_security_config() -> None:
    """
    Fail closed if SECRET_KEY / JWT_SECRET_KEY is missing, a known placeholder, or too short,
    or if ALLOWED_ORIGINS / CORS_ORIGINS is empty or wildcard ('*') in production / non-demo mode.
    Called during application startup and token operations.
    """
    key = (settings.SECRET_KEY or settings.JWT_SECRET_KEY or "").strip()
    if not key or key in _KNOWN_INSECURE_SECRETS:
        raise RuntimeError(
            "Unsafe SECRET_KEY / JWT_SECRET_KEY configuration: set a strong random secret (>= 32 chars) in environment/.env."
        )
    if len(key) < 32:
        raise RuntimeError(
            "Unsafe SECRET_KEY / JWT_SECRET_KEY configuration: secret must be at least 32 characters."
        )
    if is_production() or not settings.DEMO_MODE:
        origins = get_allowed_origins()
        if not origins or "*" in origins:
            raise RuntimeError(
                "Unsafe ALLOWED_ORIGINS / CORS_ORIGINS configuration: explicit allowed origins are required in production (wildcard '*' is forbidden)."
            )
