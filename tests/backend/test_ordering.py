from decimal import Decimal
import pytest
from backend.app.core.config import settings
from backend.app.models.customer import Address, Customer
from backend.app.models.order import Order
from backend.app.models.product import Product
from backend.app.models.user import User
from backend.app.models.warehouse import InventoryItem, Warehouse
from backend.app.services.email_service import DEV_SENT_EMAILS
from backend.app.services.order_service import OrderService


def test_customer_order_and_admin_notification(db):
    wh = db.query(Warehouse).first()

    # 1. Create product and deposit 50 units in warehouse
    shirt = Product(
        name="BIG LOOK Test Polo",
        sku="TEST-SHIRT-01",
        retail_price=Decimal("3000.0"),
        wholesale_price=Decimal("2000.0"),
        is_active=True
    )
    db.add(shirt)
    db.flush()

    db.add(InventoryItem(
        warehouse_id=wh.id,
        product_id=shirt.id,
        quantity_on_hand=50,
        quantity_reserved=0,
        quantity_available=50
    ))

    # 2. Create customer and address
    user = User(
        email="testcustomer@example.com",
        full_name="Kamal Silva",
        phone="+94779876543",
        is_active=True
    )
    db.add(user)
    db.flush()

    customer = Customer(user_id=user.id, customer_type="RETAIL")
    db.add(customer)
    db.flush()

    addr = Address(
        customer_id=customer.id,
        recipient_name="Kamal Silva",
        phone="+94779876543",
        street_address="12 Flower Road",
        city="Colombo 07",
        district="Colombo",
        is_default=True
    )
    db.add(addr)
    db.commit()

    # 3. Place order for 5 shirts
    order = OrderService.create_order(
        db=db,
        customer_id=customer.id,
        items_data=[{"product_id": shirt.id, "quantity": 5}],
        shipping_address_id=addr.id,
        payment_method="CASH_ON_DELIVERY",
        warehouse_id=wh.id
    )

    assert order.order_number.startswith("ORD-")
    assert order.order_status == "PENDING"
    assert order.subtotal == Decimal("15000.0")  # 5 * 3000 retail

    # 4. Verify stock reservation: 50 on hand, 5 reserved, 45 available
    inv = db.query(InventoryItem).filter(
        InventoryItem.warehouse_id == wh.id,
        InventoryItem.product_id == shirt.id
    ).first()
    assert inv.quantity_reserved == 5
    assert inv.quantity_available == 45

    # 5. Verify admin email notification sent to abdullah10411abd@gmail.com
    admin_emails = [e for e in DEV_SENT_EMAILS if e["to"] == settings.SUPER_ADMIN_EMAIL and "NEW ORDER RECEIVED" in e["subject"]]
    assert len(admin_emails) > 0
    latest_admin_email = admin_emails[-1]
    assert order.order_number in latest_admin_email["subject"]
    assert "Kamal Silva" in latest_admin_email["html"]
    assert "TEST-SHIRT-01" in latest_admin_email["html"]

    # 5b. Verify customer order confirmation email sent to testcustomer@example.com
    cust_emails = [e for e in DEV_SENT_EMAILS if e["to"] == "testcustomer@example.com" and "Order Confirmation" in e["subject"]]
    assert len(cust_emails) > 0
    latest_cust_email = cust_emails[-1]
    assert order.order_number in latest_cust_email["subject"]
    assert "Kamal Silva" in latest_cust_email["html"]

    # 6. Progress order to CONFIRMED: customer receives status email
    OrderService.update_order_status(db, order.id, "CONFIRMED")
    status_emails = [e for e in DEV_SENT_EMAILS if e["to"] == "testcustomer@example.com" and "CONFIRMED" in e["subject"]]
    assert len(status_emails) > 0

    # 7. Progress order to DISPATCHED: physical stock reduces
    OrderService.update_order_status(db, order.id, "DISPATCHED")
    db.refresh(inv)
    assert inv.quantity_reserved == 0
    assert inv.quantity_on_hand == 45
    assert inv.quantity_available == 45


def test_dealer_wholesale_pricing_when_approved(db):
    wh = db.query(Warehouse).first()
    shirt = db.query(Product).first()

    # Create Dealer user
    dealer_user = User(
        email="dealer2@wholesale.lk",
        full_name="Wholesale Partner",
        phone="+94711112222",
        is_active=True
    )
    db.add(dealer_user)
    db.flush()

    dealer = Customer(
        user_id=dealer_user.id,
        customer_type="DEALER",
        business_name="Southern Distributors",
        is_dealer_approved=True,  # Approved dealer
        credit_limit=Decimal("100000.0")
    )
    db.add(dealer)
    db.flush()

    addr = Address(
        customer_id=dealer.id,
        recipient_name="Wholesale Partner",
        phone="+94711112222",
        street_address="45 Fort",
        city="Galle",
        district="Galle",
        is_default=True
    )
    db.add(addr)
    db.commit()

    # Check wholesale price applies
    price = OrderService.get_unit_price(db, dealer, shirt)
    assert price == shirt.wholesale_price
    assert price < shirt.retail_price

