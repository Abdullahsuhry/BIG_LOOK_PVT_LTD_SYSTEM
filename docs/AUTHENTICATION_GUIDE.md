# Authentication & First-Login OTP Guide: BIG LOOK PVT LTD

## Super Administrator Bootstrap
The system provisions the initial super-administrator through a secure environment bootstrap mechanism rather than an insecure open signup.

- **Designated Primary Administrator Email:** `abdullah10411abd@gmail.com`
- **Initial Account State:** `is_active = True`, `is_superuser = True`, `is_first_login_done = False`, `hashed_password = None`

---

## First-Login Protocol (Step-by-Step)

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Primary Administrator
    participant UI as Frontend Web Client
    participant API as FastAPI Auth Service
    participant Crypto as Argon2id & Hash Engine
    participant Mail as Email / Mailpit Service
    participant DB as Database (Users & OTP)

    Admin->>UI: Enters registered email (abdullah10411abd@gmail.com)
    UI->>API: POST /api/v1/auth/otp/request
    API->>Crypto: Generate 6-digit random code (secrets.randbelow)
    API->>Crypto: Hash code using SHA-256 with salt & secret key
    API->>DB: Store hashed code with 5-minute expiry & max 3 attempts
    API->>Mail: Dispatch styled email containing 6-digit code
    API-->>UI: 200 OK ("OTP sent to registered email")
    Admin->>Mail: Opens email, retrieves 6-digit code
    Admin->>UI: Enters OTP, new password, and confirms password
    UI->>API: POST /api/v1/auth/setup-password
    API->>Crypto: Verify OTP hash, expiry, and attempt limits
    API->>Crypto: Hash new password using Argon2id
    API->>DB: Set hashed_password, mark is_first_login_done = True
    API->>API: Issue JWT Access & Refresh Tokens
    API-->>UI: 200 OK (Tokens + Admin Profile)
    UI-->>Admin: Redirect to /admin Executive Dashboard
```

---

## Subsequent Logins
After first login is completed:
1. Administrator logs in using email and password via `POST /api/v1/auth/login`.
2. Password is verified against Argon2id hash.
3. System verifies account status and returns signed JWT session tokens.
4. If password reset is required, the identical OTP flow validates identity before password changes are permitted.
