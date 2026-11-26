from datetime import date
from decimal import Decimal
import pytest
from backend.app.models.raw_material import MaterialBatch, RawMaterial
from backend.app.models.supplier import ImportOrder, ImportOrderItem, Supplier
from backend.app.models.warehouse import Warehouse
from backend.app.services.landed_cost_service import LandedCostService


def test_import_landed_cost_and_batch_receipt(db):
    wh = db.query(Warehouse).first()
    assert wh is not None

    # 1. Create Supplier
    supplier = Supplier(
        name="Global Thread Mills",
        country="India",
        currency="USD"
    )
    db.add(supplier)
    db.flush()

    # 2. Create Raw Material
    yarn = RawMaterial(
        name="Polyester Thread 40/2",
        sku="RM-THR-001",
        category="Thread",
        uom="cones",
        min_stock_level=Decimal("50.0"),
        current_stock=Decimal("0.0"),
        avg_landed_cost=Decimal("0.0")
    )
    db.add(yarn)
    db.flush()

    # 3. Create Import Order: 100 cones @ $5.00 each, rate = 300 LKR
    # Total FOB = $500 = 150,000 LKR
    # Freight = 20,000, Customs = 15,000, Port = 5,000 -> Total expenses = 40,000 LKR
    # Total Landed = 150,000 + 40,000 = 190,000 LKR
    # Unit Landed = 1,900 LKR / cone
    imp = ImportOrder(
        order_number="IMP-TEST-001",
        supplier_id=supplier.id,
        order_date=date.today(),
        exchange_rate=Decimal("300.0"),
        freight_cost=Decimal("20000.0"),
        customs_duty=Decimal("15000.0"),
        port_charges=Decimal("5000.0"),
        insurance_cost=Decimal("0.0"),
        other_expenses=Decimal("0.0")
    )
    db.add(imp)
    db.flush()

    item = ImportOrderItem(
        import_order_id=imp.id,
        raw_material_id=yarn.id,
        quantity_ordered=Decimal("100.0"),
        unit_price_foreign=Decimal("5.0")
    )
    db.add(item)
    db.commit()

    # 4. Receive shipment
    batches = LandedCostService.receive_import_materials(db, import_order_id=imp.id, warehouse_id=wh.id)
    assert len(batches) == 1
    batch = batches[0]

    # Verify true landed unit cost
    assert batch.landed_unit_cost == Decimal("1900.0")
    assert batch.current_quantity == Decimal("100.0")

    # Verify RawMaterial current stock and average landed cost
    db.refresh(yarn)
    assert yarn.current_stock == Decimal("100.0")
    assert yarn.avg_landed_cost == Decimal("1900.0")


def test_cannot_receive_same_shipment_twice(db):
    wh = db.query(Warehouse).first()
    supplier = db.query(Supplier).first()
    yarn = db.query(RawMaterial).first()

    imp = ImportOrder(
        order_number="IMP-TEST-002",
        supplier_id=supplier.id,
        order_date=date.today(),
        exchange_rate=Decimal("300.0")
    )
    db.add(imp)
    db.flush()
    db.add(ImportOrderItem(
        import_order_id=imp.id,
        raw_material_id=yarn.id,
        quantity_ordered=Decimal("10.0"),
        unit_price_foreign=Decimal("2.0")
    ))
    db.commit()

    # First receive succeeds
    LandedCostService.receive_import_materials(db, import_order_id=imp.id, warehouse_id=wh.id)

    # Second receive raises ValueError
    with pytest.raises(ValueError, match="already been received"):
        LandedCostService.receive_import_materials(db, import_order_id=imp.id, warehouse_id=wh.id)

