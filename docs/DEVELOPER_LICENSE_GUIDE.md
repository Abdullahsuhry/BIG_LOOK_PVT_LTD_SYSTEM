# Developer License & Access Control Guide (Payment Hold Protection)

This system includes a built-in **Developer License & Payment Hold Control** mechanism designed to protect you when deploying on an installment/half-payment basis.

> **Important Guarantee:** Locking or suspending the system **blocks API requests (HTTP `402 Payment Required`) and displays a full-screen Suspension Notice**, while **preserving 100% of the shop's database records** (`big_look.db`: products, sales, customers, invoices, suppliers). Once the client pays the remaining balance, unlocking restores immediate access.

---

## Method 1 — Hidden Developer Console (Direct / LAN Access)

A dedicated hidden page (not listed in any Admin or Storefront navigation menu) is built into the frontend:

- **URL:** `http://<SHOP-SERVER-IP>:3000/developer-control` (or `http://localhost:3000/developer-control`)
- **Authentication:** Requires your `DEVELOPER_MASTER_KEY` (configured via environment variable `DEVELOPER_MASTER_KEY`, default `BIGLOOK_DEV_MASTER_2026` — **change this before delivering to the client!**).
- **What you can do there:**
  1. Click **Suspend / Lock Access** to immediately disable all POS, Admin, Inventory, and Billing endpoints.
  2. Set a custom **Reason / Payment Notice** shown to the client.
  3. Set an **Auto-Lock Expiry Date** (`expires_at`, e.g., the final payment due date).
  4. Update **Developer Name & Contact Details** shown on the lock screen.
  5. Click **Activate / Unlock** once payment clears.

---

## Method 2 — Automatic Payment Due-Date Lock (Zero Contact Needed)

Before handing the laptop/server to a client who paid 50% upfront, set a trial/installment due date in the server environment (`.env`):

```env
LICENSE_EXPIRES_AT=2026-12-31
DEVELOPER_MASTER_KEY=YourSecretKeyHere!987
DEVELOPER_NAME=Your Name / Studio
DEVELOPER_CONTACT=+94 77 XXX XXXX / billing@yourdomain.com
```

- The system runs normally until `2026-12-31 23:59:59`.
- As soon as the date passes, the backend automatically switches to `SUSPENDED` (`source: "expiry"`) and locks the UI.
- Once full payment is received, either clear `LICENSE_EXPIRES_AT` or enter your `DEVELOPER_MASTER_KEY` in the **Developer Unlock** prompt directly on the lock screen (and clear the date inside `/developer-control`).

---

## Method 3 — Remote Internet Kill-Switch (Lock From Anywhere)

If the shop PC has internet access (even intermittently), you can control access remotely from your own phone or laptop using a private/raw JSON URL (such as an unlisted GitHub Gist or private server endpoint):

1. Host a small JSON file returning:
   ```json
   {
     "status": "ACTIVE",
     "reason": "",
     "developer_name": "Your Name",
     "developer_contact": "+94 77 XXX XXXX"
   }
   ```
2. Set `REMOTE_LICENSE_URL` in the server `.env`:
   ```env
   REMOTE_LICENSE_URL=https://gist.githubusercontent.com/<user>/<id>/raw/license.json
   ```
3. To disable the client remotely, update the JSON to:
   ```json
   {
     "status": "SUSPENDED",
     "reason": "Final milestone payment overdue. Please settle balance to resume POS operations."
   }
   ```
4. Within 5 minutes (cache TTL), the backend fetches the status **and persists an HMAC-signed lock inside `CompanySetting`**. Even if the client disconnects Wi-Fi afterwards, the system remains locked until you unlock it with `DEVELOPER_MASTER_KEY`.

---

## Method 4 — Direct `.env` Lock (Server / Remote Desktop Access)

If you connect via AnyDesk / RustDesk / TeamViewer / SSH to the shop server, set:

```env
SYSTEM_LICENSE_STATUS=SUSPENDED
```
and restart the backend server. To restore, change it back to `ACTIVE`.

---

## Security Hardening Checklist Before Client Handover

1. **Change `DEVELOPER_MASTER_KEY`** in your `.env` (never keep the default `BIGLOOK_DEV_MASTER_2026`).
2. **Database Tamper Protection:** License records in `CompanySetting` (`dev_license_*`) are signed using **HMAC-SHA256** with `DEVELOPER_MASTER_KEY` and hidden from `/api/v1/settings`. If a client edits `big_look.db` manually in SQLite Browser, signature verification fails and keeps the system locked.
3. **Production Deployment:** Build the frontend (`npm run build`) and protect server `.env` / OS Administrator privileges if handing over hardware directly to a non-technical client.
