import os
import zipfile
import tempfile
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask
from .auth_router import get_current_user
from database import DB_PATH

router = APIRouter()

PDF_DIR = os.getenv("PDF_DIR", "/app/pdfs")
COVERS_DIR = os.getenv("COVERS_DIR", "/app/data/covers")


@router.get("/export")
async def export_backup(current_user=Depends(get_current_user)):
    if not current_user["is_admin"]:
        raise HTTPException(403, "Admin only")

    if not os.path.exists(DB_PATH):
        raise HTTPException(404, "Database niet gevonden")

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    tmp_dir = tempfile.gettempdir()
    zip_path = os.path.join(tmp_dir, f"bookshelf_backup_{timestamp}.zip")

    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        # Database (inclusief WAL/SHM bestanden als die bestaan, voor consistentie)
        zf.write(DB_PATH, arcname="data/bookshelf.db")
        for suffix in ("-wal", "-shm"):
            wal_path = DB_PATH + suffix
            if os.path.exists(wal_path):
                zf.write(wal_path, arcname=f"data/bookshelf.db{suffix}")

        # Alle PDF bestanden
        if os.path.isdir(PDF_DIR):
            for filename in os.listdir(PDF_DIR):
                filepath = os.path.join(PDF_DIR, filename)
                if os.path.isfile(filepath):
                    zf.write(filepath, arcname=f"pdfs/{filename}")

        # Covers (optioneel meenemen — kan ook hergenereerd worden)
        if os.path.isdir(COVERS_DIR):
            for filename in os.listdir(COVERS_DIR):
                filepath = os.path.join(COVERS_DIR, filename)
                if os.path.isfile(filepath):
                    zf.write(filepath, arcname=f"covers/{filename}")

    return FileResponse(
        zip_path,
        media_type="application/zip",
        filename=f"bookshelf_backup_{timestamp}.zip",
        background=BackgroundTask(os.remove, zip_path),
    )