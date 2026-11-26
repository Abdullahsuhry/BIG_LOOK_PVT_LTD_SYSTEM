from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin


class Supplier(Base, TimestampMixin):
    __tablename__ = "suppliers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), unique=True, index=True, nullable=False)
    contact_person = Column(String(150), nullable=True)
    email = Column(String(255), nullable=True)
    phone = Column(String(50), nullable=True)
    country = Column(String(100), default="Sri Lanka", nullable=False)
    currency = Column(String(10), default="USD", nullable=False)
    payment_terms = Column(String(255), nullable=True)
    address = Column(Text, nullable=True)
    is_active = Column(Integer, default=1, nullable=False)

    import_orders = relationship("ImportOrder", back_populates="supplier")


class ImportOrder(Base, TimestampMixin):
    __tablename__ = "import_orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(100), unique=True, index=True, nullable=False)  # e.g. "IMP-2026-001"
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="RESTRICT"), nullable=False)
    order_date = Column(Date, nullable=False)
    expected_arrival_date = Column(Date, nullable=True)
    status = Column(String(50), default="DRAFT", nullable=False)  # DRAFT, CONFIRMED, SHIPPED, CUSTOMS, RECEIVED, CANCELLED
    
    # Financial fields for Landed Cost calculation (Numeric(14, 2))
    exchange_rate = Column(Numeric(14, 4), default=310.0, nullable=False)  # e.g. USD to LKR
    freight_cost = Column(Numeric(14, 2), default=0.0, nullable=False)
    customs_duty = Column(Numeric(14, 2), default=0.0, nullable=False)
    port_charges = Column(Numeric(14, 2), default=0.0, nullable=False)
    insurance_cost = Column(Numeric(14, 2), default=0.0, nullable=False)
    other_expenses = Column(Numeric(14, 2), default=0.0, nullable=False)
    total_fob_foreign = Column(Numeric(14, 2), default=0.0, nullable=False)
    total_landed_cost_lkr = Column(Numeric(14, 2), default=0.0, nullable=False)
    notes = Column(Text, nullable=True)

    supplier = relationship("Supplier", back_populates="import_orders")
    items = relationship("ImportOrderItem", back_populates="import_order", cascade="all, delete-orphan")


class ImportOrderItem(Base, TimestampMixin):
    __tablename__ = "import_order_items"

    id = Column(Integer, primary_key=True, index=True)
    import_order_id = Column(Integer, ForeignKey("import_orders.id", ondelete="CASCADE"), nullable=False)
    raw_material_id = Column(Integer, ForeignKey("raw_materials.id", ondelete="RESTRICT"), nullable=False)
    quantity_ordered = Column(Numeric(14, 2), nullable=False)
    quantity_received = Column(Numeric(14, 2), default=0.0, nullable=False)
    unit_price_foreign = Column(Numeric(14, 4), nullable=False)
    allocated_expenses_lkr = Column(Numeric(14, 2), default=0.0, nullable=False)
    unit_landed_cost_lkr = Column(Numeric(14, 2), default=0.0, nullable=False)
    total_landed_cost_lkr = Column(Numeric(14, 2), default=0.0, nullable=False)

    import_order = relationship("ImportOrder", back_populates="items")
    raw_material = relationship("RawMaterial", back_populates="import_items")

