"""
Forecast and burn-verification providers.
Reads DEMO_MODE strictly from app.core.config.settings (never os.environ).
Never silently falls back to seed data in production.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from app.adapters.providers import (
    BurnVerificationProvider,
    ForecastProvider,
    ProviderUnavailableError,
)
from app.core.config import settings

SEED_DIR = Path(__file__).resolve().parents[2] / "seed"


class RealMLForecastProvider(ForecastProvider):
    """Invokes ml.predict.predict_village using trained CPU-loaded XGBoost artifacts."""

    def get(self, village_id: str) -> dict[str, Any] | None:
        try:
            from ml.predict import predict_village
        except Exception as exc:
            raise ProviderUnavailableError(f"ML forecast provider import failed: {exc}") from exc

        try:
            res = predict_village(village_id)
        except Exception as exc:
            raise ProviderUnavailableError(f"ML forecast inference failed for {village_id}: {exc}") from exc

        if res is None:
            return None
        res["data_source"] = "model"
        return res


class DemoForecastProvider(ForecastProvider):
    """Demo-only forecast provider reading backend/seed/forecasts.json."""

    def get(self, village_id: str) -> dict[str, Any] | None:
        if not settings.DEMO_MODE:
            raise ProviderUnavailableError("Demo forecast provider is disabled when DEMO_MODE=false.")
        data = json.loads((SEED_DIR / "forecasts.json").read_text(encoding="utf-8"))
        item = data.get(village_id)
        if item is not None:
            item["data_source"] = "sample"
        return item


class RealMLBurnProvider(BurnVerificationProvider):
    """Invokes ml.predict.verify_village using FIRMS + Sentinel-2 burn evidence."""

    def verify(self, village_id: str) -> list[dict[str, Any]]:
        try:
            from ml.predict import verify_village
        except Exception as exc:
            raise ProviderUnavailableError(f"ML burn provider import failed: {exc}") from exc

        try:
            events = verify_village(village_id)
        except Exception as exc:
            raise ProviderUnavailableError(f"ML burn verification failed for {village_id}: {exc}") from exc

        for ev in events:
            ev["data_source"] = "satellite"
        return events


class DemoBurnProvider(BurnVerificationProvider):
    """Demo-only burn provider reading backend/seed/burn_events.json."""

    def verify(self, village_id: str) -> list[dict[str, Any]]:
        if not settings.DEMO_MODE:
            raise ProviderUnavailableError("Demo burn provider is disabled when DEMO_MODE=false.")
        data = json.loads((SEED_DIR / "burn_events.json").read_text(encoding="utf-8"))
        events = [e for e in data if e.get("village_id") == village_id]
        for ev in events:
            ev["data_source"] = "sample"
        return events


def get_forecast_provider() -> ForecastProvider:
    if settings.DEMO_MODE:
        return DemoForecastProvider()
    return RealMLForecastProvider()


def get_burn_provider() -> BurnVerificationProvider:
    if settings.DEMO_MODE:
        return DemoBurnProvider()
    return RealMLBurnProvider()
