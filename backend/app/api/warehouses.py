from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.api.deps import get_db, require_permission
from backend.app.models.product import Product
from backend.app.models.raw_material import RawMaterial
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


class StockAdjustmentRequest(BaseModel):
    warehouse_id: int
    product_id: int
    adjustment_type: str = "ADD"  # ADD, REMOVE, DAMAGE
    quantity: int
    reason: Optional[str] = None


@router.get("/transactions")
def list_inventory_transactions(
    limit: int = 100,
    transaction_type: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Returns audit trail of all stock movements (POS sales, PO receipts, returns, adjustments)."""
    query = db.query(InventoryTransaction)
    if transaction_type:
        query = query.filter(InventoryTransaction.transaction_type == transaction_type.upper())
    txs = query.order_by(InventoryTransaction.id.desc()).limit(limit).all()

    wh_map = {w.id: w.name for w in db.query(Warehouse).all()}
    prod_map = {p.id: (p.name, p.sku) for p in db.query(Product).all()}
    rm_map = {r.id: (r.name, r.sku) for r in db.query(RawMaterial).all()}

    results = []
    for tx in txs:
        item_name = None
        item_sku = None
        if tx.product_id and tx.product_id in prod_map:
            item_name, item_sku = prod_map[tx.product_id]
        elif tx.raw_material_id and tx.raw_material_id in rm_map:
            item_name, item_sku = rm_map[tx.raw_material_id]

        results.append({
            "id": tx.id,
            "transaction_type": tx.transaction_type,
            "reference_id": tx.reference_id,
            "warehouse_id": tx.warehouse_id,
            "warehouse_name": wh_map.get(tx.warehouse_id, "Central DC"),
            "product_id": tx.product_id,
            "raw_material_id": tx.raw_material_id,
            "item_name": item_name or "Unknown Item",
            "item_sku": item_sku or "N/A",
            "quantity": float(tx.quantity),
            "unit_cost": float(tx.unit_cost or 0),
            "notes": tx.notes,
            "created_at": tx.created_at.isoformat() if tx.created_at else None,
        })
    return results


@router.post("/adjust-stock")
def adjust_product_stock(
    data: StockAdjustmentRequest,
    db: Session = Depends(get_db),
    user=Depends(require_permission("inventory:manage"))
):
    """Applies a manual warehouse stock count correction, addition, or damage write-off."""
    if data.quantity <= 0:
        raise HTTPException(status_code=400, detail="Adjustment quantity must be greater than zero.")

    prod = db.query(Product).filter(Product.id == data.product_id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found.")

    inv = (
        db.query(InventoryItem)
        .filter(InventoryItem.warehouse_id == data.warehouse_id, InventoryItem.product_id == data.product_id)
        .first()
    )
    if not inv:
        inv = InventoryItem(
            warehouse_id=data.warehouse_id,
            product_id=data.product_id,
            quantity_on_hand=0,
            quantity_reserved=0,
            quantity_available=0,
        )
        db.add(inv)
        db.flush()

    adj_type = data.adjustment_type.upper()
    if adj_type == "ADD":
        inv.quantity_on_hand += data.quantity
        inv.quantity_available += data.quantity
        tx_type = "ADJUSTMENT_IN"
    elif adj_type in ["REMOVE", "DAMAGE"]:
        if inv.quantity_available < data.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot deduct {data.quantity} units. Available stock: {inv.quantity_available}."
            )
        inv.quantity_on_hand = max(0, inv.quantity_on_hand - data.quantity)
        inv.quantity_available -= data.quantity
        tx_type = "DAMAGE_WRITE_OFF" if adj_type == "DAMAGE" else "ADJUSTMENT_OUT"
    else:
        raise HTTPException(status_code=400, detail="adjustment_type must be ADD, REMOVE, or DAMAGE.")

    tx = InventoryTransaction(
        transaction_type=tx_type,
        reference_id=f"ADJ-{prod.sku}",
        warehouse_id=data.warehouse_id,
        product_id=data.product_id,
        quantity=Decimal(str(data.quantity)),
        unit_cost=prod.cost_price or Decimal("0.0"),
        notes=data.reason or f"Manual stock {adj_type.lower()} ({data.quantity} units)",
    )
    db.add(tx)
    db.commit()
    return {
        "status": "SUCCESS",
        "product_id": data.product_id,
        "new_available_stock": inv.quantity_available,
        "new_on_hand": inv.quantity_on_hand,
    }

