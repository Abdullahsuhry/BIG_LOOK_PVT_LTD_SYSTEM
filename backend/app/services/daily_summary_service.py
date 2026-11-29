import datetime
import logging
from decimal import Decimal
from typing import Optional
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.models.customer import Customer
from backend.app.models.daily_summary import DailyBusinessSummary
from backend.app.models.expense import Expense
from backend.app.models.forecast import ReorderRecommendation
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.purchases import PurchaseOrder
from backend.app.models.returns import OrderReturn
from backend.app.models.warehouse import InventoryItem

logger = logging.getLogger("big_look.daily_summary")


class DailySummaryService:
    @staticmethod
    def generate_summary_for_date(db: Session, target_date: Optional[datetime.date] = None, user_id: Optional[int] = None) -> DailyBusinessSummary:
        """
        Calculates and stores the complete financial, inventory, customer,
        and purchasing reconciliation for the specified date from actual database records.
        """
        if target_date is None:
            target_date = datetime.date.today()

        start_dt = datetime.datetime.combine(target_date, datetime.time.min)
        end_dt = datetime.datetime.combine(target_date, datetime.time.max)

        # 1. SALES METRICS
        # Non-cancelled orders for this day
        daily_orders = (
            db.query(Order)
            .filter(
                Order.order_status != "CANCELLED",
                Order.created_at >= start_dt,
                Order.created_at <= end_dt
            )
            .all()
        )

        transactions_count = len(daily_orders)
        total_sales = sum(Decimal(str(o.total_amount)) for o in daily_orders)
        discounts_total = sum(Decimal(str(o.discount or 0)) for o in daily_orders)

        # Breakdown by payment mode
        cash_sales = Decimal("0.0")
        card_sales = Decimal("0.0")
        credit_sales = Decimal("0.0")

        for o in daily_orders:
            amt = Decimal(str(o.total_amount))
            method = (o.payment_method or "").upper()
            pay_status = (o.payment_status or "").upper()

            if "CASH" in method and pay_status == "PAID":
                cash_sales += amt
            elif ("CARD" in method or "ONLINE" in method) and pay_status == "PAID":
                card_sales += amt
            elif pay_status in ["UNPAID", "PARTIALLY_PAID"] or "CREDIT" in method:
                credit_sales += amt
            else:
                cash_sales += amt

        # Returns on this date
        returns_total = (
            db.query(func.coalesce(func.sum(OrderReturn.refund_amount), 0))
            .filter(
                OrderReturn.status.in_(["APPROVED", "COMPLETED"]),
                OrderReturn.return_date == target_date
            )
            .scalar()
        ) or Decimal("0.0")
        returns_total = Decimal(str(returns_total))

        # 2. FINANCIAL PERFORMANCE & COGS
        daily_order_items = (
            db.query(OrderItem)
            .join(Order, Order.id == OrderItem.order_id)
            .filter(
                Order.order_status != "CANCELLED",
                Order.created_at >= start_dt,
                Order.created_at <= end_dt
            )
            .all()
        )

        cogs = sum(
            Decimal(str(item.quantity)) * Decimal(str(item.unit_cost if item.unit_cost is not None else item.product.cost_price or 0))
            for item in daily_order_items
        )

        gross_profit = total_sales - returns_total - cogs

        # Operating Expenses on this day
        operating_expenses = (
            db.query(func.coalesce(func.sum(Expense.amount), 0))
            .filter(Expense.expense_date == target_date)
            .scalar()
        ) or Decimal("0.0")
        operating_expenses = Decimal(str(operating_expenses))

        net_profit = gross_profit - operating_expenses

        # 3. INVENTORY METRICS
        # Low stock & out of stock products
        active_products = db.query(Product).filter(Product.is_active == True).all()
        low_stock_count = 0
        out_of_stock_count = 0

        for p in active_products:
            stock = sum(inv.quantity_available for inv in p.inventory_records)
            alert = p.min_stock_alert if (p.min_stock_alert and p.min_stock_alert > 0) else 20
            if stock == 0:
                out_of_stock_count += 1
            elif stock <= alert:
                low_stock_count += 1

        reorder_required_count = (
            db.query(func.count(ReorderRecommendation.id))
            .filter(ReorderRecommendation.status == "PENDING")
            .scalar()
        ) or 0

        # 4. CUSTOMERS & CREDIT METRICS
        new_customers_count = (
            db.query(func.count(Customer.id))
            .filter(
                Customer.created_at >= start_dt,
                Customer.created_at <= end_dt
            )
            .scalar()
        ) or 0

        # Outstanding customer balance total
        outstanding_customer_balance = (
            db.query(func.coalesce(func.sum(Customer.outstanding_balance), 0))
            .scalar()
        ) or Decimal("0.0")
        outstanding_customer_balance = Decimal(str(outstanding_customer_balance))

        # Customer payments received today
        # Check invoices/payments paid on this date
        from backend.app.models.invoice import Payment
        customer_payments_received = (
            db.query(func.coalesce(func.sum(Payment.amount), 0))
            .filter(
                Payment.verification_status.in_(["VERIFIED", "PENDING"]),
                Payment.created_at >= start_dt,
                Payment.created_at <= end_dt
            )
            .scalar()
        ) or Decimal("0.0")
        customer_payments_received = Decimal(str(customer_payments_received))

        # 5. PURCHASES & SUPPLIER METRICS
        daily_pos = (
            db.query(PurchaseOrder)
            .filter(
                PurchaseOrder.status != "CANCELLED",
                PurchaseOrder.order_date == target_date
            )
            .all()
        )
        total_purchases = sum(Decimal(str(po.total_amount)) for po in daily_pos)
        supplier_payments_made = sum(Decimal(str(po.amount_paid)) for po in daily_pos)

        outstanding_supplier_balance = (
            db.query(func.coalesce(func.sum(PurchaseOrder.balance_due), 0))
            .filter(PurchaseOrder.status.in_(["ORDERED", "PARTIALLY_RECEIVED", "RECEIVED"]))
            .scalar()
        ) or Decimal("0.0")
        outstanding_supplier_balance = Decimal(str(outstanding_supplier_balance))

        # 6. Save or update record in daily_business_summaries
        summary = (
            db.query(DailyBusinessSummary)
            .filter(DailyBusinessSummary.summary_date == target_date)
            .first()
        )
        if not summary:
            summary = DailyBusinessSummary(summary_date=target_date)
            db.add(summary)

        summary.total_sales = total_sales
        summary.transactions_count = transactions_count
        summary.cash_sales = cash_sales
        summary.card_sales = card_sales
        summary.credit_sales = credit_sales
        summary.discounts_total = discounts_total
        summary.returns_total = returns_total

        summary.cogs = cogs
        summary.gross_profit = gross_profit
        summary.operating_expenses = operating_expenses
        summary.net_profit = net_profit

        summary.low_stock_products_count = low_stock_count
        summary.out_of_stock_products_count = out_of_stock_count
        summary.reorder_required_count = reorder_required_count

        summary.new_customers_count = new_customers_count
        summary.customer_payments_received = customer_payments_received
        summary.outstanding_customer_balance = outstanding_customer_balance

        summary.total_purchases = total_purchases
        summary.supplier_payments_made = supplier_payments_made
        summary.outstanding_supplier_balance = outstanding_supplier_balance

        summary.generated_at = datetime.datetime.utcnow()
        if user_id:
            summary.generated_by_user_id = user_id
        summary.notes = f"Daily business summary reconciled at {datetime.datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')}."

        db.commit()
        db.refresh(summary)
        return summary
