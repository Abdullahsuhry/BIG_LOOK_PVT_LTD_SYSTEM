from decimal import Decimal
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_user, get_db
from backend.app.models.customer import Customer
from backend.app.models.forecast import StockForecast
from backend.app.models.invoice import Invoice
from backend.app.models.product import Product
from backend.app.models.settings import Notification
from backend.app.models.user import User

router = APIRouter()


@router.get("")
def get_notifications_and_alerts(
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Aggregates stored system/email/WhatsApp notification records together with
    real-time operational alerts (low/critical stock, pending dealer approvals,
    and unpaid balances).
    """
    is_staff = current_user.is_superuser or any(
        r.name in [
            "Super Admin", "Admin", "Sales Manager",
            "Inventory Manager", "Warehouse Manager", "Finance Manager"
        ]
        for r in current_user.roles
    )

    notif_query = db.query(Notification)
    if not is_staff:
        notif_query = notif_query.filter(Notification.user_id == current_user.id)

    stored_notifications = notif_query.order_by(Notification.id.desc()).limit(limit).all()
    unread_stored = sum(1 for n in stored_notifications if not n.is_read)

    live_alerts: List[Dict[str, Any]] = []

    if is_staff:
        # 1. Critical & High Stock Forecast Alerts
        risk_forecasts = (
            db.query(StockForecast)
            .join(Product, StockForecast.product_id == Product.id)
            .filter(
                Product.is_active == True,
                StockForecast.risk_level.in_(["CRITICAL", "HIGH"])
            )
            .order_by(StockForecast.current_stock.asc())
            .limit(10)
            .all()
        )
        for f in risk_forecasts:
            live_alerts.append({
                "id": f"stock-{f.product_id}",
                "severity": f.risk_level,
                "category": "STOCK_PREDICTION",
                "title": f"{f.risk_level} Stock Alert: {f.product.name}",
                "message": (
                    f"Only {f.current_stock} units remaining ({f.product.sku}). "
                    f"Recommended reorder: {f.recommended_reorder_qty} units."
                ),
                "href": "/admin/stock-prediction",
            })

        # 2. Pending Dealer Approvals
        pending_dealers = (
            db.query(Customer)
            .filter(Customer.customer_type == "DEALER", Customer.is_dealer_approved == False)
            .all()
        )
        for d in pending_dealers:
            live_alerts.append({
                "id": f"dealer-{d.id}",
                "severity": "MEDIUM",
                "category": "DEALER_APPROVAL",
                "title": f"Dealer Approval Needed: {d.business_name or (d.user.full_name if d.user else 'Applicant')}",
                "message": "New B2B wholesale dealer account awaiting executive review & credit limit assignment.",
                "href": "/admin/dealers",
            })

        # 3. Outstanding Unpaid Invoices
        unpaid_invoices = (
            db.query(Invoice)
            .filter(Invoice.status.in_(["UNPAID", "PARTIALLY_PAID"]), Invoice.balance_due > Decimal("0.0"))
            .order_by(Invoice.id.desc())
            .limit(8)
            .all()
        )
        for inv in unpaid_invoices:
            live_alerts.append({
                "id": f"invoice-{inv.id}",
                "severity": "HIGH" if inv.balance_due > Decimal("50000") else "MEDIUM",
                "category": "OUTSTANDING_CREDIT",
                "title": f"Balance Due on {inv.invoice_number}",
                "message": f"Remaining balance: Rs. {float(inv.balance_due):,.2f} ({inv.status}).",
                "href": "/admin/orders",
            })

    return {
        "unread_count": unread_stored + len(live_alerts),
        "unread_stored_count": unread_stored,
        "live_alerts_count": len(live_alerts),
        "live_alerts": live_alerts,
        "notifications": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "channel": n.channel,
                "is_read": n.is_read,
                "sent_at": n.sent_at.isoformat() if n.sent_at else None,
            }
            for n in stored_notifications
        ],
    }


@router.post("/{id}/read")
def mark_notification_read(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    notif = db.query(Notification).filter(Notification.id == id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    return {"status": "SUCCESS", "id": id}


@router.post("/read-all")
def mark_all_notifications_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    is_staff = current_user.is_superuser or any(
        r.name in ["Super Admin", "Admin", "Sales Manager"] for r in current_user.roles
    )
    query = db.query(Notification).filter(Notification.is_read == False)
    if not is_staff:
        query = query.filter(Notification.user_id == current_user.id)
    updated = query.update({"is_read": True}, synchronize_session=False)
    db.commit()
    return {"status": "SUCCESS", "marked_count": updated}
