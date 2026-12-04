"""
Single canonical confidence enum mapper between Part 4 economics engine
("Low", "Medium", "High") and the REST API ("LOW", "MEDIUM", "HIGH").
"""
from typing import Literal

ApiConfidence = Literal["LOW", "MEDIUM", "HIGH"]
EngineConfidence = Literal["Low", "Medium", "High"]

_TO_API: dict[str, ApiConfidence] = {
    "low": "LOW",
    "medium": "MEDIUM",
    "high": "HIGH",
}

_TO_ENGINE: dict[str, EngineConfidence] = {
    "low": "Low",
    "medium": "Medium",
    "high": "High",
}


def to_api_confidence(value: str) -> ApiConfidence:
    key = (value or "").strip().lower()
    if key not in _TO_API:
        raise ValueError(f"Unsupported confidence value: {value!r}")
    return _TO_API[key]


def to_engine_confidence(value: str) -> EngineConfidence:
    key = (value or "").strip().lower()
    if key not in _TO_ENGINE:
        raise ValueError(f"Unsupported confidence value: {value!r}")
    return _TO_ENGINE[key]
