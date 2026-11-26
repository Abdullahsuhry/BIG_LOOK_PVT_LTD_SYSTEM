import os
import sys
sys.path.insert(0, os.path.abspath("."))

import uvicorn
from backend.app.main import app

if __name__ == "__main__":
    uvicorn.run("backend.app.main:app", host="127.0.0.1", port=8000, log_level="info", reload=True)
