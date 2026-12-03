import datetime
import os
import shutil
from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_active_superuser, get_db, require_permission
from backend.app.core.config import settings
from backend.app.models.settings import CompanySetting
from backend.app.models.user import User

router = APIRouter()


class SettingUpdate(BaseModel):
    key: str
    value: str
    data_type: str = "string"
    description: Optional[str] = None


class BulkSettingsUpdate(BaseModel):
    settings: List[SettingUpdate]


@router.get("")
def get_all_settings(db: Session = Depends(get_db)):
    """Returns all system configuration key-values."""
    settings_records = db.query(CompanySetting).all()
    result = {}
    for s in settings_records:
        if s.key.startswith("dev_license_"):
            continue
        result[s.key] = {
            "value": s.value,
            "data_type": s.data_type,
            "description": s.description
        }
    return result


@router.post("")
def update_system_settings(
    payload: BulkSettingsUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_superuser)
):
    """Updates company configuration settings."""
    for item in payload.settings:
        if item.key.startswith("dev_license_"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Protected license settings cannot be modified from shop settings."
            )
        record = db.query(CompanySetting).filter(CompanySetting.key == item.key).first()
        if not record:
            record = CompanySetting(key=item.key)
            db.add(record)
        record.value = item.value
        record.data_type = item.data_type
        if item.description:
            record.description = item.description

    db.commit()
    return {"status": "SUCCESS", "message": "Settings updated successfully."}


@router.get("/backup")
def download_database_backup(
    user: User = Depends(get_current_active_superuser)
):
    """
    Creates a secure point-in-time snapshot of the SQLite database and streams it for download.
    """
    db_path = settings.SQLITE_DB_PATH
    if not os.path.exists(db_path):
        # Look in workspace root
        db_path = "big_look.db"
    
    if not os.path.exists(db_path):
        raise HTTPException(status_code=404, detail="Database file not found on server.")

    timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_filename = f"big_look_backup_{timestamp}.db"

    with open(db_path, "rb") as f:
        data = f.read()

    return Response(
        content=data,
        media_type="application/x-sqlite3",
        headers={"Content-Disposition": f"attachment; filename={backup_filename}"}
    )


@router.post("/restore")
async def restore_database_backup(
    file: UploadFile = File(...),
    user: User = Depends(get_current_active_superuser)
):
    """
    Restores the SQLite database from a valid backup file.
    Takes a safety snapshot of current DB before replacing.
    """
    if not file.filename.endswith(".db"):
        raise HTTPException(status_code=400, detail="Only valid SQLite .db backup files are accepted.")

    db_path = settings.SQLITE_DB_PATH
    if not os.path.exists(db_path):
        db_path = "big_look.db"

    # 1. Take safety snapshot of current DB
    if os.path.exists(db_path):
        safety_path = f"{db_path}.safety_pre_restore_{datetime.datetime.now().strftime('%Y%m%d_%H%M%S')}"
        shutil.copy2(db_path, safety_path)

    # 2. Write uploaded backup to temporary file first and verify header
    content = await file.read()
    if len(content) < 16 or not content.startswith(b"SQLite format 3\x00"):
        raise HTTPException(status_code=400, detail="Invalid SQLite database header in uploaded file.")

    # 3. Replace active db file
    with open(db_path, "wb") as f:
        f.write(content)

    return {
        "status": "SUCCESS",
        "message": f"Database successfully restored from backup '{file.filename}'.",
        "file_size_bytes": len(content)
    }
