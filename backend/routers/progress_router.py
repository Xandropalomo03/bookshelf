from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
from .auth_router import get_current_user
from database import get_db

router = APIRouter()


class ProgressUpdate(BaseModel):
    current_page: int
    total_pages: int = 0
    epub_cfi: Optional[str] = None


@router.get("/{book_id}")
async def get_progress(book_id: int, current_user=Depends(get_current_user)):
    db = get_db()
    row = db.execute(
        "SELECT current_page, total_pages, last_read, finished, epub_cfi FROM progress WHERE user_id=? AND book_id=?",
        (current_user["id"], book_id),
    ).fetchone()
    db.close()
    if not row:
        return {"current_page": 1, "total_pages": 0, "last_read": None, "finished": 0, "epub_cfi": None}
    return dict(row)


@router.post("/{book_id}")
async def save_progress(book_id: int, data: ProgressUpdate, current_user=Depends(get_current_user)):
    db = get_db()
    book = db.execute("SELECT id FROM books WHERE id=?", (book_id,)).fetchone()
    if not book:
        db.close()
        raise HTTPException(404, "Book not found")

    existing = db.execute(
        "SELECT current_page FROM progress WHERE user_id=? AND book_id=?",
        (current_user["id"], book_id),
    ).fetchone()
    old_page = existing["current_page"] if existing else 0
    delta = data.current_page - old_page

    # Auto-finish when last page is reached
    auto_finish = 1 if data.total_pages > 0 and data.current_page >= data.total_pages else None

    db.execute("""
        INSERT INTO progress (user_id, book_id, current_page, total_pages, epub_cfi, finished, last_read)
        VALUES (?,?,?,?,?,COALESCE(?,0),CURRENT_TIMESTAMP)
        ON CONFLICT(user_id, book_id) DO UPDATE SET
            current_page = excluded.current_page,
            total_pages  = MAX(excluded.total_pages, progress.total_pages),
            epub_cfi     = COALESCE(excluded.epub_cfi, progress.epub_cfi),
            finished     = CASE WHEN ? IS NOT NULL THEN 1 ELSE progress.finished END,
            last_read    = CURRENT_TIMESTAMP
    """, (current_user["id"], book_id, data.current_page, data.total_pages,
          data.epub_cfi, auto_finish, auto_finish))

    if delta > 0:
        today = date.today().isoformat()
        db.execute("""
            INSERT INTO reading_log (user_id, book_id, date, pages_read)
            VALUES (?,?,?,?)
            ON CONFLICT(user_id, book_id, date) DO UPDATE SET
                pages_read = pages_read + excluded.pages_read
        """, (current_user["id"], book_id, today, delta))

    db.commit()
    db.close()
    return {"ok": True}


@router.put("/{book_id}/finish")
async def toggle_finished(book_id: int, current_user=Depends(get_current_user)):
    db = get_db()
    if not db.execute("SELECT id FROM books WHERE id=?", (book_id,)).fetchone():
        db.close()
        raise HTTPException(404, "Book not found")
    existing = db.execute(
        "SELECT finished FROM progress WHERE user_id=? AND book_id=?",
        (current_user["id"], book_id),
    ).fetchone()

    if existing:
        new_val = 0 if existing["finished"] else 1
        db.execute(
            "UPDATE progress SET finished=? WHERE user_id=? AND book_id=?",
            (new_val, current_user["id"], book_id),
        )
    else:
        db.execute(
            "INSERT INTO progress (user_id, book_id, finished) VALUES (?,?,1)",
            (current_user["id"], book_id),
        )
        new_val = 1

    db.commit()
    db.close()
    return {"ok": True, "finished": new_val}


@router.get("/{book_id}/shared")
async def shared_progress(book_id: int, current_user=Depends(get_current_user)):
    """Voortgang van alle andere gebruikers voor dit boek."""
    db = get_db()
    rows = db.execute("""
        SELECT u.username, p.current_page, p.total_pages, p.finished, p.last_read
        FROM progress p
        JOIN users u ON u.id = p.user_id
        WHERE p.book_id=? AND p.user_id != ?
        ORDER BY p.last_read DESC
    """, (book_id, current_user["id"])).fetchall()
    db.close()
    return [dict(r) for r in rows]


@router.get("")
async def all_progress(current_user=Depends(get_current_user)):
    db = get_db()
    rows = db.execute(
        "SELECT book_id, current_page, total_pages, last_read, finished FROM progress WHERE user_id=?",
        (current_user["id"],),
    ).fetchall()
    db.close()
    return [dict(r) for r in rows]