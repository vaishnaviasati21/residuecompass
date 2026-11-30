import os
import sys
import json
from pathlib import Path

SEED_DIR = Path(__file__).resolve().parents[2] / "seed"
REPO_ROOT = Path(__file__).resolve().parents[3]


class RealMLForecastProvider:
    """Invokes the Part 3 ML pipeline (ml/predict.py) using trained XGBoost CUDA models."""
    def get(self, village_id: str):
        try:
            if str(REPO_ROOT) not in sys.path:
                sys.path.insert(0, str(REPO_ROOT))
            from ml.predict import predict_village
            res = predict_village(village_id)
            if res:
                return res
        except Exception:
            pass
        # Fallback to seed data if village not in predictions
        data = json.loads((SEED_DIR / "forecasts.json").read_text(encoding="utf-8"))
        return data.get(village_id)


class MockForecastProvider:
    def get(self, village_id: str):
        data = json.loads((SEED_DIR / "forecasts.json").read_text(encoding="utf-8"))
        return data.get(village_id)


def get_forecast_provider():
    if os.environ.get("DEMO_MODE", "true").lower() in ("false", "0", "no"):
        return RealMLForecastProvider()
    return MockForecastProvider()
