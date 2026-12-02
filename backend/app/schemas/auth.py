from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field


class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    phone: Optional[str] = None


class UserCreate(UserBase):
    password: Optional[str] = None
    role_names: Optional[List[str]] = ["Customer"]


class UserRoleUpdate(BaseModel):
    role_names: List[str]


class UserStatusUpdate(BaseModel):
    is_active: bool



class RoleOut(BaseModel):
    id: int
    name: str
    description: Optional[str] = None

    class Config:
        from_attributes = True


class PermissionOut(BaseModel):
    id: int
    code: str
    name: str
    module: str
    description: Optional[str] = None

    class Config:
        from_attributes = True


class UserOut(UserBase):
    id: int
    is_active: bool
    is_superuser: bool
    is_first_login_done: bool
    created_at: datetime
    roles: List[RoleOut] = []

    class Config:
        from_attributes = True


class LoginRequest(BaseModel):
    email: EmailStr
    password: str
    otp: Optional[str] = None


class LoginResponse(BaseModel):
    otp_required: bool = True
    email: str
    full_name: Optional[str] = None
    message: str
    dev_otp: Optional[str] = None


class LoginOTPVerifyRequest(BaseModel):
    email: EmailStr
    otp: str = Field(..., min_length=6, max_length=6)



class OTPRequest(BaseModel):
    email: EmailStr
    purpose: str = "first_login"  # first_login, password_reset, mfa


class OTPVerifyRequest(BaseModel):
    email: EmailStr
    otp: str = Field(..., min_length=6, max_length=6)
    purpose: str = "first_login"


class PasswordSetupRequest(BaseModel):
    email: EmailStr
    otp: str = Field(..., min_length=6, max_length=6)
    password: str = Field(..., min_length=8)
    password_confirmation: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserOut


class RefreshTokenRequest(BaseModel):
    refresh_token: str

