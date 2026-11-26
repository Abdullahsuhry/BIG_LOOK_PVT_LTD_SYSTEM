from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.api.deps import get_db, require_permission
from backend.app.models.raw_material import MaterialBatch, RawMaterial
from backend.app.schemas.raw_material import (
    MaterialBatchOut,
    RawMaterialCreate,
    RawMaterialOut,
)

router = APIRouter()


@router.get("", response_model=List[RawMaterialOut])
def list_raw_materials(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Lists raw materials inventory with current stock and unit costs."""
    return db.query(RawMaterial).offset(skip).limit(limit).all()


@router.post("", response_model=RawMaterialOut)
def create_raw_material(
    data: RawMaterialCreate,
    db: Session = Depends(get_db),
    user=Depends(require_permission("inventory:manage"))
):
    """Registers a new raw material SKU."""
    existing = db.query(RawMaterial).filter(RawMaterial.sku == data.sku).first()
    if existing:
        raise HTTPException(status_code=400, detail="Raw material SKU already exists.")

    rm = RawMaterial(
        name=data.name,
        sku=data.sku,
        barcode=data.barcode,
        category=data.category,
        uom=data.uom,
        min_stock_level=data.min_stock_level,
        current_stock=data.initial_stock,
        avg_landed_cost=data.avg_landed_cost,
        description=data.description,
        is_active=data.is_active
    )
    db.add(rm)
    db.commit()
    db.refresh(rm)
    return rm


@router.get("/batches", response_model=List[MaterialBatchOut])
def list_batches(
    material_id: int = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Lists material batches with batch numbers, quantities and landed unit costs."""
    query = db.query(MaterialBatch)
    if material_id:
        query = query.filter(MaterialBatch.raw_material_id == material_id)
    return query.order_by(MaterialBatch.id.desc()).offset(skip).limit(limit).all()


@router.get("/alerts")
def get_low_stock_materials(db: Session = Depends(get_db)):
    """Returns raw materials whose stock has fallen below the configured reorder threshold."""
    low_stock = (
        db.query(RawMaterial)
        .filter(RawMaterial.current_stock <= RawMaterial.min_stock_level, RawMaterial.is_active == 1)
        .all()
    )
    return [
        {
            "id": r.id,
            "name": r.name,
            "sku": r.sku,
            "current_stock": float(r.current_stock),
            "min_stock_level": float(r.min_stock_level),
            "uom": r.uom
        }
        for r in low_stock
    ]

