import urllib.request
import json
import sys

endpoints = [
    ("Backend Health", "http://127.0.0.1:8000/health"),
    ("Backend Products API", "http://127.0.0.1:8000/api/v1/products"),
    ("Backend Swagger UI", "http://127.0.0.1:8000/docs"),
    ("Backend OpenAPI JSON", "http://127.0.0.1:8000/api/v1/openapi.json"),
    ("Frontend Storefront Home", "http://localhost:3000"),
    ("Frontend Products Page", "http://localhost:3000/products"),
    ("Frontend Cart Page", "http://localhost:3000/cart"),
    ("Frontend Checkout Page", "http://localhost:3000/checkout"),
    ("Frontend Tracking Page", "http://localhost:3000/tracking"),
    ("Frontend Register Page", "http://localhost:3000/register"),
    ("Frontend Login / OTP Page", "http://localhost:3000/login"),
    ("Frontend Dealer Portal", "http://localhost:3000/dealers"),
    ("Frontend Admin Dashboard", "http://localhost:3000/admin"),
    ("Frontend Admin Inventory", "http://localhost:3000/admin/inventory"),
    ("Frontend Admin Manufacturing", "http://localhost:3000/admin/manufacturing"),
    ("Frontend Admin Orders", "http://localhost:3000/admin/orders"),
    ("Frontend Admin Dealers", "http://localhost:3000/admin/dealers"),
    ("Frontend Admin Distribution", "http://localhost:3000/admin/distribution"),
    ("Frontend Customer Account Portal", "http://localhost:3000/account"),
    ("Frontend Admin Users / RBAC", "http://localhost:3000/admin/users"),
    ("Frontend Admin Product Catalog", "http://localhost:3000/admin/products"),
]

print("======================================================================")
print("BIG LOOK PVT LTD - LIVE END-TO-END VERIFICATION")
print("======================================================================")

all_passed = True
for name, url in endpoints:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            status = resp.status
            content = resp.read(200).decode("utf-8", errors="ignore")
            print(f"[SUCCESS {status}] {name:30} -> {url}")
    except Exception as e:
        print(f"[FAILED]   {name:30} -> {url} : {e}")
        all_passed = False

print("======================================================================")
if all_passed:
    print("ALL 17 LIVE ENDPOINTS ARE RESPONDING WITH HTTP 200 OK!")
else:
    print("SOME ENDPOINTS FAILED")
    sys.exit(1)
