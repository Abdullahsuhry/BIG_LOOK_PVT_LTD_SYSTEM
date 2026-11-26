from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin


class Invoice(Base, TimestampMixin):
    __tablename__ = "invoices"

    id = Column(Integer, primary_key=True, index=True)
    invoice_number = Column(String(100), unique=True, index=True, nullable=False)  # e.g. "INV-2026-0001"
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="RESTRICT"), nullable=False)
    invoice_date = Column(Date, nullable=False)
    due_date = Column(Date, nullable=False)
    
    subtotal = Column(Numeric(14, 2), nullable=False)
    tax_rate = Column(Numeric(5, 2), default=8.0, nullable=False)
    tax_amount = Column(Numeric(14, 2), default=0.0, nullable=False)
    delivery_fee = Column(Numeric(14, 2), default=0.0, nullable=False)
    total_due = Column(Numeric(14, 2), nullable=False)
    amount_paid = Column(Numeric(14, 2), default=0.0, nullable=False)
    balance_due = Column(Numeric(14, 2), nullable=False)
    status = Column(String(50), default="UNPAID", nullable=False, index=True)  # UNPAID, PARTIALLY_PAID, PAID, CANCELLED

    order = relationship("Order", back_populates="invoices")
    payments = relationship("Payment", back_populates="invoice", cascade="all, delete-orphan")


class Payment(Base, TimestampMixin):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    payment_number = Column(String(100), unique=True, index=True, nullable=False)  # e.g. "PAY-2026-0001"
    invoice_id = Column(Integer, ForeignKey("invoices.id", ondelete="RESTRICT"), nullable=False)
    payment_method = Column(String(50), nullable=False)  # CASH_ON_DELIVERY, BANK_TRANSFER, ONLINE_GATEWAY
    reference_number = Column(String(100), nullable=True)  # Bank slip #, transaction hash
    receipt_image_url = Column(String(500), nullable=True)  # URL or path to uploaded payment receipt slip
    amount = Column(Numeric(14, 2), nullable=False)
    payment_date = Column(DateTime, nullable=False)
    verification_status = Column(String(50), default="PENDING", nullable=False)  # PENDING, VERIFIED, REJECTED
    verified_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    notes = Column(Text, nullable=True)

    invoice = relationship("Invoice", back_populates="payments")
    verified_by = relationship("User")
    refunds = relationship("Refund", back_populates="payment")


class Refund(Base, TimestampMixin):
    __tablename__ = "refunds"

    id = Column(Integer, primary_key=True, index=True)
    refund_number = Column(String(100), unique=True, index=True, nullable=False)  # e.g. "REF-2026-0001"
    payment_id = Column(Integer, ForeignKey("payments.id", ondelete="RESTRICT"), nullable=False)
    amount = Column(Numeric(14, 2), nullable=False)
    reason = Column(Text, nullable=False)
    status = Column(String(50), default="PENDING", nullable=False)  # PENDING, APPROVED, PROCESSED, REJECTED
    processed_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    payment = relationship("Payment", back_populates="refunds")
    processed_by = relationship("User")

