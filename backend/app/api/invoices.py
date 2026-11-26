from datetime import datetime, timezone
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_user, get_db, require_permission
from backend.app.core.config import settings
from backend.app.models.customer import Customer
from backend.app.models.invoice import Invoice, Payment
from backend.app.models.order import Order, OrderStatusHistory
from backend.app.models.user import User
from backend.app.schemas.invoice import (
    CustomerDailyPaymentCreate,
    CustomerDayByDayStatementOut,
    CustomerOutstandingBalanceOut,
    DayByDayPaymentRecord,
    InvoiceOut,
    PaymentCreate,
    PaymentOut,
)
from backend.app.services.email_service import email_service

router = APIRouter()


def _populate_invoice_metadata(invoice: Invoice):
    """Enriches invoice model with customer & order metadata for response schemas."""
    if invoice.order:
        invoice.order_number = invoice.order.order_number
        if invoice.order.customer:
            cust = invoice.order.customer
            invoice.customer_name = cust.business_name or (cust.user.full_name if cust.user else "Direct Customer")
            invoice.customer_email = cust.user.email if cust.user else None
            invoice.customer_type = cust.customer_type
    return invoice


@router.get("", response_model=List[InvoiceOut])
def list_invoices(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Lists enterprise sales invoices with payment balances and customer details."""
    invoices = db.query(Invoice).order_by(Invoice.id.desc()).offset(skip).limit(limit).all()
    for inv in invoices:
        _populate_invoice_metadata(inv)
    return invoices


@router.get("/outstanding-balances", response_model=List[CustomerOutstandingBalanceOut])
def get_outstanding_balances(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("finance:manage"))
):
    """
    Summarizes all B2B dealers and retail customers with current outstanding credit balances,
    historical totals, and latest payment dates.
    """
    customers = db.query(Customer).all()
    results = []

    for cust in customers:
        # Calculate totals from customer's orders and invoices
        invoices = (
            db.query(Invoice)
            .join(Order, Invoice.order_id == Order.id)
            .filter(Order.customer_id == cust.id)
            .all()
        )

        total_invoiced = sum((inv.total_due for inv in invoices), Decimal("0.0"))
        total_paid = sum((inv.amount_paid for inv in invoices), Decimal("0.0"))
        current_balance = sum((inv.balance_due for inv in invoices), Decimal("0.0"))

        unpaid_count = sum(1 for inv in invoices if inv.balance_due > Decimal("0.0"))

        # Find latest payment date across invoices
        last_payment = (
            db.query(Payment)
            .join(Invoice, Payment.invoice_id == Invoice.id)
            .join(Order, Invoice.order_id == Order.id)
            .filter(Order.customer_id == cust.id)
            .order_by(Payment.payment_date.desc())
            .first()
        )

        # Include if has positive balance or credit limit
        if current_balance > Decimal("0.0") or cust.outstanding_balance > Decimal("0.0") or total_invoiced > Decimal("0.0"):
            results.append(CustomerOutstandingBalanceOut(
                customer_id=cust.id,
                user_id=cust.user_id,
                full_name=cust.user.full_name if cust.user else "Unknown",
                email=cust.user.email if cust.user else "",
                phone=cust.user.phone if cust.user else None,
                customer_type=cust.customer_type,
                business_name=cust.business_name,
                credit_limit=cust.credit_limit,
                total_invoiced=total_invoiced,
                total_paid=total_paid,
                outstanding_balance=max(current_balance, cust.outstanding_balance),
                unpaid_invoices_count=unpaid_count,
                last_payment_date=last_payment.payment_date if last_payment else None
            ))

    # Sort by highest outstanding balance first
    results.sort(key=lambda x: x.outstanding_balance, reverse=True)
    return results


@router.get("/{id}", response_model=InvoiceOut)
def get_invoice(id: int, db: Session = Depends(get_db)):
    """Retrieves single invoice details with recorded payment receipts."""
    invoice = db.query(Invoice).filter(Invoice.id == id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    _populate_invoice_metadata(invoice)
    return invoice


@router.post("/payments", response_model=PaymentOut)
def record_payment(
    data: PaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("finance:manage"))
):
    """
    Records customer payment receipt (COD, Bank Transfer slip, Card settlement, or Cash)
    and settles invoice balance. Automatically dispatches financial alert to Chief Admin
    and confirmation receipt to Customer.
    """
    invoice = db.query(Invoice).filter(Invoice.id == data.invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found.")

    if data.amount <= Decimal("0.0"):
        raise HTTPException(status_code=400, detail="Payment amount must be greater than zero.")

    count = db.query(Payment).count()
    pay_num = f"PAY-2026-{(count + 1):04d}"

    payment = Payment(
        payment_number=pay_num,
        invoice_id=invoice.id,
        payment_method=data.payment_method,
        reference_number=data.reference_number,
        receipt_image_url=data.receipt_image_url,
        amount=data.amount,
        payment_date=datetime.now(timezone.utc),
        verification_status="VERIFIED",
        verified_by_user_id=current_user.id,
        notes=data.notes
    )
    db.add(payment)

    # Update Invoice Financial Balances
    invoice.amount_paid += data.amount
    invoice.balance_due = max(Decimal("0.0"), invoice.total_due - invoice.amount_paid)

    if invoice.balance_due == Decimal("0.0"):
        invoice.status = "PAID"
        invoice.order.payment_status = "PAID"
    else:
        invoice.status = "PARTIALLY_PAID"
        invoice.order.payment_status = "PARTIALLY_PAID"

    # Reduce customer outstanding balance
    if invoice.order.customer:
        invoice.order.customer.outstanding_balance = max(
            Decimal("0.0"),
            invoice.order.customer.outstanding_balance - data.amount
        )

    db.commit()
    db.refresh(payment)

    # ==============================================================
    # AUTOMATIC FINANCIAL NOTIFICATIONS: CHIEF ADMIN & CUSTOMER
    # ==============================================================
    customer_user = invoice.order.customer.user if invoice.order.customer else None
    customer_name = (
        invoice.order.customer.business_name 
        or (customer_user.full_name if customer_user else "Valued Customer")
    )
    order_num = invoice.order.order_number

    # 1. Dispatch Notification Email to Chief Executive Administrator
    try:
        email_service.send_admin_payment_notification(
            to_admin_email=settings.SUPER_ADMIN_EMAIL,
            order_number=order_num,
            invoice_number=invoice.invoice_number,
            payment_number=payment.payment_number,
            customer_name=customer_name,
            payment_method=payment.payment_method,
            amount_paid=payment.amount,
            balance_remaining=invoice.balance_due,
            reference_number=payment.reference_number,
            notes=payment.notes
        )
    except Exception as e:
        print(f"[MAIL LOG] Could not dispatch payment notice to Chief Admin: {e}")

    # 2. Dispatch Official Payment Receipt & Thank You Email to Customer
    if customer_user and customer_user.email:
        try:
            email_service.send_customer_payment_receipt(
                to_customer_email=customer_user.email,
                customer_name=customer_user.full_name,
                order_number=order_num,
                invoice_number=invoice.invoice_number,
                payment_number=payment.payment_number,
                payment_method=payment.payment_method,
                amount_paid=payment.amount,
                balance_remaining=invoice.balance_due,
                reference_number=payment.reference_number
            )
        except Exception as e:
            print(f"[MAIL LOG] Could not dispatch payment receipt to Customer: {e}")

    return payment


@router.post("/{id}/approve-bank-payment", response_model=InvoiceOut)
def approve_bank_payment(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("finance:manage"))
):
    """
    Specifically reviews and approves a Bank Transfer payment receipt.
    Marks invoice and order as PAID, settles customer credit balance,
    and dispatches confirmation emails to Chief Executive and Customer.
    """
    invoice = db.query(Invoice).filter(Invoice.id == id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found.")

    # Find existing pending payment or create one for the full balance
    pending_payment = (
        db.query(Payment)
        .filter(Payment.invoice_id == invoice.id, Payment.verification_status == "PENDING")
        .first()
    )

    amount_to_settle = invoice.balance_due
    if pending_payment:
        pending_payment.verification_status = "VERIFIED"
        pending_payment.verified_by_user_id = current_user.id
        amount_to_settle = pending_payment.amount
        payment_record = pending_payment
    else:
        count = db.query(Payment).count()
        pay_num = f"PAY-2026-{(count + 1):04d}"
        payment_record = Payment(
            payment_number=pay_num,
            invoice_id=invoice.id,
            payment_method="BANK_TRANSFER",
            reference_number=f"BANK-APPR-{invoice.order.order_number}",
            amount=amount_to_settle,
            payment_date=datetime.now(timezone.utc),
            verification_status="VERIFIED",
            verified_by_user_id=current_user.id,
            notes="Bank transfer slip verified and approved by Finance Department"
        )
        db.add(payment_record)

    invoice.amount_paid += amount_to_settle
    invoice.balance_due = max(Decimal("0.0"), invoice.total_due - invoice.amount_paid)
    invoice.status = "PAID"
    invoice.order.payment_status = "PAID"
    if invoice.order.order_status == "PENDING":
        invoice.order.order_status = "CONFIRMED"
        hist = OrderStatusHistory(
            order_id=invoice.order.id,
            old_status="PENDING",
            new_status="CONFIRMED",
            changed_by_user_id=current_user.id,
            notes="Bank transfer deposit receipt approved by Finance. Order confirmed."
        )
        db.add(hist)

    if invoice.order.customer:
        invoice.order.customer.outstanding_balance = max(
            Decimal("0.0"),
            invoice.order.customer.outstanding_balance - amount_to_settle
        )

    db.commit()
    db.refresh(invoice)

    # Dispatches Notifications
    customer_user = invoice.order.customer.user if invoice.order.customer else None
    customer_name = invoice.order.customer.business_name or (customer_user.full_name if customer_user else "Customer")

    try:
        email_service.send_admin_payment_notification(
            to_admin_email=settings.SUPER_ADMIN_EMAIL,
            order_number=invoice.order.order_number,
            invoice_number=invoice.invoice_number,
            payment_number=payment_record.payment_number,
            customer_name=customer_name,
            payment_method="BANK_TRANSFER",
            amount_paid=amount_to_settle,
            balance_remaining=invoice.balance_due,
            reference_number=payment_record.reference_number,
            notes="Bank Transfer Approved"
        )
    except Exception as e:
        print(f"[MAIL LOG] Bank payment notice to Chief failed: {e}")

    if customer_user and customer_user.email:
        try:
            email_service.send_customer_payment_receipt(
                to_customer_email=customer_user.email,
                customer_name=customer_user.full_name,
                order_number=invoice.order.order_number,
                invoice_number=invoice.invoice_number,
                payment_number=payment_record.payment_number,
                payment_method="BANK_TRANSFER",
                amount_paid=amount_to_settle,
                balance_remaining=invoice.balance_due,
                reference_number=payment_record.reference_number
            )
        except Exception as e:
            print(f"[MAIL LOG] Payment receipt to customer failed: {e}")

    _populate_invoice_metadata(invoice)
    return invoice


def _build_customer_day_by_day_statement(customer: Customer, db: Session) -> CustomerDayByDayStatementOut:
    """Builds a chronological day-by-day step-down statement showing how each payment reduced the balance."""
    # Find all customer's invoices
    invoices = (
        db.query(Invoice)
        .join(Order, Invoice.order_id == Order.id)
        .filter(Order.customer_id == customer.id)
        .all()
    )
    total_invoiced = sum((inv.total_due for inv in invoices), Decimal("0.0"))

    # Find all payments across these invoices, ordered by payment_date ASC, id ASC
    payments = (
        db.query(Payment)
        .join(Invoice, Payment.invoice_id == Invoice.id)
        .join(Order, Invoice.order_id == Order.id)
        .filter(Order.customer_id == customer.id)
        .order_by(Payment.payment_date.asc(), Payment.id.asc())
        .all()
    )

    daily_records = []
    running_balance = total_invoiced
    total_paid = Decimal("0.0")

    for p in payments:
        total_paid += p.amount
        running_balance = max(Decimal("0.0"), running_balance - p.amount)
        daily_records.append(DayByDayPaymentRecord(
            payment_id=p.id,
            payment_number=p.payment_number,
            payment_date=p.payment_date,
            payment_method=p.payment_method,
            amount_paid=p.amount,
            running_balance=running_balance,
            invoice_number=p.invoice.invoice_number if p.invoice else None,
            order_number=p.invoice.order.order_number if p.invoice and p.invoice.order else None,
            reference_number=p.reference_number,
            notes=p.notes
        ))

    return CustomerDayByDayStatementOut(
        customer_id=customer.id,
        customer_name=customer.user.full_name if customer.user else "Customer",
        business_name=customer.business_name,
        email=customer.user.email if customer.user else None,
        phone=customer.user.phone if customer.user else None,
        customer_type=customer.customer_type,
        credit_limit=customer.credit_limit,
        total_invoiced=total_invoiced,
        total_paid=total_paid,
        current_outstanding_balance=max(Decimal("0.0"), total_invoiced - total_paid),
        daily_records=daily_records
    )


@router.post("/daily-collection", response_model=CustomerDayByDayStatementOut)
def record_daily_customer_payment(
    data: CustomerDailyPaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("finance:manage"))
):
    """
    Records a day-by-day installment payment for a customer or B2B dealer.
    Decreases the customer's total outstanding balance and settles open invoices in FIFO order.
    Dispatches automated financial alerts to Chief Administrator and Customer.
    """
    customer = db.query(Customer).filter(Customer.id == data.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found.")

    if data.amount <= Decimal("0.0"):
        raise HTTPException(status_code=400, detail="Payment amount must be greater than zero.")

    pay_date = data.payment_date or datetime.now(timezone.utc)
    remaining_to_allocate = data.amount

    # Get customer's unpaid / partially paid invoices in chronological order
    unpaid_invoices = (
        db.query(Invoice)
        .join(Order, Invoice.order_id == Order.id)
        .filter(Order.customer_id == customer.id, Invoice.balance_due > Decimal("0.0"))
        .order_by(Invoice.invoice_date.asc(), Invoice.id.asc())
        .all()
    )

    created_payments = []
    settled_invoice_numbers = []

    if unpaid_invoices:
        for inv in unpaid_invoices:
            if remaining_to_allocate <= Decimal("0.0"):
                break

            alloc_amount = min(remaining_to_allocate, inv.balance_due)
            remaining_to_allocate -= alloc_amount

            count = db.query(Payment).count()
            pay_num = f"PAY-DAY-{(count + 1):05d}"

            payment = Payment(
                payment_number=pay_num,
                invoice_id=inv.id,
                payment_method=data.payment_method,
                reference_number=data.reference_number or f"DAILY-{pay_date.strftime('%Y%m%d')}",
                receipt_image_url=data.receipt_image_url,
                amount=alloc_amount,
                payment_date=pay_date,
                verification_status="VERIFIED",
                verified_by_user_id=current_user.id,
                notes=data.notes or f"Daily installment collection on {pay_date.strftime('%Y-%m-%d')}"
            )
            db.add(payment)
            created_payments.append(payment)
            settled_invoice_numbers.append(inv.invoice_number)

            inv.amount_paid += alloc_amount
            inv.balance_due = max(Decimal("0.0"), inv.total_due - inv.amount_paid)
            if inv.balance_due == Decimal("0.0"):
                inv.status = "PAID"
                inv.order.payment_status = "PAID"
            else:
                inv.status = "PARTIALLY_PAID"
                inv.order.payment_status = "PARTIALLY_PAID"
    else:
        # If no open invoices, link to the customer's most recent invoice or any invoice
        last_invoice = (
            db.query(Invoice)
            .join(Order, Invoice.order_id == Order.id)
            .filter(Order.customer_id == customer.id)
            .order_by(Invoice.id.desc())
            .first()
        )
        if last_invoice:
            count = db.query(Payment).count()
            pay_num = f"PAY-DAY-{(count + 1):05d}"
            payment = Payment(
                payment_number=pay_num,
                invoice_id=last_invoice.id,
                payment_method=data.payment_method,
                reference_number=data.reference_number or f"DAILY-{pay_date.strftime('%Y%m%d')}",
                receipt_image_url=data.receipt_image_url,
                amount=data.amount,
                payment_date=pay_date,
                verification_status="VERIFIED",
                verified_by_user_id=current_user.id,
                notes=data.notes or f"Customer account credit payment on {pay_date.strftime('%Y-%m-%d')}"
            )
            db.add(payment)
            created_payments.append(payment)
            settled_invoice_numbers.append(last_invoice.invoice_number)

    # Re-calculate and synchronize customer outstanding balance from invoices
    customer_invoices = (
        db.query(Invoice)
        .join(Order, Invoice.order_id == Order.id)
        .filter(Order.customer_id == customer.id)
        .all()
    )
    if customer_invoices:
        customer.outstanding_balance = sum((inv.balance_due for inv in customer_invoices), Decimal("0.0"))
    else:
        customer.outstanding_balance = max(Decimal("0.0"), customer.outstanding_balance - data.amount)
    db.commit()

    # Dispatch notification to Chief Admin and Customer
    cust_user = customer.user
    cust_name = customer.business_name or (cust_user.full_name if cust_user else "Valued Customer")
    
    try:
        email_service.send_admin_payment_notification(
            to_admin_email=settings.SUPER_ADMIN_EMAIL,
            order_number=f"CUSTOMER #{customer.id} DAILY COLLECTION",
            invoice_number=", ".join(settled_invoice_numbers) or "ACCOUNT_CREDIT",
            payment_number=created_payments[0].payment_number if created_payments else "PAY-DAILY",
            customer_name=cust_name,
            payment_method=data.payment_method,
            amount_paid=data.amount,
            balance_remaining=customer.outstanding_balance,
            reference_number=data.reference_number,
            notes=f"Daily collection on {pay_date.strftime('%Y-%m-%d')}. Updated customer balance: LKR {customer.outstanding_balance:,.2f}"
        )
    except Exception as e:
        print(f"[MAIL LOG] Could not send daily payment alert to Chief Admin: {e}")

    if cust_user and cust_user.email:
        try:
            email_service.send_customer_payment_receipt(
                to_customer_email=cust_user.email,
                customer_name=cust_user.full_name,
                order_number="DAILY INSTALLMENT PAYMENT",
                invoice_number=", ".join(settled_invoice_numbers) or "ACCOUNT_CREDIT",
                payment_number=created_payments[0].payment_number if created_payments else "PAY-DAILY",
                payment_method=data.payment_method,
                amount_paid=data.amount,
                balance_remaining=customer.outstanding_balance,
                reference_number=data.reference_number
            )
        except Exception as e:
            print(f"[MAIL LOG] Could not send daily payment receipt to customer: {e}")

    return _build_customer_day_by_day_statement(customer, db)


@router.get("/customer-ledger/{customer_id}", response_model=CustomerDayByDayStatementOut)
def get_customer_daily_ledger(
    customer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("finance:manage"))
):
    """
    Returns a chronological day-by-day statement showing payments made each date
    and the step-down of total balance remaining.
    """
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found.")
    return _build_customer_day_by_day_statement(customer, db)



