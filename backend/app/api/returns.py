import datetime
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from backend.app.api.deps import get_db, get_current_user
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.returns import OrderReturn, ReturnItem
from backend.app.models.user import User
from backend.app.models.warehouse import InventoryItem, InventoryTransaction, Warehouse

router = APIRouter()


class ReturnItemInput(BaseModel):
    product_id: int
    quantity: int
    unit_price: Decimal
    condition: str = "NEW"  # NEW, RESELLABLE, DAMAGED, DEFECTIVE


class ReturnCreateRequest(BaseModel):
    order_id: int
    customer_id: int
    return_date: Optional[datetime.date] = None
    reason: str
    refund_method: str = "CASH"  # CASH, STORE_CREDIT, ORIGINAL_METHOD
    restock_inventory: bool = True
    items: List[ReturnItemInput]


@router.get("")
def list_returns(
    status: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Lists customer returns and refunds."""
    query = (
        db.query(OrderReturn)
        .options(
            joinedload(OrderReturn.customer),
            joinedload(OrderReturn.order),
            joinedload(OrderReturn.items).joinedload(ReturnItem.product)
        )
    )
    if status:
        query = query.filter(OrderReturn.status == status.upper())

    records = query.order_by(OrderReturn.id.desc()).offset(skip).limit(limit).all()

    results = []
    for r in records:
        items_out = []
        for it in r.items:
            items_out.append({
                "id": it.id,
                "product_id": it.product_id,
                "product_name": it.product.name if it.product else "",
                "quantity": it.quantity,
                "unit_price": float(it.unit_price),
                "condition": it.condition,
                "restocked": it.restocked
            })

        results.append({
            "id": r.id,
            "return_number": r.return_number,
            "order_id": r.order_id,
            "order_number": r.order.order_number if r.order else "",
            "customer_id": r.customer_id,
            "customer_name": r.customer.name if r.customer else "",
            "return_date": r.return_date.isoformat(),
            "status": r.status,
            "refund_amount": float(r.refund_amount),
            "refund_method": r.refund_method,
            "reason": r.reason,
            "restock_inventory": r.restock_inventory,
            "items": items_out,
            "created_at": r.created_at.isoformat()
        })
    return results


@router.post("")
def create_order_return(
    payload: ReturnCreateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """
    Processes a customer product return.
    If restock_inventory is True, increases warehouse stock and logs inventory adjustment transaction.
    """
    order = db.query(Order).filter(Order.id == payload.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    count = db.query(OrderReturn).count()
    return_number = f"RET-{datetime.date.today().year}-{count + 1:04d}"

    total_refund = sum(Decimal(str(it.quantity)) * Decimal(str(it.unit_price)) for it in payload.items)

    order_return = OrderReturn(
        return_number=return_number,
        order_id=payload.order_id,
        customer_id=payload.customer_id,
        return_date=payload.return_date or datetime.date.today(),
        status="COMPLETED",
        refund_amount=total_refund,
        refund_method=payload.refund_method.upper(),
        reason=payload.reason,
        approved_by_user_id=user.id,
        restock_inventory=payload.restock_inventory
    )
    db.add(order_return)
    db.flush()

    # Identify warehouse
    wh_id = order.warehouse_id
    if not wh_id:
        default_wh = db.query(Warehouse).filter(Warehouse.is_active == 1).first()
        wh_id = default_wh.id if default_wh else 1

    for it in payload.items:
        prod = db.query(Product).filter(Product.id == it.product_id).first()
        unit_cost = prod.cost_price if prod else Decimal("0.0")

        ret_item = ReturnItem(
            return_id=order_return.id,
            product_id=it.product_id,
            quantity=it.quantity,
            unit_price=it.unit_price,
            unit_cost=unit_cost,
            restocked=payload.restock_inventory and it.condition in ["NEW", "RESELLABLE"],
            condition=it.condition.upper()
        )
        db.add(ret_item)

        # Restock inventory if condition is resellable
        if payload.restock_inventory and it.condition in ["NEW", "RESELLABLE"]:
            inv_record = (
                db.query(InventoryItem)
                .filter(
                    InventoryItem.warehouse_id == wh_id,
                    InventoryItem.product_id == it.product_id
                )
                .first()
            )
            if not inv_record:
                inv_record = InventoryItem(
                    warehouse_id=wh_id,
                    product_id=it.product_id,
                    quantity_on_hand=0,
                    quantity_available=0,
                    quantity_reserved=0
                )
                db.add(inv_record)

            inv_record.quantity_on_hand += it.quantity
            inv_record.quantity_available += it.quantity

            tx = InventoryTransaction(
                transaction_type="RETURN_RESTOCK",
                reference_id=return_number,
                warehouse_id=wh_id,
                product_id=it.product_id,
                quantity=Decimal(str(it.quantity)),
                unit_cost=unit_cost,
                notes=f"Restocked from return {return_number} (Condition: {it.condition})"
            )
            db.add(tx)

    db.commit()
    return {
        "status": "SUCCESS",
        "message": f"Return {return_number} processed successfully.",
        "return_number": return_number,
        "refund_amount": float(total_refund)
    }
