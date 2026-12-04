"""
Pluggable OTP provider (log-only in dev/test; extensible for SMS gateway in prod).
Never logs raw phone numbers.
"""
from __future__ import annotations

import logging
import secrets
import time
from abc import ABC, abstractmethod

from app.core.config import settings
from app.core.security import mask_phone

logger = logging.getLogger("otp")

_LOCAL_OTPS: dict[str, tuple[str, float]] = {}


def _redis_client():
    try:
        import redis  # type: ignore
        return redis.Redis.from_url(settings.REDIS_URL, decode_responses=True, socket_connect_timeout=1)
    except Exception:
        return None


class OTPProvider(ABC):
    @abstractmethod
    def send_otp(self, phone: str, code: str) -> None:
        """Deliver OTP code to the user."""


class LogOTPProvider(OTPProvider):
    """Development/staging OTP provider that logs masked destination."""

    def send_otp(self, phone: str, code: str) -> None:
        masked = mask_phone(phone)
        if settings.DEMO_MODE:
            logger.info("[OTP-DEV] phone=%s code=%s", masked, code)
        else:
            logger.info("[OTP] Dispatched verification code to %s", masked)


def get_otp_provider() -> OTPProvider:
    return LogOTPProvider()


def issue_otp(phone: str, ttl_seconds: int = 300) -> str:
    code = f"{secrets.randbelow(900000) + 100000}"
    key = f"sunehri:otp:{phone}"
    client = _redis_client()
    if client is not None:
        try:
            client.setex(key, ttl_seconds, code)
        except Exception:
            _LOCAL_OTPS[key] = (code, time.time() + ttl_seconds)
    else:
        _LOCAL_OTPS[key] = (code, time.time() + ttl_seconds)

    get_otp_provider().send_otp(phone, code)
    return code


def verify_otp(phone: str, code: str) -> bool:
    key = f"sunehri:otp:{phone}"
    client = _redis_client()
    if client is not None:
        try:
            stored = client.get(key)
            if stored and secrets.compare_digest(stored, code):
                client.delete(key)
                return True
            return False
        except Exception:
            pass

    item = _LOCAL_OTPS.get(key)
    if not item:
        return False
    stored_code, exp = item
    if exp < time.time():
        _LOCAL_OTPS.pop(key, None)
        return False
    if secrets.compare_digest(stored_code, code):
        _LOCAL_OTPS.pop(key, None)
        return True
    return False
