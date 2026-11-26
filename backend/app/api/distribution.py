from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.api.deps import get_db, require_permission
from backend.app.models.distribution import (
    Delivery,
    DeliveryProvider,
    DistrictSetting,
    ProofOfDelivery,
)
from backend.app.models.order import Order
from backend.app.schemas.distribution import (
    DeliveryAssignRequest,
    DeliveryOut,
    DistrictSettingOut,
    ProofOfDeliveryCreate,
)
from backend.app.services.order_service import OrderService

router = APIRouter()


@router.get("/districts", response_model=List[DistrictSettingOut])
def list_sri_lanka_districts(db: Session = Depends(get_db)):
    """Lists all 25 administrative districts of Sri Lanka with delivery tariffs and ETAs."""
    return db.query(DistrictSetting).order_by(DistrictSetting.name.asc()).all()


@router.get("/deliveries", response_model=List[DeliveryOut])
def list_deliveries(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Lists order dispatches and in-transit delivery assignments."""
    return db.query(Delivery).order_by(Delivery.id.desc()).offset(skip).limit(limit).all()


@router.post("/assign", response_model=DeliveryOut)
def assign_delivery(
    data: DeliveryAssignRequest,
    db: Session = Depends(get_db),
    user=Depends(require_permission("distribution:manage"))
):
    """Assigns delivery driver/courier provider and dispatches order."""
    order = db.query(Order).filter(Order.id == data.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    count = db.query(Delivery).count()
    del_number = f"DEL-2026-{(count + 1):04d}"

    delivery = Delivery(
        delivery_number=del_number,
        order_id=order.id,
        provider_id=data.provider_id,
        tracking_number=data.tracking_number,
        status="DISPATCHED",
        driver_name=data.driver_name,
        driver_phone=data.driver_phone,
        vehicle_number=data.vehicle_number,
        dispatched_at=datetime.now(timezone.utc),
        delivery_notes=data.delivery_notes
    )
    db.add(delivery)
    db.commit()

    # Automatically progress order status to DISPATCHED
    OrderService.update_order_status(
        db=db,
        order_id=order.id,
        new_status="DISPATCHED",
        changed_by_user_id=user.id,
        notes=f"Dispatched via delivery note {del_number}"
    )

    db.refresh(delivery)
    return delivery


@router.post("/proof-of-delivery")
def record_proof_of_delivery(
    data: ProofOfDeliveryCreate,
    db: Session = Depends(get_db),
    user=Depends(require_permission("distribution:manage"))
):
    """Records recipient signature/photo and marks delivery and order as DELIVERED."""
    delivery = db.query(Delivery).filter(Delivery.id == data.delivery_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found.")

    pod = ProofOfDelivery(
        delivery_id=delivery.id,
        recipient_name=data.recipient_name,
        recipient_signature_data=data.recipient_signature_data,
        photo_url=data.photo_url,
        notes=data.notes
    )
    db.add(pod)

    delivery.status = "DELIVERED"
    delivery.delivered_at = datetime.now(timezone.utc)
    db.commit()

    # Update order status to DELIVERED
    OrderService.update_order_status(
        db=db,
        order_id=delivery.order_id,
        new_status="DELIVERED",
        changed_by_user_id=user.id,
        notes=f"Delivered to {data.recipient_name}"
    )

    return {"success": True, "message": "Proof of delivery recorded successfully."}

