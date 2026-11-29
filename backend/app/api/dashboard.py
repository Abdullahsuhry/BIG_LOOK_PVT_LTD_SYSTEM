from datetime import date, timedelta
from decimal import Decimal
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.api.deps import get_db, require_permission
from backend.app.models.customer import Customer
from backend.app.models.expense import Expense
from backend.app.models.forecast import StockForecast
from backend.app.models.invoice import Invoice
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product, ProductCategory
from backend.app.models.raw_material import RawMaterial
from backend.app.models.warehouse import InventoryItem
from backend.app.schemas.dashboard import (
    CategorySalesPoint,
    DashboardMetricsOut,
    LowStockItem,
    SalesChartPoint,
    TopSellingProduct,
)

router = APIRouter()


@router.get("/metrics", response_model=DashboardMetricsOut)
def get_dashboard_metrics(
    db: Session = Depends(get_db),
    user=Depends(require_permission("dashboard:view"))
):
    """
    Computes real-time executive dashboard KPIs from live database tables.
    Never hardcoded.
    """
    today = date.today()
    month_start = today.replace(day=1)

    # Total Revenue & Order counts
    total_rev_row = (
        db.query(func.coalesce(func.sum(Order.total_amount), 0))
        .filter(Order.order_status != "CANCELLED")
        .first()
    )
    total_revenue = Decimal(str(total_rev_row[0]))

    today_rev_row = (
        db.query(func.coalesce(func.sum(Order.total_amount), 0))
        .filter(func.date(Order.created_at) == today, Order.order_status != "CANCELLED")
        .first()
    )
    today_sales = Decimal(str(today_rev_row[0]))

    month_rev_row = (
        db.query(func.coalesce(func.sum(Order.total_amount), 0))
        .filter(func.date(Order.created_at) >= month_start, Order.order_status != "CANCELLED")
        .first()
    )
    monthly_sales = Decimal(str(month_rev_row[0]))

    total_orders = db.query(Order).count()
    pending_orders = db.query(Order).filter(Order.order_status.in_(["PENDING", "CONFIRMED", "PROCESSING"])).count()
    completed_orders = db.query(Order).filter(Order.order_status == "DELIVERED").count()

    total_customers = db.query(Customer).count()
    active_dealers = db.query(Customer).filter(Customer.customer_type == "DEALER", Customer.is_dealer_approved == True).count()

    # Finished stock available sum
    stock_row = db.query(func.coalesce(func.sum(InventoryItem.quantity_available), 0)).first()
    available_finished_stock = int(stock_row[0])

    # Raw material count
    raw_material_stock_count = db.query(RawMaterial).count()

    # Outstanding payments
    outstanding_row = (
        db.query(func.coalesce(func.sum(Invoice.balance_due), 0))
        .filter(Invoice.status.in_(["UNPAID", "PARTIALLY_PAID"]))
        .first()
    )
    outstanding_payments = Decimal(str(outstanding_row[0]))

    # 30-Day Sales Trend Chart Points
    thirty_days_ago = today - timedelta(days=29)
    sales_by_day = (
        db.query(
            func.date(Order.created_at).label("order_date"),
            func.coalesce(func.sum(Order.total_amount), 0).label("daily_sales"),
            func.count(Order.id).label("daily_orders")
        )
        .filter(func.date(Order.created_at) >= thirty_days_ago, Order.order_status != "CANCELLED")
        .group_by(func.date(Order.created_at))
        .all()
    )
    sales_trend_dict = {str(row[0]): (Decimal(str(row[1])), int(row[2])) for row in sales_by_day}

    sales_trend_30_days = []
    for i in range(30):
        d_str = (thirty_days_ago + timedelta(days=i)).isoformat()
        daily_val, daily_count = sales_trend_dict.get(d_str, (Decimal("0.0"), 0))
        sales_trend_30_days.append(
            SalesChartPoint(date=d_str, sales=daily_val, orders_count=daily_count)
        )

    # Category Revenue Distribution
    cat_distribution = (
        db.query(
            func.coalesce(ProductCategory.name, "General").label("cat_name"),
            func.coalesce(func.sum(OrderItem.total_price), 0).label("cat_rev"),
            func.coalesce(func.sum(OrderItem.quantity), 0).label("cat_units")
        )
        .join(Product, Product.id == OrderItem.product_id)
        .outerjoin(ProductCategory, ProductCategory.id == Product.category_id)
        .join(Order, Order.id == OrderItem.order_id)
        .filter(Order.order_status != "CANCELLED")
        .group_by(ProductCategory.name)
        .all()
    )
    category_points = [
        CategorySalesPoint(category=r[0], revenue=Decimal(str(r[1])), units_sold=int(r[2]))
        for r in cat_distribution
    ]

    # Top-selling products
    top_prods_query = (
        db.query(
            OrderItem.product_id,
            OrderItem.product_name,
            OrderItem.sku,
            func.sum(OrderItem.quantity).label("units_sold"),
            func.sum(OrderItem.total_price).label("revenue")
        )
        .join(Order, Order.id == OrderItem.order_id)
        .filter(Order.order_status != "CANCELLED")
        .group_by(OrderItem.product_id, OrderItem.product_name, OrderItem.sku)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(5)
        .all()
    )
    top_selling_products = [
        TopSellingProduct(
            product_id=r[0],
            product_name=r[1],
            sku=r[2],
            units_sold=int(r[3]),
            revenue=Decimal(str(r[4]))
        )
        for r in top_prods_query
    ]

    # Low-stock alerts
    low_stock_alerts = []
    # Raw materials
    low_raws = db.query(RawMaterial).filter(RawMaterial.current_stock <= RawMaterial.min_stock_level).all()
    for rm in low_raws:
        low_stock_alerts.append(LowStockItem(
            item_type="RAW_MATERIAL",
            id=rm.id,
            name=rm.name,
            sku=rm.sku,
            current_stock=rm.current_stock,
            threshold=rm.min_stock_level,
            unit=rm.uom
        ))
    # Finished products
    prods = db.query(Product).filter(Product.is_active == True).all()
    for p in prods:
        avail = sum(inv.quantity_available for inv in p.inventory_records)
        if avail <= p.min_stock_alert:
            low_stock_alerts.append(LowStockItem(
                item_type="PRODUCT",
                id=p.id,
                name=p.name,
                sku=p.sku,
                current_stock=Decimal(avail),
                threshold=Decimal(p.min_stock_alert),
                unit="units"
            ))

    # Today COGS and Profit
    today_order_items = (
        db.query(OrderItem)
        .join(Order, Order.id == OrderItem.order_id)
        .filter(func.date(Order.created_at) == today, Order.order_status != "CANCELLED")
        .all()
    )
    today_cogs = sum(
        Decimal(str(item.quantity)) * Decimal(str(item.unit_cost if item.unit_cost is not None else item.product.cost_price or 0))
        for item in today_order_items
    )
    today_gross_profit = max(Decimal("0.0"), today_sales - today_cogs)

    today_expenses = (
        db.query(func.coalesce(func.sum(Expense.amount), 0))
        .filter(Expense.expense_date == today)
        .scalar()
    ) or Decimal("0.0")
    today_net_profit = today_gross_profit - Decimal(str(today_expenses))

    # Total finished stock value & out of stock products count
    all_active_prods = db.query(Product).filter(Product.is_active == True).all()
    total_stock_value = Decimal("0.0")
    out_of_stock_count = 0
    for p in all_active_prods:
        stock = sum(inv.quantity_available for inv in p.inventory_records)
        if stock == 0:
            out_of_stock_count += 1
        total_stock_value += Decimal(str(stock)) * Decimal(str(p.cost_price or 0))

    critical_risk_predictions_count = (
        db.query(func.count(StockForecast.id))
        .filter(StockForecast.risk_level == "CRITICAL")
        .scalar()
    ) or 0

    return DashboardMetricsOut(
        total_revenue=total_revenue,
        today_sales=today_sales,
        monthly_sales=monthly_sales,
        today_gross_profit=today_gross_profit,
        today_net_profit=today_net_profit,
        total_orders=total_orders,
        pending_orders=pending_orders,
        completed_orders=completed_orders,
        total_customers=total_customers,
        active_dealers=active_dealers,
        available_finished_stock=available_finished_stock,
        out_of_stock_count=out_of_stock_count,
        total_stock_value=total_stock_value,
        critical_risk_predictions_count=critical_risk_predictions_count,
        raw_material_stock_count=raw_material_stock_count,
        outstanding_payments=outstanding_payments,
        sales_trend_30_days=sales_trend_30_days,
        category_distribution=category_points,
        top_selling_products=top_selling_products,
        low_stock_alerts=low_stock_alerts
    )

