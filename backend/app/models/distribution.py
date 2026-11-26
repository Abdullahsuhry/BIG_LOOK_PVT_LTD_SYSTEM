from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin, utc_now


class DistrictSetting(Base, TimestampMixin):
    __tablename__ = "district_settings"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, index=True, nullable=False)  # e.g. Colombo, Kandy
    province = Column(String(100), nullable=False)  # Western, Central, Southern, etc.
    standard_delivery_fee = Column(Numeric(14, 2), default=450.0, nullable=False)
    express_delivery_fee = Column(Numeric(14, 2), default=750.0, nullable=False)
    estimated_days = Column(Integer, default=2, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)


class DeliveryProvider(Base, TimestampMixin):
    __tablename__ = "delivery_providers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), unique=True, index=True, nullable=False)  # e.g. "Certis Lanka Courier", "Pronto"
    code = Column(String(50), unique=True, index=True, nullable=False)
    contact_phone = Column(String(50), nullable=True)
    tracking_url_template = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    deliveries = relationship("Delivery", back_populates="provider")


class Delivery(Base, TimestampMixin):
    __tablename__ = "deliveries"

    id = Column(Integer, primary_key=True, index=True)
    delivery_number = Column(String(100), unique=True, index=True, nullable=False)  # e.g. "DEL-2026-0001"
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    provider_id = Column(Integer, ForeignKey("delivery_providers.id", ondelete="SET NULL"), nullable=True)
    tracking_number = Column(String(100), index=True, nullable=True)
    
    status = Column(
        String(50), 
        default="PENDING", 
        nullable=False, 
        index=True
    )  # PENDING, ASSIGNED, PICKED_UP, IN_TRANSIT, OUT_FOR_DELIVERY, DELIVERED, RETURNED
    
    driver_name = Column(String(150), nullable=True)
    driver_phone = Column(String(50), nullable=True)
    vehicle_number = Column(String(50), nullable=True)
    
    dispatched_at = Column(DateTime, nullable=True)
    delivered_at = Column(DateTime, nullable=True)
    delivery_notes = Column(Text, nullable=True)

    order = relationship("Order", back_populates="deliveries")
    provider = relationship("DeliveryProvider", back_populates="deliveries")
    proofs = relationship("ProofOfDelivery", back_populates="delivery", cascade="all, delete-orphan")


class ProofOfDelivery(Base):
    __tablename__ = "proof_of_deliveries"

    id = Column(Integer, primary_key=True, index=True)
    delivery_id = Column(Integer, ForeignKey("deliveries.id", ondelete="CASCADE"), nullable=False)
    recipient_name = Column(String(150), nullable=False)
    recipient_signature_data = Column(Text, nullable=True)
    photo_url = Column(String(500), nullable=True)
    notes = Column(Text, nullable=True)
    recorded_at = Column(DateTime, default=utc_now, nullable=False)

    delivery = relationship("Delivery", back_populates="proofs")

