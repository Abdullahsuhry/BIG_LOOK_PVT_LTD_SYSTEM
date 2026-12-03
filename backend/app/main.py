import logging
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from backend.app.api import (
    ai_assistant,
    analytics,
    auth,
    customers,
    daily_summary,
    dashboard,
    distribution,
    expenses,
    invoices,
    license as license_api,
    notifications,
    orders,
    production,
    products,
    purchases,
    raw_materials,
    returns,
    settings as settings_api,
    stock_prediction,
    suppliers,
    terminals as terminals_api,
    users,
    warehouses,
)
from backend.app.api.deps import get_db
from backend.app.core.config import settings
from backend.app.core.database import Base, SessionLocal, engine
from backend.app.scripts.seed_demo_data import initialize_system_defaults
from backend.app.services import license_service, terminal_service

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("big_look")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initializes database schema and bootstraps initial enterprise entities."""
    logger.info("Initializing database schema...")
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        initialize_system_defaults(db)
        logger.info("System bootstrap defaults and permissions verified.")
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/api/v1/openapi.json",
    lifespan=lifespan
)


@app.middleware("http")
async def enforce_developer_license(request: Request, call_next):
    """Blocks business API endpoints on suspended global license (402) or disabled terminal (403)."""
    path = request.url.path
    license_exempt = f"{settings.API_V1_STR}/system/license"
    terminals_prefix = f"{settings.API_V1_STR}/system/terminals"
    if (
        request.method == "OPTIONS"
        or path in {"/", "/health", "/docs", "/redoc", "/api/v1/openapi.json"}
        or path.startswith("/uploads")
        or path.startswith(license_exempt)
        or not path.startswith(settings.API_V1_STR)
    ):
        return await call_next(request)

    db_dep = app.dependency_overrides.get(get_db, get_db)
    db_gen = db_dep()
    db = next(db_gen)
    terminal_allowed = True
    blocked_terminal = None
    try:
        license_state = license_service.get_license_status(db)
        if license_state.get("is_active", True) and not path.startswith(terminals_prefix):
            terminal_allowed, blocked_terminal = terminal_service.check_terminal_access(
                db,
                terminal_id=request.headers.get("x-terminal-id"),
                ip_address=terminal_service.extract_client_ip(request),
            )
    finally:
        db_gen.close()

    if not license_state.get("is_active", True):
        return JSONResponse(
            status_code=402,
            content={
                "detail": license_state.get("reason")
                or "System access is suspended. Please contact the developer.",
                "license": license_state,
            },
        )

    if not terminal_allowed and blocked_terminal is not None:
        reason = (
            blocked_terminal.disabled_reason
            or terminal_service.DEFAULT_TERMINAL_DISABLED_REASON
        )
        return JSONResponse(
            status_code=403,
            content={
                "detail": reason,
                "terminal_disabled": True,
                "terminal": terminal_service.serialize_terminal(blocked_terminal),
            },
        )

    return await call_next(request)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "company": "BIG LOOK PVT LTD",
        "system": "Enterprise Manufacturing, Inventory, B2B Ordering & Distribution Management Platform",
        "status": "OPERATIONAL",
        "version": "1.0.0",
        "docs": "/docs",
        "admin_email": settings.SUPER_ADMIN_EMAIL
    }


@app.get("/health")
def healthcheck():
    return {"status": "HEALTHY", "database": "CONNECTED"}


# Mount API V1 Routers
app.include_router(auth.router, prefix=f"{settings.API_V1_STR}/auth", tags=["Authentication & OTP"])
app.include_router(users.router, prefix=f"{settings.API_V1_STR}/users", tags=["Users & RBAC"])
app.include_router(suppliers.router, prefix=f"{settings.API_V1_STR}/suppliers", tags=["Imports & Suppliers"])
app.include_router(raw_materials.router, prefix=f"{settings.API_V1_STR}/raw-materials", tags=["Raw Material Inventory"])
app.include_router(products.router, prefix=f"{settings.API_V1_STR}/products", tags=["Product Catalog"])
app.include_router(production.router, prefix=f"{settings.API_V1_STR}/production", tags=["Factory & Manufacturing"])
app.include_router(warehouses.router, prefix=f"{settings.API_V1_STR}/warehouses", tags=["Warehouses & Stock Transfers"])
app.include_router(customers.router, prefix=f"{settings.API_V1_STR}/customers", tags=["Customers & Dealers"])
app.include_router(orders.router, prefix=f"{settings.API_V1_STR}/orders", tags=["B2B & B2C Ordering"])
app.include_router(invoices.router, prefix=f"{settings.API_V1_STR}/invoices", tags=["Invoicing & Payments"])
app.include_router(distribution.router, prefix=f"{settings.API_V1_STR}/distribution", tags=["Island-wide Distribution"])
app.include_router(dashboard.router, prefix=f"{settings.API_V1_STR}/dashboard", tags=["Executive Dashboard"])
app.include_router(stock_prediction.router, prefix=f"{settings.API_V1_STR}/stock-prediction", tags=["Smart Stock Prediction"])
app.include_router(analytics.router, prefix=f"{settings.API_V1_STR}/analytics", tags=["Product Sales Analytics"])
app.include_router(daily_summary.router, prefix=f"{settings.API_V1_STR}/daily-summary", tags=["Daily Business Summary"])
app.include_router(expenses.router, prefix=f"{settings.API_V1_STR}/expenses", tags=["Operating Expenses"])
app.include_router(returns.router, prefix=f"{settings.API_V1_STR}/returns", tags=["Order Returns & Restocking"])
app.include_router(purchases.router, prefix=f"{settings.API_V1_STR}/purchases", tags=["Supplier Purchase Orders"])
app.include_router(settings_api.router, prefix=f"{settings.API_V1_STR}/settings", tags=["Application Settings & Backup"])
app.include_router(license_api.router, prefix=f"{settings.API_V1_STR}/system/license", tags=["Developer License Control"])
app.include_router(terminals_api.router, prefix=f"{settings.API_V1_STR}/system/terminals", tags=["Client Terminal & Monitor Control"])
app.include_router(notifications.router, prefix=f"{settings.API_V1_STR}/notifications", tags=["Notifications & Live Alerts"])
app.include_router(ai_assistant.router, prefix=f"{settings.API_V1_STR}/ai", tags=["BIG LOOK AI Assistant"])

# Mount Static File Uploads Directory
os.makedirs(os.path.join(settings.UPLOAD_DIR, "products"), exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

