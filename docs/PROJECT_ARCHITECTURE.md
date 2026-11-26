# #1. Project Architecture & System Overview: BIG LOOK PVT LTD

## Company Profile
**Company:** BIG LOOK PVT LTD  
**System:** Enterprise Manufacturing, Inventory, B2B Ordering & Island-wide Distribution Platform  
**Primary Administrator:** `abdullah10411abd@gmail.com`  
**Deployment Stage:** Local Development & Continuous Verification  

---

## Technical Stack Architecture

```
                                 [ FRONTEND TIER ]
   Next.js 14 (App Router) + React 18 + TypeScript + Tailwind CSS + Lucide Icons + Recharts
            │                                                               │
            │ REST API Calls                                                │ AI Chat & BI Streaming
            ▼                                                               ▼
 ┌────────────────────────────────────────────────────────────────────────────────────────┐
 │                              [ BACKEND API GATEWAY ]                                    │
 │                       FastAPI (Python 3.10+) + Pydantic v2                              │
 │   - Security & Argon2id Auth Middleware                                                │
 │   - Granular RBAC Permissions Engine                                                   │
 │   - Dynamic Order State Machine & Event Hooks                                          │
 └─────────────────┬────────────────────┬────────────────────┬──────────────────┬─────────┘
                   │                    │                    │                  │
                   ▼                    ▼                    ▼                  ▼
     [ LANDED COST ENGINE ]    [ FACTORY & BOM ]     [ ORDERING & DISPATCH ] [ BIG LOOK AI ]
     - Foreign FOB exchange    - Bill of Materials   - Multi-tier pricing    - Structured tools
     - Customs, freight, port  - Material reservation - 25 Sri Lanka dist.   - Read-only queries
     - Weighted average costs  - QA Inspections      - Admin Email Triggers  - Demand forecasting
                   │                    │                    │                  │
                   └────────────────────┼────────────────────┘                  │
                                        ▼                                       │
                      [ DATA PERSISTENCE & AUDIT ENGINE ]                       │
                        SQLAlchemy 2.0 ORM (30+ Tables)                         │
                        - SQLite (Zero-daemon local dev & testing)              │
                        - PostgreSQL (High-concurrency staging & cloud)         │
                        - Immutable Audit Logs & Order History                  │
                                        │                                       │
                                        ▼                                       │
                       [ NOTIFICATIONS & EXTERNAL SERVICES ]                    │
                        - SMTP Mailer / Dev Email Capture Box                   │
                        - Real-time Order Alert to abdullah10411abd@gmail.com   │
```

---

## Subsystem Details

### 1. Landed Cost & Supplier Management
- Automatically converts foreign currency FOB costs to Sri Lankan Rupees (LKR).
- Allocates freight, customs duties, port handling fees, and insurance proportionally across items based on their FOB valuation.
- Calculates moving weighted average landed cost for all raw materials upon shipment receiving into warehouse batches.

### 2. Factory Production & BOM Engine
- Products link to multi-component Bills of Materials with precision quantity definitions and wastage percentages.
- Manufacturing work orders verify stock availability across material batches and reserve materials via FIFO.
- Integrated Quality Assurance (QA) inspections log passed and defectively rejected units.
- Completing manufacturing credits finished stock to warehouses, computes exact unit production costs, and updates product cost price.

### 3. B2B Wholesale & Ordering Engine
- Multi-tier pricing: Standard Retail vs Wholesale Dealer Pricing vs Custom Contract Pricing.
- B2B Dealer registration requires administrator review before wholesale purchasing privileges are unlocked.
- Instant order confirmation commits stock reservations and generates initial unpaid invoices.
- Automated notification dispatches immediate order breakdown emails to `abdullah10411abd@gmail.com`.

### 4. Island-Wide Logistics across 25 Districts
- Complete coverage of all 25 districts of Sri Lanka: Western, Central, Southern, Northern, Eastern, North Western, North Central, Uva, and Sabaragamuwa.
- District tariff schedule configuring standard and express delivery rates and estimated transit times.
- Delivery dispatch assignment with courier fleet tracking and recipient proof of delivery recording.

### 5. BIG LOOK AI Business Assistant
- Structured, read-only analytical tool engine preventing prompt injection or arbitrary SQL execution.
- Real-time financial calculations (Today's revenue, monthly sales, all-time gross).
- Inventory replenishment alerts and demand forecasting based on recent order velocity.
