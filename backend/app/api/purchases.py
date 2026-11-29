import datetime
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from backend.app.api.deps import get_db, get_current_user
from backend.app.models.product import Product
from backend.app.models.purchases import PurchaseOrder, PurchaseOrderItem
from backend.app.models.supplier import Supplier
from backend.app.models.user import User
from backend.app.models.warehouse import InventoryItem, InventoryTransaction, Warehouse

router = APIRouter()


class PurchaseItemInput(BaseModel):
    product_id: int
    quantity_ordered: int
    unit_cost: Decimal


class PurchaseCreateRequest(BaseModel):
    supplier_id: int
    warehouse_id: Optional[int] = None
    order_date: Optional[datetime.date] = None
    expected_delivery_date: Optional[datetime.date] = None
    notes: Optional[str] = None
    items: List[PurchaseItemInput]


class ReceiveItemsRequest(BaseModel):
    items: List[dict]  # [{"product_id": int, "quantity_received": int}]


class SupplierPaymentRequest(BaseModel):
    amount: Decimal
    payment_method: str = "BANK_TRANSFER"
    reference_number: Optional[str] = None
    notes: Optional[str] = None


@router.get("")
def list_purchase_orders(
    status: Optional[str] = None,
    supplier_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Lists supplier purchase orders."""
    query = (
        db.query(PurchaseOrder)
        .options(
            joinedload(PurchaseOrder.supplier),
            joinedload(PurchaseOrder.warehouse),
            joinedload(PurchaseOrder.items).joinedload(PurchaseOrderItem.product)
        )
    )
    if status:
        query = query.filter(PurchaseOrder.status == status.upper())
    if supplier_id:
        query = query.filter(PurchaseOrder.supplier_id == supplier_id)

    records = query.order_by(PurchaseOrder.id.desc()).offset(skip).limit(limit).all()

    results = []
    for po in records:
        items_out = []
        for it in po.items:
            items_out.append({
                "id": it.id,
                "product_id": it.product_id,
                "product_name": it.product.name if it.product else "",
                "sku": it.product.sku if it.product else "",
                "quantity_ordered": it.quantity_ordered,
                "quantity_received": it.quantity_received,
                "unit_cost": float(it.unit_cost),
                "total_cost": float(it.total_cost)
            })

        results.append({
            "id": po.id,
            "po_number": po.po_number,
            "supplier_id": po.supplier_id,
            "supplier_name": po.supplier.name if po.supplier else "",
            "warehouse_id": po.warehouse_id,
            "warehouse_name": po.warehouse.name if po.warehouse else "",
            "order_date": po.order_date.isoformat(),
            "expected_delivery_date": po.expected_delivery_date.isoformat() if po.expected_delivery_date else None,
            "status": po.status,
            "subtotal": float(po.subtotal),
            "tax_amount": float(po.tax_amount),
            "total_amount": float(po.total_amount),
            "amount_paid": float(po.amount_paid),
            "balance_due": float(po.balance_due),
            "notes": po.notes,
            "items": items_out,
            "created_at": po.created_at.isoformat()
        })
    return results


@router.post("")
def create_purchase_order(
    payload: PurchaseCreateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """Creates a new Purchase Order for suppliers."""
    if not payload.items:
        raise HTTPException(status_code=400, detail="Purchase order must contain at least one item.")

    # Warehouse selection
    wh_id = payload.warehouse_id
    if not wh_id:
        default_wh = db.query(Warehouse).filter(Warehouse.is_active == 1).first()
        wh_id = default_wh.id if default_wh else 1

    po_count = db.query(PurchaseOrder).count()
    po_number = f"PO-{datetime.date.today().year}-{po_count + 1:04d}"

    subtotal = Decimal("0.0")
    for it in payload.items:
        subtotal += Decimal(str(it.quantity_ordered)) * it.unit_cost

    po = PurchaseOrder(
        po_number=po_number,
        supplier_id=payload.supplier_id,
        warehouse_id=wh_id,
        order_date=payload.order_date or datetime.date.today(),
        expected_delivery_date=payload.expected_delivery_date,
        status="ORDERED",
        subtotal=subtotal,
        tax_amount=Decimal("0.0"),
        total_amount=subtotal,
        amount_paid=Decimal("0.0"),
        balance_due=subtotal,
        notes=payload.notes,
        created_by_user_id=user.id
    )
    db.add(po)
    db.flush()

    for it in payload.items:
        line_total = Decimal(str(it.quantity_ordered)) * it.unit_cost
        po_item = PurchaseOrderItem(
            purchase_order_id=po.id,
            product_id=it.product_id,
            quantity_ordered=it.quantity_ordered,
            quantity_received=0,
            unit_cost=it.unit_cost,
            total_cost=line_total
        )
        db.add(po_item)

    db.commit()
    return {
        "status": "SUCCESS",
        "message": f"Purchase Order {po_number} created successfully.",
        "id": po.id,
        "po_number": po_number,
        "total_amount": float(subtotal)
    }


@router.post("/{id}/receive")
def receive_purchase_order_items(
    id: int,
    payload: ReceiveItemsRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """
    Receives incoming stock against a purchase order.
    Increases available warehouse inventory and logs inventory transaction.
    """
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == id).first()
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")

    item_map = {item["product_id"]: int(item.get("quantity_received", 0)) for item in payload.items}

    all_received = True
    any_received = False

    for po_item in po.items:
        recv_qty = item_map.get(po_item.product_id, 0)
        if recv_qty > 0:
            po_item.quantity_received += recv_qty
            any_received = True

            # Increase warehouse stock
            inv_record = (
                db.query(InventoryItem)
                .filter(
                    InventoryItem.warehouse_id == po.warehouse_id,
                    InventoryItem.product_id == po_item.product_id
                )
                .first()
            )
            if not inv_record:
                inv_record = InventoryItem(
                    warehouse_id=po.warehouse_id,
                    product_id=po_item.product_id,
                    quantity_on_hand=0,
                    quantity_available=0,
                    quantity_reserved=0
                )
                db.add(inv_record)

            inv_record.quantity_on_hand += recv_qty
            inv_record.quantity_available += recv_qty

            tx = InventoryTransaction(
                transaction_type="PO_RECEIPT",
                reference_id=po.po_number,
                warehouse_id=po.warehouse_id,
                product_id=po_item.product_id,
                quantity=Decimal(str(recv_qty)),
                unit_cost=po_item.unit_cost,
                notes=f"Goods received under Purchase Order {po.po_number}"
            )
            db.add(tx)

        if po_item.quantity_received < po_item.quantity_ordered:
            all_received = False

    if all_received:
        po.status = "RECEIVED"
    elif any_received:
        po.status = "PARTIALLY_RECEIVED"

    db.commit()
    return {"status": "SUCCESS", "message": "Items received and inventory stock updated.", "po_status": po.status}


@router.post("/{id}/payment")
def record_supplier_payment(
    id: int,
    payload: SupplierPaymentRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """Records payment made to supplier against an outstanding PO."""
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == id).first()
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")

    if payload.amount <= Decimal("0.0"):
        raise HTTPException(status_code=400, detail="Payment amount must be greater than zero.")

    po.amount_paid += payload.amount
    po.balance_due = max(Decimal("0.0"), po.total_amount - po.amount_paid)

    db.commit()
    return {
        "status": "SUCCESS",
        "message": f"Payment of Rs. {float(payload.amount):,.2f} recorded.",
        "amount_paid": float(po.amount_paid),
        "balance_due": float(po.balance_due)
    }
