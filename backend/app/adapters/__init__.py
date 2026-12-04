"""Adapters package – re-exports canonical ML, burn, economics, and matching providers."""
from app.adapters.economics import get_decision_provider, get_matching_provider
from app.adapters.forecast import get_burn_provider, get_forecast_provider
from app.adapters.providers import BoundaryValidationError, ProviderUnavailableError

__all__ = [
    "BoundaryValidationError",
    "ProviderUnavailableError",
    "get_burn_provider",
    "get_decision_provider",
    "get_forecast_provider",
    "get_matching_provider",
]
