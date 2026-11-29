from sqlalchemy import Column, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin, utc_now


class Cart(Base, TimestampMixin):
    __tablename__ = "carts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, unique=True)
    session_id = Column(String(100), nullable=True, unique=True, index=True)

    items = relationship("CartItem", back_populates="cart", cascade="all, delete-orphan")


class CartItem(Base, TimestampMixin):
    __tablename__ = "cart_items"

    id = Column(Integer, primary_key=True, index=True)
    cart_id = Column(Integer, ForeignKey("carts.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    quantity = Column(Integer, default=1, nullable=False)
    unit_price = Column(Numeric(14, 2), nullable=False)

    cart = relationship("Cart", back_populates="items")
    product = relationship("Product", back_populates="cart_items")


class Order(Base, TimestampMixin):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(100), unique=True, index=True, nullable=False)  # e.g. "ORD-2026-0001"
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="RESTRICT"), nullable=False)
    order_type = Column(String(50), default="RETAIL", nullable=False)  # RETAIL, WHOLESALE
    
    # Order Lifecycle State Machine
    order_status = Column(
        String(50), 
        default="PENDING", 
        nullable=False, 
        index=True
    )  # PENDING, CONFIRMED, PROCESSING, PACKED, READY_FOR_DISPATCH, DISPATCHED, IN_TRANSIT, DELIVERED, CANCELLED, RETURNED
    
    payment_status = Column(
        String(50), 
        default="UNPAID", 
        nullable=False, 
        index=True
    )  # UNPAID, PARTIALLY_PAID, PAID, REFUNDED

    payment_method = Column(String(50), default="CASH_ON_DELIVERY", nullable=False)  # CASH_ON_DELIVERY, BANK_TRANSFER, ONLINE_GATEWAY

    # Financial breakdown (Numeric(14, 2))
    subtotal = Column(Numeric(14, 2), nullable=False)
    discount = Column(Numeric(14, 2), default=0.0, nullable=False)
    tax_amount = Column(Numeric(14, 2), default=0.0, nullable=False)
    delivery_fee = Column(Numeric(14, 2), default=0.0, nullable=False)
    total_amount = Column(Numeric(14, 2), nullable=False)

    shipping_address_id = Column(Integer, ForeignKey("addresses.id", ondelete="RESTRICT"), nullable=False)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id", ondelete="SET NULL"), nullable=True)
    notes = Column(Text, nullable=True)

    customer = relationship("Customer", back_populates="orders")
    shipping_address = relationship("Address", back_populates="orders")
    warehouse = relationship("Warehouse")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    status_history = relationship("OrderStatusHistory", back_populates="order", cascade="all, delete-orphan")
    invoices = relationship("Invoice", back_populates="order", cascade="all, delete-orphan")
    deliveries = relationship("Delivery", back_populates="order", cascade="all, delete-orphan")

    @property
    def receipt_image_url(self):
        for inv in self.invoices:
            for p in inv.payments:
                if p.receipt_image_url:
                    return p.receipt_image_url
        return None

    @property
    def payment_reference(self):
        for inv in self.invoices:
            for p in inv.payments:
                if p.reference_number:
                    return p.reference_number
        return None

    @property
    def invoice_id(self):
        if self.invoices:
            return self.invoices[0].id
        return None


class OrderItem(Base, TimestampMixin):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="RESTRICT"), nullable=False)
    product_name = Column(String(255), nullable=False)
    sku = Column(String(100), nullable=False)
    unit_price = Column(Numeric(14, 2), nullable=False)
    unit_cost = Column(Numeric(14, 2), default=0.0, nullable=True)
    quantity = Column(Integer, nullable=False)
    total_price = Column(Numeric(14, 2), nullable=False)

    order = relationship("Order", back_populates="items")
    product = relationship("Product", back_populates="order_items")


class OrderStatusHistory(Base):
    __tablename__ = "order_status_history"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    old_status = Column(String(50), nullable=True)
    new_status = Column(String(50), nullable=False)
    changed_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    order = relationship("Order", back_populates="status_history")
    changed_by = relationship("User")

