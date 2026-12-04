"""
Provider interfaces and domain exceptions for Sunehri intelligence layers.
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any


class ProviderUnavailableError(RuntimeError):
    """Raised when a production ML or economics provider fails or is unavailable."""


class BoundaryValidationError(ValueError):
    """Raised when inputs to an intelligence provider fail boundary validation (maps to 422)."""

    def __init__(self, message: str, field: str | None = None):
        super().__init__(message)
        self.field = field


class ForecastProvider(ABC):
    @abstractmethod
    def get(self, village_id: str) -> dict[str, Any] | None:
        """Return forecast payload for a village, or None if village is unknown."""


class BurnVerificationProvider(ABC):
    @abstractmethod
    def verify(self, village_id: str) -> list[dict[str, Any]]:
        """Return verified burn event payloads for a village."""


class DecisionProvider(ABC):
    @abstractmethod
    def calculate(self, forecast: dict[str, Any], economic_params: dict[str, Any] | None = None) -> dict[str, Any]:
        """Compute deterministic economic decision for a village forecast."""

    @abstractmethod
    def simulate(
        self,
        forecast: dict[str, Any],
        base_assumptions: dict[str, Any],
        overrides: dict[str, Any],
        offered_price: float | None = None,
    ) -> dict[str, Any]:
        """Run what-if simulation without persisting to DB."""


class MatchingProvider(ABC):
    @abstractmethod
    def match(
        self,
        forecasts: list[dict[str, Any]],
        buyers: list[dict[str, Any]],
        balers: list[dict[str, Any]],
        trucks: list[dict[str, Any]],
    ) -> dict[str, Any]:
        """Run spatio-temporal matching across forecasted villages and logistics."""
