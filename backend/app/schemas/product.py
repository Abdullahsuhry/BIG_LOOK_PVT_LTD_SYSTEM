from datetime import datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel


class CategoryCreate(BaseModel):
    name: str
    slug: str
    description: Optional[str] = None
    parent_id: Optional[int] = None


class CategoryOut(BaseModel):
    id: int
    name: str
    slug: str
    description: Optional[str] = None
    parent_id: Optional[int] = None

    class Config:
        from_attributes = True


class ProductImageOut(BaseModel):
    id: int
    image_url: str
    is_primary: bool
    display_order: int

    class Config:
        from_attributes = True


class ProductVariantCreate(BaseModel):
    name: str
    sku: str
    color: Optional[str] = None
    size: Optional[str] = None
    additional_price: Decimal = Decimal("0.0")
    stock_quantity: int = 0


class ProductVariantOut(ProductVariantCreate):
    id: int

    class Config:
        from_attributes = True


class BOMItemCreate(BaseModel):
    raw_material_id: int
    quantity_required: Decimal
    wastage_allowance_percent: Decimal = Decimal("2.0")
    notes: Optional[str] = None


class BOMItemOut(BaseModel):
    id: int
    raw_material_id: int
    quantity_required: Decimal
    wastage_allowance_percent: Decimal
    notes: Optional[str] = None

    class Config:
        from_attributes = True


class ProductBase(BaseModel):
    name: str
    sku: str
    barcode: Optional[str] = None
    category_id: Optional[int] = None
    description: Optional[str] = None
    cost_price: Decimal = Decimal("0.0")
    retail_price: Decimal
    wholesale_price: Decimal
    min_order_quantity: int = 1
    min_stock_alert: int = 20
    is_active: bool = True


class ProductCreate(ProductBase):
    initial_stock: Optional[int] = 0
    variants: Optional[List[ProductVariantCreate]] = []
    bom_items: Optional[List[BOMItemCreate]] = []
    image_urls: Optional[List[str]] = []


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    sku: Optional[str] = None
    barcode: Optional[str] = None
    category_id: Optional[int] = None
    description: Optional[str] = None
    cost_price: Optional[Decimal] = None
    retail_price: Optional[Decimal] = None
    wholesale_price: Optional[Decimal] = None
    min_order_quantity: Optional[int] = None
    min_stock_alert: Optional[int] = None
    is_active: Optional[bool] = None
    image_urls: Optional[List[str]] = None



class ProductOut(ProductBase):
    id: int
    created_at: datetime
    updated_at: datetime
    category: Optional[CategoryOut] = None
    variants: List[ProductVariantOut] = []
    images: List[ProductImageOut] = []
    bom_items: List[BOMItemOut] = []
    available_stock: Optional[int] = 0

    class Config:
        from_attributes = True

