from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_active_superuser, get_db, require_permission
from backend.app.core.security import get_password_hash
from backend.app.models.user import Role, User
from backend.app.schemas.auth import RoleOut, UserCreate, UserOut, UserRoleUpdate, UserStatusUpdate
from backend.app.services.email_service import email_service

router = APIRouter()


@router.get("", response_model=List[UserOut])
def list_users(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)
):
    """Lists all registered employees, administrators and customers."""
    users = db.query(User).offset(skip).limit(limit).all()
    return users


@router.post("", response_model=UserOut)
def create_user(
    data: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)
):
    """Provisions a new employee or staff user with specified enterprise roles."""
    existing = db.query(User).filter(User.email == data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="User with this email already exists.")

    hashed_pw = get_password_hash(data.password) if data.password else None
    user = User(
        email=data.email,
        full_name=data.full_name,
        phone=data.phone,
        hashed_password=hashed_pw,
        is_active=True,
        is_first_login_done=True if data.password else False
    )

    if data.role_names:
        for r_name in data.role_names:
            role = db.query(Role).filter(Role.name == r_name).first()
            if role:
                user.roles.append(role)

    db.add(user)
    db.commit()
    db.refresh(user)

    # Automatically dispatch official welcome credentials email to new employee
    if data.password:
        try:
            email_service.send_staff_welcome_email(
                to_email=user.email,
                full_name=user.full_name,
                password=data.password,
                roles=[r.name for r in user.roles]
            )
        except Exception as e:
            # Non-blocking log if mail transport error
            print(f"[ONBOARDING EMAIL NOTICE] Could not deliver welcome email: {e}")

    return user


@router.get("/roles", response_model=List[RoleOut])
def list_roles(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)
):
    """Lists all configurable RBAC roles."""
    return db.query(Role).all()


@router.patch("/{id}/roles", response_model=UserOut)
def update_user_roles(
    id: int,
    data: UserRoleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)
):
    """Allows Super Admin or Admin to modify an employee's assigned enterprise roles."""
    user = db.query(User).filter(User.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User account not found.")

    # Prevent removing Super Admin role from the primary super admin
    if user.is_superuser and "Super Admin" not in data.role_names and user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot revoke Super Admin privileges from yourself.")

    user.roles.clear()
    for r_name in data.role_names:
        role = db.query(Role).filter(Role.name == r_name).first()
        if role:
            user.roles.append(role)

    db.commit()
    db.refresh(user)
    return user


@router.patch("/{id}/status", response_model=UserOut)
def update_user_status(
    id: int,
    data: UserStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser)
):
    """Allows Super Admin or Admin to activate or deactivate user accounts."""
    user = db.query(User).filter(User.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User account not found.")

    if user.id == current_user.id and not data.is_active:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own administrator account.")

    user.is_active = data.is_active
    db.commit()
    db.refresh(user)
    return user


