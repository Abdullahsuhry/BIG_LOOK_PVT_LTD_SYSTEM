from datetime import datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, EmailStr
from backend.app.schemas.auth import UserOut


class AddressBase(BaseModel):
    label: str = "Primary"
    recipient_name: str
    phone: str
    street_address: str
    city: str
    district: str
    postal_code: Optional[str] = None
    is_default: bool = False


class AddressCreate(AddressBase):
    pass


class AddressOut(AddressBase):
    id: int
    customer_id: int

    class Config:
        from_attributes = True


class CustomerRegister(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    phone: str
    customer_type: str = "RETAIL"  # RETAIL or DEALER
    business_name: Optional[str] = None
    business_reg_no: Optional[str] = None
    tax_no: Optional[str] = None
    address: AddressCreate


class DealerApprovalRequest(BaseModel):
    is_approved: bool
    credit_limit: Optional[Decimal] = Decimal("0.0")
    dealer_notes: Optional[str] = None


class CustomerOut(BaseModel):
    id: int
    user_id: int
    customer_type: str
    business_name: Optional[str] = None
    business_reg_no: Optional[str] = None
    tax_no: Optional[str] = None
    credit_limit: Decimal
    outstanding_balance: Decimal
    is_dealer_approved: bool
    dealer_notes: Optional[str] = None
    user: Optional[UserOut] = None
    addresses: List[AddressOut] = []

    class Config:
        from_attributes = True

