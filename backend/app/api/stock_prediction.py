import datetime
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from backend.app.api.deps import get_db, get_current_user, require_permission
from backend.app.models.forecast import ReorderRecommendation, StockForecast
from backend.app.models.product import Product
from backend.app.models.purchases import PurchaseOrder, PurchaseOrderItem
from backend.app.models.user import User
from backend.app.models.warehouse import Warehouse
from backend.app.services.prediction_service import StockPredictionService

router = APIRouter()


class ForecastOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    product_sku: str
    category_name: Optional[str]
    current_stock: int
    avg_daily_sales: float
    sales_7d: int
    sales_30d: int
    sales_90d: int
    trend_percent: float
    estimated_days_remaining: Optional[int]
    predicted_stockout_date: Optional[datetime.date]
    min_stock_level: int
    incoming_po_stock: int
    recommended_reorder_qty: int
    risk_level: str
    calculation_notes: Optional[str]
    last_calculated_at: datetime.datetime

    class Config:
        from_attributes = True


class ReorderApproveRequest(BaseModel):
    approved_qty: Optional[int] = None
    suggested_supplier_id: Optional[int] = None


class ReorderRejectRequest(BaseModel):
    rejection_reason: str


@router.get("/forecasts", response_model=List[ForecastOut])
def get_stock_forecasts(
    risk_level: Optional[str] = None,
    category_id: Optional[int] = None,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """
    Returns smart stock prediction forecasts calculated from actual sales history.
    """
    # If no forecasts exist yet, run an initial calculation automatically
    existing_count = db.query(StockForecast).count()
    if existing_count == 0:
        StockPredictionService.calculate_all_forecasts(db)

    query = (
        db.query(StockForecast)
        .join(Product, StockForecast.product_id == Product.id)
        .options(joinedload(StockForecast.product).joinedload(Product.category))
        .filter(Product.is_active == True)
    )

    if risk_level:
        query = query.filter(StockForecast.risk_level == risk_level.upper())

    if category_id:
        query = query.filter(Product.category_id == category_id)

    if search:
        s = f"%{search}%"
        query = query.filter((Product.name.ilike(s)) | (Product.sku.ilike(s)))

    # Order by risk severity: CRITICAL first, then HIGH, then MEDIUM, then NORMAL
    forecasts = query.order_by(
        StockForecast.current_stock.asc(),
        StockForecast.estimated_days_remaining.asc().nullslast()
    ).offset(skip).limit(limit).all()

    results = []
    for f in forecasts:
        results.append(
            ForecastOut(
                id=f.id,
                product_id=f.product_id,
                product_name=f.product.name,
                product_sku=f.product.sku,
                category_name=f.product.category.name if f.product.category else None,
                current_stock=f.current_stock,
                avg_daily_sales=float(f.avg_daily_sales or 0.0),
                sales_7d=f.sales_7d,
                sales_30d=f.sales_30d,
                sales_90d=f.sales_90d,
                trend_percent=float(f.trend_percent or 0.0),
                estimated_days_remaining=f.estimated_days_remaining,
                predicted_stockout_date=f.predicted_stockout_date,
                min_stock_level=f.min_stock_level,
                incoming_po_stock=f.incoming_po_stock,
                recommended_reorder_qty=f.recommended_reorder_qty,
                risk_level=f.risk_level,
                calculation_notes=f.calculation_notes,
                last_calculated_at=f.last_calculated_at
            )
        )
    return results


@router.post("/calculate")
def recalculate_forecasts(
    product_id: Optional[int] = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """
    Triggers re-analysis of historical sales to update all stock prediction forecasts.
    """
    if product_id:
        product = db.query(Product).filter(Product.id == product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail="Product not found")
        StockPredictionService.calculate_forecast_for_product(db, product)
        db.commit()
        return {"status": "SUCCESS", "message": f"Forecast updated for product {product.name}."}
    else:
        count = StockPredictionService.calculate_all_forecasts(db)
        return {"status": "SUCCESS", "message": f"Successfully calculated predictions for {count} products."}


@router.get("/reorders")
def list_reorder_recommendations(
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db)
):
    """Lists reorder recommendations generated by the prediction engine."""
    query = (
        db.query(ReorderRecommendation)
        .join(Product, ReorderRecommendation.product_id == Product.id)
        .options(
            joinedload(ReorderRecommendation.product),
            joinedload(ReorderRecommendation.suggested_supplier),
            joinedload(ReorderRecommendation.reviewed_by)
        )
    )
    if status_filter:
        query = query.filter(ReorderRecommendation.status == status_filter.upper())

    records = query.order_by(ReorderRecommendation.id.desc()).all()
    results = []
    for r in records:
        results.append({
            "id": r.id,
            "product_id": r.product_id,
            "product_name": r.product.name,
            "product_sku": r.product.sku,
            "recommended_qty": r.recommended_qty,
            "approved_qty": r.approved_qty,
            "estimated_cost": float(r.estimated_cost or 0),
            "status": r.status,
            "suggested_supplier_id": r.suggested_supplier_id,
            "suggested_supplier_name": r.suggested_supplier.name if r.suggested_supplier else None,
            "reviewed_by_name": r.reviewed_by.full_name if r.reviewed_by else None,
            "reviewed_at": r.reviewed_at.isoformat() if r.reviewed_at else None,
            "rejection_reason": r.rejection_reason,
            "purchase_order_id": r.purchase_order_id,
            "created_at": r.created_at.isoformat()
        })
    return results


@router.post("/reorders/{id}/approve")
def approve_reorder_recommendation(
    id: int,
    payload: ReorderApproveRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """Allows store owner or stock manager to approve a reorder recommendation."""
    rec = db.query(ReorderRecommendation).filter(ReorderRecommendation.id == id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation not found")

    rec.status = "APPROVED"
    if payload.approved_qty is not None and payload.approved_qty > 0:
        rec.approved_qty = payload.approved_qty
    else:
        rec.approved_qty = rec.recommended_qty

    if payload.suggested_supplier_id:
        rec.suggested_supplier_id = payload.suggested_supplier_id

    # Recalculate estimated cost
    product = db.query(Product).filter(Product.id == rec.product_id).first()
    if product:
        rec.estimated_cost = Decimal(str(rec.approved_qty)) * Decimal(str(product.cost_price or 0))

    rec.reviewed_by_user_id = user.id
    rec.reviewed_at = datetime.datetime.utcnow()
    rec.rejection_reason = None

    db.commit()
    db.refresh(rec)
    return {"status": "SUCCESS", "message": "Reorder recommendation approved.", "id": rec.id, "approved_qty": rec.approved_qty}


@router.post("/reorders/{id}/reject")
def reject_reorder_recommendation(
    id: int,
    payload: ReorderRejectRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """Allows store owner to reject recommendation with a reason."""
    rec = db.query(ReorderRecommendation).filter(ReorderRecommendation.id == id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation not found")

    rec.status = "REJECTED"
    rec.rejection_reason = payload.rejection_reason
    rec.reviewed_by_user_id = user.id
    rec.reviewed_at = datetime.datetime.utcnow()

    db.commit()
    return {"status": "SUCCESS", "message": "Recommendation rejected."}


@router.post("/reorders/{id}/convert-to-po")
def convert_recommendation_to_po(
    id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """Generates an official draft Purchase Order directly from an approved recommendation."""
    rec = db.query(ReorderRecommendation).filter(ReorderRecommendation.id == id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation not found")
    if rec.status != "APPROVED":
        raise HTTPException(status_code=400, detail="Recommendation must be approved first before converting to PO.")

    product = db.query(Product).filter(Product.id == rec.product_id).first()
    default_wh = db.query(Warehouse).filter(Warehouse.is_active == 1).first()
    if not default_wh:
        raise HTTPException(status_code=400, detail="No active warehouse found.")

    po_count = db.query(PurchaseOrder).count()
    po_number = f"PO-{datetime.date.today().year}-{po_count + 1:04d}"

    qty = rec.approved_qty or rec.recommended_qty
    unit_cost = product.cost_price or Decimal("0.0")
    total_cost = Decimal(str(qty)) * unit_cost

    po = PurchaseOrder(
        po_number=po_number,
        supplier_id=rec.suggested_supplier_id or 1,
        warehouse_id=default_wh.id,
        order_date=datetime.date.today(),
        expected_delivery_date=datetime.date.today() + datetime.timedelta(days=14),
        status="DRAFT",
        subtotal=total_cost,
        tax_amount=Decimal("0.0"),
        total_amount=total_cost,
        amount_paid=Decimal("0.0"),
        balance_due=total_cost,
        notes=f"Auto-generated from reorder recommendation #{rec.id} for {product.name}",
        created_by_user_id=user.id
    )
    db.add(po)
    db.flush()

    po_item = PurchaseOrderItem(
        purchase_order_id=po.id,
        product_id=product.id,
        quantity_ordered=qty,
        quantity_received=0,
        unit_cost=unit_cost,
        total_cost=total_cost
    )
    db.add(po_item)

    rec.status = "ORDERED"
    rec.purchase_order_id = po.id
    db.commit()

    return {
        "status": "SUCCESS",
        "message": f"Purchase order {po_number} created successfully.",
        "purchase_order_id": po.id,
        "po_number": po_number
    }
