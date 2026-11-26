# Local Setup & Operation Guide: BIG LOOK PVT LTD

Follow these exact steps to run the complete BIG LOOK PVT LTD system locally.

---

## 1. Prerequisites
- **Python:** 3.10+
- **Node.js:** v18+ (Node v22 installed)
- **npm:** 10+ (npm 11 installed)

---

## 2. Quick Start (One-Click Launchers)

Double-click the pre-configured Windows batch scripts in the project root:

1. **`start_all.bat`**: Launches both the FastAPI backend and Next.js frontend in separate consoles.
2. Or run them individually:
   - `start_backend.bat`: Launches FastAPI on `http://127.0.0.1:8000`
   - `start_frontend.bat`: Launches Next.js on `http://localhost:3000`

---

## 3. Manual Step-by-Step Command Line Execution

### Step A: Start the Backend API
```powershell
# Open terminal in project root
.\.venv\Scripts\activate

# Run database setup & admin bootstrap
python -m backend.app.scripts.bootstrap_admin

# Start backend server
python backend\scripts\run_server.py
```
- API Base: `http://127.0.0.1:8000`
- Interactive Swagger Documentation: `http://127.0.0.1:8000/docs`

### Step B: Start the Next.js Frontend
```powershell
# Open a second terminal in project root
cd frontend
npm run dev
```
- Frontend Storefront & Admin: `http://localhost:3000`

---

## 4. First-Time Administrator Login
1. Navigate to: `http://localhost:3000/login`
2. Click the **"First-Login OTP Setup"** tab.
3. The registered administrator email `abdullah10411abd@gmail.com` is pre-filled.
4. Click **"Send 6-Digit OTP"**.
5. Check your inbox (or view `logs/dev_emails.log` in local development).
6. Enter the 6-digit code, create a strong password, and click **"Activate Account & Login"**.
7. The system redirects directly to the Executive Admin Dashboard at `http://localhost:3000/admin`.

---

## 5. Running the Automated Test Suite
```powershell
$env:PYTHONPATH="."
.\.venv\Scripts\python.exe -m pytest tests/backend/ -v
```
All 12 subsystem tests will execute and pass in under 2 seconds.
