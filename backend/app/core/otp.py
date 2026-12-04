"""
Pluggable OTP provider (log-only in dev/test; extensible for SMS gateway in prod).
Never logs raw phone numbers.
"""
from __future__ import annotations

import logging
import re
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


class TwilioOTPProvider(OTPProvider):
    """Production SMS OTP provider using Twilio REST API."""

    def send_otp(self, phone: str, code: str) -> None:
        sid = (settings.TWILIO_ACCOUNT_SID or "").strip()
        token = (settings.TWILIO_AUTH_TOKEN or "").strip()
        from_num = (settings.TWILIO_FROM_NUMBER or "").strip()
        if not sid or not token or not from_num:
            raise RuntimeError(
                "OTP_PROVIDER=twilio requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER."
            )

        body = f"Your Sunehri verification code is {code}. It expires in 5 minutes."
        try:
            from twilio.rest import Client as TwilioClient  # type: ignore

            client = TwilioClient(sid, token)
            client.messages.create(body=body, from_=from_num, to=phone)
        except ImportError:
            import httpx

            resp = httpx.post(
                f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
                auth=(sid, token),
                data={"From": from_num, "To": phone, "Body": body},
                timeout=10.0,
            )
            if resp.status_code >= 400:
                logger.error("Twilio OTP HTTP error status=%s to=%s", resp.status_code, mask_phone(phone))
                raise RuntimeError(f"Twilio SMS delivery failed (HTTP {resp.status_code}).")

        logger.info("[OTP-TWILIO] Dispatched SMS verification code to %s", mask_phone(phone))


def get_otp_provider() -> OTPProvider:
    if (settings.OTP_PROVIDER or "").strip().lower() == "twilio":
        return TwilioOTPProvider()
    return LogOTPProvider()


def normalize_phone(phone: str) -> str:
    """Normalize Indian/E.164 phone numbers so 9876543210 and +919876543210 match."""
    cleaned = re.sub(r"[\s\-()]", "", (phone or "").strip())
    if re.fullmatch(r"\d{10}", cleaned):
        return f"+91{cleaned}"
    if re.fullmatch(r"91\d{10}", cleaned):
        return f"+{cleaned}"
    return cleaned


def issue_otp(phone: str, ttl_seconds: int = 300) -> str:
    norm = normalize_phone(phone)
    code = f"{secrets.randbelow(900000) + 100000}"
    key = f"sunehri:otp:{norm}"
    client = _redis_client()
    if client is not None:
        try:
            client.setex(key, ttl_seconds, code)
        except Exception:
            _LOCAL_OTPS[key] = (code, time.time() + ttl_seconds)
    else:
        _LOCAL_OTPS[key] = (code, time.time() + ttl_seconds)

    get_otp_provider().send_otp(norm, code)
    return code


def verify_otp(phone: str, code: str) -> bool:
    norm = normalize_phone(phone)
    key = f"sunehri:otp:{norm}"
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
