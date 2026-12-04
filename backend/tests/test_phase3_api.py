"""
Phase 3 tests: API completeness (pagination, GeoJSON + ETag, dashboard,
NDVI/weather series, burn review workflow, match stage machine, buyer capacity,
and provenance metadata).
"""
from tests.test_api import auth, buyer_token, client, farmer_token, officer_token, requires_db


@requires_db
def test_villages_pagination_filtering_sorting():
    r = client.get("/api/v1/villages?limit=2&offset=0&sort_by=village_id&sort_dir=asc", headers=auth(officer_token()))
    assert r.status_code == 200
    data = r.json()
    assert len(data) <= 2

    r_bad = client.get("/api/v1/villages?bbox=bad", headers=auth(officer_token()))
    assert r_bad.status_code == 400


@requires_db
def test_villages_geojson_and_etag():
    r1 = client.get("/api/v1/villages/geojson", headers=auth(officer_token()))
    assert r1.status_code == 200
    assert r1.json()["type"] == "FeatureCollection"
    etag = r1.headers.get("etag")
    assert etag

    r2 = client.get("/api/v1/villages/geojson", headers={**auth(officer_token()), "If-None-Match": etag})
    assert r2.status_code == 304

    # Farmer sees only own village
    r_f = client.get("/api/v1/villages/geojson", headers=auth(farmer_token("PB-SNG-0142")))
    assert r_f.status_code == 200
    assert len(r_f.json()["features"]) == 1
    assert r_f.json()["features"][0]["properties"]["village_id"] == "PB-SNG-0142"


@requires_db
def test_dashboard_summary_and_harvest_timeline():
    r_off = client.get("/api/v1/dashboard/summary", headers=auth(officer_token()))
    assert r_off.status_code == 200
    body = r_off.json()
    assert "villages_monitored" in body
    assert "tonnes_expected" in body
    assert "tonnes_matched" in body
    assert "burn_free_share" in body
    assert "high_risk_count" in body
    assert body["role_scope"] == "officer"

    r_f = client.get("/api/v1/dashboard/summary", headers=auth(farmer_token("PB-SNG-0142")))
    assert r_f.status_code == 200
    assert r_f.json()["villages_monitored"] == 1

    r_tl = client.get("/api/v1/dashboard/harvest-timeline", headers=auth(officer_token()))
    assert r_tl.status_code == 200
    assert isinstance(r_tl.json(), list)


@requires_db
def test_ndvi_and_weather_series_role_scoping():
    r_ok = client.get("/api/v1/villages/PB-SNG-0142/ndvi-series", headers=auth(farmer_token("PB-SNG-0142")))
    assert r_ok.status_code == 200
    assert isinstance(r_ok.json(), list)

    r_forb = client.get("/api/v1/villages/PB-TTN-0031/weather-series", headers=auth(farmer_token("PB-SNG-0142")))
    assert r_forb.status_code == 403


@requires_db
def test_burn_summary_and_review_workflow():
    r_sum = client.get("/api/v1/burn-events/summary", headers=auth(officer_token()))
    assert r_sum.status_code == 200
    assert "total_events" in r_sum.json()

    events = client.get("/api/v1/burn-events", headers=auth(officer_token())).json()
    if events:
        eid = events[0]["event_id"]
        # Farmer cannot review
        r_f = client.post(
            f"/api/v1/burn-events/{eid}/review",
            json={"review_status": "flagged"},
            headers=auth(farmer_token("PB-SNG-0142")),
        )
        assert r_f.status_code == 403

        r_off = client.post(
            f"/api/v1/burn-events/{eid}/review",
            json={"review_status": "field_team_dispatched", "review_notes": "Block officer notified"},
            headers=auth(officer_token()),
        )
        assert r_off.status_code == 200
        assert r_off.json()["review_status"] == "field_team_dispatched"


@requires_db
def test_match_summary_buyer_capacity_and_stage_transitions():
    r_sum = client.get("/api/v1/matches/summary", headers=auth(officer_token()))
    assert r_sum.status_code == 200
    assert "total_matches" in r_sum.json()

    r_cap = client.get("/api/v1/buyers/capacity", headers=auth(officer_token()))
    assert r_cap.status_code == 200
    assert isinstance(r_cap.json(), list)

    # Buyer sees only own capacity
    r_bcap = client.get("/api/v1/buyers/capacity", headers=auth(buyer_token("B-012")))
    assert r_bcap.status_code == 200
    assert all(item["buyer_id"] == "B-012" for item in r_bcap.json())

    # Stage transition on a CONFIRMED match
    confirmed = client.get("/api/v1/matches?status=CONFIRMED", headers=auth(officer_token())).json()
    if confirmed:
        mid = confirmed[0]["match_id"]
        # Invalid jump assigned -> delivered must fail with 409
        r_bad = client.post(
            f"/api/v1/matches/{mid}/stage",
            json={"fulfilment_stage": "delivered"},
            headers=auth(officer_token()),
        )
        assert r_bad.status_code == 409

        # Valid progression assigned -> baled -> in_transit -> delivered
        for stage in ("baled", "in_transit", "delivered"):
            r_ok = client.post(
                f"/api/v1/matches/{mid}/stage",
                json={"fulfilment_stage": stage},
                headers=auth(officer_token()),
            )
            assert r_ok.status_code == 200
            assert r_ok.json()["fulfilment_stage"] == stage
        assert r_ok.json()["status"] == "COMPLETED"


def test_meta_provenance():
    r = client.get("/api/v1/meta/provenance")
    assert r.status_code == 200
    body = r.json()
    assert body["platform"] == "Sunehri"
    assert "ground-truth" in body["ground_truth_warning"].lower()
    assert any(s["is_simulated"] is True for s in body["sources"])
