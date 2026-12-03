from typing import Optional
from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.api.deps import get_db
from backend.app.services import license_service

router = APIRouter()


class DeveloperKeyVerifyRequest(BaseModel):
    developer_key: str


class LicenseControlRequest(BaseModel):
    status: str  # ACTIVE | SUSPENDED
    reason: Optional[str] = None
    expires_at: Optional[str] = None
    developer_name: Optional[str] = None
    developer_contact: Optional[str] = None


@router.get("/status")
def read_license_status(db: Session = Depends(get_db)):
    """Public endpoint returning current system license status and contact details."""
    return license_service.get_license_status(db)


@router.post("/verify-key")
def verify_key(payload: DeveloperKeyVerifyRequest):
    """Verifies whether the provided key matches DEVELOPER_MASTER_KEY."""
    if not license_service.verify_developer_key(payload.developer_key):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid developer master key."
        )
    return {"valid": True}


@router.post("/control")
def update_license_control(
    payload: LicenseControlRequest,
    x_developer_key: Optional[str] = Header(default=None, alias="X-Developer-Key"),
    db: Session = Depends(get_db),
):
    """Locks, unlocks, or sets license expiry using DEVELOPER_MASTER_KEY."""
    if not license_service.verify_developer_key(x_developer_key):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid developer master key."
        )

    try:
        updated = license_service.set_license_state(
            db,
            status=payload.status,
            reason=payload.reason,
            expires_at=payload.expires_at,
            developer_name=payload.developer_name,
            developer_contact=payload.developer_contact,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    return updated
