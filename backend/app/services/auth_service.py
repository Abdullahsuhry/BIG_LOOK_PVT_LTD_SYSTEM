import secrets
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Tuple
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.security import (
    create_access_token,
    create_refresh_token,
    generate_otp,
    get_password_hash,
    hash_otp,
    verify_otp_hash,
    verify_password,
)
from backend.app.models.user import AuditLog, OTPRecord, Permission, Role, User
from backend.app.services.email_service import email_service


class AuthService:
    @staticmethod
    def bootstrap_super_admin(db: Session) -> User:
        """Provisions or updates the initial administrator account."""
        admin = db.query(User).filter(User.email == settings.SUPER_ADMIN_EMAIL).first()
        
        # Ensure Super Admin role exists
        admin_role = db.query(Role).filter(Role.name == "Super Admin").first()
        if not admin_role:
            admin_role = Role(
                name="Super Admin",
                description="Unrestricted enterprise administration and security control"
            )
            db.add(admin_role)
            db.flush()

        if not admin:
            admin = User(
                email=settings.SUPER_ADMIN_EMAIL,
                full_name=settings.SUPER_ADMIN_NAME,
                phone=settings.SUPER_ADMIN_PHONE,
                hashed_password=None,  # Must be set during first OTP login
                is_active=True,
                is_superuser=True,
                is_first_login_done=False
            )
            admin.roles.append(admin_role)
            db.add(admin)
            db.commit()
            db.refresh(admin)
        else:
            if admin_role not in admin.roles:
                admin.roles.append(admin_role)
                db.commit()

        return admin

    @staticmethod
    def request_otp(db: Session, email: str, purpose: str = "first_login") -> Tuple[bool, str, Optional[str]]:
        """Generates a secure 6-digit OTP, stores its hash, and dispatches via email."""
        clean_email = email.strip().lower()
        user = db.query(User).filter(func.lower(User.email) == clean_email).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User account with this email does not exist."
            )

        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been disabled. Contact system administrator."
            )

        now = datetime.now(timezone.utc)
        target_email = user.email

        # Check resend cooldown
        latest_otp = (
            db.query(OTPRecord)
            .filter(func.lower(OTPRecord.email) == clean_email, OTPRecord.purpose == purpose)
            .order_by(OTPRecord.created_at.desc())
            .first()
        )
        if latest_otp:
            # Handle naive or aware datetimes
            created_at = latest_otp.created_at
            if created_at.tzinfo is None:
                created_at = created_at.replace(tzinfo=timezone.utc)
            seconds_elapsed = (now - created_at).total_seconds()
            if seconds_elapsed < settings.OTP_RESEND_COOLDOWN_SECONDS:
                remaining = int(settings.OTP_RESEND_COOLDOWN_SECONDS - seconds_elapsed)
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Please wait {remaining} seconds before requesting a new OTP."
                )

        # Invalidate prior unused OTPs for this email and purpose
        db.query(OTPRecord).filter(
            func.lower(OTPRecord.email) == clean_email,
            OTPRecord.purpose == purpose,
            OTPRecord.is_used == False
        ).update({"is_used": True}, synchronize_session=False)

        # Generate cryptographic 6-digit OTP
        plain_otp = generate_otp()
        salt = secrets.token_hex(16)
        hashed_otp = hash_otp(plain_otp, salt)
        expires_at = now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)

        otp_record = OTPRecord(
            user_id=user.id,
            email=target_email,
            otp_hash=hashed_otp,
            salt=salt,
            purpose=purpose,
            expires_at=expires_at,
            attempts_count=0,
            is_used=False
        )
        db.add(otp_record)
        db.commit()

        # Send via email
        sent_ok = email_service.send_otp_email(to_email=target_email, otp_code=plain_otp, purpose=purpose)

        # Log audit
        audit = AuditLog(
            user_id=user.id,
            action="REQUEST_OTP",
            entity_type="user",
            entity_id=str(user.id),
            details=f"OTP requested for {purpose}"
        )
        db.add(audit)
        db.commit()

        # Print prominently to backend server console
        print(f"\n=======================================================", flush=True)
        print(f"[HR FASHION OTP DISPATCH] Target: {target_email} | Code: {plain_otp}", flush=True)
        print(f"=======================================================\n", flush=True)

        if settings.DEV_EMAIL_CAPTURE or not sent_ok:
            msg = (
                f"OTP code generated: {plain_otp} (Captured in logs/dev_emails.log for local testing)."
                if settings.DEV_EMAIL_CAPTURE
                else f"Email delivery unavailable offline; use verification code {plain_otp}."
            )
            dev_otp = plain_otp
        else:
            msg = "A secure 6-digit OTP has been sent to your registered email."
            dev_otp = None

        return True, msg, dev_otp

    @staticmethod
    def verify_otp(db: Session, email: str, plain_otp: str, purpose: str = "first_login") -> bool:
        """Validates plain OTP against cryptographically stored hash with attempt limiting."""
        now = datetime.now(timezone.utc)
        clean_email = email.strip().lower()
        record = (
            db.query(OTPRecord)
            .filter(
                func.lower(OTPRecord.email) == clean_email,
                OTPRecord.purpose == purpose,
                OTPRecord.is_used == False
            )
            .order_by(OTPRecord.created_at.desc())
            .first()
        )

        if not record:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No active OTP request found. Please request a new code."
            )

        # Check maximum attempts
        if record.attempts_count >= settings.OTP_MAX_ATTEMPTS:
            record.is_used = True
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Maximum verification attempts exceeded. Please request a new OTP."
            )

        # Check expiry
        record_expiry = record.expires_at
        if record_expiry.tzinfo is None:
            record_expiry = record_expiry.replace(tzinfo=timezone.utc)
        if now > record_expiry:
            record.is_used = True
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This OTP has expired. Please request a new code."
            )

        # Increment attempt count
        record.attempts_count += 1

        # Constant-time comparison
        is_valid = verify_otp_hash(plain_otp, record.otp_hash, record.salt)
        if not is_valid:
            db.commit()
            remaining_attempts = settings.OTP_MAX_ATTEMPTS - record.attempts_count
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid OTP entered. {remaining_attempts} attempt(s) remaining."
            )

        # Valid OTP - mark as used
        record.is_used = True
        db.commit()
        return True

    @staticmethod
    def setup_password_with_otp(
        db: Session,
        email: str,
        otp: str,
        password: str,
        password_confirmation: str
    ) -> User:
        """Sets up password after OTP verification during first-login or reset."""
        if password != password_confirmation:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Passwords do not match."
            )

        if len(password) < 8:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Password must be at least 8 characters long."
            )

        # Verify OTP (supports both password reset and initial setup)
        clean_email = email.strip().lower()
        record = (
            db.query(OTPRecord)
            .filter(
                func.lower(OTPRecord.email) == clean_email,
                OTPRecord.purpose.in_(["reset_password", "first_login"]),
                OTPRecord.is_used == False
            )
            .order_by(OTPRecord.created_at.desc())
            .first()
        )
        purpose_to_use = record.purpose if record else "first_login"
        AuthService.verify_otp(db, email=clean_email, plain_otp=otp, purpose=purpose_to_use)

        user = db.query(User).filter(func.lower(User.email) == clean_email).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found.")

        user.hashed_password = get_password_hash(password)
        user.is_first_login_done = True
        user.is_active = True
        
        audit = AuditLog(
            user_id=user.id,
            action="SETUP_PASSWORD",
            entity_type="user",
            entity_id=str(user.id),
            details="Password successfully created and account activated via OTP"
        )
        db.add(audit)
        db.commit()
        db.refresh(user)

        return user

    @staticmethod
    def authenticate_user(db: Session, email: str, password: str) -> User:
        """Authenticates user via email and Argon2id hashed password."""
        clean_email = email.strip().lower()
        user = db.query(User).filter(func.lower(User.email) == clean_email).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password."
            )

        if not user.is_first_login_done or not user.hashed_password:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account requires initial OTP setup before password login."
            )

        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account has been suspended."
            )

        if not verify_password(password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password."
            )

        audit = AuditLog(
            user_id=user.id,
            action="LOGIN_SUCCESS",
            entity_type="user",
            entity_id=str(user.id),
            details="User logged in successfully"
        )
        db.add(audit)
        db.commit()

        return user

    @staticmethod
    def validate_credentials(db: Session, email: str, password: str) -> User:
        """Validates email and password without issuing tokens yet (Step 1 of 2FA login)."""
        clean_email = email.strip().lower()
        user = db.query(User).filter(func.lower(User.email) == clean_email).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password."
            )

        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been suspended or deactivated."
            )

        if not user.hashed_password:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account requires initial OTP setup before password login."
            )

        if not verify_password(password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password."
            )

        return user

    @staticmethod
    def request_login_otp(db: Session, user: User) -> Tuple[bool, str, Optional[str]]:
        """Generates a secure 6-digit OTP for 2FA login and dispatches via email."""
        now = datetime.now(timezone.utc)
        purpose = "login_mfa"

        # Invalidate prior unused login_mfa OTPs
        db.query(OTPRecord).filter(
            func.lower(OTPRecord.email) == user.email.strip().lower(),
            OTPRecord.purpose == purpose,
            OTPRecord.is_used == False
        ).update({"is_used": True}, synchronize_session=False)

        plain_otp = generate_otp()
        salt = secrets.token_hex(16)
        hashed_otp = hash_otp(plain_otp, salt)
        expires_at = now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)

        otp_record = OTPRecord(
            user_id=user.id,
            email=user.email,
            otp_hash=hashed_otp,
            salt=salt,
            purpose=purpose,
            expires_at=expires_at,
            attempts_count=0,
            is_used=False
        )
        db.add(otp_record)
        db.commit()

        # Send via email service
        sent_ok = email_service.send_otp_email(to_email=user.email, otp_code=plain_otp, purpose=purpose)

        # Print dispatch log prominently to backend console
        print(f"\n=======================================================", flush=True)
        print(f"[HR FASHION 2FA LOGIN OTP] Target: {user.email} | Code: {plain_otp}", flush=True)
        print(f"=======================================================\n", flush=True)

        if settings.DEV_EMAIL_CAPTURE or not sent_ok:
            msg = (
                f"OTP code generated for local testing: {plain_otp}."
                if settings.DEV_EMAIL_CAPTURE
                else f"Email delivery unavailable offline; use verification code {plain_otp}."
            )
            dev_otp = plain_otp
        else:
            msg = f"A secure 6-digit verification code has been dispatched to {user.email}."
            dev_otp = None
        return True, msg, dev_otp

    @staticmethod
    def verify_login_otp_and_issue_tokens(db: Session, email: str, otp: str) -> Tuple[str, str, User]:
        """Validates 2FA login OTP, activates first login if needed, and issues session tokens."""
        clean_email = email.strip().lower()
        AuthService.verify_otp(db, email=clean_email, plain_otp=otp, purpose="login_mfa")

        user = db.query(User).filter(func.lower(User.email) == clean_email).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found.")

        user.is_first_login_done = True
        access_token = create_access_token(user.id, claims={"email": user.email})
        refresh_token = create_refresh_token(user.id)

        audit = AuditLog(
            user_id=user.id,
            action="LOGIN_MFA_SUCCESS",
            entity_type="user",
            entity_id=str(user.id),
            details="User completed 2FA email OTP verification and logged in"
        )
        db.add(audit)
        db.commit()
        db.refresh(user)

        return access_token, refresh_token, user

