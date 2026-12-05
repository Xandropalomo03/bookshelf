import json
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from .auth_router import get_current_user
from database import get_db
from auth import hash_password, verify_password

router = APIRouter()


class CreateUser(BaseModel):
    username: str
    password: str
    is_admin: bool = False


class UpdatePreferences(BaseModel):
    preferences: dict


class ChangePassword(BaseModel):
    current_password: str
    new_password: str


@router.get("")
async def list_users(current_user=Depends(get_current_user)):
    if not current_user["is_admin"]:
        raise HTTPException(403)
    db = get_db()
    users = db.execute("SELECT id, username, is_admin, created_at FROM users ORDER BY id").fetchall()
    db.close()
    return [dict(u) for u in users]


@router.post("")
async def create_user(data: CreateUser, current_user=Depends(get_current_user)):
    if not current_user["is_admin"]:
        raise HTTPException(403)
    if len(data.username.strip()) < 2:
        raise HTTPException(400, "Username min 2 tekens")
    if len(data.password) < 8:
        raise HTTPException(400, "Wachtwoord min 8 tekens")
    db = get_db()
    try:
        db.execute(
            "INSERT INTO users (username, password_hash, is_admin) VALUES (?,?,?)",
            (data.username.strip(), hash_password(data.password), int(data.is_admin)),
        )
        db.commit()
    except Exception:
        db.close()
        raise HTTPException(400, "Gebruikersnaam bestaat al")
    db.close()
    return {"ok": True}


@router.delete("/{user_id}")
async def delete_user(user_id: int, current_user=Depends(get_current_user)):
    if not current_user["is_admin"]:
        raise HTTPException(403)
    if user_id == current_user["id"]:
        raise HTTPException(400, "Je kan jezelf niet verwijderen")
    db = get_db()
    db.execute("DELETE FROM users WHERE id=?", (user_id,))
    db.commit()
    db.close()
    return {"ok": True}


@router.put("/me/password")
async def change_password(data: ChangePassword, current_user=Depends(get_current_user)):
    db = get_db()
    user = db.execute("SELECT * FROM users WHERE id=?", (current_user["id"],)).fetchone()
    if not verify_password(data.current_password, user["password_hash"]):
        db.close()
        raise HTTPException(400, "Huidig wachtwoord is incorrect")
    if len(data.new_password) < 8:
        db.close()
        raise HTTPException(400, "Nieuw wachtwoord min 8 tekens")
    db.execute(
        "UPDATE users SET password_hash=? WHERE id=?",
        (hash_password(data.new_password), current_user["id"]),
    )
    db.commit()
    db.close()
    return {"ok": True}


@router.put("/me/preferences")
async def update_preferences(data: UpdatePreferences, current_user=Depends(get_current_user)):
    db = get_db()
    existing = json.loads(
        db.execute("SELECT preferences FROM users WHERE id=?", (current_user["id"],))
        .fetchone()["preferences"] or "{}"
    )
    merged = {**existing, **data.preferences}
    db.execute("UPDATE users SET preferences=? WHERE id=?", (json.dumps(merged), current_user["id"]))
    db.commit()
    db.close()
    return {"ok": True, "preferences": merged}