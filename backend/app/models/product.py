from sqlalchemy import Boolean, Column, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin


class ProductCategory(Base, TimestampMixin):
    __tablename__ = "product_categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), unique=True, index=True, nullable=False)
    slug = Column(String(150), unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    parent_id = Column(Integer, ForeignKey("product_categories.id", ondelete="SET NULL"), nullable=True)

    products = relationship("Product", back_populates="category")
    subcategories = relationship("ProductCategory", remote_side=[id])


class Product(Base, TimestampMixin):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), index=True, nullable=False)
    sku = Column(String(100), unique=True, index=True, nullable=False)
    barcode = Column(String(100), unique=True, index=True, nullable=True)
    category_id = Column(Integer, ForeignKey("product_categories.id", ondelete="SET NULL"), nullable=True)
    description = Column(Text, nullable=True)
    
    # Financial fields (Numeric(14, 2))
    cost_price = Column(Numeric(14, 2), default=0.0, nullable=False)
    retail_price = Column(Numeric(14, 2), nullable=False)
    wholesale_price = Column(Numeric(14, 2), nullable=False)
    min_order_quantity = Column(Integer, default=1, nullable=False)
    min_stock_alert = Column(Integer, default=20, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    category = relationship("ProductCategory", back_populates="products")
    variants = relationship("ProductVariant", back_populates="product", cascade="all, delete-orphan")
    images = relationship("ProductImage", back_populates="product", cascade="all, delete-orphan")
    bom_items = relationship("BillOfMaterial", back_populates="product", cascade="all, delete-orphan")
    inventory_records = relationship("InventoryItem", back_populates="product")
    production_orders = relationship("ProductionOrder", back_populates="product")
    order_items = relationship("OrderItem", back_populates="product")
    cart_items = relationship("CartItem", back_populates="product")


class ProductVariant(Base, TimestampMixin):
    __tablename__ = "product_variants"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(150), nullable=False)  # e.g. "Size XL / Navy Blue"
    sku = Column(String(100), unique=True, index=True, nullable=False)
    color = Column(String(50), nullable=True)
    size = Column(String(50), nullable=True)
    additional_price = Column(Numeric(14, 2), default=0.0, nullable=False)
    stock_quantity = Column(Integer, default=0, nullable=False)

    product = relationship("Product", back_populates="variants")


class ProductImage(Base, TimestampMixin):
    __tablename__ = "product_images"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    image_url = Column(String(500), nullable=False)
    is_primary = Column(Boolean, default=False, nullable=False)
    display_order = Column(Integer, default=0, nullable=False)

    product = relationship("Product", back_populates="images")


class BillOfMaterial(Base, TimestampMixin):
    __tablename__ = "bills_of_materials"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    raw_material_id = Column(Integer, ForeignKey("raw_materials.id", ondelete="RESTRICT"), nullable=False)
    quantity_required = Column(Numeric(14, 4), nullable=False)  # Qty per 1 finished unit
    wastage_allowance_percent = Column(Numeric(5, 2), default=2.0, nullable=False)  # e.g. 2.0%
    notes = Column(String(255), nullable=True)

    product = relationship("Product", back_populates="bom_items")
    raw_material = relationship("RawMaterial", back_populates="bom_entries")

