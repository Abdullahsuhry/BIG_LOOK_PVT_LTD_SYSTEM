from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel


class PaymentCreate(BaseModel):
    invoice_id: int
    payment_method: str  # CASH_ON_DELIVERY, BANK_TRANSFER, ONLINE_GATEWAY, CASH
    reference_number: Optional[str] = None
    amount: Decimal
    receipt_image_url: Optional[str] = None
    notes: Optional[str] = None


class PaymentOut(BaseModel):
    id: int
    payment_number: str
    invoice_id: int
    payment_method: str
    reference_number: Optional[str] = None
    amount: Decimal
    payment_date: datetime
    verification_status: str
    receipt_image_url: Optional[str] = None
    notes: Optional[str] = None

    class Config:
        from_attributes = True


class InvoiceOut(BaseModel):
    id: int
    invoice_number: str
    order_id: int
    order_number: Optional[str] = None
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    customer_type: Optional[str] = None
    invoice_date: date
    due_date: date
    subtotal: Decimal
    tax_rate: Decimal
    tax_amount: Decimal
    delivery_fee: Decimal
    total_due: Decimal
    amount_paid: Decimal
    balance_due: Decimal
    status: str
    created_at: datetime
    payments: List[PaymentOut] = []

    class Config:
        from_attributes = True


class CustomerOutstandingBalanceOut(BaseModel):
    customer_id: int
    user_id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    customer_type: str  # RETAIL, DEALER
    business_name: Optional[str] = None
    credit_limit: Decimal
    total_invoiced: Decimal
    total_paid: Decimal
    outstanding_balance: Decimal
    unpaid_invoices_count: int
    last_payment_date: Optional[datetime] = None


class ConfirmPaymentRequest(BaseModel):
    payment_method: str = "CASH_ON_DELIVERY"  # CASH_ON_DELIVERY, BANK_TRANSFER, ONLINE_GATEWAY, CASH
    amount: Optional[Decimal] = None
    reference_number: Optional[str] = None
    receipt_image_url: Optional[str] = None
    notes: Optional[str] = None


class CustomerDailyPaymentCreate(BaseModel):
    customer_id: int
    amount: Decimal
    payment_date: Optional[datetime] = None
    payment_method: str = "CASH"  # CASH, BANK_TRANSFER, ONLINE_GATEWAY, CHEQUE
    reference_number: Optional[str] = None
    receipt_image_url: Optional[str] = None
    notes: Optional[str] = None


class DayByDayPaymentRecord(BaseModel):
    payment_id: int
    payment_number: str
    payment_date: datetime
    payment_method: str
    amount_paid: Decimal
    running_balance: Decimal
    invoice_number: Optional[str] = None
    order_number: Optional[str] = None
    reference_number: Optional[str] = None
    notes: Optional[str] = None


class CustomerDayByDayStatementOut(BaseModel):
    customer_id: int
    customer_name: str
    business_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    customer_type: str = "RETAIL"
    credit_limit: Decimal = Decimal("0.0")
    total_invoiced: Decimal
    total_paid: Decimal
    current_outstanding_balance: Decimal
    daily_records: List[DayByDayPaymentRecord] = []



