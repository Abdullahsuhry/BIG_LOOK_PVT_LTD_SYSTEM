# Email Configuration & Notifications Guide: BIG LOOK PVT LTD

The system features an enterprise email notification engine supporting live SMTP delivery and a zero-failure local development capture mode.

---

## 1. Supported Notification Triggers

| Event | Recipient | Content Description |
|---|---|---|
| **Admin New Order Alert** | `abdullah10411abd@gmail.com` | Order number, customer/dealer name, phone, item breakdown, line prices, grand total, payment mode, delivery address across 25 districts, authenticated link to admin order page |
| **First-Login / Reset OTP** | User / Admin Email | Cryptographically secure 6-digit code with 5-minute expiration |
| **Dealer Approval Decision** | B2B Dealer Email | Partnership approval notice, wholesale catalog activation, authorized credit line |
| **Order Status Update** | Customer Email | Progression through Confirmed, Dispatched, In-Transit, and Delivered |

---

## 2. Configuration Parameters (.env)

```env
# Production SMTP Example (e.g. Amazon SES, SendGrid, Mailgun, Google Workspace)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="notifications@biglook.lk"
SMTP_PASSWORD="your-secure-app-password"
SMTP_TLS=true
SMTP_SSL=false
EMAILS_FROM_EMAIL="notifications@biglook.lk"
EMAILS_FROM_NAME="BIG LOOK PVT LTD"
DEV_EMAIL_CAPTURE=false
```

---

## 3. Local Development Capture Mode (`DEV_EMAIL_CAPTURE=true`)

When developing locally without live SMTP credentials:
1. Emails are captured to an in-memory inspection buffer (`DEV_SENT_EMAILS`) for automated testing.
2. Full HTML emails are appended to `logs/dev_emails.log`.
3. Outgoing requests are completely non-blocking, ensuring zero timeouts and zero failed order placements.
4. When Mailpit is running (via `docker compose up mailpit`), messages are captured in the Mailpit web interface at `http://localhost:8025`.
