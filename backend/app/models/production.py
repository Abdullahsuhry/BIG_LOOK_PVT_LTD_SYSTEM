from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin


class ProductionOrder(Base, TimestampMixin):
    __tablename__ = "production_orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(100), unique=True, index=True, nullable=False)  # e.g. "MFG-2026-001"
    product_id = Column(Integer, ForeignKey("products.id", ondelete="RESTRICT"), nullable=False)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id", ondelete="RESTRICT"), nullable=False)
    
    target_quantity = Column(Integer, nullable=False)
    produced_quantity = Column(Integer, default=0, nullable=False)
    rejected_quantity = Column(Integer, default=0, nullable=False)
    status = Column(String(50), default="DRAFT", nullable=False)  # DRAFT, RESERVED, IN_PROGRESS, QA_PENDING, COMPLETED, CANCELLED
    
    scheduled_start_date = Column(Date, nullable=False)
    completion_date = Column(Date, nullable=True)
    
    calculated_unit_cost = Column(Numeric(14, 2), default=0.0, nullable=False)
    total_material_cost = Column(Numeric(14, 2), default=0.0, nullable=False)
    labor_and_overhead_cost = Column(Numeric(14, 2), default=0.0, nullable=False)
    total_production_cost = Column(Numeric(14, 2), default=0.0, nullable=False)
    notes = Column(Text, nullable=True)

    product = relationship("Product", back_populates="production_orders")
    warehouse = relationship("Warehouse", back_populates="production_orders")
    consumed_materials = relationship("ProductionMaterial", back_populates="production_order", cascade="all, delete-orphan")
    quality_checks = relationship("ProductionQualityCheck", back_populates="production_order", cascade="all, delete-orphan")


class ProductionMaterial(Base, TimestampMixin):
    __tablename__ = "production_materials"

    id = Column(Integer, primary_key=True, index=True)
    production_order_id = Column(Integer, ForeignKey("production_orders.id", ondelete="CASCADE"), nullable=False)
    material_batch_id = Column(Integer, ForeignKey("material_batches.id", ondelete="RESTRICT"), nullable=False)
    
    planned_quantity = Column(Numeric(14, 2), nullable=False)
    consumed_quantity = Column(Numeric(14, 2), default=0.0, nullable=False)
    wastage_quantity = Column(Numeric(14, 2), default=0.0, nullable=False)
    unit_cost = Column(Numeric(14, 2), nullable=False)
    subtotal_cost = Column(Numeric(14, 2), default=0.0, nullable=False)

    production_order = relationship("ProductionOrder", back_populates="consumed_materials")
    material_batch = relationship("MaterialBatch", back_populates="production_materials")


class ProductionQualityCheck(Base, TimestampMixin):
    __tablename__ = "production_quality_checks"

    id = Column(Integer, primary_key=True, index=True)
    production_order_id = Column(Integer, ForeignKey("production_orders.id", ondelete="CASCADE"), nullable=False)
    inspector_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    inspection_date = Column(Date, nullable=False)
    units_inspected = Column(Integer, nullable=False)
    units_passed = Column(Integer, default=0, nullable=False)
    units_rejected = Column(Integer, default=0, nullable=False)
    status = Column(String(50), default="PENDING", nullable=False)  # PENDING, PASSED, FAILED
    remarks = Column(Text, nullable=True)

    production_order = relationship("ProductionOrder", back_populates="quality_checks")
    inspector = relationship("User")

