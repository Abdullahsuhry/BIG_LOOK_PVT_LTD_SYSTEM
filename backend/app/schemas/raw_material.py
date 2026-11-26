from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel


class RawMaterialBase(BaseModel):
    name: str
    sku: str
    barcode: Optional[str] = None
    category: str
    uom: str
    min_stock_level: Decimal = Decimal("50.0")
    description: Optional[str] = None
    is_active: int = 1


class RawMaterialCreate(RawMaterialBase):
    initial_stock: Decimal = Decimal("0.0")
    avg_landed_cost: Decimal = Decimal("0.0")


class RawMaterialOut(RawMaterialBase):
    id: int
    current_stock: Decimal
    avg_landed_cost: Decimal
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class MaterialBatchCreate(BaseModel):
    batch_number: str
    raw_material_id: int
    import_order_id: Optional[int] = None
    warehouse_id: Optional[int] = None
    initial_quantity: Decimal
    landed_unit_cost: Decimal
    arrival_date: date
    expiry_date: Optional[date] = None
    notes: Optional[str] = None


class MaterialBatchOut(BaseModel):
    id: int
    batch_number: str
    raw_material_id: int
    initial_quantity: Decimal
    current_quantity: Decimal
    landed_unit_cost: Decimal
    arrival_date: date
    expiry_date: Optional[date] = None
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

