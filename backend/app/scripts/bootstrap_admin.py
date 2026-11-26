import sys
from backend.app.core.config import settings
from backend.app.core.database import Base, SessionLocal, engine
from backend.app.scripts.seed_demo_data import initialize_system_defaults
from backend.app.services.auth_service import AuthService


def run_bootstrap():
    print(f"=== BIG LOOK PVT LTD: Enterprise Admin Bootstrap ===")
    print(f"Target Primary Administrator Email: {settings.SUPER_ADMIN_EMAIL}")

    # Ensure tables exist
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        # Initialize default roles, permissions, districts, warehouses
        initialize_system_defaults(db)

        admin = AuthService.bootstrap_super_admin(db)
        print(f"[OK] Administrator record verified (ID: {admin.id}, Name: {admin.full_name})")
        print(f"[STATUS] is_active: {admin.is_active}, is_first_login_done: {admin.is_first_login_done}")

        if not admin.is_first_login_done or not admin.hashed_password:
            print("\n[FIRST-LOGIN REQUIRED]")
            print(f"The administrator '{admin.email}' has not yet completed first-time OTP verification.")
            print("Requesting initial OTP code dispatch...")
            res = AuthService.request_otp(db, email=admin.email, purpose="first_login")
            print(f"[SUCCESS] {res[1]}")
            print("Check your inbox (or local 'logs/dev_emails.log' if Mailpit is not active).")
        else:
            print("[ACTIVE] Administrator account is already verified and has an active password.")

    except Exception as e:
        print(f"[ERROR] Bootstrap failed: {e}")
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    run_bootstrap()

