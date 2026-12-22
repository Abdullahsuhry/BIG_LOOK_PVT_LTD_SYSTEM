import os
import sys
sys.path.insert(0, os.path.abspath("."))

from datetime import datetime, timedelta, timezone
import pytest
from fastapi import HTTPException
from backend.app.api.auth import login, request_otp, setup_password, verify_otp
from backend.app.core.config import settings
from backend.app.models.user import OTPRecord, User
from backend.app.schemas.auth import LoginRequest, OTPRequest, OTPVerifyRequest, PasswordSetupRequest
from backend.app.services.email_service import DEV_SENT_EMAILS


def test_admin_bootstrap_and_otp_workflow(db):
    # 1. Verify admin bootstrap exists
    admin = db.query(User).filter(User.email == settings.SUPER_ADMIN_EMAIL).first()
    assert admin is not None
    assert admin.is_active is True

    # 2. Request OTP via API
    req = OTPRequest(email=settings.SUPER_ADMIN_EMAIL, purpose="first_login")
    resp = request_otp(data=req, db=db)
    assert resp["success"] is True

    # Verify email was captured in dev mailer
    assert len(DEV_SENT_EMAILS) > 0
    latest_email = DEV_SENT_EMAILS[-1]
    assert latest_email["to"] == settings.SUPER_ADMIN_EMAIL

    # Extract 6-digit plain OTP
    subject = latest_email["subject"]
    plain_otp = subject.split(":")[-1].strip()
    assert len(plain_otp) == 6

    # 3. Test incorrect OTP fails
    with pytest.raises(HTTPException) as excinfo:
        verify_otp(data=OTPVerifyRequest(email=settings.SUPER_ADMIN_EMAIL, otp="000000", purpose="first_login"), db=db)
    assert excinfo.value.status_code == 400
    assert "Invalid OTP" in excinfo.value.detail

    # 4. Test correct OTP succeeds
    verify_resp = verify_otp(data=OTPVerifyRequest(email=settings.SUPER_ADMIN_EMAIL, otp=plain_otp, purpose="first_login"), db=db)
    assert verify_resp["success"] is True

    # 5. Request new OTP for password setup
    otp_rec = db.query(OTPRecord).filter(OTPRecord.email == settings.SUPER_ADMIN_EMAIL).order_by(OTPRecord.id.desc()).first()
    otp_rec.created_at = datetime.now(timezone.utc) - timedelta(seconds=70)
    db.commit()

    request_otp(data=OTPRequest(email=settings.SUPER_ADMIN_EMAIL, purpose="first_login"), db=db)
    plain_otp2 = DEV_SENT_EMAILS[-1]["subject"].split(":")[-1].strip()

    # 6. Setup Password with OTP
    setup_data = PasswordSetupRequest(
        email=settings.SUPER_ADMIN_EMAIL,
        otp=plain_otp2,
        password="SuperAdmin@2026!",
        password_confirmation="SuperAdmin@2026!"
    )
    token_resp = setup_password(data=setup_data, db=db)
    assert token_resp.access_token is not None
    assert token_resp.user.is_first_login_done is True

    # 7. Subsequent login with email and password (triggers 2FA OTP)
    login_req = LoginRequest(email=settings.SUPER_ADMIN_EMAIL, password="SuperAdmin@2026!")
    login_resp = login(data=login_req, db=db)
    assert login_resp.otp_required is True
    assert login_resp.email == settings.SUPER_ADMIN_EMAIL

    # 8. Complete 2FA login verification with dispatched 6-digit OTP
    from backend.app.api.auth import verify_login_otp
    from backend.app.schemas.auth import LoginOTPVerifyRequest

    sent_otp = DEV_SENT_EMAILS[-1]["subject"].split(":")[-1].strip()
    verify_login_req = LoginOTPVerifyRequest(email=settings.SUPER_ADMIN_EMAIL, otp=sent_otp)
    token_resp2 = verify_login_otp(data=verify_login_req, db=db)
    assert token_resp2.access_token is not None
    assert token_resp2.user.email == settings.SUPER_ADMIN_EMAIL


def test_otp_resend_cooldown(db):
    # Invalidate prior OTPs to start clean
    db.query(OTPRecord).filter(OTPRecord.email == settings.SUPER_ADMIN_EMAIL).delete()
    db.commit()

    # Request OTP 1
    req = OTPRequest(email=settings.SUPER_ADMIN_EMAIL, purpose="first_login")
    resp1 = request_otp(data=req, db=db)
    assert resp1["success"] is True

    # Immediate second request should trigger 429
    with pytest.raises(HTTPException) as excinfo:
        request_otp(data=req, db=db)
    assert excinfo.value.status_code == 429
    assert "Please wait" in excinfo.value.detail


def test_refresh_access_token_flow(db):
    from backend.app.api.auth import refresh_access_token
    from backend.app.core.security import create_refresh_token, decode_token
    from backend.app.schemas.auth import RefreshTokenRequest

    admin = db.query(User).filter(User.email == settings.SUPER_ADMIN_EMAIL).first()
    assert admin is not None

    ref_tok = create_refresh_token(admin.id)
    res = refresh_access_token(data=RefreshTokenRequest(refresh_token=ref_tok), db=db)
    assert res.access_token is not None
    assert res.refresh_token is not None
    decoded = decode_token(res.access_token)
    assert decoded["type"] == "access"
    assert decoded["sub"] == str(admin.id)

    # Passing an access token as a refresh token must fail cleanly
    with pytest.raises(HTTPException) as exc:
        refresh_access_token(data=RefreshTokenRequest(refresh_token=res.access_token), db=db)
    assert exc.value.status_code == 401


def test_case_insensitive_email_and_offline_otp_fallback(db, monkeypatch):
    """Verifies case-insensitive email lookup and automatic on-screen OTP fallback if SMTP fails."""
    from backend.app.core.config import settings
    from backend.app.models.user import OTPRecord
    from backend.app.services.auth_service import AuthService
    from backend.app.services.email_service import email_service

    admin = AuthService.bootstrap_super_admin(db)
    db.query(OTPRecord).filter(OTPRecord.user_id == admin.id).delete()
    db.commit()

    monkeypatch.setattr(settings, "DEV_EMAIL_CAPTURE", False)
    monkeypatch.setattr(email_service, "send_otp_email", lambda **kwargs: False)

    ok, msg, fallback_otp = AuthService.request_otp(
        db, email=f"  {admin.email.upper()}  ", purpose="reset_password"
    )
    assert ok is True
    assert fallback_otp is not None and len(fallback_otp) == 6
    assert "unavailable offline" in msg.lower()

    verified = AuthService.verify_otp(
        db, email=admin.email.capitalize(), plain_otp=fallback_otp, purpose="reset_password"
    )
    assert verified is True
