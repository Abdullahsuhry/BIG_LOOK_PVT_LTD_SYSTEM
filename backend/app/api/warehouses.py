from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.api.deps import get_db, require_permission
from backend.app.models.warehouse import (
    InventoryItem,
    InventoryTransaction,
    StockTransfer,
    Warehouse,
)

router = APIRouter()


class WarehouseCreate(BaseModel):
    name: str
    code: str
    location: str
    district: str = "Colombo"
    contact_phone: str = None


class StockTransferRequest(BaseModel):
    source_warehouse_id: int
    destination_warehouse_id: int
    product_id: int
    quantity: int
    notes: str = None


@router.get("")
def list_warehouses(db: Session = Depends(get_db)):
    """Lists all distribution and storage warehouses."""
    return db.query(Warehouse).all()


@router.post("")
def create_warehouse(
    data: WarehouseCreate,
    db: Session = Depends(get_db),
    user=Depends(require_permission("inventory:manage"))
):
    """Adds a new warehouse facility."""
    wh = Warehouse(**data.model_dump())
    db.add(wh)
    db.commit()
    db.refresh(wh)
    return wh


@router.get("/{id}/stock")
def get_warehouse_stock(id: int, db: Session = Depends(get_db)):
    """Lists stock balances and available units in a specific warehouse."""
    items = db.query(InventoryItem).filter(InventoryItem.warehouse_id == id).all()
    return [
        {
            "product_id": item.product_id,
            "product_name": item.product.name,
            "sku": item.product.sku,
            "quantity_on_hand": item.quantity_on_hand,
            "quantity_reserved": item.quantity_reserved,
            "quantity_available": item.quantity_available
        }
        for item in items
    ]


@router.post("/transfers")
def transfer_stock(
    data: StockTransferRequest,
    db: Session = Depends(get_db),
    user=Depends(require_permission("inventory:manage"))
):
    """Executes a transactional stock transfer between warehouses."""
    if data.source_warehouse_id == data.destination_warehouse_id:
        raise HTTPException(status_code=400, detail="Source and destination warehouses cannot be the same.")

    src_inv = (
        db.query(InventoryItem)
        .filter(
            InventoryItem.warehouse_id == data.source_warehouse_id,
            InventoryItem.product_id == data.product_id
        )
        .first()
    )
    if not src_inv or src_inv.quantity_available < data.quantity:
        raise HTTPException(status_code=400, detail="Insufficient available stock in source warehouse.")

    dest_inv = (
        db.query(InventoryItem)
        .filter(
            InventoryItem.warehouse_id == data.destination_warehouse_id,
            InventoryItem.product_id == data.product_id
        )
        .first()
    )
    if not dest_inv:
        dest_inv = InventoryItem(
            warehouse_id=data.destination_warehouse_id,
            product_id=data.product_id,
            quantity_on_hand=0,
            quantity_reserved=0,
            quantity_available=0
        )
        db.add(dest_inv)

    src_inv.quantity_on_hand -= data.quantity
    src_inv.quantity_available -= data.quantity
    dest_inv.quantity_on_hand += data.quantity
    dest_inv.quantity_available += data.quantity

    count = db.query(StockTransfer).count()
    transfer = StockTransfer(
        transfer_number=f"TRF-2026-{(count + 1):04d}",
        source_warehouse_id=data.source_warehouse_id,
        destination_warehouse_id=data.destination_warehouse_id,
        product_id=data.product_id,
        quantity=data.quantity,
        status="COMPLETED",
        notes=data.notes
    )
    db.add(transfer)
    db.commit()
    return {"success": True, "transfer_number": transfer.transfer_number}

