# API Documentation: BIG LOOK PVT LTD

The API is built using **FastAPI** with auto-generated OpenAPI v3 schemas.
- Interactive Swagger UI: `http://localhost:8000/docs`
- ReDoc UI: `http://localhost:8000/redoc`
- OpenAPI JSON: `http://localhost:8000/api/v1/openapi.json`

---

## Endpoint Reference

### 1. Authentication & Security (`/api/v1/auth`)
| Method | Path | Description | Access |
|---|---|---|---|
| `POST` | `/api/v1/auth/bootstrap` | Provisions or verifies primary super admin | Public / Controlled |
| `POST` | `/api/v1/auth/otp/request` | Dispatches 6-digit cryptographic OTP to email | Public / Rate-limited |
| `POST` | `/api/v1/auth/otp/verify` | Verifies OTP code within 5-minute expiry | Public / Attempt-limited |
| `POST` | `/api/v1/auth/setup-password` | Sets Argon2id password & activates account | OTP Verified |
| `POST` | `/api/v1/auth/login` | Email & password authentication | Public |
| `GET` | `/api/v1/auth/me` | Returns authenticated user profile & permissions | Bearer Token |

### 2. Imports & Suppliers (`/api/v1/suppliers`)
| Method | Path | Description | Access |
|---|---|---|---|
| `GET` | `/api/v1/suppliers` | Lists registered international suppliers | Authenticated |
| `POST` | `/api/v1/suppliers` | Creates new supplier entry | `inventory:manage` |
| `GET` | `/api/v1/suppliers/imports` | Lists import shipments and expenses | Authenticated |
| `POST` | `/api/v1/suppliers/imports` | Creates import PO with customs & freight | `inventory:manage` |
| `POST` | `/api/v1/suppliers/imports/{id}/receive` | Calculates landed cost, creates batches, credits stock | `inventory:manage` |

### 3. Raw Materials (`/api/v1/raw-materials`)
| Method | Path | Description | Access |
|---|---|---|---|
| `GET` | `/api/v1/raw-materials` | Lists raw materials with stock & unit costs | Authenticated |
| `POST` | `/api/v1/raw-materials` | Registers new raw material SKU | `inventory:manage` |
| `GET` | `/api/v1/raw-materials/batches` | Lists FIFO material batches | Authenticated |
| `GET` | `/api/v1/raw-materials/alerts` | Identifies buffer threshold breaches | Authenticated |

### 4. Product Catalog (`/api/v1/products`)
| Method | Path | Description | Access |
|---|---|---|---|
| `GET` | `/api/v1/products` | Lists products with category/search filters | Public |
| `GET` | `/api/v1/products/{id}` | Single product with BOM & variant breakdown | Public |
| `POST` | `/api/v1/products` | Creates finished product with pricing & BOM | `products:manage` |
| `GET` | `/api/v1/products/categories` | Lists category hierarchies | Public |

### 5. Factory & Manufacturing (`/api/v1/production`)
| Method | Path | Description | Access |
|---|---|---|---|
| `GET` | `/api/v1/production` | Lists work orders with manufacturing status | Authenticated |
| `POST` | `/api/v1/production` | Schedules work order for finished product | `production:manage` |
| `POST` | `/api/v1/production/{id}/reserve` | Verifies BOM & reserves raw material batches | `production:manage` |
| `POST` | `/api/v1/production/{id}/start` | Transitions work order into active manufacturing | `production:manage` |
| `POST` | `/api/v1/production/{id}/qa` | Records floor quality inspection (Passed vs Rejected) | Authenticated |
| `POST` | `/api/v1/production/{id}/complete` | Deposits finished stock, updates unit cost price | `production:manage` |

### 6. B2B & Retail Orders (`/api/v1/orders`)
| Method | Path | Description | Access |
|---|---|---|---|
| `GET` | `/api/v1/orders/cart` | Gets user active shopping cart | Authenticated |
| `POST` | `/api/v1/orders/cart/items` | Adds product to cart | Authenticated |
| `POST` | `/api/v1/orders/checkout` | Commits cart, reserves stock, dispatches admin email | Authenticated |
| `GET` | `/api/v1/orders` | Lists orders (Staff sees all, customer sees own) | Authenticated |
| `PATCH` | `/api/v1/orders/{id}/status` | Updates status lifecycle (DISPATCHED, DELIVERED) | `orders:manage` |

### 7. Island Distribution (`/api/v1/distribution`)
| Method | Path | Description | Access |
|---|---|---|---|
| `GET` | `/api/v1/distribution/districts` | Returns 25 Sri Lanka districts tariff schedule | Public |
| `GET` | `/api/v1/distribution/deliveries` | Lists courier dispatches & transit status | Authenticated |
| `POST` | `/api/v1/distribution/assign` | Assigns driver/courier & generates delivery note | `distribution:manage` |
| `POST` | `/api/v1/distribution/proof-of-delivery` | Records recipient signature/proof & completes order | `distribution:manage` |

### 8. Executive Analytics & AI Assistant
| Method | Path | Description | Access |
|---|---|---|---|
| `GET` | `/api/v1/dashboard/metrics` | Real-time database KPI calculations | `dashboard:view` |
| `GET` | `/api/v1/ai/status` | Operational status of AI business engine | Authenticated |
| `POST` | `/api/v1/ai/chat` | Executes structured read-only business tools | `ai:access` |
