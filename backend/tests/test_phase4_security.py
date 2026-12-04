"""
Phase 4 tests: Security hardening, PyJWT claims & revocation, invite-code onboarding,
OTP flow, rate limiting, security headers, phone masking, and full RBAC/IDOR matrix.
"""
import pytest

from app.core.rate_limit import reset_rate_limit
from app.core.security import decode_access_token, mask_phone
from tests.test_api import auth, buyer_token, client, farmer_token, officer_token, requires_db


def test_security_headers_and_request_id():
    r = client.get("/api/v1/meta/provenance", headers={"X-Request-ID": "test-req-123"})
    assert r.status_code == 200
    assert r.headers.get("x-request-id") == "test-req-123"
    assert r.headers.get("x-content-type-options") == "nosniff"
    assert r.headers.get("x-frame-options") == "DENY"
    assert "frame-ancestors 'none'" in r.headers.get("content-security-policy", "")
    assert r.headers.get("referrer-policy") == "strict-origin-when-cross-origin"


def test_oversized_body_returns_413():
    r = client.post(
        "/api/v1/auth/login",
        headers={"Content-Length": str(10 * 1024 * 1024), "Content-Type": "application/json"},
        content=b"{}",
    )
    assert r.status_code == 413


def test_jwt_claims_iss_aud_jti():
    tok = officer_token()
    payload = decode_access_token(tok)
    assert payload is not None
    assert payload["iss"] == "sunehri-api"
    assert payload["aud"] == "sunehri-clients"
    assert payload["token_type"] == "access"
    assert payload["jti"]


def test_phone_masking():
    assert mask_phone("+919876543210") == "+91******3210"
    assert mask_phone("1234") == "****"
    assert mask_phone(None) == "***"


@requires_db
def test_invite_registration_and_single_use():
    # Officer creates farmer invite bound to PB-SNG-0142
    r_inv = client.post(
        "/api/v1/auth/invites",
        json={"role": "farmer", "village_id": "PB-SNG-0142", "expires_in_hours": 24},
        headers=auth(officer_token()),
    )
    assert r_inv.status_code == 201
    code = r_inv.json()["code"]

    # Farmer cannot create invites
    r_forb = client.post(
        "/api/v1/auth/invites",
        json={"role": "farmer", "village_id": "PB-SNG-0142"},
        headers=auth(farmer_token("PB-SNG-0142")),
    )
    assert r_forb.status_code == 403

    # Redeem invite (cannot pass village_id; gets PB-SNG-0142 from invite)
    r_reg = client.post(
        "/api/v1/auth/register-invite",
        json={
            "invite_code": code,
            "name": "Invited Farmer",
            "phone": "+919811122233",
            "password": "Password123",
            "language": "pa",
        },
    )
    assert r_reg.status_code == 201
    tok = r_reg.json()["access_token"]
    refresh = r_reg.json()["refresh_token"]
    assert tok and refresh

    # Verify user is bound to PB-SNG-0142, not another village
    r_me = client.get("/api/v1/auth/me", headers=auth(tok))
    assert r_me.status_code == 200
    assert r_me.json()["village_id"] == "PB-SNG-0142"

    # Second redemption of same invite fails
    r_dup = client.post(
        "/api/v1/auth/register-invite",
        json={
            "invite_code": code,
            "name": "Second Farmer",
            "phone": "+919811122244",
            "password": "Password123",
        },
    )
    assert r_dup.status_code == 400

    # Refresh token rotation
    r_ref = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
    assert r_ref.status_code == 200
    new_tok = r_ref.json()["access_token"]

    # Old refresh token is revoked
    r_ref_old = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
    assert r_ref_old.status_code == 401

    # Logout revokes access token
    r_out = client.post("/api/v1/auth/logout", headers=auth(new_tok))
    assert r_out.status_code == 200
    assert client.get("/api/v1/auth/me", headers=auth(new_tok)).status_code == 401


@requires_db
def test_login_rate_limiting():
    reset_rate_limit("login:testclient:nonexistent_rl_user")
    for _ in range(10):
        r = client.post("/api/v1/auth/login", json={"username": "nonexistent_rl_user", "password": "wrongpassword"})
        assert r.status_code == 401
    r_429 = client.post("/api/v1/auth/login", json={"username": "nonexistent_rl_user", "password": "wrongpassword"})
    assert r_429.status_code == 429
    assert "retry-after" in r_429.headers


@requires_db
@pytest.mark.parametrize(
    "method,path,role,expected",
    [
        ("GET", "/api/v1/villages", "anon", 401),
        ("GET", "/api/v1/villages/PB-SNG-0142", "farmer_own", 200),
        ("GET", "/api/v1/villages/PB-TTN-0031", "farmer_own", 403),
        ("GET", "/api/v1/villages/PB-SNG-0142/forecast", "farmer_own", 200),
        ("GET", "/api/v1/villages/PB-TTN-0031/forecast", "farmer_own", 403),
        ("GET", "/api/v1/villages/PB-SNG-0142/forecast", "buyer", 403),
        ("GET", "/api/v1/villages/PB-SNG-0142/decision", "farmer_own", 200),
        ("GET", "/api/v1/villages/PB-TTN-0031/decision", "farmer_own", 403),
        ("GET", "/api/v1/villages/PB-SNG-0142/decision", "buyer", 403),
        ("GET", "/api/v1/buyers", "farmer_own", 200),
        ("GET", "/api/v1/buyers", "buyer", 403),
        ("POST", "/api/v1/jobs/run", "farmer_own", 403),
        ("POST", "/api/v1/jobs/run", "buyer", 403),
        ("GET", "/api/v1/notifications", "farmer_own", 200),
        ("GET", "/api/v1/notifications", "officer", 200),
    ],
)
def test_rbac_idor_matrix(method, path, role, expected):
    headers = {}
    if role == "officer":
        headers = auth(officer_token())
    elif role == "farmer_own":
        headers = auth(farmer_token("PB-SNG-0142"))
    elif role == "buyer":
        headers = auth(buyer_token("B-012"))
    r = client.request(method, path, headers=headers)
    assert r.status_code == expected, f"{method} {path} as {role} -> {r.status_code} (expected {expected})"
