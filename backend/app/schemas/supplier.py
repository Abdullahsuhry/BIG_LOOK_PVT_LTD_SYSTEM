from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, EmailStr


class SupplierBase(BaseModel):
    name: str
    contact_person: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    country: str = "Sri Lanka"
    currency: str = "USD"
    payment_terms: Optional[str] = None
    address: Optional[str] = None
    is_active: int = 1


class SupplierCreate(SupplierBase):
    pass


class SupplierOut(SupplierBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ImportOrderItemCreate(BaseModel):
    raw_material_id: int
    quantity_ordered: Decimal
    unit_price_foreign: Decimal


class ImportOrderItemOut(BaseModel):
    id: int
    raw_material_id: int
    quantity_ordered: Decimal
    quantity_received: Decimal
    unit_price_foreign: Decimal
    allocated_expenses_lkr: Decimal
    unit_landed_cost_lkr: Decimal
    total_landed_cost_lkr: Decimal

    class Config:
        from_attributes = True


class ImportOrderCreate(BaseModel):
    supplier_id: int
    order_date: date
    expected_arrival_date: Optional[date] = None
    exchange_rate: Decimal = Decimal("310.0")
    freight_cost: Decimal = Decimal("0.0")
    customs_duty: Decimal = Decimal("0.0")
    port_charges: Decimal = Decimal("0.0")
    insurance_cost: Decimal = Decimal("0.0")
    other_expenses: Decimal = Decimal("0.0")
    notes: Optional[str] = None
    items: List[ImportOrderItemCreate]


class ImportOrderOut(BaseModel):
    id: int
    order_number: str
    supplier_id: int
    order_date: date
    expected_arrival_date: Optional[date] = None
    status: str
    exchange_rate: Decimal
    freight_cost: Decimal
    customs_duty: Decimal
    port_charges: Decimal
    insurance_cost: Decimal
    other_expenses: Decimal
    total_fob_foreign: Decimal
    total_landed_cost_lkr: Decimal
    notes: Optional[str] = None
    created_at: datetime
    items: List[ImportOrderItemOut] = []

    class Config:
        from_attributes = True

