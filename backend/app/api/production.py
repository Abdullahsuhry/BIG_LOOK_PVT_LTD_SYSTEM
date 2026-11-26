from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_user, get_db, require_permission
from backend.app.models.production import ProductionOrder
from backend.app.models.user import User
from backend.app.schemas.production import (
    ProductionOrderCreate,
    ProductionOrderOut,
    QualityCheckCreate,
    QualityCheckOut,
)
from backend.app.services.production_service import ProductionService

router = APIRouter()


@router.get("", response_model=List[ProductionOrderOut])
def list_production_orders(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Lists factory work orders with manufacturing status and cost breakdown."""
    return db.query(ProductionOrder).order_by(ProductionOrder.id.desc()).offset(skip).limit(limit).all()


@router.post("", response_model=ProductionOrderOut)
def create_production_order(
    data: ProductionOrderCreate,
    db: Session = Depends(get_db),
    user=Depends(require_permission("production:manage"))
):
    """Schedules a new manufacturing work order for a finished product."""
    try:
        order = ProductionService.create_production_order(
            db,
            product_id=data.product_id,
            warehouse_id=data.warehouse_id,
            target_quantity=data.target_quantity,
            scheduled_start_date=data.scheduled_start_date,
            labor_and_overhead_cost=data.labor_and_overhead_cost,
            notes=data.notes
        )
        return order
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/{id}/reserve")
def reserve_production_materials(
    id: int,
    db: Session = Depends(get_db),
    user=Depends(require_permission("production:manage"))
):
    """
    Validates BOM requirements against available raw material batches,
    reserves stock via FIFO, and computes initial material cost.
    """
    try:
        result = ProductionService.check_and_reserve_materials(db, production_order_id=id)
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/{id}/start", response_model=ProductionOrderOut)
def start_production(
    id: int,
    db: Session = Depends(get_db),
    user=Depends(require_permission("production:manage"))
):
    """Transitions work order into active manufacturing status."""
    try:
        return ProductionService.start_production(db, production_order_id=id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/{id}/qa", response_model=QualityCheckOut)
def record_quality_inspection(
    id: int,
    data: QualityCheckCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Records quality inspection outcomes (passed vs rejected units)."""
    try:
        qa = ProductionService.record_quality_inspection(
            db,
            production_order_id=id,
            units_inspected=data.units_inspected,
            units_passed=data.units_passed,
            units_rejected=data.units_rejected,
            inspector_id=current_user.id,
            remarks=data.remarks
        )
        return qa
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/{id}/complete", response_model=ProductionOrderOut)
def complete_production(
    id: int,
    db: Session = Depends(get_db),
    user=Depends(require_permission("production:manage"))
):
    """
    Finalizes production, increases finished product warehouse inventory,
    updates product cost price, and logs audit transactions.
    """
    try:
        return ProductionService.complete_production(db, production_order_id=id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

