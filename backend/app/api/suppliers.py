from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.api.deps import get_db, require_permission
from backend.app.models.supplier import ImportOrder, ImportOrderItem, Supplier
from backend.app.schemas.supplier import (
    ImportOrderCreate,
    ImportOrderOut,
    SupplierCreate,
    SupplierOut,
)
from backend.app.services.landed_cost_service import LandedCostService

router = APIRouter()


@router.get("", response_model=List[SupplierOut])
def list_suppliers(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Lists registered suppliers and international vendors."""
    return db.query(Supplier).offset(skip).limit(limit).all()


@router.post("", response_model=SupplierOut)
def create_supplier(
    data: SupplierCreate,
    db: Session = Depends(get_db),
    user=Depends(require_permission("inventory:manage"))
):
    """Registers a new supplier."""
    supplier = Supplier(**data.model_dump())
    db.add(supplier)
    db.commit()
    db.refresh(supplier)
    return supplier


@router.get("/imports", response_model=List[ImportOrderOut])
def list_import_orders(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Lists import purchase shipments and landed cost records."""
    return db.query(ImportOrder).order_by(ImportOrder.id.desc()).offset(skip).limit(limit).all()


@router.post("/imports", response_model=ImportOrderOut)
def create_import_order(
    data: ImportOrderCreate,
    db: Session = Depends(get_db),
    user=Depends(require_permission("inventory:manage"))
):
    """Creates an import purchase order with customs and freight allocations."""
    count = db.query(ImportOrder).count()
    order_num = f"IMP-2026-{(count + 1):04d}"

    order = ImportOrder(
        order_number=order_num,
        supplier_id=data.supplier_id,
        order_date=data.order_date,
        expected_arrival_date=data.expected_arrival_date,
        exchange_rate=data.exchange_rate,
        freight_cost=data.freight_cost,
        customs_duty=data.customs_duty,
        port_charges=data.port_charges,
        insurance_cost=data.insurance_cost,
        other_expenses=data.other_expenses,
        notes=data.notes,
        status="DRAFT"
    )
    db.add(order)
    db.flush()

    for item in data.items:
        order_item = ImportOrderItem(
            import_order_id=order.id,
            raw_material_id=item.raw_material_id,
            quantity_ordered=item.quantity_ordered,
            unit_price_foreign=item.unit_price_foreign
        )
        db.add(order_item)

    db.commit()
    # Calculate initial allocated landed cost preview
    order = LandedCostService.calculate_and_allocate_landed_costs(db, order.id)
    return order


@router.post("/imports/{id}/receive")
def receive_import_shipment(
    id: int,
    warehouse_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_permission("inventory:manage"))
):
    """
    Receives an arrived shipment into inventory:
    Creates batch records with calculated landed costs, credits stock, and updates average costs.
    """
    try:
        batches = LandedCostService.receive_import_materials(db, import_order_id=id, warehouse_id=warehouse_id)
        return {
            "success": True,
            "message": f"Shipment received successfully. Created {len(batches)} material batch(es).",
            "batches": [b.batch_number for b in batches]
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

