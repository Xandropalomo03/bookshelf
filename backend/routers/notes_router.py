from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from .auth_router import get_current_user
from database import get_db

router = APIRouter()


class NoteCreate(BaseModel):
    page: int
    text: str


@router.get("/{book_id}")
async def get_notes(book_id: int, current_user=Depends(get_current_user)):
    db = get_db()
    rows = db.execute(
        "SELECT id, page, text, created_at FROM notes WHERE user_id=? AND book_id=? ORDER BY page, created_at",
        (current_user["id"], book_id),
    ).fetchall()
    db.close()
    return [dict(r) for r in rows]


@router.post("/{book_id}")
async def add_note(book_id: int, data: NoteCreate, current_user=Depends(get_current_user)):
    if not data.text.strip():
        raise HTTPException(400, "Notitie mag niet leeg zijn")
    db = get_db()
    book = db.execute("SELECT id FROM books WHERE id=?", (book_id,)).fetchone()
    if not book:
        db.close()
        raise HTTPException(404, "Book not found")
    cursor = db.execute(
        "INSERT INTO notes (user_id, book_id, page, text) VALUES (?,?,?,?)",
        (current_user["id"], book_id, data.page, data.text.strip()),
    )
    db.commit()
    note_id = cursor.lastrowid
    db.close()
    return {"id": note_id, "page": data.page, "text": data.text.strip()}


@router.delete("/{note_id}")
async def delete_note(note_id: int, current_user=Depends(get_current_user)):
    db = get_db()
    note = db.execute("SELECT * FROM notes WHERE id=?", (note_id,)).fetchone()
    if not note:
        db.close()
        raise HTTPException(404)
    if note["user_id"] != current_user["id"] and not current_user["is_admin"]:
        db.close()
        raise HTTPException(403)
    db.execute("DELETE FROM notes WHERE id=?", (note_id,))
    db.commit()
    db.close()
    return {"ok": True}