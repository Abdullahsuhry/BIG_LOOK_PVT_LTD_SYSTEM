import datetime
import hashlib
import hmac
import json
import logging
import time
import urllib.request
from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.database import SessionLocal
from backend.app.models.settings import CompanySetting

logger = logging.getLogger(__name__)

LICENSE_KEY_PREFIX = "dev_license_"
KEY_STATUS = "dev_license_status"
KEY_REASON = "dev_license_reason"
KEY_EXPIRES_AT = "dev_license_expires_at"
KEY_DEV_NAME = "dev_license_developer_name"
KEY_DEV_CONTACT = "dev_license_developer_contact"
KEY_SIGNATURE = "dev_license_sig"

DEFAULT_SUSPENSION_REASON = (
    "System access is temporarily suspended due to an unresolved payment or license hold. "
    "All shop records remain safely preserved. Please contact the developer to restore access."
)

_REMOTE_CACHE: Dict[str, Any] = {
    "url": None,
    "checked_at": 0.0,
    "payload": None,
}
REMOTE_CACHE_TTL_SECONDS = 300


def clear_remote_license_cache() -> None:
    """Clears the cached remote license response."""
    _REMOTE_CACHE["url"] = None
    _REMOTE_CACHE["checked_at"] = 0.0
    _REMOTE_CACHE["payload"] = None


def verify_developer_key(provided_key: Optional[str]) -> bool:
    """Constant-time verification of the developer master key."""
    if not provided_key:
        return False
    return hmac.compare_digest(provided_key.strip(), settings.DEVELOPER_MASTER_KEY)


def _compute_signature(
    status_val: str,
    reason_val: str,
    expires_at_val: str,
    dev_name: str,
    dev_contact: str,
) -> str:
    payload = f"{status_val}|{reason_val}|{expires_at_val}|{dev_name}|{dev_contact}"
    return hmac.new(
        settings.DEVELOPER_MASTER_KEY.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def parse_expiry_date(value: Optional[str]) -> Optional[datetime.datetime]:
    """Parses YYYY-MM-DD (end of that day UTC/local) or ISO datetime string."""
    if not value or not value.strip():
        return None
    raw = value.strip()
    if len(raw) == 10:
        d = datetime.date.fromisoformat(raw)
        return datetime.datetime.combine(d, datetime.time(23, 59, 59))
    dt = datetime.datetime.fromisoformat(raw.replace("Z", "+00:00"))
    if dt.tzinfo is not None:
        dt = dt.astimezone().replace(tzinfo=None)
    return dt


def _is_expired(expires_at: Optional[str]) -> bool:
    dt = parse_expiry_date(expires_at)
    if dt is None:
        return False
    return datetime.datetime.now() > dt


def _fetch_remote_license(url: str) -> Optional[Dict[str, Any]]:
    now = time.time()
    if (
        _REMOTE_CACHE["url"] == url
        and (now - _REMOTE_CACHE["checked_at"]) < REMOTE_CACHE_TTL_SECONDS
    ):
        return _REMOTE_CACHE["payload"]

    try:
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "BIG-LOOK-POS-LicenseCheck/1.0", "Accept": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=3) as resp:
            raw = resp.read().decode("utf-8")
            parsed = json.loads(raw)
            if isinstance(parsed, dict):
                _REMOTE_CACHE["url"] = url
                _REMOTE_CACHE["checked_at"] = now
                _REMOTE_CACHE["payload"] = parsed
                return parsed
    except Exception as exc:
        logger.debug("Remote license check skipped/offline: %s", exc)
        _REMOTE_CACHE["url"] = url
        _REMOTE_CACHE["checked_at"] = now
        _REMOTE_CACHE["payload"] = None
    return None


def _upsert_setting(db: Session, key: str, value: str, description: str) -> None:
    record = db.query(CompanySetting).filter(CompanySetting.key == key).first()
    if not record:
        record = CompanySetting(key=key, value=value, data_type="string", description=description)
        db.add(record)
    else:
        record.value = value
        record.description = description


def set_license_state(
    db: Session,
    *,
    status: str,
    reason: Optional[str] = None,
    expires_at: Optional[str] = None,
    developer_name: Optional[str] = None,
    developer_contact: Optional[str] = None,
) -> Dict[str, Any]:
    """Persists an HMAC-signed developer license state in CompanySetting."""
    normalized_status = status.strip().upper()
    if normalized_status not in {"ACTIVE", "SUSPENDED"}:
        raise ValueError("Status must be ACTIVE or SUSPENDED.")

    clean_expires_at = (expires_at or "").strip()
    if clean_expires_at:
        parse_expiry_date(clean_expires_at)

    clean_reason = (reason or "").strip()
    if normalized_status == "SUSPENDED" and not clean_reason:
        clean_reason = DEFAULT_SUSPENSION_REASON

    dev_name = (developer_name or settings.DEVELOPER_NAME).strip()
    dev_contact = (developer_contact or settings.DEVELOPER_CONTACT).strip()

    signature = _compute_signature(
        normalized_status,
        clean_reason,
        clean_expires_at,
        dev_name,
        dev_contact,
    )

    _upsert_setting(db, KEY_STATUS, normalized_status, "Developer license enforcement status")
    _upsert_setting(db, KEY_REASON, clean_reason, "Developer license suspension reason")
    _upsert_setting(db, KEY_EXPIRES_AT, clean_expires_at, "Developer license expiration date")
    _upsert_setting(db, KEY_DEV_NAME, dev_name, "Developer support name")
    _upsert_setting(db, KEY_DEV_CONTACT, dev_contact, "Developer support contact details")
    _upsert_setting(db, KEY_SIGNATURE, signature, "HMAC-SHA256 license integrity signature")
    db.commit()

    return get_license_status(db)


def get_license_status(db: Optional[Session] = None) -> Dict[str, Any]:
    """Evaluates effective license status across env overrides, signed DB state, expiry, and remote URL."""
    dev_name = settings.DEVELOPER_NAME
    dev_contact = settings.DEVELOPER_CONTACT
    effective_expires_at = (settings.LICENSE_EXPIRES_AT or "").strip() or None

    # 1. Check hard environment lock override
    env_status = settings.SYSTEM_LICENSE_STATUS.strip().upper()
    if env_status != "ACTIVE":
        return {
            "status": "SUSPENDED",
            "is_active": False,
            "source": "environment",
            "reason": DEFAULT_SUSPENSION_REASON,
            "expires_at": effective_expires_at,
            "developer_name": dev_name,
            "developer_contact": dev_contact,
        }

    # 2. Check environment expiry date
    if effective_expires_at:
        try:
            if _is_expired(effective_expires_at):
                return {
                    "status": "SUSPENDED",
                    "is_active": False,
                    "source": "expiry",
                    "reason": (
                        f"Software license period expired on {effective_expires_at}. "
                        "Please settle the remaining developer payment to renew access."
                    ),
                    "expires_at": effective_expires_at,
                    "developer_name": dev_name,
                    "developer_contact": dev_contact,
                }
        except ValueError:
            pass

    # 3. Check signed DB state
    owns_session = db is None
    session = SessionLocal() if owns_session else db
    try:
        rows = (
            session.query(CompanySetting)
            .filter(CompanySetting.key.like(f"{LICENSE_KEY_PREFIX}%"))
            .all()
        )
        db_map = {r.key: (r.value or "") for r in rows}

        if db_map:
            db_status = db_map.get(KEY_STATUS, "").strip().upper()
            db_reason = db_map.get(KEY_REASON, "")
            db_expires = db_map.get(KEY_EXPIRES_AT, "")
            db_dev_name = db_map.get(KEY_DEV_NAME, settings.DEVELOPER_NAME)
            db_dev_contact = db_map.get(KEY_DEV_CONTACT, settings.DEVELOPER_CONTACT)
            db_sig = db_map.get(KEY_SIGNATURE, "")

            expected_sig = _compute_signature(
                db_status,
                db_reason,
                db_expires,
                db_dev_name,
                db_dev_contact,
            )
            if not db_sig or not hmac.compare_digest(expected_sig, db_sig):
                return {
                    "status": "SUSPENDED",
                    "is_active": False,
                    "source": "integrity",
                    "reason": "License integrity verification failed. Please contact the system developer.",
                    "expires_at": db_expires or effective_expires_at,
                    "developer_name": settings.DEVELOPER_NAME,
                    "developer_contact": settings.DEVELOPER_CONTACT,
                }

            dev_name = db_dev_name or dev_name
            dev_contact = db_dev_contact or dev_contact
            if db_expires:
                effective_expires_at = db_expires

            if db_status != "ACTIVE":
                return {
                    "status": "SUSPENDED",
                    "is_active": False,
                    "source": "database",
                    "reason": db_reason or DEFAULT_SUSPENSION_REASON,
                    "expires_at": effective_expires_at,
                    "developer_name": dev_name,
                    "developer_contact": dev_contact,
                }

            if db_expires:
                try:
                    if _is_expired(db_expires):
                        return {
                            "status": "SUSPENDED",
                            "is_active": False,
                            "source": "expiry",
                            "reason": (
                                f"Software license period expired on {db_expires}. "
                                "Please settle the remaining developer payment to renew access."
                            ),
                            "expires_at": db_expires,
                            "developer_name": dev_name,
                            "developer_contact": dev_contact,
                        }
                except ValueError:
                    pass

        # 4. Optional remote license URL (e.g., GitHub Gist JSON)
        if settings.REMOTE_LICENSE_URL:
            remote_data = _fetch_remote_license(settings.REMOTE_LICENSE_URL)
            if remote_data:
                remote_status = str(remote_data.get("status", "ACTIVE")).strip().upper()
                if remote_status in {"SUSPENDED", "DISABLED", "LOCKED"}:
                    remote_reason = str(remote_data.get("reason") or DEFAULT_SUSPENSION_REASON)
                    remote_expires = remote_data.get("expires_at")
                    remote_contact = remote_data.get("developer_contact") or dev_contact
                    remote_name = remote_data.get("developer_name") or dev_name
                    # Persist locally so disconnecting internet cannot bypass suspension
                    return set_license_state(
                        session,
                        status="SUSPENDED",
                        reason=remote_reason,
                        expires_at=str(remote_expires) if remote_expires else effective_expires_at,
                        developer_name=str(remote_name),
                        developer_contact=str(remote_contact),
                    )
    finally:
        if owns_session:
            session.close()

    return {
        "status": "ACTIVE",
        "is_active": True,
        "source": "active",
        "reason": None,
        "expires_at": effective_expires_at,
        "developer_name": dev_name,
        "developer_contact": dev_contact,
    }
