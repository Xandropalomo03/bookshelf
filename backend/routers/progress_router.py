from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from .auth_router import get_current_user
from database import get_db

router = APIRouter()


class ProgressUpdate(BaseModel):
    current_page: int
    total_pages: int = 0


@router.get("/{book_id}")
async def get_progress(book_id: int, current_user=Depends(get_current_user)):
    db = get_db()
    row = db.execute(
        "SELECT current_page, total_pages, last_read FROM progress WHERE user_id = ? AND book_id = ?",
        (current_user["id"], book_id),
    ).fetchone()
    db.close()
    if not row:
        return {"current_page": 1, "total_pages": 0, "last_read": None}
    return dict(row)


@router.post("/{book_id}")
async def save_progress(book_id: int, data: ProgressUpdate, current_user=Depends(get_current_user)):
    db = get_db()
    book = db.execute("SELECT id FROM books WHERE id = ?", (book_id,)).fetchone()
    if not book:
        db.close()
        raise HTTPException(404, "Book not found")

    existing = db.execute(
        "SELECT current_page FROM progress WHERE user_id = ? AND book_id = ?",
        (current_user["id"], book_id),
    ).fetchone()
    old_page = existing["current_page"] if existing else 0
    delta = data.current_page - old_page

    db.execute("""
        INSERT INTO progress (user_id, book_id, current_page, total_pages, last_read)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id, book_id) DO UPDATE SET
            current_page = excluded.current_page,
            total_pages  = MAX(excluded.total_pages, progress.total_pages),
            last_read    = CURRENT_TIMESTAMP
    """, (current_user["id"], book_id, data.current_page, data.total_pages))

    # Leesactiviteit loggen — enkel voorwaartse voortgang telt mee
    if delta > 0:
        today = date.today().isoformat()
        db.execute("""
            INSERT INTO reading_log (user_id, book_id, date, pages_read)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(user_id, book_id, date) DO UPDATE SET
                pages_read = pages_read + excluded.pages_read
        """, (current_user["id"], book_id, today, delta))

    db.commit()
    db.close()
    return {"ok": True}


@router.get("")
async def all_progress(current_user=Depends(get_current_user)):
    db = get_db()
    rows = db.execute(
        "SELECT book_id, current_page, total_pages, last_read FROM progress WHERE user_id = ?",
        (current_user["id"],),
    ).fetchall()
    db.close()
    return [dict(r) for r in rows]