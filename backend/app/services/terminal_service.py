from typing import Any, Dict, List, Optional, Tuple
from fastapi import Request
from sqlalchemy.orm import Session

from backend.app.models.base import utc_now
from backend.app.models.settings import ClientTerminal

LOOPBACK_IPS = {"", "127.0.0.1", "::1", "localhost"}
DEFAULT_TERMINAL_DISABLED_REASON = (
    "Access from this specific Cashier / Client Monitor has been disabled. "
    "Other shop terminals are unaffected. Contact your administrator or developer."
)


def normalize_ip(raw_ip: Optional[str]) -> str:
    if not raw_ip:
        return ""
    ip = raw_ip.strip()
    if ip.startswith("::ffff:"):
        ip = ip[7:]
    return ip


def extract_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first_hop = forwarded.split(",")[0]
        ip = normalize_ip(first_hop)
        if ip:
            return ip
    real_ip = normalize_ip(request.headers.get("x-real-ip"))
    if real_ip:
        return real_ip
    if request.client and request.client.host:
        return normalize_ip(request.client.host)
    return ""


def serialize_terminal(term: ClientTerminal) -> Dict[str, Any]:
    return {
        "id": term.id,
        "terminal_id": term.terminal_id,
        "name": term.name,
        "ip_address": term.ip_address,
        "user_agent": term.user_agent,
        "last_user_email": term.last_user_email,
        "last_seen_at": term.last_seen_at.isoformat() if term.last_seen_at else None,
        "is_enabled": term.is_enabled,
        "block_ip": term.block_ip,
        "disabled_by": term.disabled_by,
        "disabled_reason": term.disabled_reason,
    }


def check_terminal_access(
    db: Session,
    *,
    terminal_id: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> Tuple[bool, Optional[ClientTerminal]]:
    clean_id = (terminal_id or "").strip()
    clean_ip = normalize_ip(ip_address)

    if clean_id:
        term = (
            db.query(ClientTerminal)
            .filter(ClientTerminal.terminal_id == clean_id)
            .first()
        )
        if term and not term.is_enabled:
            return False, term

    if clean_ip and clean_ip not in LOOPBACK_IPS:
        ip_blocked = (
            db.query(ClientTerminal)
            .filter(
                ClientTerminal.ip_address == clean_ip,
                ClientTerminal.is_enabled == False,  # noqa: E712
                ClientTerminal.block_ip == True,  # noqa: E712
            )
            .first()
        )
        if ip_blocked:
            return False, ip_blocked

    return True, None


def register_or_heartbeat(
    db: Session,
    *,
    terminal_id: str,
    name: Optional[str] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    last_user_email: Optional[str] = None,
) -> Dict[str, Any]:
    clean_id = terminal_id.strip()[:100]
    clean_ip = normalize_ip(ip_address)
    clean_name = (name or "").strip()[:120]

    term = (
        db.query(ClientTerminal)
        .filter(ClientTerminal.terminal_id == clean_id)
        .first()
    )

    if not term:
        default_name = clean_name or f"Monitor ({clean_ip or clean_id})"
        term = ClientTerminal(
            terminal_id=clean_id,
            name=default_name,
            ip_address=clean_ip or None,
            user_agent=(user_agent or "")[:255] or None,
            last_user_email=(last_user_email or "").strip()[:150] or None,
            last_seen_at=utc_now(),
            is_enabled=True,
            block_ip=False,
        )
        db.add(term)
    else:
        if clean_name and (
            term.name.startswith("Monitor (") or clean_name != term.name
        ):
            term.name = clean_name
        if clean_ip:
            term.ip_address = clean_ip
        if user_agent:
            term.user_agent = user_agent[:255]
        if last_user_email is not None and last_user_email.strip():
            term.last_user_email = last_user_email.strip()[:150]
        term.last_seen_at = utc_now()

    db.commit()
    db.refresh(term)

    allowed, blocked = check_terminal_access(
        db, terminal_id=term.terminal_id, ip_address=clean_ip or term.ip_address
    )
    target = blocked if not allowed and blocked else term
    return {
        "is_enabled": allowed,
        "terminal": serialize_terminal(target),
        "disabled_reason": None if allowed else (target.disabled_reason or DEFAULT_TERMINAL_DISABLED_REASON),
    }


def list_terminals(db: Session) -> List[Dict[str, Any]]:
    rows = (
        db.query(ClientTerminal)
        .order_by(ClientTerminal.last_seen_at.desc(), ClientTerminal.id.desc())
        .all()
    )
    return [serialize_terminal(r) for r in rows]


def set_terminal_status(
    db: Session,
    terminal_id: str,
    *,
    is_enabled: bool,
    actor: str,
    reason: Optional[str] = None,
    block_ip: Optional[bool] = None,
    name: Optional[str] = None,
) -> ClientTerminal:
    term = (
        db.query(ClientTerminal)
        .filter(ClientTerminal.terminal_id == terminal_id.strip())
        .first()
    )
    if not term:
        raise LookupError("Client terminal not found.")

    if actor == "admin" and not term.is_enabled and term.disabled_by == "developer" and is_enabled:
        raise PermissionError(
            "This monitor was disabled by the Developer and can only be unlocked with the Developer Master Key."
        )

    if name is not None and name.strip():
        term.name = name.strip()[:120]

    term.is_enabled = is_enabled
    if is_enabled:
        term.disabled_by = None
        term.disabled_reason = None
        term.block_ip = False
    else:
        term.disabled_by = actor
        term.disabled_reason = (reason or "").strip() or DEFAULT_TERMINAL_DISABLED_REASON
        if block_ip is not None:
            term.block_ip = bool(block_ip)

    db.commit()
    db.refresh(term)
    return term


def delete_terminal(db: Session, terminal_id: str) -> None:
    term = (
        db.query(ClientTerminal)
        .filter(ClientTerminal.terminal_id == terminal_id.strip())
        .first()
    )
    if not term:
        raise LookupError("Client terminal not found.")
    db.delete(term)
    db.commit()
