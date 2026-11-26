from decimal import Decimal
from typing import List
from sqlalchemy.orm import Session
from backend.app.models.supplier import ImportOrder, ImportOrderItem
from backend.app.models.raw_material import MaterialBatch, RawMaterial
from backend.app.models.warehouse import InventoryTransaction, Warehouse


class LandedCostService:
    @staticmethod
    def calculate_and_allocate_landed_costs(db: Session, import_order_id: int) -> ImportOrder:
        """
        Calculates total landed cost for an import shipment and allocates
        freight, customs, port, insurance and other expenses across items proportionally.
        """
        order = db.query(ImportOrder).filter(ImportOrder.id == import_order_id).first()
        if not order:
            raise ValueError("Import order not found")

        total_expenses_lkr = (
            order.freight_cost +
            order.customs_duty +
            order.port_charges +
            order.insurance_cost +
            order.other_expenses
        )

        # Calculate Total FOB in foreign currency and LKR
        total_fob_foreign = Decimal("0.0")
        for item in order.items:
            fob_item = item.quantity_ordered * item.unit_price_foreign
            total_fob_foreign += fob_item

        order.total_fob_foreign = total_fob_foreign
        total_fob_lkr = total_fob_foreign * order.exchange_rate
        order.total_landed_cost_lkr = total_fob_lkr + total_expenses_lkr

        # Allocate proportional expenses to each item
        for item in order.items:
            item_fob_foreign = item.quantity_ordered * item.unit_price_foreign
            item_fob_lkr = item_fob_foreign * order.exchange_rate

            if total_fob_foreign > Decimal("0.0"):
                ratio = item_fob_foreign / total_fob_foreign
            else:
                ratio = Decimal("1.0") / Decimal(len(order.items))

            allocated_expense = total_expenses_lkr * ratio
            total_item_landed = item_fob_lkr + allocated_expense
            unit_landed = (
                total_item_landed / item.quantity_ordered
                if item.quantity_ordered > 0
                else Decimal("0.0")
            )

            item.allocated_expenses_lkr = allocated_expense
            item.unit_landed_cost_lkr = unit_landed
            item.total_landed_cost_lkr = total_item_landed

        db.commit()
        db.refresh(order)
        return order

    @staticmethod
    def receive_import_materials(
        db: Session,
        import_order_id: int,
        warehouse_id: int
    ) -> List[MaterialBatch]:
        """
        Finalizes an import shipment arrival:
        1. Allocates landed costs.
        2. Creates MaterialBatches with exact landed costs.
        3. Updates RawMaterial current stock and recalculates moving weighted average cost.
        4. Records auditable InventoryTransactions.
        """
        order = LandedCostService.calculate_and_allocate_landed_costs(db, import_order_id)
        if order.status == "RECEIVED":
            raise ValueError("This shipment has already been received into inventory.")

        warehouse = db.query(Warehouse).filter(Warehouse.id == warehouse_id).first()
        if not warehouse:
            raise ValueError("Warehouse not found")

        created_batches = []
        for idx, item in enumerate(order.items):
            item.quantity_received = item.quantity_ordered
            batch_num = f"BAT-{order.order_number}-{idx+1}"

            batch = MaterialBatch(
                batch_number=batch_num,
                raw_material_id=item.raw_material_id,
                import_order_id=order.id,
                warehouse_id=warehouse.id,
                initial_quantity=item.quantity_received,
                current_quantity=item.quantity_received,
                landed_unit_cost=item.unit_landed_cost_lkr,
                arrival_date=order.order_date,
                notes=f"Received from import shipment {order.order_number}"
            )
            db.add(batch)
            created_batches.append(batch)

            # Update Raw Material master stock and moving average landed cost
            raw_mat = db.query(RawMaterial).filter(RawMaterial.id == item.raw_material_id).first()
            if raw_mat:
                prev_stock = raw_mat.current_stock
                prev_cost = raw_mat.avg_landed_cost
                new_qty = item.quantity_received
                new_cost = item.unit_landed_cost_lkr

                total_qty = prev_stock + new_qty
                if total_qty > Decimal("0.0"):
                    weighted_avg_cost = (
                        (prev_stock * prev_cost) + (new_qty * new_cost)
                    ) / total_qty
                else:
                    weighted_avg_cost = new_cost

                raw_mat.current_stock = total_qty
                raw_mat.avg_landed_cost = weighted_avg_cost

                # Audit Inventory Transaction
                tx = InventoryTransaction(
                    transaction_type="IMPORT_RECEIPT",
                    reference_id=order.order_number,
                    warehouse_id=warehouse.id,
                    raw_material_id=raw_mat.id,
                    quantity=new_qty,
                    unit_cost=new_cost,
                    notes=f"Batch {batch_num} received from supplier"
                )
                db.add(tx)

        order.status = "RECEIVED"
        db.commit()
        return created_batches

