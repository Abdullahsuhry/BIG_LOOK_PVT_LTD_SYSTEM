# BIG LOOK PVT LTD — Customer Order Billing Guide (Online & Offline)

Every retail POS receipt, online storefront order, and B2B wholesale dealer invoice supports **3 delivery channels** inside one unified modal (`OrderBillModal`):

1. **Offline Printing (`A4 Tax Invoice` & `80mm Thermal Slip`)**
2. **Online Delivery via Email (`SMTP` / Local Audit Log)**
3. **Online Delivery via WhatsApp (`+94 Sri Lanka Normalization` / WhatsApp Cloud API)**

---

## 1. Generating & Sending a Bill from Customer Orders

1. Navigate to **`/admin/orders`** (`Orders & Billing` in the sidebar).
2. Locate the customer's order in **Orders Queue** (or **Invoices & Payments**).
3. Click the gold **`Bill / Email / WhatsApp`** button on that row.
4. Inside the Billing Modal:
   - **Print Offline:** Toggle between **A4 Invoice** and **80mm Slip**, then click **`Print Offline`**.
   - **Send Online via Email:** Confirm or edit the customer's email address and click **`Email Bill`**. A rich HTML Tax Invoice email is dispatched via `POST /api/v1/orders/{id}/send-bill-email` and recorded in the Notifications log.
   - **Send Online via WhatsApp:** Confirm or edit the customer's Sri Lankan phone number (e.g., `0771234567` or `+94771234567`) and click **`WhatsApp`**.
     - Automatically normalizes Sri Lanka numbers (`077...` -> `9477...`).
     - Formats a clean itemized LKR WhatsApp message and opens WhatsApp Web / Desktop immediately (or dispatches directly if WhatsApp Cloud API credentials are set in `.env`).
     - Use **`Copy Text`** to copy the bill text directly to clipboard.

---

## 2. Sending Digital Bills Right After a POS Counter Sale

1. After clicking **Complete Sale & Print Receipt (`F8`)** on `/admin/pos`, the receipt dialog shows:
   - **`Print 80mm`**: Immediate counter thermal print.
   - **`Email / WhatsApp`**: Opens the customer's digital bill immediately so you can send a paperless receipt to their phone or email before they leave the counter.

---

## 3. Enabling Automated SMTP & WhatsApp Cloud API (Optional `.env`)

Add these variables to `.env` when running with live email/WhatsApp servers:

```env
# Live SMTP Email Delivery
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_TLS=true
SMTP_USER=your_shop_email@gmail.com
SMTP_PASSWORD=your_app_password

# Optional Meta WhatsApp Cloud API (Direct background send without opening wa.me)
WHATSAPP_PHONE_NUMBER_ID=123456789012345
WHATSAPP_ACCESS_TOKEN=EAAG...
```

When omitted, Email dispatches are safely captured in `logs/dev_emails.log` and WhatsApp uses zero-config `https://wa.me/94...` direct links.
