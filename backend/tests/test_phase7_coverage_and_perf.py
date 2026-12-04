"""
Phase 7 tests: worker pipeline coverage, OTP & register coverage, buyers/matches
coverage, failure injection (Redis down, provider down), and contract regression.
"""
from datetime import date, timedelta

import pytest

from app.adapters.forecast import DemoBurnProvider, DemoForecastProvider, RealMLBurnProvider, get_burn_provider
from app.adapters.providers import BoundaryValidationError, ProviderUnavailableError
from app.core import config, otp, rate_limit, security
from app.workers import task_runner
from tests.test_api import auth, client, farmer_token, officer_token, requires_db


def test_burn_and_demo_providers(monkeypatch):
    monkeypatch.setattr(config.settings, "DEMO_MODE", True)
    assert isinstance(get_burn_provider(), DemoBurnProvider)
    assert DemoForecastProvider().get("PB-SNG-0142") is not None
    assert isinstance(DemoBurnProvider().verify("PB-SNG-0142"), list)

    monkeypatch.setattr(config.settings, "DEMO_MODE", False)
    assert isinstance(get_burn_provider(), RealMLBurnProvider)
    with pytest.raises(ProviderUnavailableError):
        DemoForecastProvider().get("PB-SNG-0142")
    with pytest.raises(ProviderUnavailableError):
        DemoBurnProvider().verify("PB-SNG-0142")


def test_provider_unavailable_and_boundary_handlers(monkeypatch):
    from app.api.v1 import decisions as dec_router

    def _raise_503(*_a, **_kw):
        raise ProviderUnavailableError("ML offline")

    def _raise_422(*_a, **_kw):
        raise BoundaryValidationError("bad value", field="distance_km")

    monkeypatch.setattr(dec_router, "get_decision_provider", _raise_503)
    r503 = client.post(
        "/api/v1/decisions/simulate?village_id=PB-SNG-0142",
        json={"distance_km": 10},
        headers=auth(officer_token()),
    )
    assert r503.status_code == 503
    assert r503.json()["detail"]["error"]["code"] == "PROVIDER_UNAVAILABLE"

    monkeypatch.setattr(dec_router, "get_decision_provider", _raise_422)
    r422 = client.post(
        "/api/v1/decisions/simulate?village_id=PB-SNG-0142",
        json={"distance_km": 10},
        headers=auth(officer_token()),
    )
    assert r422.status_code == 422
    assert r422.json()["detail"]["error"]["code"] == "VALIDATION_ERROR"


def test_redis_down_fallbacks(monkeypatch):
    monkeypatch.setattr(rate_limit, "_redis_client", lambda: None)
    monkeypatch.setattr(security, "_redis_client", lambda: None)
    monkeypatch.setattr(otp, "_redis_client", lambda: None)

    rate_limit.reset_rate_limit("fallback_bucket")
    rate_limit.check_rate_limit("fallback_bucket", max_attempts=2, window_seconds=60)
    rate_limit.check_rate_limit("fallback_bucket", max_attempts=2, window_seconds=60)
    with pytest.raises(Exception):
        rate_limit.check_rate_limit("fallback_bucket", max_attempts=2, window_seconds=60)

    tok = officer_token()
    payload = security.decode_access_token(tok)
    assert payload is not None
    security.revoke_token(payload)
    assert security.decode_access_token(tok) is None

    code = otp.issue_otp("+919999888877")
    assert otp.verify_otp("+919999888877", "000000") is False
    assert otp.verify_otp("+919999888877", code) is True


def test_infer_harvest_status():
    today = date(2025, 10, 15)
    assert task_runner._infer_harvest_status(date(2025, 10, 10), today) == "HARVESTED"
    assert task_runner._infer_harvest_status(date(2025, 10, 20), today) == "READY_SOON"
    assert task_runner._infer_harvest_status(date(2025, 11, 10), today) == "GROWING"


@requires_db
def test_otp_and_officer_register_flows():
    # Officer registers a farmer
    r_reg = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Reg Farmer",
            "phone": "+919876500001",
            "password": "Password123",
            "role": "farmer",
            "village_id": "PB-SNG-0142",
            "language": "en",
        },
        headers=auth(officer_token()),
    )
    assert r_reg.status_code in (201, 409)

    # Weak password rejected
    r_weak = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Weak",
            "phone": "+919876500002",
            "password": "password",
            "role": "farmer",
            "village_id": "PB-SNG-0142",
        },
        headers=auth(officer_token()),
    )
    assert r_weak.status_code == 400

    # Officer role registration rejected
    r_off = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Bad Officer",
            "phone": "+919876500003",
            "password": "Password123",
            "role": "officer",
        },
        headers=auth(officer_token()),
    )
    assert r_off.status_code == 403

    # Login with registered user
    r_login = client.post(
        "/api/v1/auth/login",
        json={"username": "+919876500001", "password": "Password123"},
    )
    assert r_login.status_code == 200

    # OTP request + verify
    r_req = client.post("/api/v1/auth/otp/request", json={"phone": "+919876500001"})
    assert r_req.status_code == 200
    assert "9876500001" not in r_req.json()["phone"]

    r_bad_otp = client.post("/api/v1/auth/otp/verify", json={"phone": "+919876500001", "code": "000000"})
    assert r_bad_otp.status_code == 401


@requires_db
def test_buyers_detail_and_patch():
    r_get = client.get("/api/v1/buyers/B-012", headers=auth(officer_token()))
    assert r_get.status_code == 200
    assert r_get.json()["id"] == "B-012"

    r_404 = client.get("/api/v1/buyers/NOPE", headers=auth(officer_token()))
    assert r_404.status_code == 404

    r_patch = client.patch(
        "/api/v1/buyers/B-012?price_per_tonne_inr=1550",
        headers=auth(officer_token()),
    )
    assert r_patch.status_code == 200
    assert r_patch.json()["price_per_tonne_inr"] == 1550.0


@requires_db
def test_worker_pipeline_single_village_idempotent(monkeypatch):
    from sqlalchemy import text
    from app.core.db import engine

    monkeypatch.setattr(config.settings, "DEMO_MODE", False)
    r_fc = task_runner._refresh_forecasts("PB-SNG-0142")
    assert r_fc["villages_refreshed"] == 1
    assert r_fc["errors"] == 0

    # Ensure a non-sample village row exists temporarily to exercise _compute_decisions, _run_matching, _daily_pipeline
    with engine.begin() as conn:
        conn.execute(text("UPDATE villages SET data_source = 'satellite' WHERE id = 'PB-SNG-0142'"))
    try:
        r_dec = task_runner._compute_decisions("PB-SNG-0142")
        assert r_dec["decisions_computed"] == 1
        assert r_dec["errors"] == 0

        r_match = task_runner._run_matching()
        assert r_match["errors"] == 0

        r_burn = task_runner._run_burn_check("PB-SNG-0142")
        assert r_burn["errors"] == 0

        r_pipe = task_runner._daily_pipeline()
        assert "forecasts" in r_pipe and "decisions" in r_pipe
    finally:
        with engine.begin() as conn:
            conn.execute(text("UPDATE villages SET data_source = 'sample' WHERE id = 'PB-SNG-0142'"))

    res, err = task_runner.run("unknown_job")
    assert res is None and err is not None


@requires_db
def test_contract_regression_all_original_fields():
    hdr = auth(officer_token())
    v = client.get("/api/v1/villages/PB-SNG-0142", headers=hdr).json()
    for k in ("village_id", "village_name", "district", "centroid", "paddy_area_ha", "harvest_status", "expected_harvest_date", "expected_straw_tonnes", "confidence"):
        assert k in v

    fc = client.get("/api/v1/villages/PB-SNG-0142/forecast", headers=hdr).json()
    for k in ("village_id", "village_name", "district", "season", "harvest", "straw", "confidence", "model_version", "generated_at"):
        assert k in fc

    dec = client.get("/api/v1/villages/PB-SNG-0142/decision", headers=hdr).json()
    for k in ("village_id", "per_tonne_inr", "best_option", "break_even_price_per_tonne_inr", "price_range_inr", "assumptions", "confidence", "generated_at"):
        assert k in dec

    matches = client.get("/api/v1/matches", headers=hdr).json()
    if matches:
        for k in ("match_id", "village_id", "status", "tonnes", "buyer", "baler", "truck", "pickup_date", "price_per_tonne_inr", "net_to_farmers_inr", "saving_vs_burning_note", "created_at"):
            assert k in matches[0]
