import sys
import os
sys.path.insert(0, os.path.abspath("."))

from backend.app.core.database import SessionLocal
from backend.app.models.user import User
from backend.app.api.deps import require_permission
from backend.app.api.products import create_product
from backend.app.schemas.product import ProductCreate

db = SessionLocal()
infas = db.query(User).filter(User.email == "abdabdullah350@gmail.com").first()

print("=" * 60)
print(f"Testing User: {infas.full_name} ({infas.email})")
print(f"Roles: {[r.name for r in infas.roles]}")
all_perms = set()
for r in infas.roles:
    for p in r.permissions:
        all_perms.add(p.code)
print(f"Effective Permissions: {sorted(list(all_perms))}")
print("=" * 60)

# Check if products:manage is present
assert "products:manage" in all_perms, "ERROR: products:manage is missing from Infas Hashim's roles!"
print("SUCCESS: 'products:manage' is granted to Production Manager!")

# Test dependency check
user_checker = require_permission("products:manage")
verified_user = user_checker(current_user=infas)
assert verified_user.id == infas.id
print("SUCCESS: require_permission('products:manage') passed for Infas Hashim!")

# Test creating a test product with Infas Hashim
test_sku = "TEST-INFAS-001"
# clean up any prior test product
from backend.app.models.product import Product
prior = db.query(Product).filter(Product.sku == test_sku).first()
if prior:
    db.delete(prior)
    db.commit()

product_data = ProductCreate(
    name="Infas Production Line Polo",
    sku=test_sku,
    barcode="4791009999",
    category_id=1,
    cost_price=1500.0,
    wholesale_price=2200.0,
    retail_price=3200.0,
    description="Created by Production Manager Infas Hashim"
)

created_product = create_product(data=product_data, db=db, user=infas)
print(f"SUCCESS: Product created successfully! ID: {created_product.id}, Name: {created_product.name}, SKU: {created_product.sku}")

db.close()
print("ALL TESTS PASSED! Production Manager / Product Manager can add products seamlessly!")
