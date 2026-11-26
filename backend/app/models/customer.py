from sqlalchemy import Boolean, Column, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin


class Customer(Base, TimestampMixin):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    customer_type = Column(String(50), default="RETAIL", nullable=False)  # RETAIL, DEALER
    business_name = Column(String(255), nullable=True)
    business_reg_no = Column(String(100), nullable=True)
    tax_no = Column(String(100), nullable=True)
    credit_limit = Column(Numeric(14, 2), default=0.0, nullable=False)
    outstanding_balance = Column(Numeric(14, 2), default=0.0, nullable=False)
    is_dealer_approved = Column(Boolean, default=False, nullable=False)
    dealer_notes = Column(Text, nullable=True)

    user = relationship("User", back_populates="customer_profile")
    addresses = relationship("Address", back_populates="customer", cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="customer")
    dealer_pricing = relationship("DealerPricing", back_populates="dealer", cascade="all, delete-orphan")


class Address(Base, TimestampMixin):
    __tablename__ = "addresses"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    label = Column(String(100), default="Primary", nullable=False)  # Home, Office, Warehouse
    recipient_name = Column(String(150), nullable=False)
    phone = Column(String(50), nullable=False)
    street_address = Column(String(255), nullable=False)
    city = Column(String(100), nullable=False)
    district = Column(String(100), nullable=False)  # Sri Lankan district (e.g. Colombo, Gampaha, Kandy)
    postal_code = Column(String(20), nullable=True)
    is_default = Column(Boolean, default=False, nullable=False)

    customer = relationship("Customer", back_populates="addresses")
    orders = relationship("Order", back_populates="shipping_address")


class DealerPricing(Base, TimestampMixin):
    __tablename__ = "dealer_pricing"

    id = Column(Integer, primary_key=True, index=True)
    dealer_id = Column(Integer, ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    custom_price = Column(Numeric(14, 2), nullable=False)
    min_purchase_qty = Column(Integer, default=10, nullable=False)

    dealer = relationship("Customer", back_populates="dealer_pricing")
    product = relationship("Product")

    __table_args__ = (UniqueConstraint("dealer_id", "product_id", name="uq_dealer_product_price"),)

