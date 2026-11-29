import datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, func
from sqlalchemy.orm import Session

from backend.app.api.deps import get_db
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product, ProductCategory
from backend.app.models.returns import OrderReturn, ReturnItem
from backend.app.models.warehouse import InventoryItem

router = APIRouter()


def parse_date_range(
    period: str,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
):
    today = datetime.date.today()
    if period == "today":
        start_d = today
        end_d = today
    elif period == "7d":
        start_d = today - datetime.timedelta(days=7)
        end_d = today
    elif period == "30d":
        start_d = today - datetime.timedelta(days=30)
        end_d = today
    elif period == "90d":
        start_d = today - datetime.timedelta(days=90)
        end_d = today
    elif period == "custom" and start_date and end_date:
        start_d = datetime.date.fromisoformat(start_date)
        end_d = datetime.date.fromisoformat(end_date)
    else:
        # Default 30 days
        start_d = today - datetime.timedelta(days=30)
        end_d = today

    start_dt = datetime.datetime.combine(start_d, datetime.time.min)
    end_dt = datetime.datetime.combine(end_d, datetime.time.max)
    return start_dt, end_dt, start_d, end_d


@router.get("/overview")
def get_analytics_overview(
    period: str = "30d",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    category_id: Optional[int] = None,
    product_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    """
    Returns executive sales analytics KPIs (Units Sold, Revenue, COGS, Gross Profit, Margin).
    Strictly uses historical unit costs on OrderItems and excludes cancelled transactions.
    """
    start_dt, end_dt, start_d, end_d = parse_date_range(period, start_date, end_date)

    base_query = (
        db.query(OrderItem)
        .join(Order, Order.id == OrderItem.order_id)
        .join(Product, Product.id == OrderItem.product_id)
        .filter(
            Order.order_status != "CANCELLED",
            Order.created_at >= start_dt,
            Order.created_at <= end_dt
        )
    )

    if category_id:
        base_query = base_query.filter(Product.category_id == category_id)
    if product_id:
        base_query = base_query.filter(Product.id == product_id)

    order_items = base_query.all()

    total_units_sold = sum(item.quantity for item in order_items)
    total_revenue = sum(Decimal(str(item.total_price)) for item in order_items)
    
    # Calculate COGS using historical unit_cost captured at sale time
    total_cogs = sum(
        Decimal(str(item.quantity)) * Decimal(str(item.unit_cost if item.unit_cost is not None else item.product.cost_price or 0))
        for item in order_items
    )

    # Subtract returns in this date window
    ret_query = (
        db.query(ReturnItem)
        .join(OrderReturn, OrderReturn.id == ReturnItem.return_id)
        .filter(
            OrderReturn.status.in_(["APPROVED", "COMPLETED"]),
            OrderReturn.return_date >= start_d,
            OrderReturn.return_date <= end_d
        )
    )
    if product_id:
        ret_query = ret_query.filter(ReturnItem.product_id == product_id)

    returns = ret_query.all()
    returned_units = sum(r.quantity for r in returns)
    returned_value = sum(Decimal(str(r.quantity)) * Decimal(str(r.unit_price)) for r in returns)
    returned_cost = sum(Decimal(str(r.quantity)) * Decimal(str(r.unit_cost or 0)) for r in returns)

    net_units = max(0, total_units_sold - returned_units)
    net_revenue = max(Decimal("0.0"), total_revenue - returned_value)
    net_cogs = max(Decimal("0.0"), total_cogs - returned_cost)
    gross_profit = net_revenue - net_cogs
    gross_margin_percent = round((gross_profit / net_revenue * Decimal("100.0")), 2) if net_revenue > 0 else Decimal("0.0")

    # Distinct transaction count
    distinct_orders = (
        db.query(func.count(func.distinct(Order.id)))
        .join(OrderItem, OrderItem.order_id == Order.id)
        .filter(
            Order.order_status != "CANCELLED",
            Order.created_at >= start_dt,
            Order.created_at <= end_dt
        )
        .scalar()
    ) or 0

    return {
        "period": period,
        "date_range": {"start": start_d.isoformat(), "end": end_d.isoformat()},
        "metrics": {
            "total_units_sold": int(net_units),
            "gross_revenue": float(total_revenue),
            "refunds_returns": float(returned_value),
            "net_revenue": float(net_revenue),
            "cost_of_goods_sold": float(net_cogs),
            "gross_profit": float(gross_profit),
            "gross_margin_percent": float(gross_margin_percent),
            "transaction_count": distinct_orders,
            "average_order_value": float(round(net_revenue / Decimal(str(distinct_orders)), 2)) if distinct_orders > 0 else 0.0
        }
    }


@router.get("/products-ranking")
def get_products_ranking(
    period: str = "30d",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    category_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    """
    Returns ranking of products:
    - Top 10 Best-Selling (by volume & revenue)
    - Most Profitable Products (by gross profit)
    - Lowest-Selling / Slow-Moving Products
    """
    start_dt, end_dt, start_d, end_d = parse_date_range(period, start_date, end_date)

    # 1. Total sales for calculating percentage contribution
    grand_total_revenue = (
        db.query(func.coalesce(func.sum(OrderItem.total_price), 0))
        .join(Order, Order.id == OrderItem.order_id)
        .filter(
            Order.order_status != "CANCELLED",
            Order.created_at >= start_dt,
            Order.created_at <= end_dt
        )
        .scalar()
    ) or Decimal("1.0")
    if grand_total_revenue == Decimal("0"):
        grand_total_revenue = Decimal("1.0")

    # 2. Per-product breakdown
    query = (
        db.query(
            Product.id,
            Product.name,
            Product.sku,
            ProductCategory.name.label("category_name"),
            Product.cost_price,
            Product.retail_price,
            func.coalesce(func.sum(OrderItem.quantity), 0).label("units_sold"),
            func.coalesce(func.sum(OrderItem.total_price), 0).label("revenue"),
            func.coalesce(func.sum(OrderItem.quantity * func.coalesce(OrderItem.unit_cost, Product.cost_price)), 0).label("cogs")
        )
        .join(ProductCategory, ProductCategory.id == Product.category_id, isouter=True)
        .join(OrderItem, OrderItem.product_id == Product.id, isouter=True)
        .join(
            Order,
            (Order.id == OrderItem.order_id) & (Order.order_status != "CANCELLED") & (Order.created_at >= start_dt) & (Order.created_at <= end_dt),
            isouter=True
        )
        .filter(Product.is_active == True)
    )

    if category_id:
        query = query.filter(Product.category_id == category_id)

    query = query.group_by(Product.id)
    records = query.all()

    product_stats = []
    for r in records:
        rev = Decimal(str(r.revenue or 0))
        cogs = Decimal(str(r.cogs or 0))
        gross_profit = rev - cogs
        margin = round((gross_profit / rev * Decimal("100")), 2) if rev > 0 else Decimal("0")
        contribution = round((rev / Decimal(str(grand_total_revenue)) * Decimal("100")), 2)

        # Get available stock
        stock = sum(inv.quantity_available for inv in db.query(InventoryItem).filter(InventoryItem.product_id == r.id).all())

        product_stats.append({
            "product_id": r.id,
            "product_name": r.name,
            "sku": r.sku,
            "category": r.category_name or "General",
            "current_stock": stock,
            "units_sold": int(r.units_sold or 0),
            "revenue": float(rev),
            "cogs": float(cogs),
            "gross_profit": float(gross_profit),
            "gross_margin_percent": float(margin),
            "sales_contribution_percent": float(contribution)
        })

    # Sort rankings
    top_selling = sorted(product_stats, key=lambda x: (x["units_sold"], x["revenue"]), reverse=True)[:10]
    most_profitable = sorted(product_stats, key=lambda x: x["gross_profit"], reverse=True)[:10]
    lowest_selling = sorted(product_stats, key=lambda x: (x["units_sold"], x["revenue"]))[:10]

    return {
        "top_selling": top_selling,
        "most_profitable": most_profitable,
        "lowest_selling": lowest_selling,
        "all_products": sorted(product_stats, key=lambda x: x["revenue"], reverse=True)
    }


@router.get("/category-performance")
def get_category_performance(
    period: str = "30d",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """
    Returns sales, revenue, profit, and percentage share grouped by category.
    """
    start_dt, end_dt, start_d, end_d = parse_date_range(period, start_date, end_date)

    query = (
        db.query(
            ProductCategory.id,
            ProductCategory.name,
            func.coalesce(func.sum(OrderItem.quantity), 0).label("units_sold"),
            func.coalesce(func.sum(OrderItem.total_price), 0).label("revenue"),
            func.coalesce(func.sum(OrderItem.quantity * func.coalesce(OrderItem.unit_cost, Product.cost_price)), 0).label("cogs")
        )
        .join(Product, Product.category_id == ProductCategory.id)
        .join(OrderItem, OrderItem.product_id == Product.id)
        .join(
            Order,
            (Order.id == OrderItem.order_id) & (Order.order_status != "CANCELLED") & (Order.created_at >= start_dt) & (Order.created_at <= end_dt)
        )
        .group_by(ProductCategory.id)
        .all()
    )

    total_revenue = sum(Decimal(str(r.revenue or 0)) for r in query) or Decimal("1.0")

    results = []
    for r in query:
        rev = Decimal(str(r.revenue or 0))
        cogs = Decimal(str(r.cogs or 0))
        profit = rev - cogs
        share = round((rev / total_revenue * Decimal("100")), 2)
        results.append({
            "category_id": r.id,
            "category_name": r.name,
            "units_sold": int(r.units_sold or 0),
            "revenue": float(rev),
            "cogs": float(cogs),
            "gross_profit": float(profit),
            "percentage_share": float(share)
        })

    results.sort(key=lambda x: x["revenue"], reverse=True)
    return results


@router.get("/trends")
def get_sales_trends(
    period: str = "30d",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """
    Returns daily time-series of units sold, revenue, COGS, and profit for interactive charts.
    """
    start_dt, end_dt, start_d, end_d = parse_date_range(period, start_date, end_date)

    items = (
        db.query(
            func.date(Order.created_at).label("sale_date"),
            func.coalesce(func.sum(OrderItem.quantity), 0).label("units"),
            func.coalesce(func.sum(OrderItem.total_price), 0).label("revenue"),
            func.coalesce(func.sum(OrderItem.quantity * func.coalesce(OrderItem.unit_cost, Product.cost_price)), 0).label("cogs")
        )
        .join(OrderItem, OrderItem.order_id == Order.id)
        .join(Product, Product.id == OrderItem.product_id)
        .filter(
            Order.order_status != "CANCELLED",
            Order.created_at >= start_dt,
            Order.created_at <= end_dt
        )
        .group_by(func.date(Order.created_at))
        .order_by(func.date(Order.created_at).asc())
        .all()
    )

    # Build continuous date mapping
    date_map = {}
    curr = start_d
    while curr <= end_d:
        date_map[curr.isoformat()] = {
            "date": curr.isoformat(),
            "units": 0,
            "revenue": 0.0,
            "cogs": 0.0,
            "gross_profit": 0.0
        }
        curr += datetime.timedelta(days=1)

    for item in items:
        d_str = str(item.sale_date)
        if d_str in date_map:
            rev = float(item.revenue or 0)
            cogs = float(item.cogs or 0)
            date_map[d_str] = {
                "date": d_str,
                "units": int(item.units or 0),
                "revenue": rev,
                "cogs": cogs,
                "gross_profit": round(rev - cogs, 2)
            }

    return list(date_map.values())
