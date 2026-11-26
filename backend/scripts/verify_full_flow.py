import sys
import os
sys.path.insert(0, os.path.abspath("."))

from backend.app.core.database import SessionLocal
from backend.app.models.user import User, Role
from backend.app.schemas.auth import LoginRequest, LoginOTPVerifyRequest, UserCreate
from backend.app.schemas.customer import CustomerRegister, AddressCreate
from backend.app.schemas.product import ProductCreate
from backend.app.api.auth import login, verify_login_otp
from backend.app.api.customers import register_customer
from backend.app.api.users import create_user, list_users
from backend.app.api.products import create_product
from backend.app.api.deps import get_current_active_superuser, require_permission
from backend.app.services.email_service import DEV_SENT_EMAILS
from fastapi import HTTPException

db = SessionLocal()

print("=" * 70)
print("BIG LOOK PVT LTD - COMPLETE END-TO-END WORKFLOW & RBAC VALIDATION")
print("=" * 70)

# STEP 1: Customer Registration
print("\n[STEP 1] Testing Customer Registration Flow...")
test_cust_email = "test_shopper_2026@example.lk"
# Clean up if existing
existing_cust = db.query(User).filter(User.email == test_cust_email).first()
if existing_cust:
    from backend.app.models.customer import Customer
    cust_rec = db.query(Customer).filter(Customer.user_id == existing_cust.id).first()
    if cust_rec:
        db.delete(cust_rec)
    db.delete(existing_cust)
    db.commit()

reg_req = CustomerRegister(
    email=test_cust_email,
    password="CustomerPass2026!",
    full_name="Nimal Senanayake",
    phone="+94 77 987 6543",
    customer_type="RETAIL",
    address=AddressCreate(
        recipient_name="Nimal Senanayake",
        phone="+94 77 987 6543",
        street_address="45 Galle Road",
        city="Colombo 03",
        district="Colombo",
        label="Home",
        is_default=True
    )
)
reg_res = register_customer(data=reg_req, db=db)
print(f"SUCCESS: Customer registered: {reg_res.user.full_name} ({reg_res.customer_type})")

# STEP 2: Customer Login -> 2FA OTP Requirement -> Verification
print("\n[STEP 2] Testing Customer Login & Automatic OTP Dispatch...")
login_req = LoginRequest(email=test_cust_email, password="CustomerPass2026!")
login_res = login(data=login_req, db=db)
assert login_res.otp_required is True, "Expected otp_required to be True"
print(f"SUCCESS: Login credentials accepted. 2FA OTP required: {login_res.otp_required}")

# Find dispatched OTP from DEV_SENT_EMAILS
matching_emails = [e for e in DEV_SENT_EMAILS if e["to"] == test_cust_email]
assert len(matching_emails) > 0, "No OTP email found for registered customer!"
cust_otp = matching_emails[-1]["subject"].split(":")[-1].strip()
print(f"SUCCESS: OTP successfully dispatched to customer email: {cust_otp}")

# Verify OTP
verify_req = LoginOTPVerifyRequest(email=test_cust_email, otp=cust_otp)
token_res = verify_login_otp(data=verify_req, db=db)
assert token_res.access_token is not None
print(f"SUCCESS: OTP verified! JWT Access token generated for customer {token_res.user.email}")
assert any(r.name == "Customer" for r in token_res.user.roles)

# STEP 3: Chief Executive Administrator Login & Staff Management
print("\n[STEP 3] Testing Chief Executive Administrator Exclusivity...")
chief_email = "abdullah10411abd@gmail.com"
chief_user = db.query(User).filter(User.email == chief_email).first()
assert chief_user is not None
assert chief_user.is_superuser is True

# Chief Admin can access list_users
verified_chief = get_current_active_superuser(current_user=chief_user)
users_list = list_users(db=db, current_user=verified_chief)
print(f"SUCCESS: Chief Executive Administrator authorized to access staff list ({len(users_list)} users)")

# STEP 4: Chief Admin Provisions New Employee & Welcome Email Dispatch
print("\n[STEP 4] Chief Executive Provisions New Staff Member & Emails Credentials...")
new_emp_email = "ravi_product_manager@biglook.lk"
prior_emp = db.query(User).filter(User.email == new_emp_email).first()
if prior_emp:
    db.delete(prior_emp)
    db.commit()

staff_create_data = UserCreate(
    email=new_emp_email,
    full_name="Ravi Wickramasinghe",
    phone="+94 71 445 6677",
    password="RaviProduct@2026!",
    role_names=["Product Manager"]
)
created_emp = create_user(data=staff_create_data, db=db, current_user=verified_chief)
print(f"SUCCESS: New employee provisioned: {created_emp.full_name} with role {[r.name for r in created_emp.roles]}")

# Verify corporate credentials welcome email was dispatched
welcome_emails = [e for e in DEV_SENT_EMAILS if e["to"] == new_emp_email]
assert len(welcome_emails) > 0, "Corporate welcome credentials email was NOT sent to new employee!"
assert "RaviProduct@2026!" in welcome_emails[-1]["html"], "Password not found in welcome email!"
print(f"SUCCESS: Corporate credentials welcome email dispatched to {new_emp_email}")

# STEP 5: New Employee Logs In -> 2FA OTP -> Access Portal
print("\n[STEP 5] Testing New Employee 2FA Login Flow...")
emp_login_req = LoginRequest(email=new_emp_email, password="RaviProduct@2026!")
emp_login_res = login(data=emp_login_req, db=db)
assert emp_login_res.otp_required is True

emp_otp_emails = [e for e in DEV_SENT_EMAILS if e["to"] == new_emp_email and "Your OTP Code" in e["subject"]]
assert len(emp_otp_emails) > 0, "No OTP email sent to employee on login!"
emp_otp = emp_otp_emails[-1]["subject"].split(":")[-1].strip()
print(f"SUCCESS: 2FA OTP dispatched to employee on login: {emp_otp}")

emp_verify_req = LoginOTPVerifyRequest(email=new_emp_email, otp=emp_otp)
emp_token = verify_login_otp(data=emp_verify_req, db=db)
assert emp_token.access_token is not None
print(f"SUCCESS: Employee verified and issued session token: {emp_token.user.email}")

# STEP 6: Verify Staff & Role Management is 403 Forbidden for Employee
print("\n[STEP 6] Testing Security Boundary: Employee CANNOT Access Staff & Role Management...")
emp_user = db.query(User).filter(User.email == new_emp_email).first()
try:
    get_current_active_superuser(current_user=emp_user)
    raise AssertionError("SECURITY BREACH: Non-chief user accessed superuser dependency!")
except HTTPException as exc:
    assert exc.status_code == 403
    print(f"SUCCESS: 403 Forbidden properly enforced for employee: {exc.detail}")

# STEP 7: Product Manager CAN Add Product (products:manage)
print("\n[STEP 7] Testing Product Manager Creation of Catalog Products...")
test_prod_sku = "PRD-RAVI-001"
from backend.app.models.product import Product
prior_prod = db.query(Product).filter(Product.sku == test_prod_sku).first()
if prior_prod:
    db.delete(prior_prod)
    db.commit()

# Require permission check for products:manage
prod_checker = require_permission("products:manage")
verified_prod_mgr = prod_checker(current_user=emp_user)
assert verified_prod_mgr.id == emp_user.id
print("SUCCESS: require_permission('products:manage') passed for Product Manager!")

prod_create_data = ProductCreate(
    name="BIG LOOK Signature Oxford Shirt",
    sku=test_prod_sku,
    barcode="4798881234",
    category_id=1,
    cost_price=1650.0,
    wholesale_price=2450.0,
    retail_price=3650.0,
    description="Premium woven long-sleeve corporate shirt",
    gender="MEN",
    fabric_composition="100% Cotton",
    minimum_order_qty=1
)
created_prod = create_product(data=prod_create_data, db=db, user=verified_prod_mgr)
assert created_prod.id is not None
assert created_prod.sku == test_prod_sku
print(f"SUCCESS: Product successfully created by Product Manager! ID: {created_prod.id}, Name: {created_prod.name}")

# Clean up test product
db.delete(created_prod)
db.commit()

print("\n" + "=" * 70)
print("ALL 7 END-TO-END WORKFLOW & SECURITY BOUNDARY CHECKS PASSED PERFECTLY!")
print("=" * 70)
db.close()
