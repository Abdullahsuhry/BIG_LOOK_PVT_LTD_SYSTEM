import secrets
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.models.customer import Address, Customer, DealerPricing
from backend.app.models.distribution import DistrictSetting
from backend.app.models.invoice import Invoice, Payment
from backend.app.models.order import Cart, CartItem, Order, OrderItem, OrderStatusHistory
from backend.app.models.product import Product
from backend.app.models.user import User
from backend.app.models.warehouse import InventoryItem, InventoryTransaction, Warehouse
from backend.app.services.email_service import email_service


class OrderService:
    @staticmethod
    def get_unit_price(db: Session, customer: Customer, product: Product) -> Decimal:
        """
        Determines applicable pricing based on customer profile:
        1. Custom Dealer contract pricing if exists and customer is approved dealer.
        2. Wholesale catalog pricing if customer is an approved dealer.
        3. Standard Retail price for retail customers.
        """
        if customer.customer_type == "DEALER" and customer.is_dealer_approved:
            dealer_price = (
                db.query(DealerPricing)
                .filter(
                    DealerPricing.dealer_id == customer.id,
                    DealerPricing.product_id == product.id
                )
                .first()
            )
            if dealer_price:
                return dealer_price.custom_price
            return product.wholesale_price

        return product.retail_price

    @staticmethod
    def create_order(
        db: Session,
        customer_id: int,
        items_data: List[Dict[str, Any]],  # list of dicts with product_id, quantity
        shipping_address_id: int,
        payment_method: str = "CASH_ON_DELIVERY",
        warehouse_id: Optional[int] = None,
        notes: Optional[str] = None,
        payment_reference: Optional[str] = None,
        receipt_image_url: Optional[str] = None,
        card_details: Optional[Dict[str, Any]] = None
    ) -> Order:
        """
        Processes and places a customer/dealer order with transactional inventory reservation
        and administrative notification.
        """
        customer = db.query(Customer).filter(Customer.id == customer_id).first()
        if not customer:
            raise HTTPException(status_code=404, detail="Customer not found")

        address = db.query(Address).filter(Address.id == shipping_address_id, Address.customer_id == customer_id).first()
        if not address:
            raise HTTPException(status_code=400, detail="Invalid shipping address selected.")

        if not items_data:
            raise HTTPException(status_code=400, detail="Cannot create an empty order.")

        # Default warehouse if not specified
        if not warehouse_id:
            default_wh = db.query(Warehouse).filter(Warehouse.is_active == 1).first()
            if not default_wh:
                raise HTTPException(status_code=500, detail="No active distribution warehouse found.")
            warehouse_id = default_wh.id

        # Calculate district delivery fee
        district_setting = db.query(DistrictSetting).filter(DistrictSetting.name == address.district).first()
        delivery_fee = district_setting.standard_delivery_fee if district_setting else Decimal("450.0")

        # Validate stock and calculate line items
        subtotal = Decimal("0.0")
        prepared_items = []
        notifications_items_summary = []

        for item_req in items_data:
            product_id = item_req["product_id"]
            qty = int(item_req["quantity"])
            if qty <= 0:
                raise HTTPException(status_code=400, detail="Item quantity must be greater than zero.")

            product = db.query(Product).filter(Product.id == product_id, Product.is_active == True).first()
            if not product:
                raise HTTPException(status_code=404, detail=f"Product with ID {product_id} not found or inactive.")

            # Minimum order quantity check
            if customer.customer_type == "DEALER" and qty < product.min_order_quantity:
                raise HTTPException(
                    status_code=400,
                    detail=f"Product '{product.name}' requires a minimum order quantity of {product.min_order_quantity}."
                )

            # Check available stock in chosen warehouse
            inv_record = (
                db.query(InventoryItem)
                .filter(
                    InventoryItem.warehouse_id == warehouse_id,
                    InventoryItem.product_id == product_id
                )
                .with_for_update()  # Lock row during checkout transaction
                .first()
            )

            available_stock = inv_record.quantity_available if inv_record else 0
            if available_stock < qty:
                raise HTTPException(
                    status_code=400,
                    detail=f"Insufficient stock for '{product.name}'. Available: {available_stock}, Requested: {qty}."
                )

            unit_price = OrderService.get_unit_price(db, customer, product)
            line_total = unit_price * Decimal(qty)
            subtotal += line_total

            # Reserve stock immediately
            inv_record.quantity_reserved += qty
            inv_record.quantity_available -= qty

            prepared_items.append({
                "product_id": product.id,
                "product_name": product.name,
                "sku": product.sku,
                "unit_price": unit_price,
                "unit_cost": product.cost_price or Decimal("0.0"),
                "quantity": qty,
                "total_price": line_total
            })

            notifications_items_summary.append({
                "name": product.name,
                "sku": product.sku,
                "quantity": qty,
                "price": unit_price,
                "total": line_total
            })

        # Calculate taxes (Configurable VAT %)
        tax_rate = Decimal(str(settings.DEFAULT_VAT_PERCENT))
        tax_amount = (subtotal * tax_rate) / Decimal("100.0")
        total_amount = subtotal + tax_amount + delivery_fee

        order_count = db.query(Order).count()
        order_number = f"ORD-2026-{(order_count + 1):04d}"

        order = Order(
            order_number=order_number,
            customer_id=customer.id,
            order_type="WHOLESALE" if customer.customer_type == "DEALER" else "RETAIL",
            order_status="PENDING",
            payment_status="UNPAID",
            payment_method=payment_method,
            subtotal=subtotal,
            discount=Decimal("0.0"),
            tax_amount=tax_amount,
            delivery_fee=delivery_fee,
            total_amount=total_amount,
            shipping_address_id=address.id,
            warehouse_id=warehouse_id,
            notes=notes
        )
        db.add(order)
        db.flush()  # Generate order.id

        # Add Order Items
        for p_item in prepared_items:
            order_item = OrderItem(
                order_id=order.id,
                product_id=p_item["product_id"],
                product_name=p_item["product_name"],
                sku=p_item["sku"],
                unit_price=p_item["unit_price"],
                unit_cost=p_item["unit_cost"],
                quantity=p_item["quantity"],
                total_price=p_item["total_price"]
            )
            db.add(order_item)

            # Record Inventory Transaction for reservation
            tx = InventoryTransaction(
                transaction_type="ORDER_RESERVE",
                reference_id=order_number,
                warehouse_id=warehouse_id,
                product_id=p_item["product_id"],
                quantity=Decimal(p_item["quantity"]),
                unit_cost=p_item["unit_price"],
                notes=f"Reserved for order {order_number}"
            )
            db.add(tx)

        # Create Initial Status History
        history = OrderStatusHistory(
            order_id=order.id,
            old_status=None,
            new_status="PENDING",
            changed_by_user_id=customer.user_id,
            notes="Order placed by customer via storefront"
        )
        db.add(history)

        # Generate Initial Invoice
        invoice_count = db.query(Invoice).count()
        inv_number = f"INV-2026-{(invoice_count + 1):04d}"
        invoice = Invoice(
            invoice_number=inv_number,
            order_id=order.id,
            invoice_date=date.today(),
            due_date=date.today() + timedelta(days=14 if customer.customer_type == "DEALER" else 0),
            subtotal=subtotal,
            tax_rate=tax_rate,
            tax_amount=tax_amount,
            delivery_fee=delivery_fee,
            total_due=total_amount,
            amount_paid=Decimal("0.0"),
            balance_due=total_amount,
            status="UNPAID"
        )
        db.add(invoice)
        db.flush()  # Generate invoice.id for attached payment records

        # Handle Immediate Card Payment Settlement or Bank Deposit Slip Receipt Upload
        is_card_payment = payment_method in ["ONLINE_GATEWAY", "CREDIT_CARD"]
        is_bank_slip = payment_method == "BANK_TRANSFER" and bool(receipt_image_url or payment_reference)

        if is_card_payment:
            order.order_status = "CONFIRMED"
            order.payment_status = "PAID"
            invoice.status = "PAID"
            invoice.amount_paid = total_amount
            invoice.balance_due = Decimal("0.0")

            count = db.query(Payment).count()
            pay_num = f"PAY-CARD-{(count + 1):04d}"
            card_last4 = card_details.get("last4", "4242") if card_details else "4242"
            card_brand = card_details.get("brand", "Card") if card_details else "Card"
            ref_num = payment_reference or f"CARD-AUTH-{secrets.token_hex(4).upper()}"

            payment_record = Payment(
                payment_number=pay_num,
                invoice_id=invoice.id,
                payment_method="ONLINE_GATEWAY",
                reference_number=ref_num,
                amount=total_amount,
                payment_date=datetime.now(timezone.utc),
                verification_status="VERIFIED",
                notes=f"Online Payment Gateway approved ({card_brand} ending in {card_last4})"
            )
            db.add(payment_record)

            history.new_status = "CONFIRMED"
            history.notes = f"Payment Gateway approved. Order auto-confirmed."

        elif is_bank_slip:
            order.payment_status = "PENDING"
            count = db.query(Payment).count()
            pay_num = f"PAY-SLIP-{(count + 1):04d}"
            payment_record = Payment(
                payment_number=pay_num,
                invoice_id=invoice.id,
                payment_method="BANK_TRANSFER",
                reference_number=payment_reference or f"SLIP-{order_number}",
                receipt_image_url=receipt_image_url,
                amount=total_amount,
                payment_date=datetime.now(timezone.utc),
                verification_status="PENDING",
                notes="Bank transfer deposit receipt uploaded by customer. Awaiting Chief Administrator approval."
            )
            db.add(payment_record)
            if notes:
                order.notes = f"{notes} | Bank Slip: {payment_reference or 'Uploaded'}"
            else:
                order.notes = f"Bank Slip: {payment_reference or 'Uploaded'}"

        # Update dealer outstanding balance if wholesale credit and not yet settled
        if customer.customer_type == "DEALER" and not is_card_payment:
            customer.outstanding_balance += total_amount

        db.commit()
        db.refresh(order)

        # If Card Payment was verified, trigger dual confirmation email immediately
        if is_card_payment:
            cust_user = customer.user
            c_name = customer.business_name or (cust_user.full_name if cust_user else "Valued Customer")
            try:
                email_service.send_admin_payment_notification(
                    to_admin_email=settings.SUPER_ADMIN_EMAIL,
                    order_number=order.order_number,
                    invoice_number=invoice.invoice_number,
                    payment_number=payment_record.payment_number,
                    customer_name=c_name,
                    payment_method="ONLINE_GATEWAY",
                    amount_paid=total_amount,
                    balance_remaining=Decimal("0.0"),
                    reference_number=payment_record.reference_number,
                    notes=payment_record.notes
                )
            except Exception as e:
                print(f"[MAIL LOG] Card payment notice to Chief Admin failed: {e}")

            if cust_user and cust_user.email:
                try:
                    email_service.send_customer_payment_receipt(
                        to_customer_email=cust_user.email,
                        customer_name=cust_user.full_name,
                        order_number=order.order_number,
                        invoice_number=invoice.invoice_number,
                        payment_number=payment_record.payment_number,
                        payment_method="ONLINE_GATEWAY",
                        amount_paid=total_amount,
                        balance_remaining=Decimal("0.0"),
                        reference_number=payment_record.reference_number
                    )
                except Exception as e:
                    print(f"[MAIL LOG] Card payment receipt to Customer failed: {e}")

        # Trigger Mandatory Administrator Notification
        order_time_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
        customer_contact = f"{address.recipient_name} | {address.phone}"
        delivery_full = f"{address.street_address}, {address.city}, {address.district}"
        admin_link = f"http://localhost:3000/admin/orders"

        email_service.send_admin_order_notification(
            to_admin_email=settings.SUPER_ADMIN_EMAIL,
            order_number=order.order_number,
            customer_name=customer.business_name or customer.user.full_name,
            customer_contact=customer_contact,
            products_summary=notifications_items_summary,
            order_total=order.total_amount,
            payment_method=order.payment_method,
            delivery_address=delivery_full,
            order_datetime=order_time_str,
            admin_order_link=admin_link
        )

        # Trigger Customer Order Confirmation Email
        if customer.user and customer.user.email:
            email_service.send_customer_order_confirmation(
                to_customer_email=customer.user.email,
                customer_name=customer.user.full_name,
                order_number=order.order_number,
                products_summary=notifications_items_summary,
                order_total=order.total_amount,
                delivery_fee=order.delivery_fee,
                tax_amount=order.tax_amount,
                payment_method=order.payment_method,
                delivery_address=delivery_full,
                order_datetime=order_time_str
            )

        return order

    @staticmethod
    def update_order_status(
        db: Session,
        order_id: int,
        new_status: str,
        changed_by_user_id: Optional[int] = None,
        notes: Optional[str] = None
    ) -> Order:
        """
        Updates order status with validation, logs history, updates inventory if dispatched/cancelled.
        """
        order = db.query(Order).filter(Order.id == order_id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        valid_statuses = [
            "PENDING", "CONFIRMED", "PROCESSING", "PACKED",
            "READY_FOR_DISPATCH", "DISPATCHED", "IN_TRANSIT",
            "DELIVERED", "CANCELLED", "RETURNED"
        ]
        if new_status not in valid_statuses:
            raise HTTPException(status_code=400, detail=f"Invalid order status: {new_status}")

        old_status = order.order_status
        if old_status == new_status:
            return order

        # Handle stock transitions:
        # If order is CANCELLED: return reserved stock to available
        if new_status == "CANCELLED" and old_status not in ["DISPATCHED", "DELIVERED", "CANCELLED"]:
            for item in order.items:
                inv = db.query(InventoryItem).filter(
                    InventoryItem.warehouse_id == order.warehouse_id,
                    InventoryItem.product_id == item.product_id
                ).first()
                if inv:
                    inv.quantity_reserved = max(0, inv.quantity_reserved - item.quantity)
                    inv.quantity_available += item.quantity
                    
                    tx = InventoryTransaction(
                        transaction_type="ADJUSTMENT",
                        reference_id=order.order_number,
                        warehouse_id=order.warehouse_id,
                        product_id=item.product_id,
                        quantity=Decimal(item.quantity),
                        unit_cost=item.unit_price,
                        notes=f"Reservation returned from cancelled order {order.order_number}"
                    )
                    db.add(tx)

        # If order is DISPATCHED: move reserved stock to physically deducted (quantity_on_hand)
        elif new_status == "DISPATCHED" and old_status in ["PENDING", "CONFIRMED", "PROCESSING", "PACKED", "READY_FOR_DISPATCH"]:
            for item in order.items:
                inv = db.query(InventoryItem).filter(
                    InventoryItem.warehouse_id == order.warehouse_id,
                    InventoryItem.product_id == item.product_id
                ).first()
                if inv:
                    inv.quantity_reserved = max(0, inv.quantity_reserved - item.quantity)
                    inv.quantity_on_hand = max(0, inv.quantity_on_hand - item.quantity)

                    tx = InventoryTransaction(
                        transaction_type="ORDER_DISPATCH",
                        reference_id=order.order_number,
                        warehouse_id=order.warehouse_id,
                        product_id=item.product_id,
                        quantity=Decimal(item.quantity),
                        unit_cost=item.unit_price,
                        notes=f"Physical stock deducted upon dispatch of order {order.order_number}"
                    )
                    db.add(tx)

        order.order_status = new_status
        history = OrderStatusHistory(
            order_id=order.id,
            old_status=old_status,
            new_status=new_status,
            changed_by_user_id=changed_by_user_id,
            notes=notes
        )
        db.add(history)
        db.commit()
        db.refresh(order)

        # Notify customer
        if order.customer and order.customer.user:
            email_service.send_order_status_email(
                to_email=order.customer.user.email,
                order_number=order.order_number,
                new_status=new_status,
                customer_name=order.customer.user.full_name,
                notes=notes
            )

        return order

    @staticmethod
    def create_pos_sale(
        db: Session,
        items_data: List[Dict[str, Any]],
        cashier_user_id: int,
        customer_id: Optional[int] = None,
        warehouse_id: Optional[int] = None,
        payment_method: str = "CASH",
        discount: Decimal = Decimal("0.0"),
        notes: Optional[str] = None,
    ) -> Order:
        """
        Processes an immediate in-store Shop POS sale:
        - Resolves walk-in retail customer & counter address if none supplied
        - Validates stock & deducts physical quantity_on_hand and quantity_available atomically
        - Captures historical unit_cost on OrderItem for exact COGS / Gross Profit accounting
        - Creates paid/unpaid Invoice + Payment record and updates customer debt for CREDIT sales
        """
        if not items_data:
            raise HTTPException(status_code=400, detail="POS cart cannot be empty.")

        customer = None
        if customer_id:
            customer = db.query(Customer).filter(Customer.id == customer_id).first()
        if not customer:
            customer = db.query(Customer).filter(Customer.customer_type == "RETAIL").first()
        if not customer:
            walkin_user = db.query(User).filter(User.email == "walkin@biglook.lk").first()
            if not walkin_user:
                walkin_user = User(
                    email="walkin@biglook.lk",
                    full_name="Walk-in Retail Customer",
                    phone="+94112111222",
                    hashed_password="POS_COUNTER_ACCOUNT",
                    is_active=True,
                    is_first_login_done=True,
                )
                db.add(walkin_user)
                db.flush()
            customer = Customer(
                user_id=walkin_user.id,
                customer_type="RETAIL",
                credit_limit=Decimal("0.0"),
                outstanding_balance=Decimal("0.0"),
            )
            db.add(customer)
            db.flush()

        address = db.query(Address).filter(Address.customer_id == customer.id).first()
        if not address:
            address = Address(
                customer_id=customer.id,
                label="Shop Counter",
                recipient_name=customer.user.full_name if customer.user else "Walk-in Customer",
                phone=(customer.user.phone if customer.user and customer.user.phone else "+94112111222"),
                street_address="In-Store POS Counter",
                city="Colombo",
                district="Colombo",
                postal_code="00100",
                is_default=True,
            )
            db.add(address)
            db.flush()

        if not warehouse_id:
            default_wh = db.query(Warehouse).filter(Warehouse.is_active == 1).first()
            if not default_wh:
                raise HTTPException(status_code=500, detail="No active distribution warehouse found.")
            warehouse_id = default_wh.id

        subtotal = Decimal("0.0")
        prepared_items = []

        for item_req in items_data:
            product_id = item_req["product_id"]
            qty = int(item_req["quantity"])
            if qty <= 0:
                raise HTTPException(status_code=400, detail="Item quantity must be greater than zero.")

            product = db.query(Product).filter(Product.id == product_id, Product.is_active == True).first()
            if not product:
                raise HTTPException(status_code=404, detail=f"Product ID {product_id} not found or inactive.")

            inv_record = (
                db.query(InventoryItem)
                .filter(
                    InventoryItem.warehouse_id == warehouse_id,
                    InventoryItem.product_id == product_id
                )
                .with_for_update()
                .first()
            )
            available_stock = inv_record.quantity_available if inv_record else 0
            if available_stock < qty:
                raise HTTPException(
                    status_code=400,
                    detail=f"Insufficient stock for '{product.name}'. Available: {available_stock}, Requested: {qty}."
                )

            unit_price = (
                Decimal(str(item_req["unit_price"]))
                if item_req.get("unit_price") is not None
                else OrderService.get_unit_price(db, customer, product)
            )
            unit_cost = (
                Decimal(str(item_req["unit_cost"]))
                if item_req.get("unit_cost") is not None
                else (product.cost_price or Decimal("0.0"))
            )
            line_total = unit_price * Decimal(qty)
            subtotal += line_total

            inv_record.quantity_available -= qty
            inv_record.quantity_on_hand = max(0, inv_record.quantity_on_hand - qty)

            prepared_items.append({
                "product_id": product.id,
                "product_name": product.name,
                "sku": product.sku,
                "unit_price": unit_price,
                "unit_cost": unit_cost,
                "quantity": qty,
                "total_price": line_total,
            })

        discount_dec = max(Decimal("0.0"), Decimal(str(discount or 0)))
        if discount_dec > subtotal:
            discount_dec = subtotal

        total_amount = max(Decimal("0.0"), subtotal - discount_dec)

        pay_method = payment_method.upper()
        is_credit = pay_method == "CREDIT"

        if is_credit and customer.credit_limit > Decimal("0.0"):
            if customer.outstanding_balance + total_amount > customer.credit_limit:
                raise HTTPException(
                    status_code=400,
                    detail=f"Credit limit exceeded for customer. Limit: Rs. {float(customer.credit_limit):,.2f}, Current Debt: Rs. {float(customer.outstanding_balance):,.2f}."
                )

        order_count = db.query(Order).count()
        order_number = f"POS-{date.today().strftime('%y%m%d')}-{(order_count + 1):04d}"

        order = Order(
            order_number=order_number,
            customer_id=customer.id,
            order_type="WHOLESALE" if customer.customer_type == "DEALER" else "RETAIL",
            order_status="DELIVERED",
            payment_status="UNPAID" if is_credit else "PAID",
            payment_method=pay_method,
            subtotal=subtotal,
            discount=discount_dec,
            tax_amount=Decimal("0.0"),
            delivery_fee=Decimal("0.0"),
            total_amount=total_amount,
            shipping_address_id=address.id,
            warehouse_id=warehouse_id,
            notes=notes or f"In-Store POS Sale ({pay_method})",
        )
        db.add(order)
        db.flush()

        for p_item in prepared_items:
            db.add(OrderItem(
                order_id=order.id,
                product_id=p_item["product_id"],
                product_name=p_item["product_name"],
                sku=p_item["sku"],
                unit_price=p_item["unit_price"],
                unit_cost=p_item["unit_cost"],
                quantity=p_item["quantity"],
                total_price=p_item["total_price"],
            ))
            db.add(InventoryTransaction(
                transaction_type="POS_SALE",
                reference_id=order_number,
                warehouse_id=warehouse_id,
                product_id=p_item["product_id"],
                quantity=Decimal(p_item["quantity"]),
                unit_cost=p_item["unit_cost"],
                notes=f"In-store POS sale {order_number}",
            ))

        db.add(OrderStatusHistory(
            order_id=order.id,
            old_status=None,
            new_status="DELIVERED",
            changed_by_user_id=cashier_user_id,
            notes=f"Completed in-store POS transaction ({pay_method})",
        ))

        invoice_count = db.query(Invoice).count()
        inv_number = f"INV-POS-{(invoice_count + 1):04d}"
        invoice = Invoice(
            invoice_number=inv_number,
            order_id=order.id,
            invoice_date=date.today(),
            due_date=date.today() + timedelta(days=14 if is_credit else 0),
            subtotal=subtotal,
            tax_rate=Decimal("0.0"),
            tax_amount=Decimal("0.0"),
            delivery_fee=Decimal("0.0"),
            total_due=total_amount,
            amount_paid=Decimal("0.0") if is_credit else total_amount,
            balance_due=total_amount if is_credit else Decimal("0.0"),
            status="UNPAID" if is_credit else "PAID",
        )
        db.add(invoice)
        db.flush()

        if is_credit:
            customer.outstanding_balance = (customer.outstanding_balance or Decimal("0.0")) + total_amount
        else:
            pay_count = db.query(Payment).count()
            db.add(Payment(
                payment_number=f"PAY-POS-{(pay_count + 1):04d}",
                invoice_id=invoice.id,
                payment_method=pay_method,
                reference_number=order_number,
                amount=total_amount,
                payment_date=datetime.now(timezone.utc),
                verification_status="VERIFIED",
                verified_by_user_id=cashier_user_id,
                notes=f"Instant POS settlement via {pay_method}",
            ))

        db.commit()
        db.refresh(order)
        return order

