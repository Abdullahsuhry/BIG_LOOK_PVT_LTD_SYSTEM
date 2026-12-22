import csv
import io
import json
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_user, get_db, require_permission
from backend.app.core.config import settings
from backend.app.models.customer import Customer
from backend.app.models.invoice import Invoice, Payment
from backend.app.models.order import Cart, CartItem, Order, OrderItem, OrderStatusHistory
from backend.app.models.product import Product
from backend.app.models.settings import Notification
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
from backend.app.services.bill_service import BillService, normalize_sri_lanka_phone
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
        r.name in ["Super Admin", "Admin", "Sales Manager", "Warehouse Manager", "Delivery Manager", "Cashier"]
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


@router.get("/export")
def export_orders_csv(
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("orders:view"))
):
    """Exports customer orders & POS receipts as a downloadable CSV report."""
    query = db.query(Order)
    if status:
        query = query.filter(Order.order_status == status)
    orders_list = query.order_by(Order.id.desc()).limit(1000).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Order #", "Date", "Customer", "Email", "Type", "Status",
        "Payment Status", "Payment Method", "Subtotal (LKR)", "Discount (LKR)",
        "Tax (LKR)", "Delivery (LKR)", "Net Total (LKR)"
    ])
    for o in orders_list:
        cust_name = (
            (o.customer.business_name if o.customer and o.customer.business_name else None)
            or (o.customer.user.full_name if o.customer and o.customer.user else "Walk-in")
        )
        cust_email = o.customer.user.email if o.customer and o.customer.user else ""
        writer.writerow([
            o.order_number,
            o.created_at.strftime("%Y-%m-%d %H:%M") if o.created_at else "",
            cust_name,
            cust_email,
            o.order_type,
            o.order_status,
            o.payment_status,
            o.payment_method,
            f"{float(o.subtotal or 0):.2f}",
            f"{float(o.discount or 0):.2f}",
            f"{float(o.tax_amount or 0):.2f}",
            f"{float(o.delivery_fee or 0):.2f}",
            f"{float(o.total_amount or 0):.2f}",
        ])

    output.seek(0)
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=biglook_orders_report.csv"},
    )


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


class SendBillEmailRequest(BaseModel):
    email: Optional[str] = None


class SendBillWhatsAppRequest(BaseModel):
    phone: Optional[str] = None


def _get_authorized_order(order_id: int, db: Session, current_user: User) -> Order:
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    is_staff = current_user.is_superuser or any(
        r.name in [
            "Super Admin", "Admin", "Sales Manager",
            "Warehouse Manager", "Finance Manager", "Delivery Manager"
        ]
        for r in current_user.roles
    )
    if not is_staff and (not order.customer or order.customer.user_id != current_user.id):
        raise HTTPException(status_code=403, detail="Unauthorized to access this order bill.")
    return order


@router.get("/{id}/bill")
def get_order_bill(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Generates complete itemized digital Bill / Tax Invoice payload (for A4/80mm print,
    Email delivery, and pre-formatted Sri Lanka WhatsApp sharing).
    """
    order = _get_authorized_order(id, db, current_user)
    return BillService.build_order_bill(db, order)


@router.post("/{id}/send-bill-email")
def send_order_bill_email(
    id: int,
    data: Optional[SendBillEmailRequest] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Dispatches the itemized digital Bill / Tax Invoice to the customer via Email
    and logs the notification event.
    """
    order = _get_authorized_order(id, db, current_user)
    bill = BillService.build_order_bill(db, order)

    target_email = (data.email.strip() if data and data.email else None) or bill["customer"].get("email")
    if not target_email:
        raise HTTPException(
            status_code=400,
            detail="No customer email address found on this order. Please enter a recipient email."
        )

    sent = email_service.send_order_bill_email(to_email=target_email, bill=bill)

    notif_user_id = order.customer.user_id if order.customer and order.customer.user_id else current_user.id
    db.add(Notification(
        user_id=notif_user_id,
        title=f"Bill Emailed: {bill['invoice_number']}",
        message=f"Digital bill for Order #{order.order_number} (Rs. {bill['financials']['total_amount']:,.2f}) sent via email to {target_email}.",
        channel="EMAIL",
        is_read=False,
    ))
    db.commit()

    return {
        "status": "SUCCESS",
        "sent": sent,
        "recipient_email": target_email,
        "invoice_number": bill["invoice_number"],
        "message": f"Digital bill sent successfully to {target_email}."
    }


@router.post("/{id}/send-bill-whatsapp")
def send_order_bill_whatsapp(
    id: int,
    data: Optional[SendBillWhatsAppRequest] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Prepares or sends the itemized digital Bill via WhatsApp.
    - If WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN are configured, dispatches via WhatsApp Cloud API.
    - Otherwise returns normalized wa.me deep link and itemized message for instant counter sharing.
    """
    order = _get_authorized_order(id, db, current_user)
    bill = BillService.build_order_bill(db, order)

    raw_phone = (data.phone.strip() if data and data.phone else None) or bill["customer"].get("phone")
    wa_phone = normalize_sri_lanka_phone(raw_phone)
    wa_text = bill["whatsapp_message"]
    encoded_msg = urllib.parse.quote(wa_text)
    wa_link = f"https://wa.me/{wa_phone}?text={encoded_msg}" if wa_phone else f"https://wa.me/?text={encoded_msg}"

    cloud_dispatched = False
    cloud_error = None
    if wa_phone and settings.WHATSAPP_PHONE_NUMBER_ID and settings.WHATSAPP_ACCESS_TOKEN:
        try:
            endpoint = f"https://graph.facebook.com/v19.0/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
            req_body = json.dumps({
                "messaging_product": "whatsapp",
                "to": wa_phone,
                "type": "text",
                "text": {"body": wa_text}
            }).encode("utf-8")
            req = urllib.request.Request(
                endpoint,
                data=req_body,
                headers={
                    "Authorization": f"Bearer {settings.WHATSAPP_ACCESS_TOKEN}",
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=8) as resp:
                cloud_dispatched = 200 <= resp.status < 300
        except Exception as exc:
            cloud_error = str(exc)

    notif_user_id = order.customer.user_id if order.customer and order.customer.user_id else current_user.id
    db.add(Notification(
        user_id=notif_user_id,
        title=f"WhatsApp Bill Prepared: {bill['invoice_number']}",
        message=f"WhatsApp bill link generated for Order #{order.order_number} ({wa_phone or 'No Phone'}).",
        channel="WHATSAPP",
        is_read=False,
    ))
    db.commit()

    return {
        "status": "SUCCESS",
        "cloud_dispatched": cloud_dispatched,
        "cloud_error": cloud_error,
        "whatsapp_phone": wa_phone,
        "whatsapp_link": wa_link,
        "whatsapp_message": wa_text,
        "invoice_number": bill["invoice_number"],
        "message": (
            f"Bill sent via WhatsApp Cloud API to +{wa_phone}."
            if cloud_dispatched
            else f"WhatsApp bill ready for +{wa_phone or 'recipient'}."
        ),
    }

