from sqlalchemy import Boolean, Column, Date, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin


class OrderReturn(Base, TimestampMixin):
    __tablename__ = "order_returns"

    id = Column(Integer, primary_key=True, index=True)
    return_number = Column(String(100), unique=True, index=True, nullable=False)  # e.g. "RET-2026-0001"
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="RESTRICT"), nullable=False)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="RESTRICT"), nullable=False)
    return_date = Column(Date, nullable=False, index=True)
    status = Column(String(50), default="PENDING", nullable=False, index=True)  # PENDING, APPROVED, REJECTED, COMPLETED
    refund_amount = Column(Numeric(14, 2), default=0.0, nullable=False)
    refund_method = Column(String(50), default="STORE_CREDIT", nullable=False)  # CASH, STORE_CREDIT, ORIGINAL_METHOD
    reason = Column(Text, nullable=False)
    approved_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    restock_inventory = Column(Boolean, default=True, nullable=False)

    order = relationship("Order")
    customer = relationship("Customer")
    approved_by = relationship("User")
    items = relationship("ReturnItem", back_populates="order_return", cascade="all, delete-orphan")


class ReturnItem(Base, TimestampMixin):
    __tablename__ = "return_items"

    id = Column(Integer, primary_key=True, index=True)
    return_id = Column(Integer, ForeignKey("order_returns.id", ondelete="CASCADE"), nullable=False)
    order_item_id = Column(Integer, ForeignKey("order_items.id", ondelete="SET NULL"), nullable=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="RESTRICT"), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Numeric(14, 2), nullable=False)
    unit_cost = Column(Numeric(14, 2), default=0.0, nullable=False)
    restocked = Column(Boolean, default=False, nullable=False)
    condition = Column(String(50), default="NEW", nullable=False)  # NEW, RESELLABLE, DAMAGED, DEFECTIVE

    order_return = relationship("OrderReturn", back_populates="items")
    product = relationship("Product")
    order_item = relationship("OrderItem")
