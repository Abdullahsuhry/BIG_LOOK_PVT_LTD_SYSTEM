import os
import sys
sys.path.insert(0, os.path.abspath("."))

import pytest
from fastapi import HTTPException
from backend.app.api.deps import get_current_active_superuser, require_permission
from backend.app.api.users import create_user, list_users, update_user_roles, update_user_status
from backend.app.core.security import get_password_hash
from backend.app.models.user import Role, User
from backend.app.schemas.auth import UserCreate, UserRoleUpdate, UserStatusUpdate


def create_user_with_role(db, email: str, role_name: str, is_superuser: bool = False) -> User:
    role = db.query(Role).filter(Role.name == role_name).first()
    user = User(
        email=email,
        full_name=f"Test {role_name}",
        hashed_password=get_password_hash("TestPassword123!"),
        is_active=True,
        is_superuser=is_superuser,
        is_first_login_done=True
    )
    if role:
        user.roles.append(role)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def test_admin_only_can_manage_users(db):
    # 1. Create users with different roles
    super_admin_user = create_user_with_role(db, "test_super_admin@biglook.lk", "Super Admin", is_superuser=True)
    admin_user = create_user_with_role(db, "test_admin@biglook.lk", "Admin", is_superuser=False)
    prod_user = create_user_with_role(db, "test_prod@biglook.lk", "Production Manager")
    dealer_user = create_user_with_role(db, "test_dealer@biglook.lk", "Dealer")

    # 2. Super Admin (Chief Executive Administrator) passes get_current_active_superuser check
    verified_super_admin = get_current_active_superuser(current_user=super_admin_user)
    assert verified_super_admin.id == super_admin_user.id

    # 3. Regular Admin and other non-Super-Admin roles fail get_current_active_superuser check with 403
    with pytest.raises(HTTPException) as excinfo:
        get_current_active_superuser(current_user=admin_user)
    assert excinfo.value.status_code == 403
    assert "Administrative privileges required. Only the Chief Executive Administrator (Super Admin) can access Staff and Role Management." in excinfo.value.detail

    with pytest.raises(HTTPException) as excinfo:
        get_current_active_superuser(current_user=prod_user)
    assert excinfo.value.status_code == 403

    with pytest.raises(HTTPException) as excinfo:
        get_current_active_superuser(current_user=dealer_user)
    assert excinfo.value.status_code == 403

    # 4. Super Admin CAN list users
    users = list_users(db=db, current_user=verified_super_admin)
    assert len(users) > 0

    # 5. Super Admin CAN create / provision new employee (dispatches corporate credentials email)
    new_staff_data = UserCreate(
        email="new_staff_employee@biglook.lk",
        full_name="New Staff Member",
        phone="+94771112222",
        password="SecurePassword2026!",
        role_names=["Inventory Manager"]
    )
    created_user = create_user(data=new_staff_data, db=db, current_user=verified_super_admin)
    assert created_user.email == "new_staff_employee@biglook.lk"
    assert any(r.name == "Inventory Manager" for r in created_user.roles)

    # 6. Super Admin CAN update user roles
    role_update = UserRoleUpdate(role_names=["Sales Manager", "Warehouse Manager"])
    updated_user = update_user_roles(id=created_user.id, data=role_update, db=db, current_user=verified_super_admin)
    updated_role_names = [r.name for r in updated_user.roles]
    assert "Sales Manager" in updated_role_names
    assert "Warehouse Manager" in updated_role_names

    # 7. Super Admin CAN update user active status
    status_update = UserStatusUpdate(is_active=False)
    deactivated_user = update_user_status(id=created_user.id, data=status_update, db=db, current_user=verified_super_admin)
    assert deactivated_user.is_active is False


def test_department_role_permission_boundaries(db):
    prod_user = create_user_with_role(db, "prod_lead@biglook.lk", "Production Manager")
    inv_user = create_user_with_role(db, "inv_lead@biglook.lk", "Inventory Manager")
    sales_user = create_user_with_role(db, "sales_lead@biglook.lk", "Sales Manager")
    del_user = create_user_with_role(db, "del_lead@biglook.lk", "Delivery Manager")
    finance_user = create_user_with_role(db, "finance_lead@biglook.lk", "Finance Manager")
    dealer_user = create_user_with_role(db, "dealer_client@biglook.lk", "Dealer")
    customer_user = create_user_with_role(db, "customer_buyer@biglook.lk", "Customer")

    # Production Manager: CAN manage production AND catalog products, CANNOT manage suppliers
    assert require_permission("production:manage")(current_user=prod_user).id == prod_user.id
    assert require_permission("products:manage")(current_user=prod_user).id == prod_user.id
    with pytest.raises(HTTPException) as excinfo:
        require_permission("inventory:manage")(current_user=prod_user)
    assert excinfo.value.status_code == 403

    # Product Manager: CAN manage products, CANNOT manage suppliers
    prod_mgr_user = create_user_with_role(db, "product_mgr@biglook.lk", "Product Manager")
    assert require_permission("products:manage")(current_user=prod_mgr_user).id == prod_mgr_user.id
    with pytest.raises(HTTPException) as excinfo:
        require_permission("inventory:manage")(current_user=prod_mgr_user)
    assert excinfo.value.status_code == 403

    # Inventory Manager: CAN manage inventory, CANNOT approve dealers
    assert require_permission("inventory:manage")(current_user=inv_user).id == inv_user.id
    with pytest.raises(HTTPException) as excinfo:
        require_permission("dealers:approve")(current_user=inv_user)
    assert excinfo.value.status_code == 403

    # Sales Manager: CAN manage orders & view customers, CANNOT manage raw material suppliers
    assert require_permission("orders:manage")(current_user=sales_user).id == sales_user.id
    assert require_permission("customers:read")(current_user=sales_user).id == sales_user.id
    with pytest.raises(HTTPException) as excinfo:
        require_permission("inventory:manage")(current_user=sales_user)
    assert excinfo.value.status_code == 403

    # Delivery Manager: CAN manage distribution, CANNOT manage invoices
    assert require_permission("distribution:manage")(current_user=del_user).id == del_user.id
    with pytest.raises(HTTPException) as excinfo:
        require_permission("finance:manage")(current_user=del_user)
    assert excinfo.value.status_code == 403

    # Finance Manager: CAN manage finance, CANNOT manage distribution
    assert require_permission("finance:manage")(current_user=finance_user).id == finance_user.id
    with pytest.raises(HTTPException) as excinfo:
        require_permission("distribution:manage")(current_user=finance_user)
    assert excinfo.value.status_code == 403

    # Dealer & Customer: CAN read products and create orders, CANNOT view executive dashboard or manage users
    assert require_permission("products:read")(current_user=dealer_user).id == dealer_user.id
    assert require_permission("orders:create")(current_user=customer_user).id == customer_user.id

    with pytest.raises(HTTPException) as excinfo:
        require_permission("dashboard:view")(current_user=dealer_user)
    assert excinfo.value.status_code == 403

    with pytest.raises(HTTPException) as excinfo:
        require_permission("users:manage")(current_user=customer_user)
    assert excinfo.value.status_code == 403
