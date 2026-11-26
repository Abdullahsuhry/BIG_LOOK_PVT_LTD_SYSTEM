# BIG LOOK PVT LTD – Enterprise Management System

> **Enterprise Manufacturing, Inventory, B2B Ordering & Island-wide Distribution Platform**  
> **Company:** BIG LOOK PVT LTD  
> **Primary Administrator:** `abdullah10411abd@gmail.com`  
> **Local Deployment Status:** Operational & Fully Tested End-to-End  

---

## Key Highlights

- **Factory & Bill of Materials (BOM):** Multi-component material recipes, FIFO batch reservation, wastage calculation, QA inspections, and exact production unit costing.
- **Import & Landed Cost Engine:** Converts foreign currency purchases to LKR and allocates freight, customs duties, port charges, and insurance across received material batches.
- **B2B Wholesale & Ordering:** Multi-tier pricing (Retail, Wholesale Dealer, Custom Contract), credit limits, and instant admin notification emails to `abdullah10411abd@gmail.com`.
- **Island-wide Logistics (25 Districts):** Complete logistics management covering every district in Sri Lanka with standardized tariffs, carrier assignments, and proof of delivery.
- **BIG LOOK AI Business Assistant:** Autonomous BI assistant equipped with structured, read-only tools for sales analytics, stock replenishment, and factory scheduling.
- **Argon2id Authentication & First-Login OTP:** Cryptographically hashed 6-digit OTP verification bootstrap for `abdullah10411abd@gmail.com` with rate limiting and OWASP alignment.

---

## Quick Start (Local Run)

### 1. Launch All Services (One Click)
Double-click `start_all.bat` or run:
```powershell
.\start_all.bat
```
- **Backend API:** `http://127.0.0.1:8000` (Interactive Docs: `http://127.0.0.1:8000/docs`)
- **Frontend Application:** `http://localhost:3000`

### 2. Administrator First-Time Login
1. Open `http://localhost:3000/login`
2. Select the **"First-Login OTP Setup"** tab.
3. Registered email `abdullah10411abd@gmail.com` is pre-populated.
4. Click **"Send 6-Digit OTP"**.
5. Retrieve code from inbox (or `logs/dev_emails.log`).
6. Enter code, set password, and log in to the Executive Dashboard at `http://localhost:3000/admin`.

### 3. Run Automated Tests
```powershell
$env:PYTHONPATH="."
.\.venv\Scripts\python.exe -m pytest tests/backend/ -v
```
All 12 subsystem tests pass with 100% fidelity.

---

## Documentation Index
- [Project Architecture](docs/PROJECT_ARCHITECTURE.md)
- [Database Schema (30+ Tables)](docs/DATABASE_SCHEMA.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Local Setup Guide](docs/LOCAL_SETUP.md)
- [Authentication & OTP Guide](docs/AUTHENTICATION_GUIDE.md)
- [Email Configuration](docs/EMAIL_CONFIGURATION.md)
- [BIG LOOK AI Guide](docs/AI_AGENT_GUIDE.md)
- [Security Checklist](docs/SECURITY_CHECKLIST.md)
- [Test Report](docs/TEST_REPORT.md)
- [Future Cloud Deployment Guide](docs/FUTURE_DEPLOYMENT_GUIDE.md)
