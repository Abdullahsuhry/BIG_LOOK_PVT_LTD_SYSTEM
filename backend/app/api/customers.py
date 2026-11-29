from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_user, get_db, require_permission
from backend.app.core.security import get_password_hash
from backend.app.models.customer import Address, Customer
from backend.app.models.user import Role, User
from backend.app.schemas.customer import (
    AddressCreate,
    AddressOut,
    CustomerOut,
    CustomerRegister,
    DealerApprovalRequest,
)
from backend.app.services.email_service import email_service

router = APIRouter()


@router.post("/register", response_model=CustomerOut)
def register_customer(data: CustomerRegister, db: Session = Depends(get_db)):
    """
    Registers a retail customer or B2B dealer applicant.
    Dealers start as pending approval until reviewed by an administrator.
    """
    existing_user = db.query(User).filter(User.email == data.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    hashed_pw = get_password_hash(data.password)
    user = User(
        email=data.email,
        full_name=data.full_name,
        phone=data.phone,
        hashed_password=hashed_pw,
        is_active=True,
        is_first_login_done=True
    )

    role_name = "Dealer" if data.customer_type == "DEALER" else "Customer"
    role = db.query(Role).filter(Role.name == role_name).first()
    if role:
        user.roles.append(role)

    db.add(user)
    db.flush()

    customer = Customer(
        user_id=user.id,
        customer_type=data.customer_type,
        business_name=data.business_name if data.customer_type == "DEALER" else None,
        business_reg_no=data.business_reg_no if data.customer_type == "DEALER" else None,
        tax_no=data.tax_no if data.customer_type == "DEALER" else None,
        is_dealer_approved=False,  # Strict requirement: Dealer requires approval
        credit_limit=0.0,
        outstanding_balance=0.0
    )
    db.add(customer)
    db.flush()

    # Create Primary Shipping Address
    addr = Address(
        customer_id=customer.id,
        label=data.address.label,
        recipient_name=data.address.recipient_name,
        phone=data.address.phone,
        street_address=data.address.street_address,
        city=data.address.city,
        district=data.address.district,
        postal_code=data.address.postal_code,
        is_default=True
    )
    db.add(addr)

    db.commit()
    db.refresh(customer)
    return customer


@router.get("", response_model=List[CustomerOut])
def list_customers(
    customer_type: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    user=Depends(require_permission("customers:read"))
):
    """Lists customers and dealers with business information and account balances."""
    query = db.query(Customer)
    if customer_type:
        query = query.filter(Customer.customer_type == customer_type)
    return query.offset(skip).limit(limit).all()


@router.get("/me", response_model=CustomerOut)
def get_my_customer_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieves customer profile for current logged-in storefront user."""
    customer = db.query(Customer).filter(Customer.user_id == current_user.id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer profile not found for this user.")
    return customer


@router.post("/{id}/dealer-approval", response_model=CustomerOut)
def approve_dealer(
    id: int,
    data: DealerApprovalRequest,
    db: Session = Depends(get_db),
    user=Depends(require_permission("dealers:approve"))
):
    """
    Administrator decision on B2B dealer application.
    Enables wholesale tiered pricing and sets credit limit.
    """
    customer = db.query(Customer).filter(Customer.id == id, Customer.customer_type == "DEALER").first()
    if not customer:
        raise HTTPException(status_code=404, detail="Dealer account not found.")

    customer.is_dealer_approved = data.is_approved
    if data.credit_limit is not None:
        customer.credit_limit = data.credit_limit
    if data.dealer_notes:
        customer.dealer_notes = data.dealer_notes

    db.commit()
    db.refresh(customer)

    # Send Notification Email
    email_service.send_dealer_approval_email(
        to_email=customer.user.email,
        business_name=customer.business_name or customer.user.full_name,
        is_approved=data.is_approved
    )

    return customer


@router.post("/addresses", response_model=AddressOut)
def add_customer_address(
    data: AddressCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Adds a new delivery address for the logged-in customer."""
    customer = db.query(Customer).filter(Customer.user_id == current_user.id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer profile not found.")

    addr = Address(customer_id=customer.id, **data.model_dump())
    db.add(addr)
    db.commit()
    db.refresh(addr)
    return addr


@router.get("/{id}", response_model=CustomerOut)
def get_customer_by_id(id: int, db: Session = Depends(get_db)):
    """Retrieves customer details."""
    customer = db.query(Customer).filter(Customer.id == id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return customer


@router.post("/{id}/record-payment")
def record_customer_payment(
    id: int,
    amount: float,
    payment_method: str = "CASH",
    reference_note: Optional[str] = None,
    db: Session = Depends(get_db),
    user=Depends(require_permission("customers:read"))
):
    """
    Records a payment made by a customer towards their outstanding credit balance.
    Reduces customer.outstanding_balance.
    """
    customer = db.query(Customer).filter(Customer.id == id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    pay_dec = Decimal(str(amount))
    if pay_dec <= Decimal("0.0"):
        raise HTTPException(status_code=400, detail="Payment amount must be greater than zero.")

    customer.outstanding_balance = max(Decimal("0.0"), customer.outstanding_balance - pay_dec)
    db.commit()
    db.refresh(customer)
    return {
        "status": "SUCCESS",
        "message": f"Payment of Rs. {amount:,.2f} recorded for {customer.user.full_name}.",
        "new_outstanding_balance": float(customer.outstanding_balance)
    }


@router.post("/{id}/credit-limit")
def update_credit_limit(
    id: int,
    credit_limit: float,
    db: Session = Depends(get_db),
    user=Depends(require_permission("customers:read"))
):
    """Updates credit limit for a customer or dealer."""
    customer = db.query(Customer).filter(Customer.id == id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    customer.credit_limit = Decimal(str(credit_limit))
    db.commit()
    return {"status": "SUCCESS", "credit_limit": float(customer.credit_limit)}

