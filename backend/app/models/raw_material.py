from sqlalchemy import Column, Date, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin


class RawMaterial(Base, TimestampMixin):
    __tablename__ = "raw_materials"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), unique=True, index=True, nullable=False)
    sku = Column(String(100), unique=True, index=True, nullable=False)
    barcode = Column(String(100), unique=True, index=True, nullable=True)
    category = Column(String(100), index=True, nullable=False)  # Fabric, Pigment, Thread, Chemical, Packaging
    uom = Column(String(50), nullable=False)  # kg, meters, rolls, liters, pcs
    min_stock_level = Column(Numeric(14, 2), default=100.0, nullable=False)
    current_stock = Column(Numeric(14, 2), default=0.0, nullable=False)
    avg_landed_cost = Column(Numeric(14, 2), default=0.0, nullable=False)
    description = Column(Text, nullable=True)
    is_active = Column(Integer, default=1, nullable=False)

    batches = relationship("MaterialBatch", back_populates="raw_material", cascade="all, delete-orphan")
    import_items = relationship("ImportOrderItem", back_populates="raw_material")
    bom_entries = relationship("BillOfMaterial", back_populates="raw_material")


class MaterialBatch(Base, TimestampMixin):
    __tablename__ = "material_batches"

    id = Column(Integer, primary_key=True, index=True)
    batch_number = Column(String(100), unique=True, index=True, nullable=False)  # e.g. "BAT-RM-2026-001"
    raw_material_id = Column(Integer, ForeignKey("raw_materials.id", ondelete="RESTRICT"), nullable=False)
    import_order_id = Column(Integer, ForeignKey("import_orders.id", ondelete="SET NULL"), nullable=True)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id", ondelete="RESTRICT"), nullable=True)
    
    initial_quantity = Column(Numeric(14, 2), nullable=False)
    current_quantity = Column(Numeric(14, 2), nullable=False)
    landed_unit_cost = Column(Numeric(14, 2), nullable=False)
    arrival_date = Column(Date, nullable=False)
    expiry_date = Column(Date, nullable=True)
    notes = Column(Text, nullable=True)

    raw_material = relationship("RawMaterial", back_populates="batches")
    warehouse = relationship("Warehouse", back_populates="material_batches")
    production_materials = relationship("ProductionMaterial", back_populates="material_batch")

