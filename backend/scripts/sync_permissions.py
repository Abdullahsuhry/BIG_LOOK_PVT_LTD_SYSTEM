import sys
import os
sys.path.insert(0, os.path.abspath("."))

from backend.app.core.database import SessionLocal
from backend.app.models.user import Role, Permission, User
from backend.app.scripts.seed_demo_data import initialize_system_defaults, ROLE_PERMISSIONS_MAPPING

db = SessionLocal()
print("Synchronizing corporate role permissions with database...")
initialize_system_defaults(db)
db.commit()

print("=" * 70)
print("UPDATED ROLE PERMISSIONS AUDIT:")
print("=" * 70)
for r in db.query(Role).all():
    perm_codes = sorted([p.code for p in r.permissions])
    print(f"Role: {r.name:20} ({len(perm_codes):2} perms) -> {', '.join(perm_codes)}")

db.close()
print("Role synchronization complete!")
