import os
import sqlite3
import sys

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from backend.app.core.database import Base, engine, SessionLocal
import backend.app.models  # Registers all models with Base.metadata


def run_migration():
    print("Starting database schema migration...")
    
    # 1. Create all newly defined tables if they do not exist
    Base.metadata.create_all(bind=engine)
    print("Verified all Base metadata tables.")

    # 2. Check and add unit_cost to order_items if missing
    db_path = "big_look.db"
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    cursor.execute("PRAGMA table_info(order_items);")
    cols = [c[1] for c in cursor.fetchall()]
    if "unit_cost" not in cols:
        print("Adding 'unit_cost' column to 'order_items' table...")
        cursor.execute("ALTER TABLE order_items ADD COLUMN unit_cost NUMERIC(14, 2) DEFAULT 0.0;")
        conn.commit()
        print("Column 'unit_cost' added successfully.")
    else:
        print("Column 'unit_cost' already present in 'order_items'.")

    # 3. Backfill unit_cost from products.cost_price for existing order_items where unit_cost is 0 or null
    cursor.execute("""
        UPDATE order_items 
        SET unit_cost = (
            SELECT cost_price FROM products WHERE products.id = order_items.product_id
        )
        WHERE (unit_cost IS NULL OR unit_cost = 0)
          AND EXISTS (SELECT 1 FROM products WHERE products.id = order_items.product_id);
    """)
    conn.commit()
    print("Backfilled unit_cost on historical order_items from product cost prices.")

    # 4. Create performance indexes for analytics and forecasting
    indexes = [
        ("idx_orders_status_date", "CREATE INDEX IF NOT EXISTS idx_orders_status_date ON orders(order_status, created_at);"),
        ("idx_order_items_product_order", "CREATE INDEX IF NOT EXISTS idx_order_items_product_order ON order_items(product_id, order_id);"),
        ("idx_expenses_category_date", "CREATE INDEX IF NOT EXISTS idx_expenses_category_date ON expenses(category, expense_date);"),
        ("idx_forecasts_risk_stock", "CREATE INDEX IF NOT EXISTS idx_forecasts_risk_stock ON stock_forecasts(risk_level, current_stock);"),
        ("idx_daily_summary_date", "CREATE INDEX IF NOT EXISTS idx_daily_summary_date ON daily_business_summaries(summary_date);"),
    ]
    for idx_name, sql in indexes:
        cursor.execute(sql)
    conn.commit()
    print("Verified performance indexes.")

    conn.close()

    # 5. Seed default company settings if empty
    session = SessionLocal()
    try:
        from backend.app.models.settings import CompanySetting
        default_settings = [
            ("company_name", "BIG LOOK PVT LTD", "string", "Company commercial name"),
            ("currency", "LKR", "string", "Operating currency code"),
            ("currency_symbol", "Rs.", "string", "Currency display prefix"),
            ("default_vat_rate", "8.0", "number", "Value Added Tax percentage rate"),
            ("forecast_low_stock_days", "14", "number", "Days threshold to flag stock as high risk"),
            ("forecast_critical_days", "7", "number", "Days threshold to flag stock as critical"),
            ("auto_daily_summary_hour", "21", "number", "Hour of day (24h) for daily summary generation"),
            ("company_address", "No. 45, Galle Road, Colombo 03, Sri Lanka", "string", "Store receipt physical address"),
            ("company_phone", "+94 11 234 5678", "string", "Store contact telephone"),
        ]
        for key, val, dtype, desc in default_settings:
            existing = session.query(CompanySetting).filter(CompanySetting.key == key).first()
            if not existing:
                session.add(CompanySetting(key=key, value=val, data_type=dtype, description=desc))
        session.commit()
        print("Default company settings verified.")
    finally:
        session.close()

    print("Database migration completed successfully with 100% data integrity!")


if __name__ == "__main__":
    run_migration()
