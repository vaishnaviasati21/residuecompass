"""
Phase 2 tests: intelligence layer wiring, confidence mapping, zero silent fallbacks,
and engine-to-API contract parity.
"""
import pytest

from app.adapters.confidence import to_api_confidence, to_engine_confidence
from app.adapters.economics import RealEconomicsDecisionProvider
from app.adapters.forecast import DemoForecastProvider, RealMLForecastProvider, get_forecast_provider
from app.adapters.providers import BoundaryValidationError, ProviderUnavailableError
from app.core import config


def test_confidence_enum_mapping_roundtrip():
    assert to_api_confidence("Low") == "LOW"
    assert to_api_confidence("Medium") == "MEDIUM"
    assert to_api_confidence("High") == "HIGH"
    assert to_engine_confidence("LOW") == "Low"
    assert to_engine_confidence("MEDIUM") == "Medium"
    assert to_engine_confidence("HIGH") == "High"
    with pytest.raises(ValueError):
        to_api_confidence("UNKNOWN")
    with pytest.raises(ValueError):
        to_engine_confidence("UNKNOWN")


def test_get_forecast_provider_reads_settings_not_env(monkeypatch):
    monkeypatch.setenv("DEMO_MODE", "true")
    monkeypatch.setattr(config.settings, "DEMO_MODE", False)
    assert isinstance(get_forecast_provider(), RealMLForecastProvider)

    monkeypatch.setattr(config.settings, "DEMO_MODE", True)
    assert isinstance(get_forecast_provider(), DemoForecastProvider)


def test_real_forecast_provider_no_silent_fallback_when_ml_fails(monkeypatch):
    import ml.predict as ml_predict

    def _boom(_vid: str):
        raise RuntimeError("model artifact missing")

    monkeypatch.setattr(ml_predict, "predict_village", _boom)
    provider = RealMLForecastProvider()
    with pytest.raises(ProviderUnavailableError):
        provider.get("PB-SNG-039755")


def test_decision_provider_matches_economics_engine():
    from residue_compass_economics.config import EconomicsConfig
    from residue_compass_economics.schemas import VillageEconomicInput, VillageStrawForecast
    from residue_compass_economics.service import calculate_decision, run_what_if

    forecast_dict = {
        "village_id": "PB-SNG-039755",
        "village_name": "Saron",
        "latitude": 30.25,
        "longitude": 75.84,
        "harvest": {"expected_date": "2025-10-30", "latest_date": "2025-11-10"},
        "straw": {"expected_tonnes": 500.0, "low_tonnes": 440.0, "high_tonnes": 560.0},
        "confidence": {"tag": "HIGH", "reasons": ["test"]},
        "data_source": "model",
    }

    provider = RealEconomicsDecisionProvider()
    api_dec = provider.calculate(forecast_dict, {"offered_price": 2250.0, "distance_km": 12.0, "baling_cost_per_tonne": 750.0})

    vf = VillageStrawForecast(
        village_id="PB-SNG-039755",
        village_name="Saron",
        harvest_date="2025-10-30",
        collection_deadline="2025-11-10",
        straw_tonnes_low=440.0,
        straw_tonnes_expected=500.0,
        straw_tonnes_high=560.0,
        confidence="High",
        latitude=30.25,
        longitude=75.84,
        is_simulated=False,
    )
    ei = VillageEconomicInput(
        village_id="PB-SNG-039755",
        offered_straw_price_inr_per_tonne=2250.0,
        buyer_distance_km=12.0,
        custom_baling_cost_inr_per_tonne=750.0,
    )
    eng_dec = calculate_decision(vf, ei, EconomicsConfig())

    assert api_dec["best_option"] == eng_dec.best_choice
    assert api_dec["break_even_price_per_tonne_inr"] == eng_dec.break_even_price_inr_per_tonne
    assert api_dec["per_tonne_inr"]["keep"]["net"] == eng_dec.net_keep_value_inr_per_tonne
    assert api_dec["per_tonne_inr"]["sell"]["net"] == eng_dec.net_sell_value_inr_per_tonne
    assert api_dec["per_tonne_inr"]["feed"]["net"] == eng_dec.net_feed_value_inr_per_tonne
    assert api_dec["data_source"] == "model"

    # What-if parity
    sim_dec = provider.simulate(
        forecast=forecast_dict,
        base_assumptions=api_dec["assumptions"],
        overrides={"distance_km": 60.0, "baling_cost_per_tonne": 900.0},
        offered_price=2250.0,
    )
    what_if = run_what_if(
        vf,
        ei,
        {"buyer_distance_km": 60.0, "custom_baling_cost_inr_per_tonne": 900.0},
        EconomicsConfig(),
    )
    assert sim_dec["break_even_price_per_tonne_inr"] == what_if.updated_decision.break_even_price_inr_per_tonne
    assert sim_dec["best_option"] == what_if.updated_decision.best_choice


def test_decision_provider_boundary_validation_raises_422_domain_error():
    provider = RealEconomicsDecisionProvider()
    with pytest.raises(BoundaryValidationError):
        provider.calculate(
            {
                "village_id": "V1",
                "harvest": {"expected_date": "2025-10-30", "latest_date": "2025-11-10"},
                "straw": {"expected_tonnes": 100.0, "low_tonnes": 80.0, "high_tonnes": 120.0},
                "confidence": {"tag": "HIGH", "reasons": []},
            },
            {"distance_km": -5.0},
        )
