import datetime
from decimal import Decimal
import pytest
from fastapi import HTTPException
from sqlalchemy import func

from backend.app.api.analytics import (
    get_analytics_overview,
    get_category_performance,
    get_products_ranking,
    get_sales_trends
)
from backend.app.api.daily_summary import export_summary_csv, get_latest_daily_summary, get_summary_range
from backend.app.api.products import assign_product_barcode, get_barcode_labels, get_product_by_barcode
from backend.app.api.stock_prediction import (
    approve_reorder_recommendation,
    convert_recommendation_to_po,
    get_stock_forecasts,
    recalculate_forecasts,
    reject_reorder_recommendation
)
from backend.app.core.security import get_password_hash
from backend.app.models.customer import Address, Customer
from backend.app.models.daily_summary import DailyBusinessSummary
from backend.app.models.expense import Expense
from backend.app.models.forecast import ReorderRecommendation, StockForecast
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product, ProductCategory
from backend.app.models.purchases import PurchaseOrder, PurchaseOrderItem
from backend.app.models.returns import OrderReturn, ReturnItem
from backend.app.models.user import Role, User
from backend.app.models.warehouse import InventoryItem, Warehouse
from backend.app.services.daily_summary_service import DailySummaryService
from backend.app.services.prediction_service import StockPredictionService


@pytest.fixture
def admin_user(db):
    """Provides an admin user object for testing."""
    admin = db.query(User).filter(User.email == "admin@hrfashion.lk").first()
    if not admin:
        admin = User(
            email="admin@hrfashion.lk",
            full_name="Chief Executive Administrator",
            hashed_password=get_password_hash("AdminPass123!"),
            is_active=True,
            is_superuser=True
        )
        db.add(admin)
        db.commit()
    return admin


@pytest.fixture
def sample_setup(db):
    """Sets up standard category, warehouse, products, and customer for tests."""
    wh = db.query(Warehouse).first()
    if not wh:
        wh = Warehouse(name="Central Warehouse", code="WH-TEST-01", location="Colombo", is_active=1)
        db.add(wh)
        db.commit()

    cat = db.query(ProductCategory).filter(ProductCategory.slug == "stationery").first()
    if not cat:
        cat = ProductCategory(name="Stationery", slug="stationery", description="Stationery goods")
        db.add(cat)
        db.commit()

    # Product 1: Stationery item with stock
    prod1 = db.query(Product).filter(Product.sku == "STAT-CR-001").first()
    if not prod1:
        prod1 = Product(
            name="CR Exercise Book 120 Pages",
            sku="STAT-CR-001",
            barcode="4791234567001",
            category_id=cat.id,
            cost_price=Decimal("150.00"),
            retail_price=Decimal("250.00"),
            wholesale_price=Decimal("200.00"),
            min_stock_alert=20,
            is_active=True
        )
        db.add(prod1)
        db.commit()
        inv1 = InventoryItem(warehouse_id=wh.id, product_id=prod1.id, quantity_on_hand=50, quantity_available=50)
        db.add(inv1)
        db.commit()

    # Product 2: Zero stock product
    prod2 = db.query(Product).filter(Product.sku == "STAT-PEN-002").first()
    if not prod2:
        prod2 = Product(
            name="Blue Ballpoint Pen 0.7mm",
            sku="STAT-PEN-002",
            barcode="4791234567002",
            category_id=cat.id,
            cost_price=Decimal("30.00"),
            retail_price=Decimal("60.00"),
            wholesale_price=Decimal("45.00"),
            min_stock_alert=50,
            is_active=True
        )
        db.add(prod2)
        db.commit()
        inv2 = InventoryItem(warehouse_id=wh.id, product_id=prod2.id, quantity_on_hand=0, quantity_available=0)
        db.add(inv2)
        db.commit()

    # Customer
    cust = db.query(Customer).first()
    if not cust:
        user = User(email="customer.test@hrfashion.lk", full_name="Retail Buyer", hashed_password="pw", is_active=True)
        db.add(user)
        db.commit()
        cust = Customer(user_id=user.id, customer_type="RETAIL", credit_limit=50000.0, outstanding_balance=0.0)
        db.add(cust)
        db.commit()
        addr = Address(
            customer_id=cust.id,
            label="Home",
            recipient_name="Retail Buyer",
            phone="+94771234567",
            street_address="123 Galle Rd",
            city="Colombo",
            district="Colombo",
            postal_code="00300"
        )
        db.add(addr)
        db.commit()

    return {"warehouse": wh, "category": cat, "product1": prod1, "product2": prod2, "customer": cust}


# =====================================================================
# PART 8.A — SMART STOCK PREDICTION TESTS
# =====================================================================

def test_stock_prediction_with_sufficient_history(db, sample_setup):
    """Tests prediction velocity and days remaining when sufficient sales history exists."""
    p1 = sample_setup["product1"]
    wh = sample_setup["warehouse"]
    cust = sample_setup["customer"]
    today = datetime.date.today()

    # Seed 5 distinct sales over last 10 days (5 units each = 25 total)
    for day_offset in [1, 2, 4, 6, 8]:
        order_date = datetime.datetime.combine(today - datetime.timedelta(days=day_offset), datetime.time(12, 0))
        order = Order(
            order_number=f"TEST-ORD-HIST-{day_offset}",
            customer_id=cust.id,
            order_type="RETAIL",
            order_status="DELIVERED",
            payment_status="PAID",
            payment_method="CASH",
            subtotal=Decimal("1250.00"),
            total_amount=Decimal("1250.00"),
            shipping_address_id=cust.addresses[0].id,
            warehouse_id=wh.id,
            created_at=order_date
        )
        db.add(order)
        db.flush()
        item = OrderItem(
            order_id=order.id,
            product_id=p1.id,
            product_name=p1.name,
            sku=p1.sku,
            unit_price=Decimal("250.00"),
            unit_cost=Decimal("150.00"),
            quantity=5,
            total_price=Decimal("1250.00")
        )
        db.add(item)
    db.commit()

    # Run prediction calculation
    forecast = StockPredictionService.calculate_forecast_for_product(db, p1, now=today)
    db.commit()

    assert forecast.product_id == p1.id
    assert forecast.sales_30d >= 25
    assert forecast.avg_daily_sales > Decimal("0.0")
    assert forecast.estimated_days_remaining is not None
    assert forecast.estimated_days_remaining > 0
    assert forecast.predicted_stockout_date is not None
    assert "Calculated from" in forecast.calculation_notes


def test_stock_prediction_with_insufficient_history(db, sample_setup):
    """Tests that a product with fewer than 3 sales records displays 'Insufficient sales history'."""
    p2 = sample_setup["product2"]
    today = datetime.date.today()

    forecast = StockPredictionService.calculate_forecast_for_product(db, p2, now=today)
    db.commit()

    assert forecast.sales_30d == 0
    assert forecast.risk_level == "CRITICAL"  # Zero stock
    assert "Insufficient sales history" in forecast.calculation_notes


def test_stock_prediction_incoming_purchase_order(db, sample_setup):
    """Tests that incoming stock from purchase orders is factored into recommendations."""
    p1 = sample_setup["product1"]
    wh = sample_setup["warehouse"]

    # Create supplier purchase order with 100 units ordered, 0 received
    po = PurchaseOrder(
        po_number="PO-TEST-REORDER-01",
        supplier_id=1,
        warehouse_id=wh.id,
        order_date=datetime.date.today(),
        status="ORDERED",
        subtotal=Decimal("15000.00"),
        total_amount=Decimal("15000.00"),
        amount_paid=Decimal("0.0"),
        balance_due=Decimal("15000.00")
    )
    db.add(po)
    db.flush()
    po_item = PurchaseOrderItem(
        purchase_order_id=po.id,
        product_id=p1.id,
        quantity_ordered=100,
        quantity_received=0,
        unit_cost=Decimal("150.00"),
        total_cost=Decimal("15000.00")
    )
    db.add(po_item)
    db.commit()

    forecast = StockPredictionService.calculate_forecast_for_product(db, p1)
    db.commit()

    assert forecast.incoming_po_stock == 100


def test_reorder_recommendation_approval_workflow(db, admin_user, sample_setup):
    """Tests owner review, approval, and conversion of recommendation to Purchase Order."""
    p1 = sample_setup["product1"]

    # Create recommendation
    rec = ReorderRecommendation(
        product_id=p1.id,
        recommended_qty=80,
        approved_qty=None,
        estimated_cost=Decimal("12000.00"),
        status="PENDING"
    )
    db.add(rec)
    db.commit()

    # 1. Owner approves recommendation
    from backend.app.api.stock_prediction import ReorderApproveRequest
    approve_res = approve_reorder_recommendation(
        id=rec.id,
        payload=ReorderApproveRequest(approved_qty=100),
        db=db,
        user=admin_user
    )
    assert approve_res["status"] == "SUCCESS"
    assert approve_res["approved_qty"] == 100

    # 2. Owner converts approved recommendation to draft PO
    convert_res = convert_recommendation_to_po(id=rec.id, db=db, user=admin_user)
    assert convert_res["status"] == "SUCCESS"
    assert "PO-" in convert_res["po_number"]


# =====================================================================
# PART 8.B — PRODUCT SALES & PROFIT ANALYTICS TESTS
# =====================================================================

def test_analytics_gross_profit_and_cogs(db):
    """Verifies that gross profit equals Revenue minus COGS using historical unit cost."""
    overview = get_analytics_overview(period="30d", db=db)
    metrics = overview["metrics"]

    gross_profit = metrics["gross_profit"]
    net_revenue = metrics["net_revenue"]
    cogs = metrics["cost_of_goods_sold"]

    # Gross Profit must strictly equal net_revenue - cogs
    assert round(gross_profit, 2) == round(net_revenue - cogs, 2)
    assert "gross_margin_percent" in metrics


def test_analytics_product_rankings(db):
    """Tests ranking of best-selling, most profitable, and lowest-selling products."""
    rankings = get_products_ranking(period="30d", db=db)
    assert "top_selling" in rankings
    assert "most_profitable" in rankings
    assert "lowest_selling" in rankings


def test_analytics_category_performance_and_trends(db):
    """Tests sales and profit breakdown across product categories and daily trend series."""
    cats = get_category_performance(period="30d", db=db)
    assert isinstance(cats, list)

    trends = get_sales_trends(period="7d", db=db)
    assert len(trends) == 8  # 7 days + today inclusive
    assert "revenue" in trends[0]
    assert "gross_profit" in trends[0]


# =====================================================================
# PART 8.C — BARCODE SCANNING TESTS
# =====================================================================

def test_barcode_lookup_valid(db, sample_setup):
    """Tests looking up product by valid barcode."""
    barcode = sample_setup["product1"].barcode
    prod = get_product_by_barcode(barcode=barcode, db=db)
    assert prod.barcode == barcode
    assert prod.available_stock >= 0


def test_barcode_lookup_unknown(db):
    """Tests that scanning an unknown barcode throws 404 HTTPException."""
    with pytest.raises(HTTPException) as exc:
        get_product_by_barcode(barcode="9999999999999", db=db)
    assert exc.value.status_code == 404
    assert "not found" in exc.value.detail.lower()


def test_assign_product_barcode(db, sample_setup):
    """Tests custom barcode assignment to product."""
    prod_id = sample_setup["product1"].id
    new_code = "4798888777700"
    res = assign_product_barcode(id=prod_id, barcode=new_code, db=db)
    assert res["status"] == "SUCCESS"
    assert res["barcode"] == new_code


def test_barcode_labels_generation(db):
    """Tests printable barcode labels generation."""
    labels = get_barcode_labels(limit=10, db=db)
    assert isinstance(labels, list)
    assert len(labels) > 0
    assert "retail_price" in labels[0]
    assert "barcode" in labels[0]


# =====================================================================
# PART 8.D — DAILY BUSINESS SUMMARY TESTS
# =====================================================================

def test_daily_summary_reconciliation(db, sample_setup):
    """Tests reconciliation of sales, cash, card, credit, expenses, and net profit from database."""
    today = datetime.date.today()
    cust = sample_setup["customer"]
    wh = sample_setup["warehouse"]
    p1 = sample_setup["product1"]

    # 1. Add Cash order
    ord_cash = Order(
        order_number="TEST-SUM-CASH-01",
        customer_id=cust.id,
        order_type="RETAIL",
        order_status="DELIVERED",
        payment_status="PAID",
        payment_method="CASH",
        subtotal=Decimal("1000.00"),
        total_amount=Decimal("1000.00"),
        shipping_address_id=cust.addresses[0].id,
        warehouse_id=wh.id,
        created_at=datetime.datetime.now()
    )
    db.add(ord_cash)
    db.flush()
    item_cash = OrderItem(
        order_id=ord_cash.id,
        product_id=p1.id,
        product_name=p1.name,
        sku=p1.sku,
        unit_price=Decimal("250.00"),
        unit_cost=Decimal("150.00"),
        quantity=4,
        total_price=Decimal("1000.00")
    )
    db.add(item_cash)

    # 2. Add an Operating Expense
    exp = Expense(
        expense_number="EXP-TEST-SUM-01",
        category="UTILITIES",
        description="Electricity bill test",
        amount=Decimal("200.00"),
        expense_date=today,
        payment_method="CASH"
    )
    db.add(exp)
    db.commit()

    # Reconcile summary
    summary = DailySummaryService.generate_summary_for_date(db, today)

    assert summary.summary_date == today
    assert summary.total_sales >= Decimal("1000.00")
    assert summary.operating_expenses >= Decimal("200.00")
    assert summary.gross_profit > Decimal("0.0")
    # Net profit = Gross profit - operating expenses
    assert summary.net_profit == summary.gross_profit - summary.operating_expenses


def test_daily_summary_export_csv(db):
    """Tests generating the structured CSV spreadsheet of the daily summary."""
    today_str = datetime.date.today().isoformat()
    response = export_summary_csv(date=today_str, db=db)
    csv_text = response.body.decode("utf-8")
    assert "HR FASHION" in csv_text
    assert "Total Gross Sales" in csv_text
    assert "Cost of Goods Sold (COGS)" in csv_text
    assert "Net Operating Profit" in csv_text


def test_daily_summary_weekly_range(db):
    """Tests weekly/monthly aggregation rollup."""
    today = datetime.date.today()
    s_date = (today - datetime.timedelta(days=7)).isoformat()
    e_date = today.isoformat()
    range_res = get_summary_range(start_date=s_date, end_date=e_date, db=db)
    assert "aggregated" in range_res
    assert "daily_breakdown" in range_res


# =====================================================================
# PART 8.E — DIRECT POS TERMINAL SALE TESTS
# =====================================================================

def test_pos_sale_cash_with_discount_and_stock_deduction(db, admin_user, sample_setup):
    """Tests direct POS cash sale deducts available/on-hand stock and calculates discount + unit cost."""
    from backend.app.services.order_service import OrderService

    p1 = sample_setup["product1"]
    wh = sample_setup["warehouse"]
    cust = sample_setup["customer"]

    inv_before = db.query(InventoryItem).filter(
        InventoryItem.warehouse_id == wh.id, InventoryItem.product_id == p1.id
    ).first().quantity_available

    order = OrderService.create_pos_sale(
        db=db,
        items_data=[{"product_id": p1.id, "quantity": 2, "unit_price": Decimal("250.00")}],
        cashier_user_id=admin_user.id,
        customer_id=cust.id,
        warehouse_id=wh.id,
        payment_method="CASH",
        discount=Decimal("50.00"),
    )

    assert order.order_number.startswith("POS-")
    assert order.order_status == "DELIVERED"
    assert order.payment_status == "PAID"
    assert order.subtotal == Decimal("500.00")
    assert order.discount == Decimal("50.00")
    assert order.total_amount == Decimal("450.00")
    assert order.items[0].unit_cost == p1.cost_price

    inv_after = db.query(InventoryItem).filter(
        InventoryItem.warehouse_id == wh.id, InventoryItem.product_id == p1.id
    ).first().quantity_available
    assert inv_after == inv_before - 2


def test_pos_sale_credit_updates_customer_balance(db, admin_user, sample_setup):
    """Tests POS credit sale increases customer outstanding balance and creates unpaid invoice."""
    from backend.app.services.order_service import OrderService

    p1 = sample_setup["product1"]
    wh = sample_setup["warehouse"]
    cust = sample_setup["customer"]
    bal_before = cust.outstanding_balance

    order = OrderService.create_pos_sale(
        db=db,
        items_data=[{"product_id": p1.id, "quantity": 1, "unit_price": Decimal("250.00")}],
        cashier_user_id=admin_user.id,
        customer_id=cust.id,
        warehouse_id=wh.id,
        payment_method="CREDIT",
        discount=Decimal("0.00"),
    )

    db.refresh(cust)
    assert order.payment_status == "UNPAID"
    assert cust.outstanding_balance == bal_before + Decimal("250.00")


def test_pos_sale_blocks_out_of_stock(db, admin_user, sample_setup):
    """Tests POS checkout rejects orders exceeding available stock."""
    from backend.app.services.order_service import OrderService

    p2 = sample_setup["product2"]  # Zero stock
    wh = sample_setup["warehouse"]
    cust = sample_setup["customer"]

    with pytest.raises(HTTPException) as exc:
        OrderService.create_pos_sale(
            db=db,
            items_data=[{"product_id": p2.id, "quantity": 1}],
            cashier_user_id=admin_user.id,
            customer_id=cust.id,
            warehouse_id=wh.id,
            payment_method="CASH",
        )
    assert exc.value.status_code == 400
    assert "insufficient stock" in exc.value.detail.lower()


# =====================================================================
# PART 8.F — CUSTOMER BILLING (EMAIL + WHATSAPP + PRINT) & NOTIFICATIONS
# =====================================================================

def test_bill_generation_and_sri_lanka_whatsapp_normalization(db, admin_user, sample_setup):
    """Verifies BillService generates itemized financials and normalizes +94 WhatsApp links."""
    from backend.app.services.bill_service import BillService, normalize_sri_lanka_phone
    from backend.app.services.order_service import OrderService

    assert normalize_sri_lanka_phone("0771234567") == "94771234567"
    assert normalize_sri_lanka_phone("+94 77 987 6543") == "94779876543"
    assert normalize_sri_lanka_phone("712345678") == "94712345678"

    p1 = sample_setup["product1"]
    wh = sample_setup["warehouse"]
    cust = sample_setup["customer"]

    order = OrderService.create_pos_sale(
        db=db,
        items_data=[{"product_id": p1.id, "quantity": 2, "unit_price": Decimal("250.00")}],
        cashier_user_id=admin_user.id,
        customer_id=cust.id,
        warehouse_id=wh.id,
        payment_method="CASH",
        discount=Decimal("25.00"),
    )

    bill = BillService.build_order_bill(db, order)
    assert bill["order_number"] == order.order_number
    assert bill["financials"]["subtotal"] == 500.0
    assert bill["financials"]["discount"] == 25.0
    assert bill["financials"]["total_amount"] == 475.0
    assert "HR FASHION" in bill["whatsapp_message"]
    assert "475.00" in bill["whatsapp_message"]
    assert "https://wa.me/" in bill["whatsapp_link"]


def test_send_order_bill_email_and_whatsapp_endpoints(db, admin_user, sample_setup):
    """Tests sending itemized customer bill via Email and generating WhatsApp dispatch payload."""
    from backend.app.api.orders import (
        SendBillEmailRequest,
        SendBillWhatsAppRequest,
        send_order_bill_email,
        send_order_bill_whatsapp,
    )
    from backend.app.services.email_service import DEV_SENT_EMAILS
    from backend.app.services.order_service import OrderService

    p1 = sample_setup["product1"]
    wh = sample_setup["warehouse"]
    cust = sample_setup["customer"]

    order = OrderService.create_pos_sale(
        db=db,
        items_data=[{"product_id": p1.id, "quantity": 1, "unit_price": Decimal("250.00")}],
        cashier_user_id=admin_user.id,
        customer_id=cust.id,
        warehouse_id=wh.id,
        payment_method="CASH",
    )

    before_count = len(DEV_SENT_EMAILS)
    email_res = send_order_bill_email(
        id=order.id,
        data=SendBillEmailRequest(email="buyer.bill@example.com"),
        db=db,
        current_user=admin_user,
    )
    assert email_res["status"] == "SUCCESS"
    assert email_res["recipient_email"] == "buyer.bill@example.com"
    assert len(DEV_SENT_EMAILS) == before_count + 1
    assert "250.00" in DEV_SENT_EMAILS[-1]["html"]

    wa_res = send_order_bill_whatsapp(
        id=order.id,
        data=SendBillWhatsAppRequest(phone="0775551234"),
        db=db,
        current_user=admin_user,
    )
    assert wa_res["status"] == "SUCCESS"
    assert wa_res["whatsapp_phone"] == "94775551234"
    assert wa_res["whatsapp_link"].startswith("https://wa.me/94775551234?text=")


def test_notifications_and_warehouse_stock_adjustments(db, admin_user, sample_setup):
    """Tests Notifications aggregation + mark read and Warehouse stock adjustments + CSV exports."""
    from backend.app.api.notifications import get_notifications_and_alerts, mark_all_notifications_read
    from backend.app.api.orders import export_orders_csv
    from backend.app.api.products import export_products_csv
    from backend.app.api.warehouses import (
        StockAdjustmentRequest,
        adjust_product_stock,
        list_inventory_transactions,
    )

    wh = sample_setup["warehouse"]
    p1 = sample_setup["product1"]

    adj = adjust_product_stock(
        data=StockAdjustmentRequest(
            warehouse_id=wh.id,
            product_id=p1.id,
            adjustment_type="ADD",
            quantity=10,
            reason="Cycle count audit surplus",
        ),
        db=db,
        user=admin_user,
    )
    assert adj["status"] == "SUCCESS"

    txs = list_inventory_transactions(limit=20, db=db)
    assert any(t["transaction_type"] == "ADJUSTMENT_IN" for t in txs)

    notif_res = get_notifications_and_alerts(limit=20, db=db, current_user=admin_user)
    assert "notifications" in notif_res
    assert "live_alerts" in notif_res
    mark_all_notifications_read(db=db, current_user=admin_user)

    orders_csv = export_orders_csv(db=db, current_user=admin_user).body.decode("utf-8")
    assert "Order #" in orders_csv
    prods_csv = export_products_csv(db=db).body.decode("utf-8")
    assert "SKU" in prods_csv


def test_operating_expenses_and_reorder_list_user_fullname(db, admin_user, sample_setup):
    """Regression test: Expenses and Stock Prediction reorders serialize User.full_name safely without 500."""
    import datetime
    from backend.app.api.expenses import ExpenseCreate, delete_expense, list_expenses, record_expense
    from backend.app.api.stock_prediction import list_reorder_recommendations

    created = record_expense(
        payload=ExpenseCreate(
            category="SALARIES",
            description="All Employees",
            amount=Decimal("150000.00"),
            expense_date=datetime.date.today(),
            payment_method="CASH",
            notes="All three employees salaries are done",
        ),
        db=db,
        user=admin_user,
    )
    assert created.recorded_by_name == admin_user.full_name
    assert created.amount == 150000.0

    listed = list_expenses(db=db)
    assert any(e.id == created.id and e.recorded_by_name == admin_user.full_name for e in listed)

    # Create a second expense, delete the first (non-last) expense, and verify third does not collide
    created_2 = record_expense(
        payload=ExpenseCreate(
            category="UTILITIES",
            description="Electricity Bill",
            amount=Decimal("12500.00"),
            expense_date=datetime.date.today(),
            payment_method="CASH",
        ),
        db=db,
        user=admin_user,
    )
    delete_expense(id=created.id, db=db, user=admin_user)

    created_3 = record_expense(
        payload=ExpenseCreate(
            category="RENT",
            description="Showroom Rent",
            amount=Decimal("45000.00"),
            expense_date=datetime.date.today(),
            payment_method="BANK_TRANSFER",
        ),
        db=db,
        user=admin_user,
    )
    assert created_3.expense_number not in {created.expense_number, created_2.expense_number}

    reorders = list_reorder_recommendations(status_filter=None, db=db)
    assert isinstance(reorders, list)


def test_returns_lookup_partial_return_and_restock_ledger(db, admin_user, sample_setup):
    """Verifies bill/order lookup, over-return prevention, item/reason listing, and warehouse restock."""
    from fastapi import HTTPException
    from backend.app.api.returns import (
        ReturnCreateRequest,
        ReturnItemInput,
        create_order_return,
        list_returns,
        lookup_orders_for_return,
    )
    from backend.app.models.warehouse import InventoryItem
    from backend.app.services.order_service import OrderService

    p1 = sample_setup["product1"]
    wh = sample_setup["warehouse"]
    cust = sample_setup["customer"]

    order = OrderService.create_pos_sale(
        db=db,
        items_data=[{"product_id": p1.id, "quantity": 3, "unit_price": Decimal("250.00")}],
        cashier_user_id=admin_user.id,
        customer_id=cust.id,
        warehouse_id=wh.id,
        payment_method="CASH",
    )

    lookup = lookup_orders_for_return(query=order.order_number, db=db, user=admin_user)
    assert len(lookup) >= 1
    found = next(o for o in lookup if o["id"] == order.id)
    assert found["items"][0]["purchased_qty"] == 3
    assert found["items"][0]["remaining_qty"] == 3

    inv_before = (
        db.query(InventoryItem)
        .filter(InventoryItem.warehouse_id == wh.id, InventoryItem.product_id == p1.id)
        .first()
    )
    qty_before = inv_before.quantity_available

    # Return 2 of 3 units
    ret = create_order_return(
        payload=ReturnCreateRequest(
            order_id=order.id,
            customer_id=cust.id,
            reason="Wrong shirt size",
            refund_method="CASH",
            restock_inventory=True,
            items=[ReturnItemInput(product_id=p1.id, quantity=2, unit_price=Decimal("250.00"), condition="NEW")],
        ),
        db=db,
        user=admin_user,
    )
    assert ret["status"] == "SUCCESS"
    assert ret["order_number"] == order.order_number
    assert ret["refund_amount"] == 500.0

    db.refresh(inv_before)
    assert inv_before.quantity_available == qty_before + 2

    # Attempting to return 2 more when only 1 remains must fail cleanly
    with pytest.raises(HTTPException) as exc:
        create_order_return(
            payload=ReturnCreateRequest(
                order_id=order.id,
                customer_id=cust.id,
                reason="Over-return attempt",
                items=[ReturnItemInput(product_id=p1.id, quantity=2, unit_price=Decimal("250.00"), condition="NEW")],
            ),
            db=db,
            user=admin_user,
        )
    assert exc.value.status_code == 400

    listed = list_returns(search="Wrong shirt size", db=db)
    assert any(
        r["order_number"] == order.order_number
        and r["reason"] == "Wrong shirt size"
        and len(r["items"]) == 1
        and r["items"][0]["product_name"] == p1.name
        and r["items"][0]["quantity"] == 2
        for r in listed
    )

    # Return remaining 1 unit using bill_number + item_code (SKU) and STORE_CREDIT
    from backend.app.api.returns import lookup_item_for_return

    item_info = lookup_item_for_return(code=p1.sku, db=db, user=admin_user)
    assert item_info["product_id"] == p1.id

    cust.outstanding_balance = Decimal("1000.00")
    db.commit()

    ret2 = create_order_return(
        payload=ReturnCreateRequest(
            bill_number=order.order_number,
            reason="Customer Changed Mind",
            refund_method="STORE_CREDIT",
            restock_inventory=True,
            items=[ReturnItemInput(item_code=p1.sku, quantity=1, condition="RESELLABLE")],
        ),
        db=db,
        user=admin_user,
    )
    assert ret2["restocked_units"] == 1
    assert ret2["refund_amount"] == 250.0
    db.refresh(cust)
    assert cust.outstanding_balance == Decimal("750.00")
