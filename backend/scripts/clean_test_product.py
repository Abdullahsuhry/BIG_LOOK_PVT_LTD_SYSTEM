import sys
import os
sys.path.insert(0, os.path.abspath("."))

from backend.app.core.database import SessionLocal
from backend.app.models.product import Product

db = SessionLocal()
p = db.query(Product).filter(Product.sku == "TEST-INFAS-001").first()
if p:
    db.delete(p)
    db.commit()
    print("Cleaned up test product TEST-INFAS-001")
db.close()
