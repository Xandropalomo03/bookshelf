import os
import re
import glob
import aiofiles
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional, List
from .auth_router import get_current_user
from database import get_db

router = APIRouter()
PDF_DIR    = os.getenv("PDF_DIR",    "/app/pdfs")
COVERS_DIR = os.getenv("COVERS_DIR", "/app/data/covers")
os.makedirs(PDF_DIR,    exist_ok=True)
os.makedirs(COVERS_DIR, exist_ok=True)

ALLOWED_EXTENSIONS = {".pdf", ".epub"}


def count_pages(filepath: str) -> int:
    try:
        from pypdf import PdfReader
        return len(PdfReader(filepath).pages)
    except Exception:
        return 0


def safe_filename(series: str, volume, ext: str = ".pdf") -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", series.lower()).strip("_")
    return f"{slug}_vol{int(volume):03d}{ext}" if volume else f"{slug}{ext}"


def generate_cover(pdf_path: str, page_num: int, output_path: str, width: int = 400):
    from pdf2image import convert_from_path
    images = convert_from_path(pdf_path, first_page=page_num, last_page=page_num, dpi=100)
    if not images:
        raise ValueError("Geen pagina gevonden")
    img = images[0].convert("RGB")
    ratio = width / img.width
    img = img.resize((width, int(img.height * ratio)))
    img.save(output_path, "JPEG", quality=85)


def clear_cover_cache(book_id: int):
    for f in glob.glob(os.path.join(COVERS_DIR, f"{book_id}_*.jpg")):
        try:
            os.remove(f)
        except OSError:
            pass


def extract_chapters(filepath: str) -> list:
    try:
        from pypdf import PdfReader
        reader = PdfReader(filepath)
        outline = reader.outline
        chapters = []

        def process(items, level=0):
            for item in items:
                if isinstance(item, list):
                    process(item, level + 1)
                else:
                    try:
                        page_num = reader.get_destination_page_number(item) + 1
                        title = getattr(item, "title", str(item))
                        if title and page_num:
                            chapters.append({"title": title, "page": page_num, "level": level})
                    except Exception:
                        pass

        process(outline)
        return chapters
    except Exception:
        return []


class BookUpdate(BaseModel):
    title: str
    series: Optional[str] = ""
    volume: Optional[int] = None
    cover_page: Optional[int] = 1


class ReorderData(BaseModel):
    order: List[int]   # book IDs in desired display order


class BulkUpdate(BaseModel):
    ids: List[int]
    series: str


@router.get("")
async def list_books(current_user=Depends(get_current_user)):
    db = get_db()
    books = db.execute("""
        SELECT b.*, p.current_page, p.last_read, p.finished
        FROM books b
        LEFT JOIN progress p ON b.id = p.book_id AND p.user_id = ?
        ORDER BY b.series,
                 CASE WHEN b.sort_order > 0 THEN b.sort_order ELSE b.volume END,
                 b.volume
    """, (current_user["id"],)).fetchall()
    db.close()
    return [dict(b) for b in books]


@router.post("/upload")
async def upload_book(
    file: UploadFile = File(...),
    title: str = Form(...),
    series: str = Form(""),
    volume: str = Form(""),
    current_user=Depends(get_current_user),
):
    if not current_user["is_admin"]:
        raise HTTPException(403, "Admin only")

    ext = os.path.splitext(file.filename.lower())[1]
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(400, "Alleen PDF en EPUB bestanden zijn toegestaan")

    file_type = "epub" if ext == ".epub" else "pdf"
    vol_int   = int(volume) if volume.strip().isdigit() else None
    filename  = safe_filename(series or title, vol_int, ext)
    filepath  = os.path.join(PDF_DIR, filename)

    # vóór het schrijven controleren, anders wordt het bestaande bestand overschreven
    db = get_db()
    exists = db.execute("SELECT 1 FROM books WHERE filename=?", (filename,)).fetchone()
    db.close()
    if exists:
        raise HTTPException(400, "Boek met deze bestandsnaam bestaat al")

    content = await file.read()
    async with aiofiles.open(filepath, "wb") as f:
        await f.write(content)

    total_pages = count_pages(filepath) if file_type == "pdf" else 0

    db = get_db()
    try:
        cursor = db.execute(
            "INSERT INTO books (title, series, volume, filename, file_size, total_pages, cover_page, file_type) VALUES (?,?,?,?,?,?,1,?)",
            (title, series, vol_int, filename, len(content), total_pages, file_type),
        )
        db.commit()
        book_id = cursor.lastrowid
    except Exception:
        db.close()
        raise HTTPException(400, "Boek met deze bestandsnaam bestaat al")
    db.close()

    if file_type == "pdf":
        try:
            generate_cover(filepath, 1, os.path.join(COVERS_DIR, f"{book_id}_1.jpg"))
        except Exception:
            pass

    return {"id": book_id, "title": title, "total_pages": total_pages, "file_type": file_type}


@router.get("/{book_id}/chapters")
async def get_chapters(book_id: int, current_user=Depends(get_current_user)):
    db = get_db()
    book = db.execute("SELECT * FROM books WHERE id=?", (book_id,)).fetchone()
    db.close()
    if not book:
        raise HTTPException(404)
    if book["file_type"] != "pdf":
        return []
    filepath = os.path.join(PDF_DIR, book["filename"])
    if not os.path.exists(filepath):
        return []
    return extract_chapters(filepath)


@router.get("/{book_id}/cover")
async def get_cover(book_id: int, page: Optional[int] = None, current_user=Depends(get_current_user)):
    db = get_db()
    book = db.execute("SELECT * FROM books WHERE id=?", (book_id,)).fetchone()
    db.close()
    if not book:
        raise HTTPException(404)

    page_num = page or book["cover_page"] or 1
    if book["total_pages"]:
        page_num = max(1, min(page_num, book["total_pages"]))

    cover_path = os.path.join(COVERS_DIR, f"{book_id}_{page_num}.jpg")
    if not os.path.exists(cover_path):
        pdf_path = os.path.join(PDF_DIR, book["filename"])
        if not os.path.exists(pdf_path):
            raise HTTPException(404)
        try:
            generate_cover(pdf_path, page_num, cover_path)
        except Exception:
            raise HTTPException(404, "Cover kon niet gegenereerd worden")

    return FileResponse(cover_path, media_type="image/jpeg")


@router.put("/reorder")
async def reorder_books(data: ReorderData, current_user=Depends(get_current_user)):
    if not current_user["is_admin"]:
        raise HTTPException(403, "Admin only")
    db = get_db()
    for i, book_id in enumerate(data.order):
        db.execute("UPDATE books SET sort_order=? WHERE id=?", ((i + 1) * 10, book_id))
    db.commit()
    db.close()
    return {"ok": True}


@router.put("/bulk")
async def bulk_update(data: BulkUpdate, current_user=Depends(get_current_user)):
    if not current_user["is_admin"]:
        raise HTTPException(403, "Admin only")
    db = get_db()
    for book_id in data.ids:
        db.execute("UPDATE books SET series=? WHERE id=?", (data.series.strip(), book_id))
    db.commit()
    db.close()
    return {"ok": True}


@router.put("/{book_id}")
async def update_book(book_id: int, data: BookUpdate, current_user=Depends(get_current_user)):
    if not current_user["is_admin"]:
        raise HTTPException(403, "Admin only")
    db = get_db()
    book = db.execute("SELECT * FROM books WHERE id=?", (book_id,)).fetchone()
    if not book:
        db.close()
        raise HTTPException(404)
    cover_page = data.cover_page or 1
    db.execute(
        "UPDATE books SET title=?, series=?, volume=?, cover_page=? WHERE id=?",
        (data.title.strip(), (data.series or "").strip(), data.volume, cover_page, book_id),
    )
    db.commit()
    db.close()
    return {"ok": True}


@router.get("/{book_id}/file")
async def serve_book_file(book_id: int, current_user=Depends(get_current_user)):
    db = get_db()
    book = db.execute("SELECT * FROM books WHERE id=?", (book_id,)).fetchone()
    db.close()
    if not book:
        raise HTTPException(404)
    filepath = os.path.join(PDF_DIR, book["filename"])
    if not os.path.exists(filepath):
        raise HTTPException(404, "File not found on disk")
    media_type = "application/epub+zip" if book["file_type"] == "epub" else "application/pdf"
    return FileResponse(filepath, media_type=media_type, headers={"Content-Disposition": "inline"})


@router.get("/{book_id}")
async def get_book(book_id: int, current_user=Depends(get_current_user)):
    db = get_db()
    book = db.execute("SELECT * FROM books WHERE id=?", (book_id,)).fetchone()
    db.close()
    if not book:
        raise HTTPException(404)
    return dict(book)


@router.delete("/{book_id}")
async def delete_book(book_id: int, current_user=Depends(get_current_user)):
    if not current_user["is_admin"]:
        raise HTTPException(403, "Admin only")
    db = get_db()
    book = db.execute("SELECT * FROM books WHERE id=?", (book_id,)).fetchone()
    if not book:
        db.close()
        raise HTTPException(404)
    filepath = os.path.join(PDF_DIR, book["filename"])
    if os.path.exists(filepath):
        os.remove(filepath)
    clear_cover_cache(book_id)
    db.execute("DELETE FROM progress WHERE book_id=?", (book_id,))
    db.execute("DELETE FROM notes WHERE book_id=?", (book_id,))
    db.execute("DELETE FROM books WHERE id=?", (book_id,))
    db.commit()
    db.close()
    return {"ok": True}