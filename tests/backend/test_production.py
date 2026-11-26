from datetime import date
from decimal import Decimal
import pytest
from backend.app.models.product import BillOfMaterial, Product, ProductCategory
from backend.app.models.production import ProductionOrder
from backend.app.models.raw_material import MaterialBatch, RawMaterial
from backend.app.models.warehouse import InventoryItem, Warehouse
from backend.app.services.production_service import ProductionService


def test_production_end_to_end_workflow(db):
    wh = db.query(Warehouse).first()

    # 1. Setup raw material & batch
    fabric = RawMaterial(
        name="Cotton Twill Heavy",
        sku="RM-TWILL-001",
        category="Fabric",
        uom="meters",
        min_stock_level=Decimal("20.0"),
        current_stock=Decimal("100.0"),
        avg_landed_cost=Decimal("500.0")
    )
    db.add(fabric)
    db.flush()

    batch = MaterialBatch(
        batch_number="BAT-TWILL-001",
        raw_material_id=fabric.id,
        warehouse_id=wh.id,
        initial_quantity=Decimal("100.0"),
        current_quantity=Decimal("100.0"),
        landed_unit_cost=Decimal("500.0"),
        arrival_date=date.today()
    )
    db.add(batch)
    db.flush()

    # 2. Setup Finished Product with BOM: 1 apron requires 1.5 meters fabric + 2% waste
    apron = Product(
        name="Industrial Chef Apron",
        sku="PRD-APRON-001",
        retail_price=Decimal("1800.0"),
        wholesale_price=Decimal("1200.0"),
        cost_price=Decimal("0.0"),
        is_active=True
    )
    db.add(apron)
    db.flush()

    bom = BillOfMaterial(
        product_id=apron.id,
        raw_material_id=fabric.id,
        quantity_required=Decimal("1.5"),
        wastage_allowance_percent=Decimal("2.0")
    )
    db.add(bom)
    db.commit()

    # 3. Create Production Order for 20 aprons
    order = ProductionService.create_production_order(
        db=db,
        product_id=apron.id,
        warehouse_id=wh.id,
        target_quantity=20,
        scheduled_start_date=date.today(),
        labor_and_overhead_cost=Decimal("4000.0")
    )
    assert order.status == "DRAFT"

    # 4. Check and Reserve Materials
    res = ProductionService.check_and_reserve_materials(db, production_order_id=order.id)
    assert res["status"] == "SUCCESS"
    assert order.status == "RESERVED"

    # Verify material deduction from batch: 20 * 1.5 * 1.02 = 30.6 meters
    db.refresh(batch)
    expected_consumed = Decimal("30.60")
    assert batch.current_quantity == Decimal("100.0") - expected_consumed

    # 5. Start Production
    order = ProductionService.start_production(db, order.id)
    assert order.status == "IN_PROGRESS"

    # 6. Record QA: 19 passed, 1 rejected
    qa = ProductionService.record_quality_inspection(
        db=db,
        production_order_id=order.id,
        units_inspected=20,
        units_passed=19,
        units_rejected=1,
        remarks="One unit failed hem stitching test."
    )
    assert qa.units_passed == 19
    assert qa.units_rejected == 1

    # 7. Complete Production
    completed = ProductionService.complete_production(db, order.id)
    assert completed.status == "COMPLETED"

    # Verify finished stock in warehouse
    inv = db.query(InventoryItem).filter(
        InventoryItem.warehouse_id == wh.id,
        InventoryItem.product_id == apron.id
    ).first()
    assert inv is not None
    assert inv.quantity_available == 19

    # Verify product cost price updated
    db.refresh(apron)
    assert apron.cost_price > Decimal("0.0")

