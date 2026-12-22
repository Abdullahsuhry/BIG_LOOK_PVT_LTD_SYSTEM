import datetime
from decimal import Decimal
from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from backend.app.api.deps import get_db, get_current_user
from backend.app.models.customer import Customer
from backend.app.models.invoice import Invoice
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.returns import OrderReturn, ReturnItem
from backend.app.models.user import User
from backend.app.models.warehouse import InventoryItem, InventoryTransaction, Warehouse

router = APIRouter()


class ReturnItemInput(BaseModel):
    product_id: Optional[int] = None
    item_code: Optional[str] = None  # SKU, barcode, or numeric product ID
    quantity: int
    unit_price: Optional[Decimal] = None
    condition: str = "NEW"  # NEW, RESELLABLE, DAMAGED, DEFECTIVE


class ReturnCreateRequest(BaseModel):
    order_id: Optional[int] = None
    bill_number: Optional[str] = None  # Bill / Order # or Invoice #
    customer_id: Optional[int] = None
    return_date: Optional[datetime.date] = None
    reason: str
    refund_method: str = "CASH"  # CASH, STORE_CREDIT, ORIGINAL_METHOD
    restock_inventory: bool = True
    items: List[ReturnItemInput]


def _already_returned_by_product(db: Session, order_id: int) -> Dict[int, int]:
    rows = (
        db.query(ReturnItem.product_id, func.coalesce(func.sum(ReturnItem.quantity), 0))
        .join(OrderReturn, ReturnItem.return_id == OrderReturn.id)
        .filter(OrderReturn.order_id == order_id, OrderReturn.status != "CANCELLED")
        .group_by(ReturnItem.product_id)
        .all()
    )
    return {int(pid): int(qty) for pid, qty in rows}


def _customer_display_name(cust: Optional[Customer]) -> str:
    if not cust:
        return "Walk-in Customer"
    if cust.business_name:
        return cust.business_name
    if cust.user and cust.user.full_name:
        return cust.user.full_name
    return f"Customer #{cust.id}"


def _serialize_lookup_order(db: Session, order: Order) -> dict:
    returned_map = _already_returned_by_product(db, order.id)
    invoice = db.query(Invoice).filter(Invoice.order_id == order.id).first()
    items_out = []
    for it in order.items:
        already_ret = returned_map.get(it.product_id, 0)
        remaining = max(0, int(it.quantity) - already_ret)
        items_out.append({
            "product_id": it.product_id,
            "product_name": it.product.name if it.product else f"Product #{it.product_id}",
            "sku": it.product.sku if it.product else "",
            "purchased_qty": int(it.quantity),
            "already_returned_qty": already_ret,
            "remaining_qty": remaining,
            "unit_price": float(it.unit_price),
        })
    return {
        "id": order.id,
        "order_number": order.order_number,
        "invoice_number": invoice.invoice_number if invoice else None,
        "customer_id": order.customer_id,
        "customer_name": _customer_display_name(order.customer),
        "total_amount": float(order.total_amount),
        "order_type": order.order_type,
        "order_status": order.order_status,
        "created_at": order.created_at.isoformat() if order.created_at else None,
        "items": items_out,
    }


@router.get("/lookup")
def lookup_orders_for_return(
    query: Optional[str] = Query(default=None),
    limit: int = 30,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Looks up POS bills, orders, or invoices by bill/order/invoice number or customer name."""
    q = (
        db.query(Order)
        .options(
            joinedload(Order.customer).joinedload(Customer.user),
            joinedload(Order.items).joinedload(OrderItem.product),
        )
        .filter(Order.order_status != "CANCELLED")
    )

    if query and query.strip():
        term = f"%{query.strip()}%"
        inv_order_ids = [
            row[0]
            for row in db.query(Invoice.order_id)
            .filter(Invoice.invoice_number.ilike(term))
            .all()
        ]
        cust_ids = [
            row[0]
            for row in db.query(Customer.id)
            .join(User, Customer.user_id == User.id)
            .filter(
                or_(
                    Customer.business_name.ilike(term),
                    User.full_name.ilike(term),
                    User.phone.ilike(term),
                )
            )
            .all()
        ]
        conditions = [Order.order_number.ilike(term)]
        if inv_order_ids:
            conditions.append(Order.id.in_(inv_order_ids))
        if cust_ids:
            conditions.append(Order.customer_id.in_(cust_ids))
        q = q.filter(or_(*conditions))

    orders = q.order_by(Order.id.desc()).limit(limit).all()
    return [_serialize_lookup_order(db, o) for o in orders]


@router.get("/lookup-item")
def lookup_item_for_return(
    code: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Looks up a product by SKU, barcode, product ID, or partial name for return & restock."""
    clean = code.strip()
    conditions = [
        Product.sku.ilike(clean),
        Product.barcode.ilike(clean),
        Product.name.ilike(f"%{clean}%"),
    ]
    if clean.isdigit():
        conditions.append(Product.id == int(clean))

    prod = db.query(Product).filter(or_(*conditions)).first()
    if not prod:
        raise HTTPException(status_code=404, detail=f"No product found matching '{clean}'.")

    return {
        "product_id": prod.id,
        "product_name": prod.name,
        "sku": prod.sku,
        "barcode": prod.barcode,
        "unit_price": float(prod.retail_price),
    }


@router.get("")
def list_returns(
    status: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Lists customer returns and refunds with bill/order numbers, items, and reasons."""
    query = (
        db.query(OrderReturn)
        .options(
            joinedload(OrderReturn.customer).joinedload(Customer.user),
            joinedload(OrderReturn.order),
            joinedload(OrderReturn.items).joinedload(ReturnItem.product)
        )
    )
    if status:
        query = query.filter(OrderReturn.status == status.upper())

    records = query.order_by(OrderReturn.id.desc()).offset(skip).limit(limit).all()

    order_ids = [r.order_id for r in records if r.order_id]
    invoice_map: Dict[int, str] = {}
    if order_ids:
        for inv in db.query(Invoice).filter(Invoice.order_id.in_(order_ids)).all():
            invoice_map[inv.order_id] = inv.invoice_number

    term = (search or "").strip().lower()
    results = []
    for r in records:
        items_out = []
        for it in r.items:
            items_out.append({
                "id": it.id,
                "product_id": it.product_id,
                "product_name": it.product.name if it.product else "",
                "sku": it.product.sku if it.product else "",
                "quantity": it.quantity,
                "unit_price": float(it.unit_price),
                "line_total": float(Decimal(str(it.quantity)) * Decimal(str(it.unit_price))),
                "condition": it.condition,
                "restocked": it.restocked
            })

        order_num = r.order.order_number if r.order else ""
        invoice_num = invoice_map.get(r.order_id)
        cust_name = _customer_display_name(r.customer)

        if term:
            haystack = " ".join([
                r.return_number or "",
                order_num or "",
                invoice_num or "",
                cust_name or "",
                r.reason or "",
                " ".join(i["product_name"] for i in items_out),
            ]).lower()
            if term not in haystack:
                continue

        results.append({
            "id": r.id,
            "return_number": r.return_number,
            "order_id": r.order_id,
            "order_number": order_num,
            "invoice_number": invoice_num,
            "customer_id": r.customer_id,
            "customer_name": cust_name,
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
    Validates return quantities against the original bill/order items, and if
    restock_inventory is True, increases warehouse stock and logs inventory transaction.
    """
    if not payload.items:
        raise HTTPException(status_code=400, detail="Please select at least one item to return.")
    if not payload.reason or not payload.reason.strip():
        raise HTTPException(status_code=400, detail="Please enter a reason for the return.")

    order = None
    if payload.order_id:
        order = (
            db.query(Order)
            .options(joinedload(Order.items))
            .filter(Order.id == payload.order_id)
            .first()
        )
    elif payload.bill_number and payload.bill_number.strip():
        clean_bill = payload.bill_number.strip()
        order = (
            db.query(Order)
            .options(joinedload(Order.items))
            .filter(Order.order_number.ilike(clean_bill))
            .first()
        )
        if not order:
            inv = db.query(Invoice).filter(Invoice.invoice_number.ilike(clean_bill)).first()
            if inv:
                order = (
                    db.query(Order)
                    .options(joinedload(Order.items))
                    .filter(Order.id == inv.order_id)
                    .first()
                )

    if not order:
        raise HTTPException(status_code=404, detail="Bill / Order number not found.")

    order_qty_map: Dict[int, int] = {}
    order_price_map: Dict[int, Decimal] = {}
    for oi in order.items:
        order_qty_map[oi.product_id] = order_qty_map.get(oi.product_id, 0) + int(oi.quantity)
        order_price_map[oi.product_id] = Decimal(str(oi.unit_price))

    already_returned = _already_returned_by_product(db, order.id)

    resolved_items = []
    for it in payload.items:
        if it.quantity <= 0:
            raise HTTPException(status_code=400, detail="Return quantity must be greater than zero.")

        prod = None
        if it.product_id:
            prod = db.query(Product).filter(Product.id == it.product_id).first()
        elif it.item_code and it.item_code.strip():
            clean_code = it.item_code.strip()
            conds = [Product.sku.ilike(clean_code), Product.barcode.ilike(clean_code)]
            if clean_code.isdigit():
                conds.append(Product.id == int(clean_code))
            prod = db.query(Product).filter(or_(*conds)).first()

        if not prod:
            raise HTTPException(status_code=404, detail="Return item product not found.")

        if prod.id in order_qty_map:
            max_allowed = order_qty_map[prod.id] - already_returned.get(prod.id, 0)
            if it.quantity > max_allowed:
                raise HTTPException(
                    status_code=400,
                    detail=f"Cannot return {it.quantity} units of {prod.name}; only {max(0, max_allowed)} unit(s) remaining on {order.order_number}."
                )

        effective_price = (
            Decimal(str(it.unit_price))
            if it.unit_price is not None and Decimal(str(it.unit_price)) > 0
            else order_price_map.get(prod.id, Decimal(str(prod.retail_price)))
        )
        resolved_items.append((prod, it.quantity, effective_price, it.condition.upper()))

    next_seq = (db.query(func.max(OrderReturn.id)).scalar() or 0) + 1
    return_number = f"RET-{datetime.date.today().year}-{next_seq:04d}"
    while db.query(OrderReturn).filter(OrderReturn.return_number == return_number).first():
        next_seq += 1
        return_number = f"RET-{datetime.date.today().year}-{next_seq:04d}"

    total_refund = sum(Decimal(str(qty)) * price for _, qty, price, _ in resolved_items)

    order_return = OrderReturn(
        return_number=return_number,
        order_id=order.id,
        customer_id=payload.customer_id or order.customer_id,
        return_date=payload.return_date or datetime.date.today(),
        status="COMPLETED",
        refund_amount=total_refund,
        refund_method=payload.refund_method.upper(),
        reason=payload.reason.strip(),
        approved_by_user_id=user.id,
        restock_inventory=payload.restock_inventory
    )
    db.add(order_return)
    db.flush()

    wh_id = order.warehouse_id
    if not wh_id:
        default_wh = db.query(Warehouse).filter(Warehouse.is_active == 1).first()
        wh_id = default_wh.id if default_wh else 1

    restocked_units = 0
    for prod, qty, unit_price, cond in resolved_items:
        unit_cost = prod.cost_price if prod else Decimal("0.0")
        should_restock = payload.restock_inventory and cond in ["NEW", "RESELLABLE"]

        ret_item = ReturnItem(
            return_id=order_return.id,
            product_id=prod.id,
            quantity=qty,
            unit_price=unit_price,
            unit_cost=unit_cost,
            restocked=should_restock,
            condition=cond
        )
        db.add(ret_item)

        if should_restock:
            inv_record = (
                db.query(InventoryItem)
                .filter(
                    InventoryItem.warehouse_id == wh_id,
                    InventoryItem.product_id == prod.id
                )
                .first()
            )
            if not inv_record:
                inv_record = InventoryItem(
                    warehouse_id=wh_id,
                    product_id=prod.id,
                    quantity_on_hand=0,
                    quantity_available=0,
                    quantity_reserved=0
                )
                db.add(inv_record)

            inv_record.quantity_on_hand += qty
            inv_record.quantity_available += qty
            restocked_units += qty

            tx = InventoryTransaction(
                transaction_type="RETURN_RESTOCK",
                reference_id=return_number,
                warehouse_id=wh_id,
                product_id=prod.id,
                quantity=Decimal(str(qty)),
                unit_cost=unit_cost,
                notes=f"Restocked from return {return_number} (Bill: {order.order_number}, Reason: {payload.reason.strip()}, Condition: {cond})"
            )
            db.add(tx)

    # Reduce customer credit balance automatically if refunded to store credit or open credit balance
    if payload.refund_method.upper() == "STORE_CREDIT":
        cust = db.query(Customer).filter(Customer.id == (payload.customer_id or order.customer_id)).first()
        if cust and cust.outstanding_balance and cust.outstanding_balance > 0:
            cust.outstanding_balance = max(Decimal("0.00"), Decimal(str(cust.outstanding_balance)) - total_refund)

    db.commit()
    return {
        "status": "SUCCESS",
        "message": f"Return {return_number} processed successfully ({restocked_units} unit(s) restocked).",
        "return_number": return_number,
        "order_number": order.order_number,
        "refund_amount": float(total_refund),
        "restocked_units": restocked_units,
    }
