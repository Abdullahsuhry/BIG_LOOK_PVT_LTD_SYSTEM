from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin, utc_now


class StockForecast(Base, TimestampMixin):
    __tablename__ = "stock_forecasts"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    current_stock = Column(Integer, default=0, nullable=False)
    avg_daily_sales = Column(Numeric(10, 4), default=0.0, nullable=False)
    sales_7d = Column(Integer, default=0, nullable=False)
    sales_30d = Column(Integer, default=0, nullable=False)
    sales_90d = Column(Integer, default=0, nullable=False)
    trend_percent = Column(Numeric(8, 2), default=0.0, nullable=False)
    estimated_days_remaining = Column(Integer, nullable=True)  # None if zero sales
    predicted_stockout_date = Column(Date, nullable=True)
    min_stock_level = Column(Integer, default=20, nullable=False)
    incoming_po_stock = Column(Integer, default=0, nullable=False)
    recommended_reorder_qty = Column(Integer, default=0, nullable=False)
    risk_level = Column(String(50), default="NORMAL", nullable=False, index=True)  # CRITICAL, HIGH, MEDIUM, NORMAL
    calculation_notes = Column(Text, nullable=True)
    last_calculated_at = Column(DateTime, default=utc_now, nullable=False)

    product = relationship("Product")


class ReorderRecommendation(Base, TimestampMixin):
    __tablename__ = "reorder_recommendations"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    recommended_qty = Column(Integer, nullable=False)
    approved_qty = Column(Integer, nullable=True)
    suggested_supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="SET NULL"), nullable=True)
    estimated_cost = Column(Numeric(14, 2), default=0.0, nullable=False)
    status = Column(String(50), default="PENDING", nullable=False, index=True)  # PENDING, APPROVED, REJECTED, ORDERED
    reviewed_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    rejection_reason = Column(Text, nullable=True)
    purchase_order_id = Column(Integer, ForeignKey("purchase_orders.id", ondelete="SET NULL"), nullable=True)

    product = relationship("Product")
    suggested_supplier = relationship("Supplier")
    reviewed_by = relationship("User")
    purchase_order = relationship("PurchaseOrder")
