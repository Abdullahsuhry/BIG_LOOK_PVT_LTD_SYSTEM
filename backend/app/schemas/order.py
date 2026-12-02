from datetime import datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel
from backend.app.schemas.customer import CustomerOut


class CartItemAdd(BaseModel):
    product_id: int
    quantity: int = 1


class CartItemOut(BaseModel):
    id: int
    product_id: int
    quantity: int
    unit_price: Decimal
    product_name: Optional[str] = None
    sku: Optional[str] = None

    class Config:
        from_attributes = True


class CartOut(BaseModel):
    id: int
    items: List[CartItemOut] = []
    subtotal: Decimal = Decimal("0.0")

    class Config:
        from_attributes = True


class OrderItemOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    sku: str
    unit_price: Decimal
    quantity: int
    total_price: Decimal

    class Config:
        from_attributes = True


class OrderStatusHistoryOut(BaseModel):
    id: int
    old_status: Optional[str] = None
    new_status: str
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class OrderCreate(BaseModel):
    shipping_address_id: int
    warehouse_id: Optional[int] = None
    payment_method: str = "CASH_ON_DELIVERY"  # CASH_ON_DELIVERY, BANK_TRANSFER, ONLINE_GATEWAY, CREDIT_CARD
    payment_reference: Optional[str] = None
    receipt_image_url: Optional[str] = None
    card_details: Optional[dict] = None
    notes: Optional[str] = None


class POSOrderItemInput(BaseModel):
    product_id: int
    quantity: int = 1
    unit_price: Optional[Decimal] = None
    unit_cost: Optional[Decimal] = None


class POSOrderCreate(BaseModel):
    customer_id: Optional[int] = None
    warehouse_id: Optional[int] = None
    payment_method: str = "CASH"  # CASH, CARD, CREDIT
    discount: Decimal = Decimal("0.0")
    notes: Optional[str] = None
    items: List[POSOrderItemInput]


class OrderStatusUpdate(BaseModel):
    status: str
    notes: Optional[str] = None


class OrderOut(BaseModel):
    id: int
    order_number: str
    customer_id: int
    order_type: str
    order_status: str
    payment_status: str
    payment_method: str
    subtotal: Decimal
    discount: Decimal
    tax_amount: Decimal
    delivery_fee: Decimal
    total_amount: Decimal
    shipping_address_id: int
    warehouse_id: Optional[int] = None
    notes: Optional[str] = None
    receipt_image_url: Optional[str] = None
    payment_reference: Optional[str] = None
    invoice_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    customer: Optional[CustomerOut] = None
    items: List[OrderItemOut] = []
    status_history: List[OrderStatusHistoryOut] = []

    class Config:
        from_attributes = True

