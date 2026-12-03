from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.models.settings import CompanySetting
from backend.app.services import license_service


def _cleanup_license_settings(db: Session) -> None:
    db.query(CompanySetting).filter(
        CompanySetting.key.like(f"{license_service.LICENSE_KEY_PREFIX}%")
    ).delete(synchronize_session=False)
    db.commit()
    license_service.clear_remote_license_cache()


def test_default_license_is_active(client: TestClient, db: Session):
    _cleanup_license_settings(db)
    resp = client.get("/api/v1/system/license/status")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ACTIVE"
    assert data["is_active"] is True

    products_resp = client.get("/api/v1/products")
    assert products_resp.status_code == 200


def test_rejects_wrong_developer_key(client: TestClient, db: Session):
    _cleanup_license_settings(db)
    resp = client.post(
        "/api/v1/system/license/verify-key",
        json={"developer_key": "WRONG_KEY"},
    )
    assert resp.status_code == 403

    ctrl_resp = client.post(
        "/api/v1/system/license/control",
        headers={"X-Developer-Key": "WRONG_KEY"},
        json={"status": "SUSPENDED", "reason": "Unauthorized attempt"},
    )
    assert ctrl_resp.status_code == 403


def test_suspend_and_restore_preserves_access_and_blocks_api(client: TestClient, db: Session):
    _cleanup_license_settings(db)

    # Verify key accepted
    verify_resp = client.post(
        "/api/v1/system/license/verify-key",
        json={"developer_key": settings.DEVELOPER_MASTER_KEY},
    )
    assert verify_resp.status_code == 200
    assert verify_resp.json()["valid"] is True

    # Lock system for unpaid balance
    lock_resp = client.post(
        "/api/v1/system/license/control",
        headers={"X-Developer-Key": settings.DEVELOPER_MASTER_KEY},
        json={
            "status": "SUSPENDED",
            "reason": "Final 50% milestone overdue.",
            "developer_contact": "+94 77 123 4567",
        },
    )
    assert lock_resp.status_code == 200
    assert lock_resp.json()["status"] == "SUSPENDED"
    assert lock_resp.json()["is_active"] is False

    # Normal business API endpoints must return HTTP 402
    products_blocked = client.get("/api/v1/products")
    assert products_blocked.status_code == 402
    assert "Final 50% milestone overdue." in products_blocked.json()["detail"]

    # Health & license endpoints stay accessible so UI can show suspension screen and unlock
    assert client.get("/health").status_code == 200
    assert client.get("/api/v1/system/license/status").json()["is_active"] is False

    # Client settings endpoint must not expose dev_license_* keys
    public_settings = client.get("/api/v1/settings").json()
    assert not any(k.startswith("dev_license_") for k in public_settings.keys())

    # Unlock with valid developer master key
    unlock_resp = client.post(
        "/api/v1/system/license/control",
        headers={"X-Developer-Key": settings.DEVELOPER_MASTER_KEY},
        json={"status": "ACTIVE", "reason": ""},
    )
    assert unlock_resp.status_code == 200
    assert unlock_resp.json()["status"] == "ACTIVE"
    assert unlock_resp.json()["is_active"] is True

    # Normal API access restored
    assert client.get("/api/v1/products").status_code == 200
    _cleanup_license_settings(db)


def test_expired_license_date_blocks_access(client: TestClient, db: Session):
    _cleanup_license_settings(db)
    resp = client.post(
        "/api/v1/system/license/control",
        headers={"X-Developer-Key": settings.DEVELOPER_MASTER_KEY},
        json={"status": "ACTIVE", "expires_at": "2020-01-01"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "SUSPENDED"
    assert data["is_active"] is False
    assert data["source"] == "expiry"

    assert client.get("/api/v1/products").status_code == 402
    _cleanup_license_settings(db)


def test_hmac_tamper_detection_keeps_system_locked(client: TestClient, db: Session):
    _cleanup_license_settings(db)
    client.post(
        "/api/v1/system/license/control",
        headers={"X-Developer-Key": settings.DEVELOPER_MASTER_KEY},
        json={"status": "SUSPENDED", "reason": "Unpaid balance"},
    )

    # Simulate client opening SQLite DB and manually changing dev_license_status to ACTIVE
    status_row = (
        db.query(CompanySetting)
        .filter(CompanySetting.key == license_service.KEY_STATUS)
        .first()
    )
    assert status_row is not None
    status_row.value = "ACTIVE"
    db.commit()

    # HMAC mismatch must reject tampering and keep system locked
    status_resp = client.get("/api/v1/system/license/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["is_active"] is False
    assert status_resp.json()["source"] == "integrity"
    assert client.get("/api/v1/products").status_code == 402

    _cleanup_license_settings(db)
