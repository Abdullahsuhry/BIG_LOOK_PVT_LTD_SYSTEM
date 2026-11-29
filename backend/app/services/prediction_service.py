import datetime
import logging
from decimal import Decimal
from typing import Dict, List, Optional
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from backend.app.models.forecast import ReorderRecommendation, StockForecast
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.purchases import PurchaseOrder, PurchaseOrderItem
from backend.app.models.returns import OrderReturn, ReturnItem
from backend.app.models.warehouse import InventoryItem

logger = logging.getLogger("big_look.prediction")


class StockPredictionService:
    @staticmethod
    def calculate_forecast_for_product(db: Session, product: Product, now: Optional[datetime.date] = None) -> StockForecast:
        """
        Calculates sales velocity, predicted stockout date, and reorder recommendations
        for a single product based on actual historical sales.
        """
        if now is None:
            now = datetime.date.today()

        today_dt = datetime.datetime.combine(now, datetime.time.max)
        date_7d = datetime.datetime.combine(now - datetime.timedelta(days=7), datetime.time.min)
        date_30d = datetime.datetime.combine(now - datetime.timedelta(days=30), datetime.time.min)
        date_90d = datetime.datetime.combine(now - datetime.timedelta(days=90), datetime.time.min)

        # 1. Available current stock across all warehouses
        current_stock = sum(inv.quantity_available for inv in product.inventory_records)

        # 2. Historical sales calculation (exclude CANCELLED orders)
        def get_units_sold(start_dt: datetime.datetime) -> int:
            result = (
                db.query(func.coalesce(func.sum(OrderItem.quantity), 0))
                .join(Order, Order.id == OrderItem.order_id)
                .filter(
                    OrderItem.product_id == product.id,
                    Order.order_status != "CANCELLED",
                    Order.created_at >= start_dt,
                    Order.created_at <= today_dt
                )
                .scalar()
            )
            # Subtract returned items in this window
            returned = (
                db.query(func.coalesce(func.sum(ReturnItem.quantity), 0))
                .join(OrderReturn, OrderReturn.id == ReturnItem.return_id)
                .filter(
                    ReturnItem.product_id == product.id,
                    OrderReturn.status.in_(["APPROVED", "COMPLETED"]),
                    OrderReturn.return_date >= start_dt.date(),
                    OrderReturn.return_date <= now
                )
                .scalar()
            )
            return max(0, int(result) - int(returned))

        sales_7d = get_units_sold(date_7d)
        sales_30d = get_units_sold(date_30d)
        sales_90d = get_units_sold(date_90d)

        # 3. Check for sales activity frequency to determine data sufficiency
        distinct_sales_days = (
            db.query(func.count(func.distinct(func.date(Order.created_at))))
            .join(OrderItem, OrderItem.order_id == Order.id)
            .filter(
                OrderItem.product_id == product.id,
                Order.order_status != "CANCELLED",
                Order.created_at >= date_90d,
                Order.created_at <= today_dt
            )
            .scalar()
        ) or 0

        # Check total lifetime sales count
        total_lifetime_orders = (
            db.query(func.count(OrderItem.id))
            .join(Order, Order.id == OrderItem.order_id)
            .filter(
                OrderItem.product_id == product.id,
                Order.order_status != "CANCELLED"
            )
            .scalar()
        ) or 0

        has_sufficient_data = bool(distinct_sales_days >= 3 or total_lifetime_orders >= 5)

        # 4. Average daily sales (weighted: 50% 30-day velocity, 30% 7-day velocity, 20% 90-day velocity)
        avg_7d = Decimal(str(sales_7d)) / Decimal("7.0")
        avg_30d = Decimal(str(sales_30d)) / Decimal("30.0")
        avg_90d = Decimal(str(sales_90d)) / Decimal("90.0")

        if sales_30d > 0:
            avg_daily_sales = round((avg_30d * Decimal("0.5")) + (avg_7d * Decimal("0.3")) + (avg_90d * Decimal("0.2")), 4)
        elif sales_90d > 0:
            avg_daily_sales = round(avg_90d, 4)
        else:
            avg_daily_sales = Decimal("0.0")

        # 5. Trend percentage (compare 7d daily rate vs 30d daily rate)
        if avg_30d > Decimal("0.001"):
            trend_percent = round(((avg_7d - avg_30d) / avg_30d) * Decimal("100.0"), 2)
        else:
            trend_percent = Decimal("0.0")

        # 6. Estimated days remaining and predicted stockout date
        estimated_days_remaining = None
        predicted_stockout_date = None

        if avg_daily_sales > Decimal("0.0001"):
            days_float = float(Decimal(str(current_stock)) / avg_daily_sales)
            estimated_days_remaining = max(0, int(days_float))
            predicted_stockout_date = now + datetime.timedelta(days=estimated_days_remaining)
        elif current_stock == 0:
            estimated_days_remaining = 0
            predicted_stockout_date = now

        # 7. Incoming stock from open purchase orders
        incoming_po_stock = (
            db.query(func.coalesce(func.sum(PurchaseOrderItem.quantity_ordered - PurchaseOrderItem.quantity_received), 0))
            .join(PurchaseOrder, PurchaseOrder.id == PurchaseOrderItem.purchase_order_id)
            .filter(
                PurchaseOrderItem.product_id == product.id,
                PurchaseOrder.status.in_(["ORDERED", "PARTIALLY_RECEIVED"])
            )
            .scalar()
        ) or 0
        incoming_po_stock = max(0, int(incoming_po_stock))

        # 8. Reorder recommendation calculation
        lead_time_days = 14  # standard vendor lead time
        min_stock_level = product.min_stock_alert if (product.min_stock_alert and product.min_stock_alert > 0) else 20

        if not has_sufficient_data:
            # When historical sales data is insufficient
            if current_stock < min_stock_level:
                recommended_reorder_qty = max(0, (min_stock_level * 2) - current_stock - incoming_po_stock)
            else:
                recommended_reorder_qty = 0
            calculation_notes = (
                f"Insufficient sales history ({distinct_sales_days} sales days in 90d window). "
                f"Threshold rule applied using minimum safety stock ({min_stock_level} units). "
                f"Incoming PO stock: {incoming_po_stock}."
            )
        else:
            # Advanced formula based on actual velocity
            target_stock = int(avg_daily_sales * Decimal(str(lead_time_days * 2))) + min_stock_level
            recommended_reorder_qty = max(0, target_stock - current_stock - incoming_po_stock)
            calculation_notes = (
                f"Calculated from {distinct_sales_days} distinct sales days. "
                f"Avg daily sales: {float(avg_daily_sales):.2f} units/day. "
                f"Target buffer: {target_stock} units. Incoming PO stock: {incoming_po_stock}."
            )

        # 9. Risk Level
        if current_stock == 0:
            risk_level = "CRITICAL"
        elif estimated_days_remaining is not None and estimated_days_remaining <= 7:
            risk_level = "CRITICAL"
        elif estimated_days_remaining is not None and estimated_days_remaining <= 14:
            risk_level = "HIGH"
        elif estimated_days_remaining is not None and estimated_days_remaining <= 30:
            risk_level = "MEDIUM"
        elif current_stock < min_stock_level:
            risk_level = "HIGH"
        else:
            risk_level = "NORMAL"

        # 10. Update or insert StockForecast record
        forecast = db.query(StockForecast).filter(StockForecast.product_id == product.id).first()
        if not forecast:
            forecast = StockForecast(product_id=product.id)
            db.add(forecast)

        forecast.current_stock = current_stock
        forecast.avg_daily_sales = avg_daily_sales
        forecast.sales_7d = sales_7d
        forecast.sales_30d = sales_30d
        forecast.sales_90d = sales_90d
        forecast.trend_percent = trend_percent
        forecast.estimated_days_remaining = estimated_days_remaining
        forecast.predicted_stockout_date = predicted_stockout_date
        forecast.min_stock_level = min_stock_level
        forecast.incoming_po_stock = incoming_po_stock
        forecast.recommended_reorder_qty = recommended_reorder_qty
        forecast.risk_level = risk_level
        forecast.calculation_notes = calculation_notes
        forecast.last_calculated_at = datetime.datetime.utcnow()

        db.flush()

        # 11. Sync ReorderRecommendation if quantity > 0 and no open recommendation exists
        if recommended_reorder_qty > 0:
            existing_reorder = (
                db.query(ReorderRecommendation)
                .filter(
                    ReorderRecommendation.product_id == product.id,
                    ReorderRecommendation.status.in_(["PENDING", "APPROVED"])
                )
                .first()
            )
            if not existing_reorder:
                estimated_cost = Decimal(str(recommended_reorder_qty)) * Decimal(str(product.cost_price or 0))
                new_reorder = ReorderRecommendation(
                    product_id=product.id,
                    recommended_qty=recommended_reorder_qty,
                    approved_qty=recommended_reorder_qty,
                    estimated_cost=estimated_cost,
                    status="PENDING"
                )
                db.add(new_reorder)
                db.flush()

        return forecast

    @classmethod
    def calculate_all_forecasts(cls, db: Session) -> int:
        """Runs predictions across all active catalog products."""
        active_products = db.query(Product).filter(Product.is_active == True).all()
        count = 0
        for p in active_products:
            cls.calculate_forecast_for_product(db, p)
            count += 1
        db.commit()
        return count
