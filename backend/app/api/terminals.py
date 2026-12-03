from typing import Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_active_superuser, get_db
from backend.app.models.user import User
from backend.app.services import license_service, terminal_service

router = APIRouter()


class TerminalHeartbeatRequest(BaseModel):
    terminal_id: str
    name: Optional[str] = None
    last_user_email: Optional[str] = None


class TerminalToggleRequest(BaseModel):
    is_enabled: bool
    reason: Optional[str] = None
    block_ip: Optional[bool] = True
    name: Optional[str] = None


def _require_developer_key(x_developer_key: Optional[str]) -> None:
    if not license_service.verify_developer_key(x_developer_key):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid developer master key.",
        )


@router.post("/heartbeat")
def terminal_heartbeat(
    payload: TerminalHeartbeatRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Registers or updates a Cashier/Client Monitor PC and returns whether this monitor is allowed."""
    if not payload.terminal_id or not payload.terminal_id.strip():
        raise HTTPException(status_code=422, detail="terminal_id is required.")

    client_ip = terminal_service.extract_client_ip(request)
    user_agent = request.headers.get("user-agent")
    return terminal_service.register_or_heartbeat(
        db,
        terminal_id=payload.terminal_id,
        name=payload.name,
        ip_address=client_ip,
        user_agent=user_agent,
        last_user_email=payload.last_user_email,
    )


@router.get("")
def list_terminals_for_developer(
    x_developer_key: Optional[str] = Header(default=None, alias="X-Developer-Key"),
    db: Session = Depends(get_db),
):
    """Developer endpoint listing all registered Client/Cashier Monitor PCs."""
    _require_developer_key(x_developer_key)
    return terminal_service.list_terminals(db)


@router.post("/{terminal_id}/toggle")
def toggle_terminal_by_developer(
    terminal_id: str,
    payload: TerminalToggleRequest,
    x_developer_key: Optional[str] = Header(default=None, alias="X-Developer-Key"),
    db: Session = Depends(get_db),
):
    """Allows Developer to disable or re-enable a single specific Client Monitor PC."""
    _require_developer_key(x_developer_key)
    try:
        updated = terminal_service.set_terminal_status(
            db,
            terminal_id,
            is_enabled=payload.is_enabled,
            actor="developer",
            reason=payload.reason,
            block_ip=payload.block_ip,
            name=payload.name,
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return terminal_service.serialize_terminal(updated)


@router.delete("/{terminal_id}")
def remove_terminal_by_developer(
    terminal_id: str,
    x_developer_key: Optional[str] = Header(default=None, alias="X-Developer-Key"),
    db: Session = Depends(get_db),
):
    """Removes a terminal entry from the registry."""
    _require_developer_key(x_developer_key)
    try:
        terminal_service.delete_terminal(db, terminal_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return {"deleted": True, "terminal_id": terminal_id}


@router.get("/admin/list")
def list_terminals_for_admin(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    """Super Admin endpoint to view all connected shop counter monitors."""
    return terminal_service.list_terminals(db)


@router.post("/admin/{terminal_id}/toggle")
def toggle_terminal_by_admin(
    terminal_id: str,
    payload: TerminalToggleRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    """Super Admin can disable/enable a shop monitor unless locked by the Developer."""
    try:
        updated = terminal_service.set_terminal_status(
            db,
            terminal_id,
            is_enabled=payload.is_enabled,
            actor="admin",
            reason=payload.reason,
            block_ip=payload.block_ip,
            name=payload.name,
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    return terminal_service.serialize_terminal(updated)
