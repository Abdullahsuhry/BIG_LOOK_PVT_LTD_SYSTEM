import os
import sys
sys.path.insert(0, os.path.abspath("."))

import pytest
from fastapi import HTTPException
from backend.app.api.deps import get_current_active_superuser, require_permission
from backend.app.api.orders import get_order
from backend.app.models.customer import Address, Customer
from backend.app.models.order import Order
from backend.app.models.user import Role, User


def test_rbac_insufficient_privileges_blocked(db):
    # Setup basic customer user
    customer_role = db.query(Role).filter(Role.name == "Customer").first()
    cust_user = User(
        email="regularuser@example.com",
        full_name="Regular Customer",
        is_active=True,
        is_first_login_done=True
    )
    cust_user.roles.append(customer_role)
    db.add(cust_user)
    db.commit()

    # Verify superuser requirement blocks normal customer
    with pytest.raises(HTTPException) as excinfo:
        get_current_active_superuser(current_user=cust_user)
    assert excinfo.value.status_code == 403
    assert "Administrative privileges required" in excinfo.value.detail

    # Verify module permission checker blocks customer
    inv_checker = require_permission("inventory:manage")
    with pytest.raises(HTTPException) as excinfo:
        inv_checker(current_user=cust_user)
    assert excinfo.value.status_code == 403
    assert "Insufficient privileges" in excinfo.value.detail


def test_cross_customer_order_access_prevented(db):
    # Setup Customer A
    user_a = User(email="user_a@test.com", full_name="User A", is_active=True, is_first_login_done=True)
    db.add(user_a)
    db.flush()
    cust_a = Customer(user_id=user_a.id, customer_type="RETAIL")
    db.add(cust_a)
    db.flush()
    addr_a = Address(customer_id=cust_a.id, recipient_name="A", phone="123", street_address="A", city="A", district="Colombo")
    db.add(addr_a)
    db.flush()

    order_a = Order(
        order_number="ORD-A-001",
        customer_id=cust_a.id,
        subtotal=1000,
        total_amount=1000,
        shipping_address_id=addr_a.id
    )
    db.add(order_a)

    # Setup Customer B
    user_b = User(email="user_b@test.com", full_name="User B", is_active=True, is_first_login_done=True)
    db.add(user_b)
    db.commit()

    # Customer B attempts to fetch Customer A's order -> forbidden 403
    with pytest.raises(HTTPException) as excinfo:
        get_order(id=order_a.id, db=db, current_user=user_b)
    assert excinfo.value.status_code == 403
    assert "Unauthorized to view this order" in excinfo.value.detail
