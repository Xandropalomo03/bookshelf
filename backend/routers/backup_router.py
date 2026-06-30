import os
import zipfile
import tempfile
import shutil
import threading
import time
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import FileResponse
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
        zf.write(DB_PATH, arcname="data/bookshelf.db")
        for suffix in ("-wal", "-shm"):
            wal_path = DB_PATH + suffix
            if os.path.exists(wal_path):
                zf.write(wal_path, arcname=f"data/bookshelf.db{suffix}")

        if os.path.isdir(PDF_DIR):
            for filename in os.listdir(PDF_DIR):
                filepath = os.path.join(PDF_DIR, filename)
                if os.path.isfile(filepath):
                    zf.write(filepath, arcname=f"pdfs/{filename}")

        if os.path.isdir(COVERS_DIR):
            for filename in os.listdir(COVERS_DIR):
                filepath = os.path.join(COVERS_DIR, filename)
                if os.path.isfile(filepath):
                    zf.write(filepath, arcname=f"covers/{filename}")

    return FileResponse(
        zip_path,
        media_type="application/zip",
        filename=f"bookshelf_backup_{timestamp}.zip",
    )


def _is_safe_path(name: str) -> bool:
    """Voorkomt zip-slip aanvallen — geen absolute paden of .. traversal."""
    if name.startswith("/") or ".." in name.split("/"):
        return False
    return name.startswith(("data/", "pdfs/", "covers/"))


@router.post("/restore")
async def restore_backup(file: UploadFile = File(...), current_user=Depends(get_current_user)):
    if not current_user["is_admin"]:
        raise HTTPException(403, "Admin only")
    if not file.filename.lower().endswith(".zip"):
        raise HTTPException(400, "Alleen .zip bestanden zijn toegestaan")

    tmp_path = os.path.join(tempfile.gettempdir(), f"restore_{int(time.time())}.zip")
    content = await file.read()
    with open(tmp_path, "wb") as f:
        f.write(content)

    try:
        with zipfile.ZipFile(tmp_path, "r") as zf:
            names = zf.namelist()
            if not any(n.endswith("data/bookshelf.db") for n in names):
                raise HTTPException(400, "Ongeldige backup: bookshelf.db niet gevonden in zip")

            unsafe = [n for n in names if not _is_safe_path(n)]
            if unsafe:
                raise HTTPException(400, f"Onveilige bestandspaden gevonden in zip: {unsafe[:3]}")

            # Bestaande mappen leegmaken voordat we herstellen
            data_dir = os.path.dirname(DB_PATH)
            for directory in (data_dir, PDF_DIR, COVERS_DIR):
                os.makedirs(directory, exist_ok=True)

            # Database bestanden eerst verwijderen (incl. WAL/SHM) om stale state te voorkomen
            for suffix in ("", "-wal", "-shm"):
                stale = DB_PATH + suffix
                if os.path.exists(stale):
                    os.remove(stale)

            # PDFs en covers leegmaken — restore is een volledige vervanging
            for directory in (PDF_DIR, COVERS_DIR):
                for f in os.listdir(directory):
                    fp = os.path.join(directory, f)
                    if os.path.isfile(fp):
                        os.remove(fp)

            # Uitpakken naar de juiste locaties
            for name in names:
                if name.endswith("/"):
                    continue
                target = None
                if name.startswith("data/"):
                    target = os.path.join(data_dir, os.path.basename(name))
                elif name.startswith("pdfs/"):
                    target = os.path.join(PDF_DIR, os.path.basename(name))
                elif name.startswith("covers/"):
                    target = os.path.join(COVERS_DIR, os.path.basename(name))
                if target:
                    with zf.open(name) as src, open(target, "wb") as dst:
                        shutil.copyfileobj(src, dst)

    except zipfile.BadZipFile:
        raise HTTPException(400, "Ongeldig zip-bestand")
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

    # Container herstart zichzelf na een korte vertraging zodat de response eerst terugkomt.
    # Docker's restart-policy (unless-stopped) zorgt dat hij meteen weer opstart met verse state.
    def delayed_exit():
        time.sleep(1.5)
        os._exit(0)

    threading.Thread(target=delayed_exit, daemon=True).start()

    return {"ok": True, "message": "Backup hersteld. De server herstart nu automatisch — even geduld."}