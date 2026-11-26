from datetime import datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel


class DistrictSettingOut(BaseModel):
    id: int
    name: str
    province: str
    standard_delivery_fee: Decimal
    express_delivery_fee: Decimal
    estimated_days: int
    is_active: bool

    class Config:
        from_attributes = True


class DeliveryProviderOut(BaseModel):
    id: int
    name: str
    code: str
    contact_phone: Optional[str] = None
    tracking_url_template: Optional[str] = None
    is_active: bool

    class Config:
        from_attributes = True


class DeliveryAssignRequest(BaseModel):
    order_id: int
    provider_id: Optional[int] = None
    driver_name: Optional[str] = None
    driver_phone: Optional[str] = None
    vehicle_number: Optional[str] = None
    tracking_number: Optional[str] = None
    delivery_notes: Optional[str] = None


class ProofOfDeliveryCreate(BaseModel):
    delivery_id: int
    recipient_name: str
    recipient_signature_data: Optional[str] = None
    photo_url: Optional[str] = None
    notes: Optional[str] = None


class DeliveryOut(BaseModel):
    id: int
    delivery_number: str
    order_id: int
    provider_id: Optional[int] = None
    tracking_number: Optional[str] = None
    status: str
    driver_name: Optional[str] = None
    driver_phone: Optional[str] = None
    vehicle_number: Optional[str] = None
    dispatched_at: Optional[datetime] = None
    delivered_at: Optional[datetime] = None
    delivery_notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

