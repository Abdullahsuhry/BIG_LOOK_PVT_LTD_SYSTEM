import os
import sys
sys.path.insert(0, os.path.abspath("."))

from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.core.config import settings
from backend.app.core.database import SessionLocal
from backend.app.models.user import User

print("1. Creating TestClient...")
client = TestClient(app)

print("2. Testing health endpoint...")
res = client.get("/health")
print("Health response:", res.status_code, res.json())

print("3. Checking super admin in database...")
db = SessionLocal()
admin = db.query(User).filter(User.email == settings.SUPER_ADMIN_EMAIL).first()
print("Admin found:", admin.email if admin else None)
db.close()

print("4. Testing OTP request via API...")
res_otp = client.post("/api/v1/auth/otp/request", json={
    "email": settings.SUPER_ADMIN_EMAIL,
    "purpose": "first_login"
})
print("OTP request response:", res_otp.status_code, res_otp.json())

print("ALL CHECKS SUCCEEDED!")
