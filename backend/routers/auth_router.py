import json
from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from database import get_db
from auth import verify_password, create_token, decode_token

router = APIRouter()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def get_current_user(token: str = Depends(oauth2_scheme)):
    try:
        payload = decode_token(token)
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(401, "Invalid token")
        db = get_db()
        user = db.execute("SELECT * FROM users WHERE id = ?", (int(user_id),)).fetchone()
        db.close()
        if not user:
            raise HTTPException(401, "User not found")
        u = dict(user)
        u["preferences"] = json.loads(u.get("preferences") or "{}")
        return u
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(401, "Invalid token")


@router.post("/login")
async def login(form: OAuth2PasswordRequestForm = Depends()):
    db = get_db()
    user = db.execute(
        "SELECT * FROM users WHERE username = ?", (form.username,)
    ).fetchone()
    db.close()
    if not user or not verify_password(form.password, user["password_hash"]):
        raise HTTPException(401, "Invalid username or password")
    token = create_token({
        "sub": str(user["id"]),
        "username": user["username"],
        "is_admin": bool(user["is_admin"]),
    })
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user["id"],
            "username": user["username"],
            "is_admin": bool(user["is_admin"]),
        },
    }


@router.get("/me")
async def me(current_user=Depends(get_current_user)):
    return {k: v for k, v in current_user.items() if k != "password_hash"}
