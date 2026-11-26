from datetime import date
from decimal import Decimal
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session
from backend.app.models.product import BillOfMaterial, Product
from backend.app.models.production import (
    ProductionMaterial,
    ProductionOrder,
    ProductionQualityCheck,
)
from backend.app.models.raw_material import MaterialBatch, RawMaterial
from backend.app.models.warehouse import InventoryItem, InventoryTransaction, Warehouse


class ProductionService:
    @staticmethod
    def create_production_order(
        db: Session,
        product_id: int,
        warehouse_id: int,
        target_quantity: int,
        scheduled_start_date: date,
        labor_and_overhead_cost: Decimal = Decimal("0.0"),
        notes: Optional[str] = None
    ) -> ProductionOrder:
        """
        Creates a production work order after verifying BOM exists.
        """
        product = db.query(Product).filter(Product.id == product_id).first()
        if not product:
            raise ValueError("Product not found")

        if not product.bom_items:
            raise ValueError(f"Product '{product.name}' has no defined Bill of Materials (BOM).")

        warehouse = db.query(Warehouse).filter(Warehouse.id == warehouse_id).first()
        if not warehouse:
            raise ValueError("Warehouse not found")

        count = db.query(ProductionOrder).count()
        order_number = f"MFG-2026-{(count + 1):04d}"

        order = ProductionOrder(
            order_number=order_number,
            product_id=product_id,
            warehouse_id=warehouse_id,
            target_quantity=target_quantity,
            status="DRAFT",
            scheduled_start_date=scheduled_start_date,
            labor_and_overhead_cost=labor_and_overhead_cost,
            notes=notes
        )
        db.add(order)
        db.commit()
        db.refresh(order)
        return order

    @staticmethod
    def check_and_reserve_materials(db: Session, production_order_id: int) -> Dict[str, Any]:
        """
        Calculates total BOM requirements based on target quantity + wastage allowance,
        verifies raw material availability across active batches, and reserves them.
        """
        order = db.query(ProductionOrder).filter(ProductionOrder.id == production_order_id).first()
        if not order:
            raise ValueError("Production order not found")

        product = order.product
        target_qty = Decimal(order.target_quantity)
        total_material_cost = Decimal("0.0")

        # Invalidate any prior draft material allocations for this order
        db.query(ProductionMaterial).filter(
            ProductionMaterial.production_order_id == order.id
        ).delete()

        for bom in product.bom_items:
            req_qty = target_qty * bom.quantity_required
            waste_factor = Decimal("1.0") + (bom.wastage_allowance_percent / Decimal("100.0"))
            total_needed = req_qty * waste_factor

            # Find batches with available stock for this raw material (FIFO)
            batches = (
                db.query(MaterialBatch)
                .filter(
                    MaterialBatch.raw_material_id == bom.raw_material_id,
                    MaterialBatch.current_quantity > Decimal("0.0")
                )
                .order_by(MaterialBatch.arrival_date.asc())
                .all()
            )

            available_qty = sum(b.current_quantity for b in batches)
            if available_qty < total_needed:
                raw_mat = bom.raw_material
                raise ValueError(
                    f"Insufficient stock for raw material '{raw_mat.name}'. "
                    f"Required: {total_needed:.2f} {raw_mat.uom}, Available: {available_qty:.2f} {raw_mat.uom}"
                )

            # Allocate across batches
            remaining_to_allocate = total_needed
            for batch in batches:
                if remaining_to_allocate <= Decimal("0.0"):
                    break
                
                allocated_from_batch = min(batch.current_quantity, remaining_to_allocate)
                batch.current_quantity -= allocated_from_batch
                remaining_to_allocate -= allocated_from_batch

                subtotal = allocated_from_batch * batch.landed_unit_cost
                total_material_cost += subtotal

                prod_mat = ProductionMaterial(
                    production_order_id=order.id,
                    material_batch_id=batch.id,
                    planned_quantity=allocated_from_batch,
                    consumed_quantity=allocated_from_batch,  # Default to planned
                    wastage_quantity=allocated_from_batch * (bom.wastage_allowance_percent / Decimal("100.0")),
                    unit_cost=batch.landed_unit_cost,
                    subtotal_cost=subtotal
                )
                db.add(prod_mat)

                # Deduct from RawMaterial master stock
                raw_mat = db.query(RawMaterial).filter(RawMaterial.id == bom.raw_material_id).first()
                if raw_mat:
                    raw_mat.current_stock -= allocated_from_batch

                # Record Inventory Transaction
                tx = InventoryTransaction(
                    transaction_type="PROD_ISSUE",
                    reference_id=order.order_number,
                    warehouse_id=order.warehouse_id,
                    raw_material_id=bom.raw_material_id,
                    quantity=allocated_from_batch,
                    unit_cost=batch.landed_unit_cost,
                    notes=f"Reserved for manufacturing order {order.order_number} from batch {batch.batch_number}"
                )
                db.add(tx)

        order.status = "RESERVED"
        order.total_material_cost = total_material_cost
        order.total_production_cost = total_material_cost + order.labor_and_overhead_cost
        if order.target_quantity > 0:
            order.calculated_unit_cost = order.total_production_cost / Decimal(order.target_quantity)

        db.commit()
        db.refresh(order)
        return {"status": "SUCCESS", "order_number": order.order_number, "reserved_cost": float(total_material_cost)}

    @staticmethod
    def start_production(db: Session, production_order_id: int) -> ProductionOrder:
        order = db.query(ProductionOrder).filter(ProductionOrder.id == production_order_id).first()
        if not order:
            raise ValueError("Production order not found")
        if order.status != "RESERVED":
            raise ValueError(f"Cannot start production in status: {order.status}")

        order.status = "IN_PROGRESS"
        db.commit()
        db.refresh(order)
        return order

    @staticmethod
    def record_quality_inspection(
        db: Session,
        production_order_id: int,
        units_inspected: int,
        units_passed: int,
        units_rejected: int,
        inspector_id: Optional[int] = None,
        remarks: Optional[str] = None
    ) -> ProductionQualityCheck:
        """
        Records formal QA check on manufactured units.
        """
        order = db.query(ProductionOrder).filter(ProductionOrder.id == production_order_id).first()
        if not order:
            raise ValueError("Production order not found")

        qa = ProductionQualityCheck(
            production_order_id=order.id,
            inspector_id=inspector_id,
            inspection_date=date.today(),
            units_inspected=units_inspected,
            units_passed=units_passed,
            units_rejected=units_rejected,
            status="PASSED" if units_rejected == 0 else ("PASSED_WITH_DEFECTS" if units_passed > 0 else "FAILED"),
            remarks=remarks
        )
        db.add(qa)

        order.produced_quantity = units_passed
        order.rejected_quantity = units_rejected
        order.status = "QA_PENDING" if order.produced_quantity < order.target_quantity else "QA_COMPLETED"

        db.commit()
        db.refresh(qa)
        return qa

    @staticmethod
    def complete_production(
        db: Session,
        production_order_id: int
    ) -> ProductionOrder:
        """
        Finalizes manufacturing:
        1. Confirms produced vs rejected quantities.
        2. Calculates true unit cost.
        3. Credits finished products to warehouse inventory.
        4. Updates Product master cost price.
        5. Logs auditable inventory transaction.
        """
        order = db.query(ProductionOrder).filter(ProductionOrder.id == production_order_id).first()
        if not order:
            raise ValueError("Production order not found")

        if order.produced_quantity <= 0:
            # If no QA recorded yet, default produced = target_quantity
            order.produced_quantity = order.target_quantity

        # Recalculate true unit cost based on units actually passed
        if order.produced_quantity > 0:
            order.calculated_unit_cost = order.total_production_cost / Decimal(order.produced_quantity)

        # Deposit into warehouse inventory
        inv_item = (
            db.query(InventoryItem)
            .filter(
                InventoryItem.warehouse_id == order.warehouse_id,
                InventoryItem.product_id == order.product_id
            )
            .first()
        )
        if not inv_item:
            inv_item = InventoryItem(
                warehouse_id=order.warehouse_id,
                product_id=order.product_id,
                quantity_on_hand=order.produced_quantity,
                quantity_reserved=0,
                quantity_available=order.produced_quantity
            )
            db.add(inv_item)
        else:
            inv_item.quantity_on_hand += order.produced_quantity
            inv_item.quantity_available += order.produced_quantity

        # Update Product master cost price
        product = order.product
        product.cost_price = order.calculated_unit_cost

        # Record Inventory Transaction
        tx = InventoryTransaction(
            transaction_type="PROD_YIELD",
            reference_id=order.order_number,
            warehouse_id=order.warehouse_id,
            product_id=order.product_id,
            quantity=order.produced_quantity,
            unit_cost=order.calculated_unit_cost,
            notes=f"Finished goods received from manufacturing order {order.order_number}"
        )
        db.add(tx)

        order.status = "COMPLETED"
        order.completion_date = date.today()

        db.commit()
        db.refresh(order)
        return order
