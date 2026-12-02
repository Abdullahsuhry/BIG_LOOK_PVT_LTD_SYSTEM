import csv
import io
import os
import random
import shutil
import uuid
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from backend.app.api.deps import get_db, require_permission
from backend.app.core.config import settings
from backend.app.models.product import (
    BillOfMaterial,
    Product,
    ProductCategory,
    ProductImage,
    ProductVariant,
)
from backend.app.models.warehouse import InventoryItem, InventoryTransaction, Warehouse
from backend.app.schemas.product import (
    CategoryCreate,
    CategoryOut,
    ProductCreate,
    ProductOut,
    ProductUpdate,
)

router = APIRouter()


def generate_gs1_barcode() -> str:
    """Generates a standard 13-digit EAN barcode with Sri Lanka GS1 prefix 479."""
    raw_digits = "479" + "".join([str(random.randint(0, 9)) for _ in range(9)])
    odd_sum = sum(int(raw_digits[i]) for i in range(0, 12, 2))
    even_sum = sum(int(raw_digits[i]) for i in range(1, 12, 2))
    total = odd_sum + (even_sum * 3)
    check_digit = (10 - (total % 10)) % 10
    return raw_digits + str(check_digit)


@router.get("/categories", response_model=List[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    """Lists all product categories."""
    return db.query(ProductCategory).all()


@router.post("/categories", response_model=CategoryOut)
def create_category(
    data: CategoryCreate,
    db: Session = Depends(get_db),
    user=Depends(require_permission("products:manage"))
):
    """Creates a new product category."""
    cat = ProductCategory(**data.model_dump())
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.post("/upload-image")
async def upload_product_image(
    file: UploadFile = File(...),
    user=Depends(require_permission("products:manage"))
):
    """
    Accepts direct image file upload (PNG, JPG, WEBP, AVIF) from the device,
    stores it in enterprise uploads storage, and returns its public URL.
    """
    allowed_extensions = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in allowed_extensions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Allowed formats: JPG, JPEG, PNG, WEBP, AVIF."
        )

    prod_dir = os.path.join(settings.UPLOAD_DIR, "products")
    os.makedirs(prod_dir, exist_ok=True)

    unique_filename = f"prod_{uuid.uuid4().hex[:12]}{ext}"
    dest_path = os.path.join(prod_dir, unique_filename)

    with open(dest_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    image_url = f"/uploads/products/{unique_filename}"
    return {
        "image_url": image_url,
        "filename": unique_filename,
        "original_filename": file.filename
    }


@router.get("", response_model=List[ProductOut])
def list_products(
    category_id: Optional[int] = None,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """
    Lists products with optional filtering by category and search keyword.
    Includes calculated available finished stock.
    """
    query = db.query(Product).filter(Product.is_active == True)

    if category_id:
        query = query.filter(Product.category_id == category_id)

    if search:
        s = f"%{search}%"
        query = query.filter(or_(Product.name.ilike(s), Product.sku.ilike(s), Product.barcode.ilike(s)))

    products = query.offset(skip).limit(limit).all()

    # Populate available stock summary
    for p in products:
        p.available_stock = sum(inv.quantity_available for inv in p.inventory_records)

    return products


@router.get("/by-barcode/{barcode}", response_model=ProductOut)
def get_product_by_barcode(barcode: str, db: Session = Depends(get_db)):
    """
    Direct lookup for USB HID barcode scanners.
    Matches barcode or SKU and calculates available inventory stock.
    """
    clean_barcode = barcode.strip()
    product = (
        db.query(Product)
        .filter(or_(Product.barcode == clean_barcode, Product.sku == clean_barcode))
        .filter(Product.is_active == True)
        .first()
    )
    if not product:
        raise HTTPException(
            status_code=404,
            detail=f"Product with barcode '{clean_barcode}' not found in active catalog."
        )

    product.available_stock = sum(inv.quantity_available for inv in product.inventory_records)
    return product


@router.get("/labels/printable")
def get_barcode_labels(
    category_id: Optional[int] = None,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """
    Returns product catalog data formatted for printable barcode sticker sheets (EAN-13, SKU, Name, Price).
    """
    query = db.query(Product).filter(Product.is_active == True)
    if category_id:
        query = query.filter(Product.category_id == category_id)

    products = query.limit(limit).all()
    results = []
    for p in products:
        stock = sum(inv.quantity_available for inv in p.inventory_records)
        results.append({
            "id": p.id,
            "name": p.name,
            "sku": p.sku,
            "barcode": p.barcode or generate_gs1_barcode(),
            "retail_price": float(p.retail_price),
            "available_stock": stock,
            "category_name": p.category.name if p.category else "General"
        })
    return results


@router.post("/{id}/assign-barcode")
def assign_product_barcode(
    id: int,
    barcode: Optional[str] = None,
    db: Session = Depends(get_db),
    user=Depends(require_permission("products:manage"))
):
    """
    Assigns or generates a new EAN-13 barcode for a product.
    """
    product = db.query(Product).filter(Product.id == id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    new_barcode = barcode.strip() if barcode and barcode.strip() else generate_gs1_barcode()

    # Check uniqueness
    existing = db.query(Product).filter(Product.barcode == new_barcode, Product.id != id).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Barcode '{new_barcode}' is already assigned to {existing.name}.")

    product.barcode = new_barcode
    db.commit()
    return {"status": "SUCCESS", "product_id": product.id, "barcode": product.barcode}


@router.get("/export")
def export_products_csv(db: Session = Depends(get_db)):
    """Exports active product catalog, pricing tiers, barcodes, and stock levels as CSV."""
    products_list = db.query(Product).filter(Product.is_active == True).order_by(Product.id.asc()).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "ID", "SKU", "Barcode", "Product Name", "Category",
        "Cost Price (LKR)", "Wholesale Price (LKR)", "Retail Price (LKR)",
        "Available Stock", "Min Stock Alert"
    ])
    for p in products_list:
        avail = sum(inv.quantity_available for inv in p.inventory_records)
        writer.writerow([
            p.id,
            p.sku,
            p.barcode or "",
            p.name,
            p.category.name if p.category else "General",
            f"{float(p.cost_price or 0):.2f}",
            f"{float(p.wholesale_price or 0):.2f}",
            f"{float(p.retail_price or 0):.2f}",
            avail,
            p.min_stock_alert,
        ])

    output.seek(0)
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=biglook_products_catalog.csv"},
    )


@router.get("/{id}", response_model=ProductOut)
def get_product(id: int, db: Session = Depends(get_db)):
    """Retrieves single product details with BOM and variants."""
    product = db.query(Product).filter(Product.id == id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    product.available_stock = sum(inv.quantity_available for inv in product.inventory_records)
    return product


@router.post("", response_model=ProductOut)
def create_product(
    data: ProductCreate,
    db: Session = Depends(get_db),
    user=Depends(require_permission("products:manage"))
):
    """Creates a finished product with multi-tier pricing, BOM, variants and images."""
    existing = db.query(Product).filter(Product.sku == data.sku).first()
    if existing:
        raise HTTPException(status_code=400, detail="Product SKU already exists.")

    # Auto-generate GS1 Sri Lanka 13-digit barcode if not provided
    product_barcode = data.barcode.strip() if data.barcode and data.barcode.strip() else generate_gs1_barcode()

    product = Product(
        name=data.name,
        sku=data.sku,
        barcode=product_barcode,
        category_id=data.category_id,
        description=data.description,
        cost_price=data.cost_price,
        retail_price=data.retail_price,
        wholesale_price=data.wholesale_price,
        min_order_quantity=data.min_order_quantity,
        min_stock_alert=data.min_stock_alert,
        is_active=data.is_active
    )
    db.add(product)
    db.flush()

    # Add Variants
    if data.variants:
        for v in data.variants:
            variant = ProductVariant(
                product_id=product.id,
                name=v.name,
                sku=v.sku,
                color=v.color,
                size=v.size,
                additional_price=v.additional_price,
                stock_quantity=v.stock_quantity
            )
            db.add(variant)

    # Add BOM Items
    if data.bom_items:
        for b in data.bom_items:
            bom = BillOfMaterial(
                product_id=product.id,
                raw_material_id=b.raw_material_id,
                quantity_required=b.quantity_required,
                wastage_allowance_percent=b.wastage_allowance_percent,
                notes=b.notes
            )
            db.add(bom)

    # Add Images
    if data.image_urls:
        for idx, url in enumerate(data.image_urls):
            img = ProductImage(
                product_id=product.id,
                image_url=url,
                is_primary=(idx == 0),
                display_order=idx
            )
            db.add(img)

    # Seed Initial Inventory Stock in Central Warehouse if provided
    initial_stock = int(getattr(data, "initial_stock", 0) or 0)
    if initial_stock > 0:
        default_wh = db.query(Warehouse).filter(Warehouse.is_active == 1).first()
        if not default_wh:
            default_wh = Warehouse(name="Biyagama Central DC", code="WH-BIYAGAMA", is_active=True)
            db.add(default_wh)
            db.flush()

        inv_item = InventoryItem(
            warehouse_id=default_wh.id,
            product_id=product.id,
            quantity_on_hand=initial_stock,
            quantity_available=initial_stock,
            quantity_reserved=0
        )
        db.add(inv_item)

        tx = InventoryTransaction(
            transaction_type="INITIAL_STOCK",
            reference_id=product.sku,
            warehouse_id=default_wh.id,
            product_id=product.id,
            quantity=Decimal(initial_stock),
            unit_cost=product.cost_price,
            notes=f"Initial warehouse inventory stock allocated on product creation ({initial_stock} units)"
        )
        db.add(tx)

    db.commit()
    db.refresh(product)
    product.available_stock = initial_stock
    return product


@router.put("/{id}", response_model=ProductOut)
def update_product(
    id: int,
    data: ProductUpdate,
    db: Session = Depends(get_db),
    user=Depends(require_permission("products:manage"))
):
    """Updates finished product specifications, prices, category, barcode, and images."""
    product = db.query(Product).filter(Product.id == id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")

    if data.sku and data.sku != product.sku:
        existing = db.query(Product).filter(Product.sku == data.sku, Product.id != id).first()
        if existing:
            raise HTTPException(status_code=400, detail="SKU already in use by another product.")
        product.sku = data.sku

    if data.name is not None:
        product.name = data.name
    if data.barcode is not None:
        product.barcode = data.barcode.strip() if data.barcode.strip() else generate_gs1_barcode()
    if data.category_id is not None:
        product.category_id = data.category_id
    if data.description is not None:
        product.description = data.description
    if data.cost_price is not None:
        product.cost_price = data.cost_price
    if data.wholesale_price is not None:
        product.wholesale_price = data.wholesale_price
    if data.retail_price is not None:
        product.retail_price = data.retail_price
    if data.min_order_quantity is not None:
        product.min_order_quantity = data.min_order_quantity
    if data.min_stock_alert is not None:
        product.min_stock_alert = data.min_stock_alert
    if data.is_active is not None:
        product.is_active = data.is_active

    # Update Images if provided
    if data.image_urls is not None:
        db.query(ProductImage).filter(ProductImage.product_id == product.id).delete()
        for idx, url in enumerate(data.image_urls):
            if url and url.strip():
                img = ProductImage(
                    product_id=product.id,
                    image_url=url.strip(),
                    is_primary=(idx == 0),
                    display_order=idx
                )
                db.add(img)

    db.commit()
    db.refresh(product)
    product.available_stock = sum(inv.quantity_available for inv in product.inventory_records)
    return product


@router.delete("/{id}")
def delete_product(
    id: int,
    db: Session = Depends(get_db),
    user=Depends(require_permission("products:manage"))
):
    """
    Deletes or safely archives a catalog product.
    If product is referenced in customer orders, sets is_active=False to preserve financial audit trail.
    """
    product = db.query(Product).filter(Product.id == id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")

    if product.order_items and len(product.order_items) > 0:
        product.is_active = False
        db.commit()
        return {
            "message": f"Product '{product.name}' is referenced in customer orders and has been safely archived.",
            "archived": True
        }

    # Safe to fully delete
    db.query(InventoryTransaction).filter(InventoryTransaction.product_id == id).delete()
    db.query(InventoryItem).filter(InventoryItem.product_id == id).delete()
    db.delete(product)
    db.commit()
    return {"message": f"Product '{product.name}' ({product.sku}) deleted successfully.", "deleted": True}


