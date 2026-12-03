import datetime
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.api.deps import get_db, get_current_user, require_permission
from backend.app.models.expense import Expense
from backend.app.models.user import User

router = APIRouter()


class ExpenseCreate(BaseModel):
    category: str
    description: str
    amount: Decimal
    expense_date: Optional[datetime.date] = None
    payment_method: str = "CASH"
    receipt_url: Optional[str] = None
    notes: Optional[str] = None


class ExpenseOut(BaseModel):
    id: int
    expense_number: str
    category: str
    description: str
    amount: float
    expense_date: datetime.date
    payment_method: str
    receipt_url: Optional[str]
    notes: Optional[str]
    recorded_by_name: Optional[str]
    created_at: datetime.datetime

    class Config:
        from_attributes = True


@router.get("", response_model=List[ExpenseOut])
def list_expenses(
    category: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Lists operating expenses with optional category and date range filters."""
    query = db.query(Expense)

    if category:
        query = query.filter(Expense.category == category.upper())
    if start_date:
        query = query.filter(Expense.expense_date >= datetime.date.fromisoformat(start_date))
    if end_date:
        query = query.filter(Expense.expense_date <= datetime.date.fromisoformat(end_date))

    expenses = query.order_by(Expense.expense_date.desc(), Expense.id.desc()).offset(skip).limit(limit).all()

    results = []
    for exp in expenses:
        results.append(
            ExpenseOut(
                id=exp.id,
                expense_number=exp.expense_number,
                category=exp.category,
                description=exp.description,
                amount=float(exp.amount),
                expense_date=exp.expense_date,
                payment_method=exp.payment_method,
                receipt_url=exp.receipt_url,
                notes=exp.notes,
                recorded_by_name=exp.recorded_by.full_name if exp.recorded_by else None,
                created_at=exp.created_at
            )
        )
    return results


@router.post("", response_model=ExpenseOut)
def record_expense(
    payload: ExpenseCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """Records a new business operating expense."""
    if payload.amount <= Decimal("0.0"):
        raise HTTPException(status_code=400, detail="Expense amount must be greater than zero.")

    exp_date = payload.expense_date or datetime.date.today()
    next_seq = (db.query(func.max(Expense.id)).scalar() or 0) + 1
    expense_number = f"EXP-{exp_date.year}-{next_seq:04d}"
    while db.query(Expense).filter(Expense.expense_number == expense_number).first():
        next_seq += 1
        expense_number = f"EXP-{exp_date.year}-{next_seq:04d}"

    expense = Expense(
        expense_number=expense_number,
        category=payload.category.upper(),
        description=payload.description.strip(),
        amount=payload.amount,
        expense_date=exp_date,
        payment_method=payload.payment_method.upper(),
        receipt_url=payload.receipt_url,
        notes=payload.notes,
        recorded_by_user_id=user.id
    )
    db.add(expense)
    db.commit()
    db.refresh(expense)

    return ExpenseOut(
        id=expense.id,
        expense_number=expense.expense_number,
        category=expense.category,
        description=expense.description,
        amount=float(expense.amount),
        expense_date=expense.expense_date,
        payment_method=expense.payment_method,
        receipt_url=expense.receipt_url,
        notes=expense.notes,
        recorded_by_name=user.full_name,
        created_at=expense.created_at
    )


@router.delete("/{id}")
def delete_expense(
    id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """Deletes an expense record."""
    expense = db.query(Expense).filter(Expense.id == id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    db.delete(expense)
    db.commit()
    return {"status": "SUCCESS", "message": f"Expense {expense.expense_number} removed."}


@router.get("/summary")
def get_expense_summary(
    month: Optional[int] = None,
    year: Optional[int] = None,
    db: Session = Depends(get_db)
):
    """Provides expense aggregates grouped by category."""
    now = datetime.date.today()
    m = month or now.month
    y = year or now.year

    first_day = datetime.date(y, m, 1)
    if m == 12:
        last_day = datetime.date(y + 1, 1, 1) - datetime.timedelta(days=1)
    else:
        last_day = datetime.date(y, m + 1, 1) - datetime.timedelta(days=1)

    categories = (
        db.query(
            Expense.category,
            func.coalesce(func.sum(Expense.amount), 0).label("total_amount"),
            func.count(Expense.id).label("entry_count")
        )
        .filter(Expense.expense_date >= first_day, Expense.expense_date <= last_day)
        .group_by(Expense.category)
        .all()
    )

    total_sum = sum(Decimal(str(c.total_amount)) for c in categories) or Decimal("0.0")

    breakdown = []
    for c in categories:
        amt = Decimal(str(c.total_amount))
        share = round((amt / total_sum * Decimal("100")), 2) if total_sum > 0 else Decimal("0")
        breakdown.append({
            "category": c.category,
            "total_amount": float(amt),
            "entry_count": c.entry_count,
            "percentage_share": float(share)
        })

    breakdown.sort(key=lambda x: x["total_amount"], reverse=True)
    return {
        "year": y,
        "month": m,
        "total_operating_expenses": float(total_sum),
        "categories": breakdown
    }
