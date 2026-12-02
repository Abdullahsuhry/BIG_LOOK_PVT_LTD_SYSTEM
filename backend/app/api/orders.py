from datetime import datetime, timezone
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_user, get_db, require_permission
from backend.app.core.config import settings
from backend.app.models.customer import Customer
from backend.app.models.invoice import Invoice, Payment
from backend.app.models.order import Cart, CartItem, Order, OrderItem, OrderStatusHistory
from backend.app.models.product import Product
from backend.app.models.user import User
from backend.app.schemas.invoice import ConfirmPaymentRequest
from backend.app.schemas.order import (
    CartItemAdd,
    CartOut,
    OrderCreate,
    OrderOut,
    OrderStatusUpdate,
    POSOrderCreate,
)
from backend.app.services.email_service import email_service
from backend.app.services.order_service import OrderService

router = APIRouter()


# ==============================
# SHOPPING CART ENDPOINTS
# ==============================

@router.get("/cart", response_model=CartOut)
def get_cart(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieves active shopping cart for authenticated user."""
    cart = db.query(Cart).filter(Cart.user_id == current_user.id).first()
    if not cart:
        cart = Cart(user_id=current_user.id)
        db.add(cart)
        db.commit()
        db.refresh(cart)

    items_out = []
    subtotal = 0.0
    for item in cart.items:
        items_out.append({
            "id": item.id,
            "product_id": item.product_id,
            "quantity": item.quantity,
            "unit_price": item.unit_price,
            "product_name": item.product.name,
            "sku": item.product.sku
        })
        subtotal += float(item.unit_price) * item.quantity

    return {"id": cart.id, "items": items_out, "subtotal": subtotal}


@router.post("/cart/items", response_model=CartOut)
def add_to_cart(
    data: CartItemAdd,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Adds or updates product quantity in user's cart."""
    product = db.query(Product).filter(Product.id == data.product_id, Product.is_active == True).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found or unavailable.")

    customer = db.query(Customer).filter(Customer.user_id == current_user.id).first()
    if not customer:
        raise HTTPException(status_code=400, detail="Customer account required to add items to cart.")

    cart = db.query(Cart).filter(Cart.user_id == current_user.id).first()
    if not cart:
        cart = Cart(user_id=current_user.id)
        db.add(cart)
        db.flush()

    existing_item = db.query(CartItem).filter(CartItem.cart_id == cart.id, CartItem.product_id == data.product_id).first()
    unit_price = OrderService.get_unit_price(db, customer, product)

    if existing_item:
        existing_item.quantity += data.quantity
        existing_item.unit_price = unit_price
    else:
        new_item = CartItem(
            cart_id=cart.id,
            product_id=product.id,
            quantity=data.quantity,
            unit_price=unit_price
        )
        db.add(new_item)

    db.commit()
    return get_cart(db, current_user)


@router.delete("/cart/items/{item_id}")
def remove_cart_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Deletes item from user's shopping cart."""
    cart = db.query(Cart).filter(Cart.user_id == current_user.id).first()
    if not cart:
        raise HTTPException(status_code=404, detail="Cart not found.")

    item = db.query(CartItem).filter(CartItem.id == item_id, CartItem.cart_id == cart.id).first()
    if item:
        db.delete(item)
        db.commit()
    return {"success": True, "message": "Item removed from cart."}


# ==============================
# ORDER MANAGEMENT ENDPOINTS
# ==============================

@router.post("/checkout", response_model=OrderOut)
def checkout_cart(
    data: OrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Submits cart items as a confirmed order, validates stock,
    creates financial invoice, and notifies administrator.
    """
    customer = db.query(Customer).filter(Customer.user_id == current_user.id).first()
    if not customer:
        raise HTTPException(status_code=400, detail="Customer profile required to place order.")

    cart = db.query(Cart).filter(Cart.user_id == current_user.id).first()
    if not cart or not cart.items:
        raise HTTPException(status_code=400, detail="Cannot checkout an empty shopping cart.")

    items_data = [
        {"product_id": ci.product_id, "quantity": ci.quantity}
        for ci in cart.items
    ]

    order = OrderService.create_order(
        db=db,
        customer_id=customer.id,
        items_data=items_data,
        shipping_address_id=data.shipping_address_id,
        payment_method=data.payment_method,
        warehouse_id=data.warehouse_id,
        notes=data.notes,
        payment_reference=data.payment_reference,
        receipt_image_url=data.receipt_image_url,
        card_details=data.card_details
    )

    # Clear user's cart upon successful order commitment
    db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
    db.commit()

    return order


@router.post("/pos-sale", response_model=OrderOut)
def create_pos_sale(
    data: POSOrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("orders:view"))
):
    """
    Processes direct in-store Shop Counter POS sale without requiring an online cart.
    Deducts physical stock immediately and creates receipt invoice + payment.
    """
    items_data = [it.model_dump() for it in data.items]
    return OrderService.create_pos_sale(
        db=db,
        items_data=items_data,
        cashier_user_id=current_user.id,
        customer_id=data.customer_id,
        warehouse_id=data.warehouse_id,
        payment_method=data.payment_method,
        discount=data.discount,
        notes=data.notes,
    )


@router.get("", response_model=List[OrderOut])
def list_orders(
    status: Optional[str] = None,
    order_type: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Lists orders with filters. Employees see all orders;
    customers see only their own order records.
    """
    query = db.query(Order)

    is_staff = current_user.is_superuser or any(
        r.name in ["Super Admin", "Admin", "Sales Manager", "Warehouse Manager", "Delivery Manager"]
        for r in current_user.roles
    )

    if not is_staff:
        customer = db.query(Customer).filter(Customer.user_id == current_user.id).first()
        if not customer:
            return []
        query = query.filter(Order.customer_id == customer.id)

    if status:
        query = query.filter(Order.order_status == status)
    if order_type:
        query = query.filter(Order.order_type == order_type)

    return query.order_by(Order.id.desc()).offset(skip).limit(limit).all()


@router.get("/{id}", response_model=OrderOut)
def get_order(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieves full order details, line items, and audit status history."""
    order = db.query(Order).filter(Order.id == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    is_staff = current_user.is_superuser or any(
        r.name in ["Super Admin", "Admin", "Sales Manager", "Warehouse Manager"]
        for r in current_user.roles
    )
    if not is_staff and order.customer.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized to view this order.")

    return order


@router.patch("/{id}/status", response_model=OrderOut)
def update_order_status(
    id: int,
    data: OrderStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("orders:manage"))
):
    """
    Transitions order through authorized lifecycle statuses
    and adjusts inventory reservations/deductions accordingly.
    """
    return OrderService.update_order_status(
        db=db,
        order_id=id,
        new_status=data.status,
        changed_by_user_id=current_user.id,
        notes=data.notes
    )


@router.post("/{id}/confirm-payment", response_model=OrderOut)
def confirm_order_payment(
    id: int,
    data: ConfirmPaymentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("orders:manage"))
):
    """
    Confirms payment collection for an order (Cash on Delivery collected by courier,
    Card transaction settlement, or Bank Transfer slip approval).
    Creates financial receipt, marks order & invoice as PAID, and dispatches automated
    confirmation emails to Chief Executive Administrator and the Customer.
    """
    order = db.query(Order).filter(Order.id == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    invoice = db.query(Invoice).filter(Invoice.order_id == order.id).first()
    amount_to_pay = data.amount if (data.amount and data.amount > Decimal("0.0")) else (invoice.balance_due if invoice else order.total_amount)

    pay_method = data.payment_method or order.payment_method
    ref_num = data.reference_number or f"REF-{pay_method[:4]}-{order.order_number}"

    if invoice:
        # Check if there is an existing pending payment (e.g. uploaded bank slip)
        pending_payment = (
            db.query(Payment)
            .filter(Payment.invoice_id == invoice.id, Payment.verification_status == "PENDING")
            .first()
        )

        if pending_payment:
            payment = pending_payment
            payment.verification_status = "VERIFIED"
            payment.verified_by_user_id = current_user.id
            if data.payment_method:
                payment.payment_method = pay_method
            if data.reference_number:
                payment.reference_number = ref_num
            if data.receipt_image_url:
                payment.receipt_image_url = data.receipt_image_url
            if data.notes:
                payment.notes = data.notes
        else:
            count = db.query(Payment).count()
            pay_num = f"PAY-2026-{(count + 1):04d}"

            payment = Payment(
                payment_number=pay_num,
                invoice_id=invoice.id,
                payment_method=pay_method,
                reference_number=ref_num,
                receipt_image_url=data.receipt_image_url,
                amount=amount_to_pay,
                payment_date=datetime.now(timezone.utc),
                verification_status="VERIFIED",
                verified_by_user_id=current_user.id,
                notes=data.notes or f"Payment confirmed via {pay_method}"
            )
            db.add(payment)

        invoice.amount_paid += amount_to_pay
        invoice.balance_due = max(Decimal("0.0"), invoice.total_due - invoice.amount_paid)
        if invoice.balance_due == Decimal("0.0"):
            invoice.status = "PAID"
        else:
            invoice.status = "PARTIALLY_PAID"

    order.payment_status = "PAID" if (invoice and invoice.balance_due == Decimal("0.0")) else "PARTIALLY_PAID"
    order.payment_method = pay_method
    if order.order_status == "PENDING":
        order.order_status = "CONFIRMED"
        hist = OrderStatusHistory(
            order_id=order.id,
            old_status="PENDING",
            new_status="CONFIRMED",
            changed_by_user_id=current_user.id,
            notes=f"Payment verified via {pay_method}. Order status automatically confirmed."
        )
        db.add(hist)

    # Settle customer balance
    if order.customer:
        order.customer.outstanding_balance = max(
            Decimal("0.0"),
            order.customer.outstanding_balance - amount_to_pay
        )

    db.commit()
    db.refresh(order)

    # Dispatches Notifications
    customer_user = order.customer.user if order.customer else None
    customer_name = order.customer.business_name or (customer_user.full_name if customer_user else "Valued Customer")
    inv_num = invoice.invoice_number if invoice else "INV-DIRECT"
    pay_num_str = payment.payment_number if invoice else f"PAY-{order.order_number}"
    bal_rem = invoice.balance_due if invoice else Decimal("0.0")

    # 1. Dispatch email to Chief Executive Administrator
    try:
        email_service.send_admin_payment_notification(
            to_admin_email=settings.SUPER_ADMIN_EMAIL,
            order_number=order.order_number,
            invoice_number=inv_num,
            payment_number=pay_num_str,
            customer_name=customer_name,
            payment_method=pay_method,
            amount_paid=amount_to_pay,
            balance_remaining=bal_rem,
            reference_number=ref_num,
            notes=data.notes
        )
    except Exception as e:
        print(f"[MAIL LOG] Payment notice to Chief failed: {e}")

    # 2. Dispatch Thank You & Payment Receipt Confirmation to Customer
    if customer_user and customer_user.email:
        try:
            email_service.send_customer_payment_receipt(
                to_customer_email=customer_user.email,
                customer_name=customer_user.full_name,
                order_number=order.order_number,
                invoice_number=inv_num,
                payment_number=pay_num_str,
                payment_method=pay_method,
                amount_paid=amount_to_pay,
                balance_remaining=bal_rem,
                reference_number=ref_num
            )
        except Exception as e:
            print(f"[MAIL LOG] Payment receipt to customer failed: {e}")

    return order

