"""Auth request / response shapes."""
from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    """Accepts either phone or email as username."""
    username: str = Field(..., description="Phone number or email address")
    password: str = Field(..., min_length=4)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    role: Literal["officer", "farmer", "buyer"]
    user_id: int
    name: str


class RefreshRequest(BaseModel):
    refresh_token: str


class LogoutRequest(BaseModel):
    refresh_token: Optional[str] = None


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    phone: str | None = Field(None, pattern=r"^\+?\d{7,15}$")
    email: str | None = None
    password: str = Field(..., min_length=8)
    role: Literal["officer", "farmer", "buyer"]
    village_id: str | None = None   # required for farmer
    buyer_id: str | None = None     # required for buyer
    language: Literal["en", "hi", "pa"] = "en"


class InviteCreateRequest(BaseModel):
    role: Literal["farmer", "buyer"]
    village_id: str | None = None
    buyer_id: str | None = None
    expires_in_hours: int = Field(72, ge=1, le=720)


class InviteResponse(BaseModel):
    code: str
    role: Literal["farmer", "buyer"]
    village_id: str | None = None
    buyer_id: str | None = None
    expires_at: datetime


class InviteRegisterRequest(BaseModel):
    invite_code: str = Field(..., min_length=6, max_length=64)
    name: str = Field(..., min_length=2, max_length=120)
    phone: str | None = Field(None, pattern=r"^\+?\d{7,15}$")
    email: str | None = None
    password: str = Field(..., min_length=8)
    language: Literal["en", "hi", "pa"] = "en"


class OTPRequest(BaseModel):
    phone: str = Field(..., pattern=r"^\+?\d{7,15}$")


class OTPVerifyRequest(BaseModel):
    phone: str = Field(..., pattern=r"^\+?\d{7,15}$")
    code: str = Field(..., min_length=6, max_length=6)
