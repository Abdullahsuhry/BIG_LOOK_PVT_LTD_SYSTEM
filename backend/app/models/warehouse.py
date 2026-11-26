from sqlalchemy import Column, DateTime, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin, utc_now


class Warehouse(Base, TimestampMixin):
    __tablename__ = "warehouses"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), unique=True, index=True, nullable=False)
    code = Column(String(50), unique=True, index=True, nullable=False)  # e.g. "WH-CMB-01"
    location = Column(String(255), nullable=False)
    district = Column(String(100), default="Colombo", nullable=False)
    contact_phone = Column(String(50), nullable=True)
    is_active = Column(Integer, default=1, nullable=False)

    inventory_items = relationship("InventoryItem", back_populates="warehouse", cascade="all, delete-orphan")
    material_batches = relationship("MaterialBatch", back_populates="warehouse")
    production_orders = relationship("ProductionOrder", back_populates="warehouse")
    outgoing_transfers = relationship("StockTransfer", foreign_keys="StockTransfer.source_warehouse_id", back_populates="source_warehouse")
    incoming_transfers = relationship("StockTransfer", foreign_keys="StockTransfer.destination_warehouse_id", back_populates="destination_warehouse")


class InventoryItem(Base, TimestampMixin):
    __tablename__ = "inventory"

    id = Column(Integer, primary_key=True, index=True)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    quantity_on_hand = Column(Integer, default=0, nullable=False)
    quantity_reserved = Column(Integer, default=0, nullable=False)
    quantity_available = Column(Integer, default=0, nullable=False)

    warehouse = relationship("Warehouse", back_populates="inventory_items")
    product = relationship("Product", back_populates="inventory_records")

    __table_args__ = (UniqueConstraint("warehouse_id", "product_id", name="uq_wh_product"),)


class InventoryTransaction(Base):
    __tablename__ = "inventory_transactions"

    id = Column(Integer, primary_key=True, index=True)
    transaction_type = Column(String(50), nullable=False)  # IMPORT_RECEIPT, PROD_ISSUE, PROD_YIELD, ORDER_RESERVE, ORDER_DISPATCH, TRANSFER, ADJUSTMENT
    reference_id = Column(String(100), nullable=True)  # Order #, PO #, MFG #
    warehouse_id = Column(Integer, ForeignKey("warehouses.id", ondelete="RESTRICT"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="SET NULL"), nullable=True)
    raw_material_id = Column(Integer, ForeignKey("raw_materials.id", ondelete="SET NULL"), nullable=True)
    quantity = Column(Numeric(14, 2), nullable=False)
    unit_cost = Column(Numeric(14, 2), default=0.0, nullable=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False, index=True)


class StockTransfer(Base, TimestampMixin):
    __tablename__ = "stock_transfers"

    id = Column(Integer, primary_key=True, index=True)
    transfer_number = Column(String(100), unique=True, index=True, nullable=False)  # e.g. "TRF-2026-001"
    source_warehouse_id = Column(Integer, ForeignKey("warehouses.id", ondelete="RESTRICT"), nullable=False)
    destination_warehouse_id = Column(Integer, ForeignKey("warehouses.id", ondelete="RESTRICT"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="RESTRICT"), nullable=False)
    quantity = Column(Integer, nullable=False)
    status = Column(String(50), default="PENDING", nullable=False)  # PENDING, IN_TRANSIT, RECEIVED, CANCELLED
    notes = Column(Text, nullable=True)

    source_warehouse = relationship("Warehouse", foreign_keys=[source_warehouse_id], back_populates="outgoing_transfers")
    destination_warehouse = relationship("Warehouse", foreign_keys=[destination_warehouse_id], back_populates="incoming_transfers")
    product = relationship("Product")

