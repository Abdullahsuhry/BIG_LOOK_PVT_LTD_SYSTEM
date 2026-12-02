from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_user, get_db
from backend.app.core.config import settings
from backend.app.core.security import create_access_token, create_refresh_token, decode_token
from backend.app.models.user import User
from backend.app.schemas.auth import (
    LoginOTPVerifyRequest,
    LoginRequest,
    LoginResponse,
    OTPRequest,
    OTPVerifyRequest,
    PasswordSetupRequest,
    RefreshTokenRequest,
    TokenResponse,
    UserOut,
)
from backend.app.services.auth_service import AuthService

router = APIRouter()


@router.post("/bootstrap", response_model=UserOut)
def bootstrap_admin(db: Session = Depends(get_db)):
    """
    Provisions or verifies the primary administrator (abdullah10411abd@gmail.com).
    Does not allow arbitrary open registration.
    """
    admin = AuthService.bootstrap_super_admin(db)
    return admin


@router.post("/otp/request")
def request_otp(data: OTPRequest, db: Session = Depends(get_db)):
    """
    Generates a secure 6-digit random OTP for administrator or user,
    stores its cryptographic hash, and sends via email.
    """
    res = AuthService.request_otp(db, email=data.email, purpose=data.purpose)
    if len(res) == 3:
        success, message, dev_otp = res
    else:
        success, message = res
        dev_otp = None
    response_data = {"success": success, "message": message}
    if dev_otp:
        response_data["dev_otp"] = dev_otp
    return response_data


@router.post("/otp/verify")
def verify_otp(data: OTPVerifyRequest, db: Session = Depends(get_db)):
    """
    Verifies the user's 6-digit OTP against its stored hash.
    Enforces expiration (5 mins) and attempt limits (3 max).
    """
    is_valid = AuthService.verify_otp(db, email=data.email, plain_otp=data.otp, purpose=data.purpose)
    return {"success": is_valid, "message": "OTP verified successfully."}


@router.post("/setup-password", response_model=TokenResponse)
def setup_password(data: PasswordSetupRequest, db: Session = Depends(get_db)):
    """
    Creates password with Argon2id after successful OTP verification during first login.
    Activates the account and returns JWT session tokens.
    """
    user = AuthService.setup_password_with_otp(
        db,
        email=data.email,
        otp=data.otp,
        password=data.password,
        password_confirmation=data.password_confirmation
    )

    access_token = create_access_token(user.id, claims={"email": user.email, "role": "admin"})
    refresh_token = create_refresh_token(user.id)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        user=user
    )


@router.post("/login")
def login(data: LoginRequest, db: Session = Depends(get_db)):
    """
    Two-Factor Authentication (2FA) Password Login:
    Step 1: Authenticates email and password. If credentials match, automatically dispatches
    a cryptographically secure 6-digit OTP code to the user's login email.
    Step 2: If OTP is provided, verifies it and returns JWT session tokens.
    """
    if data.otp:
        access_token, refresh_token, user = AuthService.verify_login_otp_and_issue_tokens(
            db, email=data.email, otp=data.otp
        )
        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            token_type="bearer",
            user=user
        )

    user = AuthService.validate_credentials(db, email=data.email, password=data.password)
    _, message, dev_otp = AuthService.request_login_otp(db, user)

    return LoginResponse(
        otp_required=True,
        email=user.email,
        full_name=user.full_name,
        message=message,
        dev_otp=dev_otp
    )


@router.post("/login/verify-otp", response_model=TokenResponse)
def verify_login_otp(data: LoginOTPVerifyRequest, db: Session = Depends(get_db)):
    """
    Step 2 of 2FA login: Verifies the 6-digit OTP sent to the user's email and issues JWT session tokens.
    """
    access_token, refresh_token, user = AuthService.verify_login_otp_and_issue_tokens(
        db, email=data.email, otp=data.otp
    )
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        user=user
    )



@router.post("/refresh", response_model=TokenResponse)
def refresh_access_token(data: RefreshTokenRequest, db: Session = Depends(get_db)):
    """
    Exchanges a valid refresh token for a fresh access token and rotated refresh token.
    Keeps long-running Shop POS Monitors authenticated without interrupting checkout.
    """
    payload = decode_token(data.refresh_token)
    if not payload or payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token. Please sign in again."
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token payload.")

    user = db.query(User).filter(User.id == int(user_id)).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account inactive or missing.")

    role_claim = "admin" if (user.is_superuser or any(r.name in ["Super Admin", "Admin"] for r in user.roles)) else "user"
    access_token = create_access_token(user.id, claims={"email": user.email, "role": role_claim})
    refresh_token = create_refresh_token(user.id)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        user=user
    )


@router.get("/me", response_model=UserOut)
def read_current_user(current_user: User = Depends(get_current_user)):
    """
    Returns the authenticated user's profile and permissions.
    """
    return current_user

