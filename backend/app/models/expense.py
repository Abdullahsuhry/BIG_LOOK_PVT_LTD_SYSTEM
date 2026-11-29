from sqlalchemy import Column, Date, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin


class Expense(Base, TimestampMixin):
    __tablename__ = "expenses"

    id = Column(Integer, primary_key=True, index=True)
    expense_number = Column(String(100), unique=True, index=True, nullable=False)  # e.g. "EXP-2026-0001"
    category = Column(String(100), nullable=False, index=True)  # RENT, UTILITIES, SALARIES, TRANSPORT, MARKETING, MAINTENANCE, STATIONERY, OTHER
    description = Column(String(255), nullable=False)
    amount = Column(Numeric(14, 2), nullable=False)
    expense_date = Column(Date, nullable=False, index=True)
    payment_method = Column(String(50), default="CASH", nullable=False)  # CASH, BANK_TRANSFER, CARD, PETTY_CASH
    receipt_url = Column(String(500), nullable=True)
    recorded_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    notes = Column(Text, nullable=True)

    recorded_by = relationship("User")
