import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional, Tuple, Union
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError
from jose import jwt
from backend.app.core.config import settings

# Initialize Argon2id password hasher with secure enterprise parameters
ph = PasswordHasher(
    time_cost=1,
    memory_cost=32768,  # 32 MiB
    parallelism=2,
    hash_len=32,
    salt_len=16
)


def get_password_hash(password: str) -> str:
    """Hashes a raw password string using Argon2id."""
    return ph.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plain password against an Argon2id hash."""
    try:
        return ph.verify(hashed_password, plain_password)
    except (VerifyMismatchError, VerificationError):
        return False


def generate_otp() -> str:
    """Generates a cryptographically secure 6-digit numeric OTP."""
    # secrets.randbelow is cryptographically secure
    code = secrets.randbelow(900000) + 100000
    return str(code)


def hash_otp(otp: str, salt: str = "") -> str:
    """Hashes an OTP with SHA-256 and secret salt before database storage."""
    combined = f"{otp}:{salt}:{settings.SECRET_KEY}"
    return hashlib.sha256(combined.encode("utf-8")).hexdigest()


def verify_otp_hash(plain_otp: str, hashed_otp: str, salt: str = "") -> bool:
    """Verifies user-entered OTP against the stored cryptographic hash."""
    computed = hash_otp(plain_otp, salt)
    return secrets.compare_digest(computed, hashed_otp)


def create_access_token(
    subject: Union[str, Any],
    expires_delta: Optional[timedelta] = None,
    claims: Optional[Dict[str, Any]] = None
) -> str:
    """Creates a signed JWT access token."""
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode = {
        "sub": str(subject),
        "exp": expire,
        "iat": now,
        "type": "access"
    }
    if claims:
        to_encode.update(claims)
        
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(
    subject: Union[str, Any],
    expires_delta: Optional[timedelta] = None
) -> str:
    """Creates a signed JWT refresh token."""
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
        
    to_encode = {
        "sub": str(subject),
        "exp": expire,
        "iat": now,
        "type": "refresh"
    }
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> Optional[Dict[str, Any]]:
    """Decodes and validates a JWT token."""
    try:
        decoded = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return decoded
    except Exception:
        return None

