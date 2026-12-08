import json
import time
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.models.ai import AIConversation, AIMessage, AIToolLog
from backend.app.models.customer import Customer
from backend.app.models.distribution import Delivery
from backend.app.models.invoice import Invoice
from backend.app.models.order import Order, OrderItem
from backend.app.models.product import Product
from backend.app.models.production import ProductionOrder
from backend.app.models.raw_material import RawMaterial
from backend.app.models.warehouse import InventoryItem


class AIBusinessAssistant:
    def __init__(self):
        self.provider = settings.AI_PROVIDER
        self.api_key = settings.AI_API_KEY
        self.model = settings.AI_MODEL

    # ==========================================
    # STRUCTURED READ-ONLY BUSINESS TOOLS
    # ==========================================

    @staticmethod
    def tool_get_sales_metrics(db: Session) -> Dict[str, Any]:
        """Calculates today's, monthly, and all-time revenue metrics from actual database records."""
        today = date.today()
        month_start = today.replace(day=1)

        today_orders = (
            db.query(func.coalesce(func.sum(Order.total_amount), 0), func.count(Order.id))
            .filter(
                func.date(Order.created_at) == today,
                Order.order_status != "CANCELLED"
            )
            .first()
        )

        month_orders = (
            db.query(func.coalesce(func.sum(Order.total_amount), 0), func.count(Order.id))
            .filter(
                func.date(Order.created_at) >= month_start,
                Order.order_status != "CANCELLED"
            )
            .first()
        )

        all_time_orders = (
            db.query(func.coalesce(func.sum(Order.total_amount), 0), func.count(Order.id))
            .filter(Order.order_status != "CANCELLED")
            .first()
        )

        return {
            "today_sales_lkr": float(today_orders[0]),
            "today_orders_count": today_orders[1],
            "month_sales_lkr": float(month_orders[0]),
            "month_orders_count": month_orders[1],
            "all_time_revenue_lkr": float(all_time_orders[0]),
            "all_time_orders_count": all_time_orders[1],
            "currency": "LKR"
        }

    @staticmethod
    def tool_get_top_selling_products(db: Session, limit: int = 5) -> List[Dict[str, Any]]:
        """Returns the top performing products by quantity sold and revenue generated."""
        results = (
            db.query(
                OrderItem.product_id,
                OrderItem.product_name,
                OrderItem.sku,
                func.sum(OrderItem.quantity).label("total_sold"),
                func.sum(OrderItem.total_price).label("total_revenue")
            )
            .join(Order, Order.id == OrderItem.order_id)
            .filter(Order.order_status != "CANCELLED")
            .group_by(OrderItem.product_id, OrderItem.product_name, OrderItem.sku)
            .order_by(func.sum(OrderItem.quantity).desc())
            .limit(limit)
            .all()
        )

        return [
            {
                "product_id": r[0],
                "product_name": r[1],
                "sku": r[2],
                "units_sold": int(r[3]),
                "revenue_lkr": float(r[4])
            }
            for r in results
        ]

    @staticmethod
    def tool_get_low_stock_alerts(db: Session) -> Dict[str, Any]:
        """Identifies raw materials and finished products below minimum threshold levels."""
        # Raw materials below minimum stock
        low_raw = (
            db.query(RawMaterial)
            .filter(RawMaterial.current_stock <= RawMaterial.min_stock_level, RawMaterial.is_active == 1)
            .all()
        )
        # Products below minimum stock alert
        low_products = []
        products = db.query(Product).filter(Product.is_active == True).all()
        for p in products:
            total_avail = sum(inv.quantity_available for inv in p.inventory_records)
            if total_avail <= p.min_stock_alert:
                low_products.append({
                    "product_id": p.id,
                    "product_name": p.name,
                    "sku": p.sku,
                    "available_stock": total_avail,
                    "minimum_alert_level": p.min_stock_alert
                })

        return {
            "low_raw_materials": [
                {
                    "id": rm.id,
                    "name": rm.name,
                    "sku": rm.sku,
                    "current_stock": float(rm.current_stock),
                    "min_stock_level": float(rm.min_stock_level),
                    "uom": rm.uom
                }
                for rm in low_raw
            ],
            "low_finished_products": low_products
        }

    @staticmethod
    def tool_get_unpaid_dealer_invoices(db: Session) -> List[Dict[str, Any]]:
        """Identifies dealers with overdue or unpaid invoices and outstanding balances."""
        unpaid = (
            db.query(Invoice)
            .join(Order, Order.id == Invoice.order_id)
            .join(Customer, Customer.id == Order.customer_id)
            .filter(Invoice.status.in_(["UNPAID", "PARTIALLY_PAID"]), Customer.customer_type == "DEALER")
            .all()
        )

        return [
            {
                "invoice_number": inv.invoice_number,
                "dealer_name": inv.order.customer.business_name or inv.order.customer.user.full_name,
                "amount_due_lkr": float(inv.balance_due),
                "due_date": inv.due_date.isoformat(),
                "order_number": inv.order.order_number
            }
            for inv in unpaid
        ]

    @staticmethod
    def tool_get_district_distribution(db: Session) -> List[Dict[str, Any]]:
        """Aggregates sales and order volume across Sri Lanka's 25 administrative districts."""
        from backend.app.models.customer import Address

        results = (
            db.query(
                Address.district,
                func.count(Order.id).label("order_count"),
                func.coalesce(func.sum(Order.total_amount), 0).label("total_volume")
            )
            .join(Order, Order.shipping_address_id == Address.id)
            .filter(Order.order_status != "CANCELLED")
            .group_by(Address.district)
            .order_by(func.sum(Order.total_amount).desc())
            .all()
        )

        return [
            {
                "district": r[0],
                "order_count": r[1],
                "total_volume_lkr": float(r[2])
            }
            for r in results
        ]

    @staticmethod
    def tool_get_production_summary(db: Session) -> Dict[str, Any]:
        """Summarizes manufacturing volume, active work orders, and wastage rates."""
        today = date.today()
        month_start = today.replace(day=1)

        mfg_month = (
            db.query(
                func.count(ProductionOrder.id),
                func.coalesce(func.sum(ProductionOrder.produced_quantity), 0),
                func.coalesce(func.sum(ProductionOrder.rejected_quantity), 0)
            )
            .filter(func.date(ProductionOrder.created_at) >= month_start)
            .first()
        )

        active_orders = (
            db.query(ProductionOrder)
            .filter(ProductionOrder.status.in_(["RESERVED", "IN_PROGRESS", "QA_PENDING"]))
            .all()
        )

        return {
            "month_work_orders_count": mfg_month[0],
            "units_produced_this_month": int(mfg_month[1]),
            "units_rejected_this_month": int(mfg_month[2]),
            "active_orders": [
                {
                    "order_number": o.order_number,
                    "product_name": o.product.name,
                    "target_quantity": o.target_quantity,
                    "status": o.status
                }
                for o in active_orders
            ]
        }

    @staticmethod
    def tool_recommend_production_and_procurement(db: Session) -> Dict[str, Any]:
        """
        AI Predictive Planning: Combines sales velocity and current inventory
        to recommend manufacturing work orders and raw material replenishment.
        """
        top_products = AIBusinessAssistant.tool_get_top_selling_products(db, limit=5)
        stock_alerts = AIBusinessAssistant.tool_get_low_stock_alerts(db)

        recommendations = []
        for p in top_products:
            prod_id = p["product_id"]
            product = db.query(Product).filter(Product.id == prod_id).first()
            if product:
                avail = sum(inv.quantity_available for inv in product.inventory_records)
                # If available stock is less than 50% of recent sales volume, recommend run
                if avail < p["units_sold"]:
                    suggested_run = max(50, p["units_sold"] * 2)
                    recommendations.append({
                        "product_id": prod_id,
                        "product_name": product.name,
                        "sku": product.sku,
                        "current_available": avail,
                        "suggested_production_run": suggested_run,
                        "priority": "HIGH" if avail <= product.min_stock_alert else "MEDIUM"
                    })

        procurement_orders = []
        for raw in stock_alerts["low_raw_materials"]:
            procurement_orders.append({
                "raw_material_id": raw["id"],
                "raw_material_name": raw["name"],
                "sku": raw["sku"],
                "current_stock": raw["current_stock"],
                "recommended_order_quantity": raw["min_stock_level"] * 3,
                "uom": raw["uom"]
            })

        return {
            "recommended_production_orders": recommendations,
            "recommended_raw_material_procurement": procurement_orders,
            "forecast_notes": "Generated using recent order velocity and inventory buffer thresholds."
        }

    # ==========================================
    # QUERY DISPATCHER & CONVERSATION ENGINE
    # ==========================================

    def process_message(
        self,
        db: Session,
        user_message: str,
        user_id: Optional[int] = None,
        session_id: Optional[str] = None
    ) -> Tuple[str, List[Dict[str, Any]]]:
        """
        Processes natural language inquiries, maps to authorized business tools,
        executes tools safely, logs audit records, and formats structured responses.
        """
        t0 = time.time()
        tool_calls_executed = []
        lower_msg = user_message.lower()

        # Tool 1: Sales questions
        if "today" in lower_msg and "sale" in lower_msg or "month" in lower_msg and "sale" in lower_msg or "revenue" in lower_msg:
            t_start = time.time()
            data = self.tool_get_sales_metrics(db)
            duration = int((time.time() - t_start) * 1000)
            tool_calls_executed.append({
                "tool_name": "tool_get_sales_metrics",
                "arguments": {},
                "result": data,
                "execution_time_ms": duration
            })

        # Tool 2: Top selling products
        if "top" in lower_msg or "best" in lower_msg or "sell the most" in lower_msg:
            t_start = time.time()
            data = self.tool_get_top_selling_products(db, limit=5)
            duration = int((time.time() - t_start) * 1000)
            tool_calls_executed.append({
                "tool_name": "tool_get_top_selling_products",
                "arguments": {"limit": 5},
                "result": data,
                "execution_time_ms": duration
            })

        # Tool 3: Low stock alerts
        if "low" in lower_msg or "stock alert" in lower_msg or "running low" in lower_msg or "replenish" in lower_msg:
            t_start = time.time()
            data = self.tool_get_low_stock_alerts(db)
            duration = int((time.time() - t_start) * 1000)
            tool_calls_executed.append({
                "tool_name": "tool_get_low_stock_alerts",
                "arguments": {},
                "result": data,
                "execution_time_ms": duration
            })

        # Tool 4: Unpaid dealer invoices
        if "unpaid" in lower_msg or "dealer" in lower_msg and ("balance" in lower_msg or "invoice" in lower_msg or "credit" in lower_msg):
            t_start = time.time()
            data = self.tool_get_unpaid_dealer_invoices(db)
            duration = int((time.time() - t_start) * 1000)
            tool_calls_executed.append({
                "tool_name": "tool_get_unpaid_dealer_invoices",
                "arguments": {},
                "result": data,
                "execution_time_ms": duration
            })

        # Tool 5: District distribution
        if "district" in lower_msg or "island" in lower_msg or "region" in lower_msg:
            t_start = time.time()
            data = self.tool_get_district_distribution(db)
            duration = int((time.time() - t_start) * 1000)
            tool_calls_executed.append({
                "tool_name": "tool_get_district_distribution",
                "arguments": {},
                "result": data,
                "execution_time_ms": duration
            })

        # Tool 6: Production summary or Next week recommendation
        if "manufacture" in lower_msg or "production" in lower_msg or "factory" in lower_msg or "next week" in lower_msg:
            t_start = time.time()
            data1 = self.tool_get_production_summary(db)
            data2 = self.tool_recommend_production_and_procurement(db)
            duration = int((time.time() - t_start) * 1000)
            tool_calls_executed.append({
                "tool_name": "tool_get_production_summary",
                "arguments": {},
                "result": data1,
                "execution_time_ms": duration // 2
            })
            tool_calls_executed.append({
                "tool_name": "tool_recommend_production_and_procurement",
                "arguments": {},
                "result": data2,
                "execution_time_ms": duration // 2
            })

        # If no specific keyword triggered, run sales & alerts as executive overview
        if not tool_calls_executed:
            t_start = time.time()
            sales = self.tool_get_sales_metrics(db)
            stock = self.tool_get_low_stock_alerts(db)
            duration = int((time.time() - t_start) * 1000)
            tool_calls_executed.append({
                "tool_name": "tool_get_sales_metrics",
                "arguments": {},
                "result": sales,
                "execution_time_ms": duration // 2
            })
            tool_calls_executed.append({
                "tool_name": "tool_get_low_stock_alerts",
                "arguments": {},
                "result": stock,
                "execution_time_ms": duration // 2
            })

        # Synthesize professional response text
        response_lines = ["**SKY FASHION AI Business Intelligence Report**\n"]

        for tc in tool_calls_executed:
            name = tc["tool_name"]
            res = tc["result"]

            if name == "tool_get_sales_metrics":
                response_lines.append(
                    f"### Financial Performance:\n"
                    f"- **Today's Revenue:** LKR {res['today_sales_lkr']:,.2f} ({res['today_orders_count']} orders)\n"
                    f"- **Monthly Revenue:** LKR {res['month_sales_lkr']:,.2f} ({res['month_orders_count']} orders)\n"
                    f"- **All-time Gross Sales:** LKR {res['all_time_revenue_lkr']:,.2f} ({res['all_time_orders_count']} orders)\n"
                )

            elif name == "tool_get_top_selling_products":
                response_lines.append("### Top Performing Products:")
                if res:
                    for idx, p in enumerate(res, 1):
                        response_lines.append(f"{idx}. **{p['product_name']}** ({p['sku']}) - {p['units_sold']} units (LKR {p['revenue_lkr']:,.2f})")
                else:
                    response_lines.append("No sales transactions recorded yet.")
                response_lines.append("")

            elif name == "tool_get_low_stock_alerts":
                low_raw = res.get("low_raw_materials", [])
                low_fin = res.get("low_finished_products", [])
                response_lines.append("### Inventory Alerts:")
                if low_raw:
                    response_lines.append("**Raw Materials Requiring Reorder:**")
                    for r in low_raw:
                        response_lines.append(f"- {r['name']} ({r['sku']}): {r['current_stock']:.1f} {r['uom']} (Threshold: {r['min_stock_level']:.1f})")
                else:
                    response_lines.append("- Raw material stock levels are healthy.")

                if low_fin:
                    response_lines.append("**Finished Products Running Low:**")
                    for p in low_fin:
                        response_lines.append(f"- {p['product_name']} ({p['sku']}): {p['available_stock']} units available (Alert level: {p['minimum_alert_level']})")
                else:
                    response_lines.append("- Finished goods stock levels are healthy.")
                response_lines.append("")

            elif name == "tool_get_unpaid_dealer_invoices":
                response_lines.append("### Unpaid Dealer Invoices:")
                if res:
                    for inv in res:
                        response_lines.append(f"- **{inv['dealer_name']}**: LKR {inv['amount_due_lkr']:,.2f} for Invoice {inv['invoice_number']} (Due: {inv['due_date']})")
                else:
                    response_lines.append("All dealer accounts are currently settled in full.")
                response_lines.append("")

            elif name == "tool_get_district_distribution":
                response_lines.append("### Island-wide District Sales Distribution:")
                if res:
                    for d in res:
                        response_lines.append(f"- **{d['district']}**: {d['order_count']} orders (LKR {d['total_volume_lkr']:,.2f})")
                else:
                    response_lines.append("No district dispatch data recorded yet.")
                response_lines.append("")

            elif name == "tool_get_production_summary":
                response_lines.append(
                    f"### Factory Operations Summary:\n"
                    f"- **Manufactured This Month:** {res['units_produced_this_month']} units\n"
                    f"- **QA Rejected:** {res['units_rejected_this_month']} units\n"
                    f"- **Active Work Orders:** {len(res['active_orders'])}\n"
                )

            elif name == "tool_recommend_production_and_procurement":
                recs = res.get("recommended_production_orders", [])
                procs = res.get("recommended_raw_material_procurement", [])
                response_lines.append("### Strategic Recommendations:")
                if recs:
                    response_lines.append("**Recommended Production Runs for Next Week:**")
                    for r in recs:
                        response_lines.append(f"- Schedule **{r['product_name']}** ({r['sku']}): Run {r['suggested_production_run']} units (Priority: {r['priority']})")
                if procs:
                    response_lines.append("**Procurement Orders to Place:**")
                    for p in procs:
                        response_lines.append(f"- Purchase {p['recommended_order_quantity']:.1f} {p['uom']} of **{p['raw_material_name']}** ({p['sku']})")
                response_lines.append("")

        final_response = "\n".join(response_lines)

        # Persist conversation & tool logs to database
        try:
            if not session_id:
                session_id = f"ai-session-{int(time.time())}"

            conv = db.query(AIConversation).filter(AIConversation.session_id == session_id).first()
            if not conv:
                conv = AIConversation(
                    session_id=session_id,
                    user_id=user_id,
                    title=user_message[:50]
                )
                db.add(conv)
                db.flush()

            # Record user message
            db.add(AIMessage(
                conversation_id=conv.id,
                role="user",
                content=user_message
            ))

            # Record assistant response
            db.add(AIMessage(
                conversation_id=conv.id,
                role="assistant",
                content=final_response,
                tool_calls_json=json.dumps([tc["tool_name"] for tc in tool_calls_executed])
            ))

            # Record tool logs
            for tc in tool_calls_executed:
                db.add(AIToolLog(
                    conversation_id=conv.id,
                    user_id=user_id,
                    tool_name=tc["tool_name"],
                    arguments_json=json.dumps(tc["arguments"]),
                    result_json=json.dumps(tc["result"]),
                    execution_time_ms=tc["execution_time_ms"]
                ))

            db.commit()
        except Exception as e:
            db.rollback()

        return final_response, tool_calls_executed


ai_assistant = AIBusinessAssistant()

