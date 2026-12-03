from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.security import create_access_token
from backend.app.models.settings import ClientTerminal
from backend.app.models.user import User


def _clear_terminals(db: Session) -> None:
    db.query(ClientTerminal).delete(synchronize_session=False)
    db.commit()


def _superuser_headers(db: Session) -> dict:
    admin = db.query(User).filter(User.is_superuser == True).first()  # noqa: E712
    assert admin is not None
    token = create_access_token(subject=str(admin.id))
    return {"Authorization": f"Bearer {token}"}


def test_disable_single_client_monitor_keeps_others_running(client: TestClient, db: Session):
    _clear_terminals(db)

    # Register Counter 1 (192.168.50.10) and Counter 2 (192.168.50.20)
    hb1 = client.post(
        "/api/v1/system/terminals/heartbeat",
        headers={"X-Forwarded-For": "192.168.50.10"},
        json={"terminal_id": "TERM-COUNTER1", "name": "COUNTER-1", "last_user_email": "c1@biglook.lk"},
    )
    assert hb1.status_code == 200
    assert hb1.json()["is_enabled"] is True

    hb2 = client.post(
        "/api/v1/system/terminals/heartbeat",
        headers={"X-Forwarded-For": "::ffff:192.168.50.20"},
        json={"terminal_id": "TERM-COUNTER2", "name": "COUNTER-2", "last_user_email": "c2@biglook.lk"},
    )
    assert hb2.status_code == 200
    assert hb2.json()["is_enabled"] is True
    assert hb2.json()["terminal"]["ip_address"] == "192.168.50.20"

    # Both can access business endpoints
    assert client.get("/api/v1/products", headers={"X-Terminal-Id": "TERM-COUNTER1"}).status_code == 200
    assert client.get("/api/v1/products", headers={"X-Terminal-Id": "TERM-COUNTER2"}).status_code == 200

    # Developer disables ONLY COUNTER-2 (with LAN IP block enabled)
    disable_resp = client.post(
        "/api/v1/system/terminals/TERM-COUNTER2/toggle",
        headers={"X-Developer-Key": settings.DEVELOPER_MASTER_KEY},
        json={"is_enabled": False, "reason": "Counter 2 disabled", "block_ip": True},
    )
    assert disable_resp.status_code == 200
    assert disable_resp.json()["is_enabled"] is False
    assert disable_resp.json()["disabled_by"] == "developer"

    # COUNTER-2 is blocked (HTTP 403 terminal_disabled)
    blocked_resp = client.get(
        "/api/v1/products",
        headers={"X-Terminal-Id": "TERM-COUNTER2", "X-Forwarded-For": "192.168.50.20"},
    )
    assert blocked_resp.status_code == 403
    assert blocked_resp.json()["terminal_disabled"] is True
    assert "Counter 2 disabled" in blocked_resp.json()["detail"]

    # Even Incognito/new terminal ID from the same disabled PC's IP stays blocked
    incognito_resp = client.get(
        "/api/v1/products",
        headers={"X-Terminal-Id": "TERM-NEWBROWSER", "X-Forwarded-For": "192.168.50.20"},
    )
    assert incognito_resp.status_code == 403
    assert incognito_resp.json()["terminal_disabled"] is True

    # Heartbeat reports disabled cleanly so UI renders lock screen
    hb2_locked = client.post(
        "/api/v1/system/terminals/heartbeat",
        headers={"X-Forwarded-For": "192.168.50.20"},
        json={"terminal_id": "TERM-NEWBROWSER"},
    )
    assert hb2_locked.status_code == 200
    assert hb2_locked.json()["is_enabled"] is False

    # COUNTER-1 and main terminal stay 100% operational!
    assert (
        client.get(
            "/api/v1/products",
            headers={"X-Terminal-Id": "TERM-COUNTER1", "X-Forwarded-For": "192.168.50.10"},
        ).status_code
        == 200
    )

    # Super Admin CANNOT unlock a monitor disabled by Developer
    admin_headers = _superuser_headers(db)
    admin_unlock = client.post(
        "/api/v1/system/terminals/admin/TERM-COUNTER2/toggle",
        headers=admin_headers,
        json={"is_enabled": True},
    )
    assert admin_unlock.status_code == 403

    # Developer unlocks COUNTER-2
    dev_unlock = client.post(
        "/api/v1/system/terminals/TERM-COUNTER2/toggle",
        headers={"X-Developer-Key": settings.DEVELOPER_MASTER_KEY},
        json={"is_enabled": True},
    )
    assert dev_unlock.status_code == 200
    assert dev_unlock.json()["is_enabled"] is True

    # COUNTER-2 works again
    assert (
        client.get(
            "/api/v1/products",
            headers={"X-Terminal-Id": "TERM-COUNTER2", "X-Forwarded-For": "192.168.50.20"},
        ).status_code
        == 200
    )
    _clear_terminals(db)


def test_admin_can_disable_and_enable_counter_terminal(client: TestClient, db: Session):
    _clear_terminals(db)
    admin_headers = _superuser_headers(db)

    client.post(
        "/api/v1/system/terminals/heartbeat",
        headers={"X-Forwarded-For": "192.168.50.35"},
        json={"terminal_id": "TERM-COUNTER3", "name": "COUNTER-3"},
    )

    # Admin disables COUNTER-3
    dis_resp = client.post(
        "/api/v1/system/terminals/admin/TERM-COUNTER3/toggle",
        headers=admin_headers,
        json={"is_enabled": False, "block_ip": False, "reason": "Shift closed"},
    )
    assert dis_resp.status_code == 200
    assert dis_resp.json()["disabled_by"] == "admin"

    assert client.get("/api/v1/products", headers={"X-Terminal-Id": "TERM-COUNTER3"}).status_code == 403

    # Admin re-enables COUNTER-3
    en_resp = client.post(
        "/api/v1/system/terminals/admin/TERM-COUNTER3/toggle",
        headers=admin_headers,
        json={"is_enabled": True},
    )
    assert en_resp.status_code == 200
    assert en_resp.json()["is_enabled"] is True
    assert client.get("/api/v1/products", headers={"X-Terminal-Id": "TERM-COUNTER3"}).status_code == 200
    _clear_terminals(db)
