import os
from typing import List, Optional
from pydantic import AnyHttpUrl, EmailStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )

    PROJECT_NAME: str = "BIG LOOK PVT LTD Enterprise Management System"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "big-look-enterprise-secure-secret-key-2026-production-ready")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    ALGORITHM: str = "HS256"

    # Dual Database Support: SQLite default for local zero-daemon dev/test, PostgreSQL for production
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./big_look.db")

    # Super Admin Bootstrap Configuration
    SUPER_ADMIN_EMAIL: EmailStr = "abdullah10411abd@gmail.com"
    SUPER_ADMIN_NAME: str = "Chief Executive Administrator"
    SUPER_ADMIN_PHONE: str = "+94771234567"

    # OTP Security Settings
    OTP_EXPIRE_MINUTES: int = 5
    OTP_MAX_ATTEMPTS: int = 3
    OTP_RESEND_COOLDOWN_SECONDS: int = 60

    # Email / SMTP Configuration
    SMTP_HOST: str = os.getenv("SMTP_HOST", "localhost")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "1025"))  # Default Mailpit port
    SMTP_USER: Optional[str] = os.getenv("SMTP_USER", None)
    SMTP_PASSWORD: Optional[str] = os.getenv("SMTP_PASSWORD", None)
    SMTP_TLS: bool = os.getenv("SMTP_TLS", "false").lower() == "true"
    SMTP_SSL: bool = os.getenv("SMTP_SSL", "false").lower() == "true"
    EMAILS_FROM_EMAIL: EmailStr = os.getenv("EMAILS_FROM_EMAIL", "notifications@biglook.lk")
    EMAILS_FROM_NAME: str = os.getenv("EMAILS_FROM_NAME", "BIG LOOK PVT LTD")
    DEV_EMAIL_CAPTURE: bool = True  # Logs emails locally when SMTP is unavailable

    # Optional WhatsApp Business Cloud API Credentials (fallback to wa.me click-to-send when unset)
    WHATSAPP_PHONE_NUMBER_ID: Optional[str] = os.getenv("WHATSAPP_PHONE_NUMBER_ID", None)
    WHATSAPP_ACCESS_TOKEN: Optional[str] = os.getenv("WHATSAPP_ACCESS_TOKEN", None)

    # AI Business Assistant Settings
    AI_PROVIDER: str = os.getenv("AI_PROVIDER", "mock")  # 'openai', 'gemini', 'mock'
    AI_API_KEY: Optional[str] = os.getenv("AI_API_KEY", None)
    AI_MODEL: str = os.getenv("AI_MODEL", "gemini-2.5-flash")

    # Business Defaults (Sri Lanka)
    DEFAULT_CURRENCY: str = "LKR"
    DEFAULT_VAT_PERCENT: float = 8.0  # Configurable tax rate
    DEFAULT_WAREHOUSE_NAME: str = "Colombo Central Distribution Warehouse"

    # Developer License & Payment Hold Control
    DEVELOPER_MASTER_KEY: str = os.getenv("DEVELOPER_MASTER_KEY", "BIGLOOK_DEV_MASTER_2026")
    SYSTEM_LICENSE_STATUS: str = os.getenv("SYSTEM_LICENSE_STATUS", "ACTIVE")  # ACTIVE | SUSPENDED
    LICENSE_EXPIRES_AT: Optional[str] = os.getenv("LICENSE_EXPIRES_AT", None)  # ISO date e.g. 2026-12-31
    REMOTE_LICENSE_URL: Optional[str] = os.getenv("REMOTE_LICENSE_URL", None)
    DEVELOPER_NAME: str = os.getenv("DEVELOPER_NAME", "System Developer Support")
    DEVELOPER_CONTACT: str = os.getenv("DEVELOPER_CONTACT", "+94 77 000 0000 / developer@biglook.lk")

    # Storage & Uploads
    UPLOAD_DIR: str = os.getenv("UPLOAD_DIR", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "uploads")))

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "*",
    ]


settings = Settings()

