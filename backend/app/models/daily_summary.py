from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin, utc_now


class DailyBusinessSummary(Base, TimestampMixin):
    __tablename__ = "daily_business_summaries"

    id = Column(Integer, primary_key=True, index=True)
    summary_date = Column(Date, unique=True, index=True, nullable=False)
    
    # Sales breakdown
    total_sales = Column(Numeric(14, 2), default=0.0, nullable=False)
    transactions_count = Column(Integer, default=0, nullable=False)
    cash_sales = Column(Numeric(14, 2), default=0.0, nullable=False)
    card_sales = Column(Numeric(14, 2), default=0.0, nullable=False)
    credit_sales = Column(Numeric(14, 2), default=0.0, nullable=False)
    discounts_total = Column(Numeric(14, 2), default=0.0, nullable=False)
    returns_total = Column(Numeric(14, 2), default=0.0, nullable=False)
    
    # Financial performance
    cogs = Column(Numeric(14, 2), default=0.0, nullable=False)  # Cost of Goods Sold
    gross_profit = Column(Numeric(14, 2), default=0.0, nullable=False)  # total_sales - cogs
    operating_expenses = Column(Numeric(14, 2), default=0.0, nullable=False)
    net_profit = Column(Numeric(14, 2), default=0.0, nullable=False)  # gross_profit - operating_expenses
    
    # Inventory
    low_stock_products_count = Column(Integer, default=0, nullable=False)
    out_of_stock_products_count = Column(Integer, default=0, nullable=False)
    reorder_required_count = Column(Integer, default=0, nullable=False)
    
    # Customers & Credit
    new_customers_count = Column(Integer, default=0, nullable=False)
    customer_payments_received = Column(Numeric(14, 2), default=0.0, nullable=False)
    outstanding_customer_balance = Column(Numeric(14, 2), default=0.0, nullable=False)
    
    # Purchases & Suppliers
    total_purchases = Column(Numeric(14, 2), default=0.0, nullable=False)
    supplier_payments_made = Column(Numeric(14, 2), default=0.0, nullable=False)
    outstanding_supplier_balance = Column(Numeric(14, 2), default=0.0, nullable=False)
    
    generated_at = Column(DateTime, default=utc_now, nullable=False)
    generated_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    notes = Column(Text, nullable=True)

    generated_by = relationship("User")
