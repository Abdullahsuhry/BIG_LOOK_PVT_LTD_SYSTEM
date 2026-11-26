from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel


class ProductionOrderCreate(BaseModel):
    product_id: int
    warehouse_id: int
    target_quantity: int
    scheduled_start_date: date
    labor_and_overhead_cost: Decimal = Decimal("0.0")
    notes: Optional[str] = None


class ProductionMaterialOut(BaseModel):
    id: int
    material_batch_id: int
    planned_quantity: Decimal
    consumed_quantity: Decimal
    wastage_quantity: Decimal
    unit_cost: Decimal
    subtotal_cost: Decimal

    class Config:
        from_attributes = True


class QualityCheckCreate(BaseModel):
    units_inspected: int
    units_passed: int
    units_rejected: int
    remarks: Optional[str] = None


class QualityCheckOut(BaseModel):
    id: int
    inspection_date: date
    units_inspected: int
    units_passed: int
    units_rejected: int
    status: str
    remarks: Optional[str] = None

    class Config:
        from_attributes = True


class ProductionOrderOut(BaseModel):
    id: int
    order_number: str
    product_id: int
    warehouse_id: int
    target_quantity: int
    produced_quantity: int
    rejected_quantity: int
    status: str
    scheduled_start_date: date
    completion_date: Optional[date] = None
    calculated_unit_cost: Decimal
    total_material_cost: Decimal
    labor_and_overhead_cost: Decimal
    total_production_cost: Decimal
    notes: Optional[str] = None
    created_at: datetime
    consumed_materials: List[ProductionMaterialOut] = []
    quality_checks: List[QualityCheckOut] = []

    class Config:
        from_attributes = True

