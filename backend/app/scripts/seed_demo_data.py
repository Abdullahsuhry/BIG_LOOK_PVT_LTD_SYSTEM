from datetime import date, datetime, timezone
from decimal import Decimal
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.database import SessionLocal, engine
from backend.app.core.security import get_password_hash
from backend.app.models.customer import Address, Customer
from backend.app.models.distribution import DeliveryProvider, DistrictSetting
from backend.app.models.product import (
    BillOfMaterial,
    Product,
    ProductCategory,
    ProductVariant,
)
from backend.app.models.raw_material import MaterialBatch, RawMaterial
from backend.app.models.supplier import ImportOrder, ImportOrderItem, Supplier
from backend.app.models.user import Permission, Role, User
from backend.app.models.warehouse import InventoryItem, Warehouse
from backend.app.services.auth_service import AuthService

SRI_LANKA_DISTRICTS = [
    ("Colombo", "Western", Decimal("350.0"), Decimal("600.0"), 1),
    ("Gampaha", "Western", Decimal("400.0"), Decimal("650.0"), 1),
    ("Kalutara", "Western", Decimal("400.0"), Decimal("650.0"), 2),
    ("Kandy", "Central", Decimal("500.0"), Decimal("800.0"), 2),
    ("Matale", "Central", Decimal("550.0"), Decimal("850.0"), 2),
    ("Nuwara Eliya", "Central", Decimal("600.0"), Decimal("950.0"), 3),
    ("Galle", "Southern", Decimal("500.0"), Decimal("800.0"), 2),
    ("Matara", "Southern", Decimal("550.0"), Decimal("850.0"), 2),
    ("Hambantota", "Southern", Decimal("600.0"), Decimal("950.0"), 3),
    ("Jaffna", "Northern", Decimal("750.0"), Decimal("1200.0"), 3),
    ("Kilinochchi", "Northern", Decimal("750.0"), Decimal("1200.0"), 3),
    ("Mannar", "Northern", Decimal("750.0"), Decimal("1200.0"), 3),
    ("Vavuniya", "Northern", Decimal("700.0"), Decimal("1100.0"), 3),
    ("Mullaitivu", "Northern", Decimal("750.0"), Decimal("1200.0"), 3),
    ("Batticaloa", "Eastern", Decimal("650.0"), Decimal("1000.0"), 3),
    ("Ampara", "Eastern", Decimal("650.0"), Decimal("1000.0"), 3),
    ("Trincomalee", "Eastern", Decimal("650.0"), Decimal("1000.0"), 3),
    ("Kurunegala", "North Western", Decimal("500.0"), Decimal("800.0"), 2),
    ("Puttalam", "North Western", Decimal("550.0"), Decimal("850.0"), 2),
    ("Anuradhapura", "North Central", Decimal("600.0"), Decimal("950.0"), 3),
    ("Polonnaruwa", "North Central", Decimal("600.0"), Decimal("950.0"), 3),
    ("Badulla", "Uva", Decimal("650.0"), Decimal("1000.0"), 3),
    ("Monaragala", "Uva", Decimal("700.0"), Decimal("1100.0"), 3),
    ("Ratnapura", "Sabaragamuwa", Decimal("500.0"), Decimal("800.0"), 2),
    ("Kegalle", "Sabaragamuwa", Decimal("450.0"), Decimal("750.0"), 2),
]

PERMISSIONS_MAP = [
    ("dashboard:view", "View Executive Dashboard", "dashboard"),
    ("users:manage", "Manage Users and Access Control", "users"),
    ("inventory:manage", "Manage Raw Materials and Stock Transfers", "inventory"),
    ("inventory:read", "View Inventory Stock Balances", "inventory"),
    ("production:manage", "Manage Factory Work Orders & BOM", "production"),
    ("production:read", "View Production Status", "production"),
    ("products:manage", "Manage Product Catalog and Pricing", "products"),
    ("products:read", "Browse Product Catalog", "products"),
    ("customers:read", "View Customer & Dealer Records", "customers"),
    ("dealers:approve", "Approve B2B Dealer Applications", "dealers"),
    ("orders:manage", "Process and Dispatch Orders", "orders"),
    ("orders:create", "Submit B2B or Retail Orders", "orders"),
    ("orders:read", "View Order History", "orders"),
    ("finance:manage", "Process Invoices and Reconcile Payments", "finance"),
    ("finance:read", "View Invoices and Revenue", "finance"),
    ("distribution:manage", "Assign Drivers and Island Dispatches", "distribution"),
    ("ai:access", "Consult SKY FASHION AI Business Assistant", "ai"),
]

ROLES_LIST = [
    "Super Admin",
    "Admin",
    "Production Manager",
    "Product Manager",
    "Inventory Manager",
    "Sales Manager",
    "Warehouse Manager",
    "Finance Manager",
    "Delivery Manager",
    "Dealer",
    "Customer"
]

ROLE_PERMISSIONS_MAPPING = {
    "Super Admin": [
        "dashboard:view", "users:manage", "inventory:manage", "inventory:read",
        "production:manage", "production:read", "products:manage", "products:read",
        "customers:read", "dealers:approve", "orders:manage", "orders:create",
        "orders:read", "finance:manage", "finance:read", "distribution:manage",
        "ai:access"
    ],
    "Admin": [
        "dashboard:view", "users:manage", "inventory:manage", "inventory:read",
        "production:manage", "production:read", "products:manage", "products:read",
        "customers:read", "dealers:approve", "orders:manage", "orders:create",
        "orders:read", "finance:manage", "finance:read", "distribution:manage",
        "ai:access"
    ],
    "Production Manager": [
        "dashboard:view", "production:manage", "production:read",
        "inventory:read", "products:manage", "products:read", "ai:access"
    ],
    "Product Manager": [
        "dashboard:view", "production:read", "inventory:read",
        "products:manage", "products:read", "ai:access"
    ],
    "Inventory Manager": [
        "dashboard:view", "inventory:manage", "inventory:read",
        "products:manage", "products:read", "ai:access"
    ],
    "Sales Manager": [
        "dashboard:view", "orders:manage", "orders:create", "orders:read",
        "customers:read", "products:read", "finance:read", "ai:access"
    ],
    "Warehouse Manager": [
        "dashboard:view", "inventory:manage", "inventory:read",
        "orders:manage", "orders:read", "distribution:manage",
        "products:read", "ai:access"
    ],
    "Finance Manager": [
        "dashboard:view", "finance:manage", "finance:read",
        "orders:read", "customers:read", "ai:access"
    ],
    "Delivery Manager": [
        "dashboard:view", "distribution:manage", "orders:read", "ai:access"
    ],
    "Dealer": [
        "products:read", "orders:create", "orders:read"
    ],
    "Customer": [
        "products:read", "orders:create", "orders:read"
    ],
}



def initialize_system_defaults(db: Session):
    """Bootstraps permissions, roles, 25 districts, warehouses, and Super Admin."""
    # 1. Seed Permissions
    existing_perms = {p.code: p for p in db.query(Permission).all()}
    all_perms = []
    for code, name, module in PERMISSIONS_MAP:
        if code not in existing_perms:
            p = Permission(code=code, name=name, module=module)
            db.add(p)
            all_perms.append(p)
        else:
            all_perms.append(existing_perms[code])
    db.flush()

    # 2. Seed Roles & Assign Permissions
    existing_roles = {r.name: r for r in db.query(Role).all()}
    for r_name in ROLES_LIST:
        if r_name not in existing_roles:
            role = Role(name=r_name, description=f"{r_name} in SKY FASHION")
            db.add(role)
            db.flush()
            existing_roles[r_name] = role

    # Grant permissions to roles
    perm_dict = {p.code: p for p in all_perms}
    for r_name, p_codes in ROLE_PERMISSIONS_MAPPING.items():
        role = existing_roles.get(r_name)
        if role:
            for code in p_codes:
                perm = perm_dict.get(code)
                if perm and perm not in role.permissions:
                    role.permissions.append(perm)


    # 3. Seed 25 Districts of Sri Lanka
    existing_districts = {d.name for d in db.query(DistrictSetting).all()}
    for name, province, std_fee, exp_fee, days in SRI_LANKA_DISTRICTS:
        if name not in existing_districts:
            d = DistrictSetting(
                name=name,
                province=province,
                standard_delivery_fee=std_fee,
                express_delivery_fee=exp_fee,
                estimated_days=days
            )
            db.add(d)

    # 4. Seed Delivery Providers
    if db.query(DeliveryProvider).count() == 0:
        db.add(DeliveryProvider(name="Certis Lanka Courier", code="CERTIS_LK", contact_phone="+94112345678"))
        db.add(DeliveryProvider(name="Pronto Logistics", code="PRONTO_LK", contact_phone="+94112987654"))
        db.add(DeliveryProvider(name="SKY FASHION Internal Logistics Fleet", code="BIGLOOK_FLEET", contact_phone="+94771234567"))

    # 5. Seed Default Warehouses
    if db.query(Warehouse).count() == 0:
        db.add(Warehouse(
            name=settings.DEFAULT_WAREHOUSE_NAME,
            code="WH-CMB-01",
            location="124 Industrial Zone, Biyagama, Western Province",
            district="Gampaha",
            contact_phone="+94112111222"
        ))
        db.add(Warehouse(
            name="Kandy Regional Distribution Depot",
            code="WH-KDY-01",
            location="45 William Gopallawa Mawatha, Kandy",
            district="Kandy",
            contact_phone="+94812333444"
        ))

    db.commit()

    # 6. Bootstrap Initial Super Admin (abdullah10411abd@gmail.com)
    AuthService.bootstrap_super_admin(db)


def seed_demo_catalog_and_inventory(db: Session):
    """Populates realistic manufacturing and catalog data for testing and demonstrations."""
    initialize_system_defaults(db)

    # 1. Supplier
    supplier = db.query(Supplier).first()
    if not supplier:
        supplier = Supplier(
            name="Apex Textile Mills International",
            contact_person="Michael Tan",
            email="orders@apextextiles.sg",
            phone="+6567891234",
            country="Singapore",
            currency="USD",
            payment_terms="Net 30",
            address="Jurong Industrial Estate, Singapore"
        )
        db.add(supplier)
        db.flush()

    # 2. Raw Materials
    cotton_yarn = db.query(RawMaterial).filter(RawMaterial.sku == "RM-COT-001").first()
    if not cotton_yarn:
        cotton_yarn = RawMaterial(
            name="100% Combed Cotton Yarn (Count 30s)",
            sku="RM-COT-001",
            barcode="4791001001",
            category="Yarn & Fabric",
            uom="kg",
            min_stock_level=Decimal("100.0"),
            current_stock=Decimal("1500.0"),
            avg_landed_cost=Decimal("1250.0"),
            description="Grade A organic combed cotton yarn for premium apparel"
        )
        db.add(cotton_yarn)
        db.flush()

    dye_pigment = db.query(RawMaterial).filter(RawMaterial.sku == "RM-DYE-NAVY").first()
    if not dye_pigment:
        dye_pigment = RawMaterial(
            name="Deep Navy Eco Pigment",
            sku="RM-DYE-NAVY",
            barcode="4791001002",
            category="Dyes & Chemicals",
            uom="liters",
            min_stock_level=Decimal("50.0"),
            current_stock=Decimal("450.0"),
            avg_landed_cost=Decimal("2400.0"),
            description="Environmentally certified reactive liquid dye"
        )
        db.add(dye_pigment)
        db.flush()

    wh = db.query(Warehouse).first()

    # Create Material Batches
    if db.query(MaterialBatch).count() == 0:
        db.add(MaterialBatch(
            batch_number="BAT-COT-2026-001",
            raw_material_id=cotton_yarn.id,
            warehouse_id=wh.id,
            initial_quantity=Decimal("1500.0"),
            current_quantity=Decimal("1500.0"),
            landed_unit_cost=Decimal("1250.0"),
            arrival_date=date.today()
        ))
        db.add(MaterialBatch(
            batch_number="BAT-DYE-2026-001",
            raw_material_id=dye_pigment.id,
            warehouse_id=wh.id,
            initial_quantity=Decimal("450.0"),
            current_quantity=Decimal("450.0"),
            landed_unit_cost=Decimal("2400.0"),
            arrival_date=date.today()
        ))

    # 3. Product Categories
    cat_apparel = db.query(ProductCategory).filter(ProductCategory.slug == "apparel").first()
    if not cat_apparel:
        cat_apparel = ProductCategory(
            name="Premium Corporate Apparel",
            slug="apparel",
            description="Enterprise uniforms, polo shirts and branded merchandise"
        )
        db.add(cat_apparel)
        db.flush()

    # 4. Finished Product with BOM
    polo_product = db.query(Product).filter(Product.sku == "PRD-POLO-NAVY").first()
    if not polo_product:
        polo_product = Product(
            name="SKY FASHION Executive Navy Polo Shirt",
            sku="PRD-POLO-NAVY",
            barcode="4792002001",
            category_id=cat_apparel.id,
            description="Breathable executive polo crafted from combed cotton with gold accent trims.",
            cost_price=Decimal("1850.0"),
            retail_price=Decimal("3850.0"),
            wholesale_price=Decimal("2650.0"),  # Dealer price
            min_order_quantity=10,
            min_stock_alert=30,
            is_active=True
        )
        db.add(polo_product)
        db.flush()

        # Add BOM: 0.35 kg cotton yarn + 0.05 liters dye per polo
        db.add(BillOfMaterial(
            product_id=polo_product.id,
            raw_material_id=cotton_yarn.id,
            quantity_required=Decimal("0.35"),
            wastage_allowance_percent=Decimal("2.5")
        ))
        db.add(BillOfMaterial(
            product_id=polo_product.id,
            raw_material_id=dye_pigment.id,
            quantity_required=Decimal("0.05"),
            wastage_allowance_percent=Decimal("1.5")
        ))

        # Add Inventory balance in Colombo warehouse
        db.add(InventoryItem(
            warehouse_id=wh.id,
            product_id=polo_product.id,
            quantity_on_hand=350,
            quantity_reserved=0,
            quantity_available=350
        ))

    # 5. Demo Dealer Account
    dealer_user = db.query(User).filter(User.email == "dealer@lankaenterprises.lk").first()
    if not dealer_user:
        dealer_user = User(
            email="dealer@lankaenterprises.lk",
            full_name="Sunil Perera",
            phone="+94772345678",
            hashed_password=get_password_hash("Dealer@2026Pass!"),
            is_active=True,
            is_first_login_done=True
        )
        dealer_role = db.query(Role).filter(Role.name == "Dealer").first()
        if dealer_role:
            dealer_user.roles.append(dealer_role)
        db.add(dealer_user)
        db.flush()

        dealer_customer = Customer(
            user_id=dealer_user.id,
            customer_type="DEALER",
            business_name="Lanka Wholesale Distributors PLC",
            business_reg_no="PV-98765-LK",
            tax_no="TIN-4567890",
            credit_limit=Decimal("500000.0"),
            outstanding_balance=Decimal("0.0"),
            is_dealer_approved=True,
            dealer_notes="Approved premier island-wide distributor."
        )
        db.add(dealer_customer)
        db.flush()

        db.add(Address(
            customer_id=dealer_customer.id,
            label="Headquarters & Logistics Hub",
            recipient_name="Sunil Perera",
            phone="+94772345678",
            street_address="88 Galle Road, Kollupitiya",
            city="Colombo 03",
            district="Colombo",
            postal_code="00300",
            is_default=True
        ))

    db.commit()


if __name__ == "__main__":
    db = SessionLocal()
    try:
        seed_demo_catalog_and_inventory(db)
        print("SKY FASHION Enterprise demo data seeded successfully!")
    finally:
        db.close()

