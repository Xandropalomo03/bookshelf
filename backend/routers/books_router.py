import os
import re
import glob
import aiofiles
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional
from .auth_router import get_current_user
from database import get_db

router = APIRouter()
PDF_DIR = os.getenv("PDF_DIR", "/app/pdfs")
COVERS_DIR = os.getenv("COVERS_DIR", "/app/data/covers")
os.makedirs(PDF_DIR, exist_ok=True)
os.makedirs(COVERS_DIR, exist_ok=True)


def count_pages(filepath: str) -> int:
    try:
        from pypdf import PdfReader
        return len(PdfReader(filepath).pages)
    except Exception:
        return 0


def safe_filename(series: str, volume) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", series.lower()).strip("_")
    return f"{slug}_vol{int(volume):03d}.pdf" if volume else f"{slug}.pdf"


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


class BookUpdate(BaseModel):
    title: str
    series: Optional[str] = ""
    volume: Optional[int] = None
    cover_page: Optional[int] = 1


@router.get("")
async def list_books(current_user=Depends(get_current_user)):
    db = get_db()
    books = db.execute("""
        SELECT b.*, p.current_page, p.last_read
        FROM books b
        LEFT JOIN progress p ON b.id = p.book_id AND p.user_id = ?
        ORDER BY b.series, b.volume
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
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Only PDF files allowed")

    vol_int = int(volume) if volume.strip().isdigit() else None
    filename = safe_filename(series or title, vol_int)
    filepath = os.path.join(PDF_DIR, filename)

    content = await file.read()
    async with aiofiles.open(filepath, "wb") as f:
        await f.write(content)

    total_pages = count_pages(filepath)

    db = get_db()
    try:
        cursor = db.execute(
            "INSERT INTO books (title, series, volume, filename, file_size, total_pages, cover_page) VALUES (?, ?, ?, ?, ?, ?, 1)",
            (title, series, vol_int, filename, len(content), total_pages),
        )
        db.commit()
        book_id = cursor.lastrowid
    except Exception:
        db.close()
        raise HTTPException(400, "Boek met deze bestandsnaam bestaat al")
    db.close()

    # Cover meteen genereren — niet kritiek als dit faalt
    try:
        generate_cover(filepath, 1, os.path.join(COVERS_DIR, f"{book_id}_1.jpg"))
    except Exception:
        pass

    return {"id": book_id, "title": title, "total_pages": total_pages}


@router.get("/{book_id}/cover")
async def get_cover(book_id: int, page: Optional[int] = None, current_user=Depends(get_current_user)):
    db = get_db()
    book = db.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
    db.close()
    if not book:
        raise HTTPException(404, "Book not found")

    page_num = page or book["cover_page"] or 1
    if book["total_pages"]:
        page_num = max(1, min(page_num, book["total_pages"]))
    else:
        page_num = max(1, page_num)

    cover_path = os.path.join(COVERS_DIR, f"{book_id}_{page_num}.jpg")
    if not os.path.exists(cover_path):
        pdf_path = os.path.join(PDF_DIR, book["filename"])
        if not os.path.exists(pdf_path):
            raise HTTPException(404, "PDF bestand niet gevonden")
        try:
            generate_cover(pdf_path, page_num, cover_path)
        except Exception:
            raise HTTPException(404, "Cover kon niet gegenereerd worden")

    return FileResponse(cover_path, media_type="image/jpeg")


@router.put("/{book_id}")
async def update_book(book_id: int, data: BookUpdate, current_user=Depends(get_current_user)):
    if not current_user["is_admin"]:
        raise HTTPException(403, "Admin only")
    db = get_db()
    book = db.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
    if not book:
        db.close()
        raise HTTPException(404, "Book not found")

    cover_page = data.cover_page or 1
    db.execute(
        "UPDATE books SET title = ?, series = ?, volume = ?, cover_page = ? WHERE id = ?",
        (data.title.strip(), (data.series or "").strip(), data.volume, cover_page, book_id),
    )
    db.commit()
    db.close()
    return {"ok": True}


@router.get("/{book_id}/file")
async def serve_book_file(book_id: int, current_user=Depends(get_current_user)):
    db = get_db()
    book = db.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
    db.close()
    if not book:
        raise HTTPException(404, "Book not found")
    filepath = os.path.join(PDF_DIR, book["filename"])
    if not os.path.exists(filepath):
        raise HTTPException(404, "File not found on disk")
    return FileResponse(filepath, media_type="application/pdf",
                        headers={"Content-Disposition": "inline"})


@router.get("/{book_id}")
async def get_book(book_id: int, current_user=Depends(get_current_user)):
    db = get_db()
    book = db.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
    db.close()
    if not book:
        raise HTTPException(404)
    return dict(book)


@router.delete("/{book_id}")
async def delete_book(book_id: int, current_user=Depends(get_current_user)):
    if not current_user["is_admin"]:
        raise HTTPException(403, "Admin only")
    db = get_db()
    book = db.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
    if not book:
        db.close()
        raise HTTPException(404)
    filepath = os.path.join(PDF_DIR, book["filename"])
    if os.path.exists(filepath):
        os.remove(filepath)
    clear_cover_cache(book_id)
    db.execute("DELETE FROM progress WHERE book_id = ?", (book_id,))
    db.execute("DELETE FROM books WHERE id = ?", (book_id,))
    db.commit()
    db.close()
    return {"ok": True}