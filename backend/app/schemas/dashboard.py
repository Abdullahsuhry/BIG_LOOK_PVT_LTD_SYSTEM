from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel


class SalesChartPoint(BaseModel):
    date: str
    sales: Decimal
    orders_count: int


class CategorySalesPoint(BaseModel):
    category: str
    revenue: Decimal
    units_sold: int


class TopSellingProduct(BaseModel):
    product_id: int
    product_name: str
    sku: str
    units_sold: int
    revenue: Decimal


class LowStockItem(BaseModel):
    item_type: str  # "PRODUCT" or "RAW_MATERIAL"
    id: int
    name: str
    sku: str
    current_stock: Decimal
    threshold: Decimal
    unit: str


class DashboardMetricsOut(BaseModel):
    total_revenue: Decimal
    today_sales: Decimal
    monthly_sales: Decimal
    total_orders: int
    pending_orders: int
    completed_orders: int
    total_customers: int
    active_dealers: int
    available_finished_stock: int
    raw_material_stock_count: int
    outstanding_payments: Decimal
    sales_trend_30_days: List[SalesChartPoint] = []
    category_distribution: List[CategorySalesPoint] = []
    top_selling_products: List[TopSellingProduct] = []
    low_stock_alerts: List[LowStockItem] = []

