import os
import re
import aiofiles
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional
from .auth_router import get_current_user
from database import get_db

router = APIRouter()
PDF_DIR = os.getenv("PDF_DIR", "/app/pdfs")
os.makedirs(PDF_DIR, exist_ok=True)


def count_pages(filepath: str) -> int:
    try:
        from pypdf import PdfReader
        return len(PdfReader(filepath).pages)
    except Exception:
        return 0


def safe_filename(series: str, volume) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", series.lower()).strip("_")
    return f"{slug}_vol{int(volume):03d}.pdf" if volume else f"{slug}.pdf"


class BookUpdate(BaseModel):
    title: str
    series: Optional[str] = ""
    volume: Optional[int] = None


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
            "INSERT INTO books (title, series, volume, filename, file_size, total_pages) VALUES (?, ?, ?, ?, ?, ?)",
            (title, series, vol_int, filename, len(content), total_pages),
        )
        db.commit()
        book_id = cursor.lastrowid
    except Exception:
        db.close()
        raise HTTPException(400, "Boek met deze bestandsnaam bestaat al")
    db.close()
    return {"id": book_id, "title": title, "total_pages": total_pages}


@router.put("/{book_id}")
async def update_book(book_id: int, data: BookUpdate, current_user=Depends(get_current_user)):
    if not current_user["is_admin"]:
        raise HTTPException(403, "Admin only")
    db = get_db()
    book = db.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
    if not book:
        db.close()
        raise HTTPException(404, "Book not found")
    db.execute(
        "UPDATE books SET title = ?, series = ?, volume = ? WHERE id = ?",
        (data.title.strip(), (data.series or "").strip(), data.volume, book_id),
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
    db.execute("DELETE FROM progress WHERE book_id = ?", (book_id,))
    db.execute("DELETE FROM books WHERE id = ?", (book_id,))
    db.commit()
    db.close()
    return {"ok": True}