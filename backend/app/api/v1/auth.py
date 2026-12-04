"""
Auth router:
  POST /auth/login            – rate-limited login, constant-time dummy check, access+refresh JWTs
  POST /auth/refresh          – rotate refresh token
  POST /auth/logout           – revoke current access (and optional refresh) token
  POST /auth/register         – officer-only user provisioning
  POST /auth/invites          – officer-issued invite code bound to village_id or buyer_id
  POST /auth/register-invite  – redeem invite code (no self-claim of village_id/buyer_id)
  POST /auth/otp/request      – rate-limited OTP dispatch (log-only in dev)
  POST /auth/otp/verify       – verify OTP and issue tokens for registered user
  GET  /auth/me               – return own profile
"""
from __future__ import annotations

import logging
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Request
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.deps import CurrentUser, OfficerUser, oauth2_scheme
from app.core.errors import api_error, bad_request, not_found, unauthenticated
from app.core.otp import issue_otp, normalize_phone, verify_otp
from app.core.rate_limit import check_rate_limit, reset_rate_limit
from app.core.security import (
    constant_time_dummy_verify,
    create_access_token,
    create_refresh_token,
    decode_access_token,
    decode_refresh_token,
    hash_password,
    mask_phone,
    revoke_token,
    validate_password_strength,
    verify_password,
)
from app.schemas.auth import (
    InviteCreateRequest,
    InviteRegisterRequest,
    InviteResponse,
    LoginRequest,
    LogoutRequest,
    OTPRequest,
    OTPVerifyRequest,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
)
from app.services.audit import log_action

router = APIRouter(prefix="/auth", tags=["auth"])
logger = logging.getLogger("auth")


def _find_user(conn, username: str):
    """Lookup by phone or email (whichever matches)."""
    norm = normalize_phone(username)
    digits10 = norm[-10:] if len(norm) >= 10 else norm
    return conn.execute(
        text("""
            SELECT id, name, role, password_hash, village_id, buyer_id
            FROM users
            WHERE phone = :u
               OR email = :u
               OR phone = :norm
               OR (:d10 <> '' AND RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g'), 10) = :d10)
            LIMIT 1
        """),
        {"u": username, "norm": norm, "d10": digits10},
    ).mappings().first()


def _client_key(request: Request, suffix: str) -> str:
    ip = request.client.host if request.client else "unknown"
    return f"{ip}:{suffix}"


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, request: Request, db: Session = Depends(get_db)):
    check_rate_limit(f"login:{_client_key(request, body.username)}", max_attempts=10, window_seconds=300)

    with db.connection() as conn:
        user = _find_user(conn, body.username)

    if user is None:
        constant_time_dummy_verify(body.password)
        logger.info("Failed login attempt for unknown user (%s)", mask_phone(body.username))
        raise api_error(401, "INVALID_CREDENTIALS", "Incorrect username or password.", "username")

    if not verify_password(body.password, user["password_hash"]):
        logger.info("Failed login attempt for user_id=%s", user["id"])
        raise api_error(401, "INVALID_CREDENTIALS", "Incorrect username or password.", "username")

    reset_rate_limit(f"login:{_client_key(request, body.username)}")

    claims = {
        "sub": str(user["id"]),
        "role": user["role"],
        "village_id": user["village_id"],
        "buyer_id": user["buyer_id"],
    }
    access = create_access_token(claims)
    refresh = create_refresh_token(claims)
    log_action(
        user_id=int(user["id"]),
        action="login",
        entity="user",
        entity_id=str(user["id"]),
    )
    return TokenResponse(
        access_token=access,
        refresh_token=refresh,
        role=user["role"],
        user_id=user["id"],
        name=user["name"],
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_tokens(body: RefreshRequest, db: Session = Depends(get_db)):
    payload = decode_refresh_token(body.refresh_token)
    if payload is None:
        raise unauthenticated()

    uid = int(payload.get("sub", 0))
    with db.connection() as conn:
        user = conn.execute(
            text("SELECT id, name, role, village_id, buyer_id FROM users WHERE id = :uid"),
            {"uid": uid},
        ).mappings().first()
    if user is None:
        raise unauthenticated()

    revoke_token(payload)
    claims = {
        "sub": str(user["id"]),
        "role": user["role"],
        "village_id": user["village_id"],
        "buyer_id": user["buyer_id"],
    }
    return TokenResponse(
        access_token=create_access_token(claims),
        refresh_token=create_refresh_token(claims),
        role=user["role"],
        user_id=user["id"],
        name=user["name"],
    )


@router.post("/logout")
def logout(
    _user: CurrentUser,
    body: LogoutRequest | None = None,
    token: str | None = Depends(oauth2_scheme),
):
    if token:
        payload = decode_access_token(token)
        if payload:
            revoke_token(payload)
    if body and body.refresh_token:
        r_payload = decode_refresh_token(body.refresh_token)
        if r_payload:
            revoke_token(r_payload)
    log_action(
        user_id=int(_user.get("sub", 0)),
        action="logout",
        entity="user",
        entity_id=str(_user.get("sub")),
    )
    return {"status": "logged_out"}


@router.post("/register", response_model=TokenResponse, status_code=201)
def register(
    body: RegisterRequest,
    _officer: OfficerUser,
    db: Session = Depends(get_db),
):
    """Officer-only account provisioning for farmers and buyers."""
    if body.role == "officer":
        raise api_error(403, "OFFICER_REGISTRATION_CLOSED", "Officer accounts are created by administrators only.")
    if not body.phone and not body.email:
        raise bad_request("MISSING_FIELD", "Either phone or email is required.", "phone")
    if body.role == "farmer" and not body.village_id:
        raise bad_request("MISSING_FIELD", "village_id is required for farmers.", "village_id")
    if body.role == "buyer" and not body.buyer_id:
        raise bad_request("MISSING_FIELD", "buyer_id is required for buyers.", "buyer_id")

    pw_err = validate_password_strength(body.password)
    if pw_err:
        raise bad_request("WEAK_PASSWORD", pw_err, "password")

    with db.connection() as conn:
        if body.role == "farmer":
            if not conn.execute(text("SELECT 1 FROM villages WHERE id = :vid"), {"vid": body.village_id}).first():
                raise not_found("village", "village_id")
        if body.role == "buyer":
            if not conn.execute(text("SELECT 1 FROM buyers WHERE id = :bid"), {"bid": body.buyer_id}).first():
                raise not_found("buyer", "buyer_id")

        exists = conn.execute(
            text("SELECT 1 FROM users WHERE (phone IS NOT NULL AND phone=:ph) OR (email IS NOT NULL AND email=:em) LIMIT 1"),
            {"ph": body.phone, "em": body.email},
        ).first()
        if exists:
            raise api_error(409, "USER_EXISTS", "A user with this phone or email already exists.")

        result = conn.execute(
            text("""
                INSERT INTO users (name, phone, email, password_hash, role, village_id, buyer_id, language)
                VALUES (:name, :phone, :email, :pw, :role, :vid, :bid, :lang)
                RETURNING id
            """),
            {
                "name": body.name, "phone": body.phone, "email": body.email,
                "pw": hash_password(body.password), "role": body.role,
                "vid": body.village_id, "bid": body.buyer_id, "lang": body.language,
            },
        )
        conn.commit()
        user_id = result.scalar()

    claims = {"sub": str(user_id), "role": body.role, "village_id": body.village_id, "buyer_id": body.buyer_id}
    log_action(
        user_id=int(_officer.get("sub", 0)),
        action="register_user",
        entity="user",
        entity_id=str(user_id),
        details={"new_role": body.role},
    )
    return TokenResponse(
        access_token=create_access_token(claims),
        refresh_token=create_refresh_token(claims),
        role=body.role,
        user_id=user_id,
        name=body.name,
    )


@router.post("/invites", response_model=InviteResponse, status_code=201)
def create_invite(
    body: InviteCreateRequest,
    _officer: OfficerUser,
    db: Session = Depends(get_db),
):
    """Officer-issued invite code bound to a specific village_id or buyer_id."""
    if body.role == "farmer" and not body.village_id:
        raise bad_request("MISSING_FIELD", "village_id is required for farmer invites.", "village_id")
    if body.role == "buyer" and not body.buyer_id:
        raise bad_request("MISSING_FIELD", "buyer_id is required for buyer invites.", "buyer_id")

    code = f"SUN-{secrets.token_urlsafe(6).upper()}"
    expires_at = datetime.now(timezone.utc) + timedelta(hours=body.expires_in_hours)

    with db.connection() as conn:
        if body.role == "farmer":
            if not conn.execute(text("SELECT 1 FROM villages WHERE id = :vid"), {"vid": body.village_id}).first():
                raise not_found("village", "village_id")
        if body.role == "buyer":
            if not conn.execute(text("SELECT 1 FROM buyers WHERE id = :bid"), {"bid": body.buyer_id}).first():
                raise not_found("buyer", "buyer_id")

        conn.execute(
            text("""
                INSERT INTO invite_codes (code, role, village_id, buyer_id, created_by, expires_at)
                VALUES (:code, :role, :vid, :bid, :uid, :exp)
            """),
            {
                "code": code,
                "role": body.role,
                "vid": body.village_id if body.role == "farmer" else None,
                "bid": body.buyer_id if body.role == "buyer" else None,
                "uid": int(_officer.get("sub", 0)),
                "exp": expires_at,
            },
        )
        conn.commit()

    log_action(
        user_id=int(_officer.get("sub", 0)),
        action="invite.create",
        entity="invite_code",
        entity_id=code,
        details={"role": body.role, "village_id": body.village_id, "buyer_id": body.buyer_id},
    )
    return InviteResponse(
        code=code,
        role=body.role,
        village_id=body.village_id if body.role == "farmer" else None,
        buyer_id=body.buyer_id if body.role == "buyer" else None,
        expires_at=expires_at,
    )


@router.post("/register-invite", response_model=TokenResponse, status_code=201)
def register_via_invite(
    body: InviteRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Redeem an officer-issued invite code. Prevents self-claiming arbitrary villages/buyers."""
    check_rate_limit(f"register_invite:{_client_key(request, 'reg')}", max_attempts=10, window_seconds=300)

    if not body.phone and not body.email:
        raise bad_request("MISSING_FIELD", "Either phone or email is required.", "phone")
    pw_err = validate_password_strength(body.password)
    if pw_err:
        raise bad_request("WEAK_PASSWORD", pw_err, "password")

    with db.connection() as conn:
        inv = conn.execute(
            text("""
                SELECT code, role, village_id, buyer_id, expires_at, used_at
                FROM invite_codes
                WHERE code = :code
            """),
            {"code": body.invite_code.strip()},
        ).mappings().first()

        if inv is None or inv["used_at"] is not None or inv["expires_at"] < datetime.now(timezone.utc):
            raise api_error(400, "INVALID_INVITE", "Invite code is invalid or expired.", "invite_code")

        exists = conn.execute(
            text("SELECT 1 FROM users WHERE (phone IS NOT NULL AND phone=:ph) OR (email IS NOT NULL AND email=:em) LIMIT 1"),
            {"ph": body.phone, "em": body.email},
        ).first()
        if exists:
            raise api_error(409, "USER_EXISTS", "A user with this phone or email already exists.")

        user_id = conn.execute(
            text("""
                INSERT INTO users (name, phone, email, password_hash, role, village_id, buyer_id, language)
                VALUES (:name, :phone, :email, :pw, :role, :vid, :bid, :lang)
                RETURNING id
            """),
            {
                "name": body.name, "phone": body.phone, "email": body.email,
                "pw": hash_password(body.password), "role": inv["role"],
                "vid": inv["village_id"], "bid": inv["buyer_id"], "lang": body.language,
            },
        ).scalar()

        conn.execute(
            text("UPDATE invite_codes SET used_at = NOW(), used_by = :uid WHERE code = :code"),
            {"uid": user_id, "code": inv["code"]},
        )
        conn.commit()

    claims = {"sub": str(user_id), "role": inv["role"], "village_id": inv["village_id"], "buyer_id": inv["buyer_id"]}
    log_action(
        user_id=int(user_id),
        action="register_invite",
        entity="user",
        entity_id=str(user_id),
        details={"role": inv["role"]},
    )
    return TokenResponse(
        access_token=create_access_token(claims),
        refresh_token=create_refresh_token(claims),
        role=inv["role"],
        user_id=user_id,
        name=body.name,
    )


@router.post("/otp/request")
def request_otp(body: OTPRequest, request: Request):
    norm_phone = normalize_phone(body.phone)
    check_rate_limit(f"otp_req:{_client_key(request, norm_phone)}", max_attempts=5, window_seconds=300)
    code = issue_otp(norm_phone)
    resp = {"status": "sent", "phone": mask_phone(norm_phone)}
    if settings.DEMO_MODE and (settings.OTP_PROVIDER or "log").strip().lower() == "log":
        resp["dev_code"] = code
    return resp


@router.post("/otp/verify", response_model=TokenResponse)
def verify_otp_login(body: OTPVerifyRequest, request: Request, db: Session = Depends(get_db)):
    check_rate_limit(f"otp_ver:{_client_key(request, body.phone)}", max_attempts=5, window_seconds=300)
    if not verify_otp(body.phone, body.code):
        raise api_error(401, "INVALID_OTP", "Invalid or expired OTP code.", "code")

    with db.connection() as conn:
        user = _find_user(conn, body.phone)
    if user is None:
        raise api_error(404, "USER_NOT_FOUND", "No registered account for this phone number.", "phone")

    claims = {"sub": str(user["id"]), "role": user["role"], "village_id": user["village_id"], "buyer_id": user["buyer_id"]}
    log_action(user_id=int(user["id"]), action="login_otp", entity="user", entity_id=str(user["id"]))
    return TokenResponse(
        access_token=create_access_token(claims),
        refresh_token=create_refresh_token(claims),
        role=user["role"],
        user_id=user["id"],
        name=user["name"],
    )


@router.get("/me", tags=["auth"])
def me(user: CurrentUser, db: Session = Depends(get_db)):
    """Return own profile. Used by the frontend to restore session."""
    uid = int(user.get("sub", 0))
    with db.connection() as conn:
        row = conn.execute(
            text("""
                SELECT id, name, phone, email, role, village_id, buyer_id, language
                FROM users
                WHERE id = :uid
            """),
            {"uid": uid},
        ).mappings().first()
    if row is None:
        raise not_found("user", "id")
    return dict(row)
