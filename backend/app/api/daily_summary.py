import csv
import datetime
import io
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.api.deps import get_db, get_current_user
from backend.app.models.daily_summary import DailyBusinessSummary
from backend.app.models.user import User
from backend.app.services.daily_summary_service import DailySummaryService

router = APIRouter()


class SummaryOut(BaseModel):
    id: int
    summary_date: datetime.date
    total_sales: float
    transactions_count: int
    cash_sales: float
    card_sales: float
    credit_sales: float
    discounts_total: float
    returns_total: float
    cogs: float
    gross_profit: float
    operating_expenses: float
    net_profit: float
    low_stock_products_count: int
    out_of_stock_products_count: int
    reorder_required_count: int
    new_customers_count: int
    customer_payments_received: float
    outstanding_customer_balance: float
    total_purchases: float
    supplier_payments_made: float
    outstanding_supplier_balance: float
    generated_at: datetime.datetime
    notes: Optional[str]

    class Config:
        from_attributes = True


@router.get("/latest", response_model=SummaryOut)
def get_latest_daily_summary(
    date: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """
    Returns the daily business summary for today (or requested date),
    generating it on the fly if not yet recorded.
    """
    target_d = datetime.date.fromisoformat(date) if date else datetime.date.today()
    summary = db.query(DailyBusinessSummary).filter(DailyBusinessSummary.summary_date == target_d).first()
    if not summary:
        summary = DailySummaryService.generate_summary_for_date(db, target_d)
    return summary


@router.post("/generate", response_model=SummaryOut)
def generate_daily_summary(
    date: Optional[str] = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """
    Triggers end-of-day reconciliation and recalculates the daily summary from actual database records.
    """
    target_d = datetime.date.fromisoformat(date) if date else datetime.date.today()
    summary = DailySummaryService.generate_summary_for_date(db, target_d, user_id=user.id)
    return summary


@router.get("/history", response_model=List[SummaryOut])
def get_summary_history(
    limit: int = 30,
    db: Session = Depends(get_db)
):
    """
    Returns historical daily summaries up to the specified limit.
    """
    summaries = (
        db.query(DailyBusinessSummary)
        .order_by(DailyBusinessSummary.summary_date.desc())
        .limit(limit)
        .all()
    )
    return summaries


@router.get("/range")
def get_summary_range(
    start_date: str,
    end_date: str,
    db: Session = Depends(get_db)
):
    """
    Aggregates metrics over a custom date range (e.g. this week, this month).
    """
    s_date = datetime.date.fromisoformat(start_date)
    e_date = datetime.date.fromisoformat(end_date)

    summaries = (
        db.query(DailyBusinessSummary)
        .filter(
            DailyBusinessSummary.summary_date >= s_date,
            DailyBusinessSummary.summary_date <= e_date
        )
        .order_by(DailyBusinessSummary.summary_date.asc())
        .all()
    )

    total_sales = sum(Decimal(str(s.total_sales)) for s in summaries)
    transactions = sum(s.transactions_count for s in summaries)
    cash_sales = sum(Decimal(str(s.cash_sales)) for s in summaries)
    card_sales = sum(Decimal(str(s.card_sales)) for s in summaries)
    credit_sales = sum(Decimal(str(s.credit_sales)) for s in summaries)
    discounts = sum(Decimal(str(s.discounts_total)) for s in summaries)
    returns = sum(Decimal(str(s.returns_total)) for s in summaries)
    cogs = sum(Decimal(str(s.cogs)) for s in summaries)
    gross_profit = sum(Decimal(str(s.gross_profit)) for s in summaries)
    operating_expenses = sum(Decimal(str(s.operating_expenses)) for s in summaries)
    net_profit = sum(Decimal(str(s.net_profit)) for s in summaries)
    total_purchases = sum(Decimal(str(s.total_purchases)) for s in summaries)

    return {
        "start_date": start_date,
        "end_date": end_date,
        "days_counted": len(summaries),
        "aggregated": {
            "total_sales": float(total_sales),
            "transactions_count": transactions,
            "cash_sales": float(cash_sales),
            "card_sales": float(card_sales),
            "credit_sales": float(credit_sales),
            "discounts_total": float(discounts),
            "returns_total": float(returns),
            "cogs": float(cogs),
            "gross_profit": float(gross_profit),
            "operating_expenses": float(operating_expenses),
            "net_profit": float(net_profit),
            "total_purchases": float(total_purchases)
        },
        "daily_breakdown": [
            {
                "date": s.summary_date.isoformat(),
                "total_sales": float(s.total_sales),
                "gross_profit": float(s.gross_profit),
                "operating_expenses": float(s.operating_expenses),
                "net_profit": float(s.net_profit)
            }
            for s in summaries
        ]
    }


@router.get("/export")
def export_summary_csv(
    date: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """
    Exports summary report as a structured CSV spreadsheet.
    """
    target_d = datetime.date.fromisoformat(date) if date else datetime.date.today()
    summary = db.query(DailyBusinessSummary).filter(DailyBusinessSummary.summary_date == target_d).first()
    if not summary:
        summary = DailySummaryService.generate_summary_for_date(db, target_d)

    output = io.StringIO()
    writer = csv.writer(output)

    writer.writerow(["BIG LOOK (PVT) LTD - DAILY BUSINESS SUMMARY"])
    writer.writerow(["Report Date", summary.summary_date.isoformat()])
    writer.writerow(["Generated At", summary.generated_at.isoformat()])
    writer.writerow([])
    writer.writerow(["SECTION", "METRIC", "AMOUNT (LKR) / COUNT"])
    writer.writerow(["SALES", "Total Gross Sales", f"Rs. {float(summary.total_sales):,.2f}"])
    writer.writerow(["SALES", "Transactions Count", summary.transactions_count])
    writer.writerow(["SALES", "Cash Received", f"Rs. {float(summary.cash_sales):,.2f}"])
    writer.writerow(["SALES", "Card / Digital Payments", f"Rs. {float(summary.card_sales):,.2f}"])
    writer.writerow(["SALES", "Credit / Unpaid Sales", f"Rs. {float(summary.credit_sales):,.2f}"])
    writer.writerow(["SALES", "Discounts Allowed", f"Rs. {float(summary.discounts_total):,.2f}"])
    writer.writerow(["SALES", "Returns & Refunds", f"Rs. {float(summary.returns_total):,.2f}"])
    writer.writerow([])
    writer.writerow(["FINANCIAL", "Cost of Goods Sold (COGS)", f"Rs. {float(summary.cogs):,.2f}"])
    writer.writerow(["FINANCIAL", "Gross Operating Profit", f"Rs. {float(summary.gross_profit):,.2f}"])
    writer.writerow(["FINANCIAL", "Operating Expenses", f"Rs. {float(summary.operating_expenses):,.2f}"])
    writer.writerow(["FINANCIAL", "Net Operating Profit", f"Rs. {float(summary.net_profit):,.2f}"])
    writer.writerow([])
    writer.writerow(["INVENTORY", "Low Stock Products Count", summary.low_stock_products_count])
    writer.writerow(["INVENTORY", "Out of Stock Products Count", summary.out_of_stock_products_count])
    writer.writerow(["INVENTORY", "Reorder Required Items", summary.reorder_required_count])
    writer.writerow([])
    writer.writerow(["CUSTOMERS", "New Customers Added", summary.new_customers_count])
    writer.writerow(["CUSTOMERS", "Customer Debt Payments Received", f"Rs. {float(summary.customer_payments_received):,.2f}"])
    writer.writerow(["CUSTOMERS", "Total Outstanding Customer Debt", f"Rs. {float(summary.outstanding_customer_balance):,.2f}"])
    writer.writerow([])
    writer.writerow(["PURCHASING", "Total Purchases Ordered", f"Rs. {float(summary.total_purchases):,.2f}"])
    writer.writerow(["PURCHASING", "Payments Made to Suppliers", f"Rs. {float(summary.supplier_payments_made):,.2f}"])
    writer.writerow(["PURCHASING", "Outstanding Balance Due to Suppliers", f"Rs. {float(summary.outstanding_supplier_balance):,.2f}"])

    output.seek(0)
    filename = f"daily_summary_{summary.summary_date.isoformat()}.csv"
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
