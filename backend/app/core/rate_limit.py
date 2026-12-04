"""
Redis-backed rate limiting and login lockout/backoff with in-memory fallback.
"""
from __future__ import annotations

import time
from collections import defaultdict

from fastapi import HTTPException

from app.core.config import settings

_LOCAL_WINDOWS: dict[str, list[float]] = defaultdict(list)


def _redis_client():
    try:
        import redis  # type: ignore
        return redis.Redis.from_url(settings.REDIS_URL, decode_responses=True, socket_connect_timeout=1)
    except Exception:
        return None


def check_rate_limit(bucket: str, max_attempts: int, window_seconds: int) -> None:
    """
    Increment counter for `bucket` and raise HTTP 429 if max_attempts exceeded.
    """
    key = f"sunehri:rl:{bucket}"
    client = _redis_client()
    if client is not None:
        try:
            count = client.incr(key)
            if count == 1:
                client.expire(key, window_seconds)
            if count > max_attempts:
                ttl = max(1, int(client.ttl(key) or window_seconds))
                raise HTTPException(
                    status_code=429,
                    detail={"error": {"code": "TOO_MANY_REQUESTS", "message": "Too many requests. Please try again later.", "field": None}},
                    headers={"Retry-After": str(ttl)},
                )
            return
        except HTTPException:
            raise
        except Exception:
            pass

    now = time.time()
    cutoff = now - window_seconds
    entries = [ts for ts in _LOCAL_WINDOWS[key] if ts > cutoff]
    entries.append(now)
    _LOCAL_WINDOWS[key] = entries
    if len(entries) > max_attempts:
        raise HTTPException(
            status_code=429,
            detail={"error": {"code": "TOO_MANY_REQUESTS", "message": "Too many requests. Please try again later.", "field": None}},
            headers={"Retry-After": str(window_seconds)},
        )


def reset_rate_limit(bucket: str) -> None:
    key = f"sunehri:rl:{bucket}"
    _LOCAL_WINDOWS.pop(key, None)
    client = _redis_client()
    if client is not None:
        try:
            client.delete(key)
        except Exception:
            pass
