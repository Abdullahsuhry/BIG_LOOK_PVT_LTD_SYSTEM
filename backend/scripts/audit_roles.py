import sys
import os
sys.path.insert(0, os.path.abspath("."))

from backend.app.core.database import SessionLocal
from backend.app.models.user import Role, Permission, User

db = SessionLocal()
print("=" * 60)
print("ROLES AND THEIR ASSIGNED PERMISSIONS:")
print("=" * 60)
for r in db.query(Role).all():
    perm_codes = [p.code for p in r.permissions]
    print(f"Role: {r.name:22} | Permissions count: {len(perm_codes):2} | Codes: {perm_codes}")

print("\n" + "=" * 60)
print("REGISTERED USERS AND THEIR ROLES:")
print("=" * 60)
for u in db.query(User).all():
    role_names = [r.name for r in u.roles]
    print(f"User: {u.email:32} | Name: {u.full_name:20} | is_superuser: {u.is_superuser!s:5} | Roles: {role_names}")

db.close()
