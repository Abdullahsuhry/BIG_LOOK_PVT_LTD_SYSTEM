# Security Checklist & OWASP Alignment: BIG LOOK PVT LTD

The platform follows rigorous defense-in-depth principles aligned with OWASP Top 10 recommendations.

---

## Security Verification Checklist

| Security Control | Implementation Details | Status |
|---|---|---|
| **Admin Bootstrap Protection** | Single controlled bootstrap mechanism for `abdullah10411abd@gmail.com`. Open registration for admin roles is strictly prohibited. | Verified |
| **Password Hashing** | Argon2id cryptographic hashing with enterprise memory and time costs. | Verified |
| **OTP Security** | Cryptographically random 6-digit codes (`secrets.randbelow`), stored as SHA-256 hashes with salts. Raw OTPs never stored in database or exposed in responses. | Verified |
| **OTP Expiry & Attempt Limits** | 5-minute time-to-live, max 3 verification attempts, 60-second resend cooldown rate limiting. | Verified |
| **Role-Based Access Control (RBAC)** | Backend permission checks via FastAPI dependency injection. UI menu hiding is paired with server-side authorization enforcement. | Verified |
| **Data Isolation** | Cross-customer data access prevention: customers can only access their own orders and addresses. | Verified |
| **SQL Injection Prevention** | Full parameterized queries via SQLAlchemy 2.0 ORM. Zero raw SQL string concatenation. | Verified |
| **Financial Integrity** | Strict `Numeric(14, 2)` / `Decimal` usage across all monetary fields. Floating-point arithmetic for currency is prohibited. | Verified |
| **Negative Stock Prevention** | Database row locking (`with_for_update()`) and explicit stock availability checks before reservation. | Verified |
| **AI Safeguards** | Read-only structured business tools. AI cannot execute arbitrary SQL or bypass user permissions. Tool invocations logged to `ai_tool_logs`. | Verified |
| **CORS Configuration** | Restricted to authorized frontend origins (`localhost:3000`). | Verified |
| **Audit Logging** | High-consequence actions logged to `audit_logs` and `order_status_history`. | Verified |
