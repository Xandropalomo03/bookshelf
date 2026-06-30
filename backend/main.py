import os
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware

from database import init_db, get_db
from auth import hash_password
from routers import auth_router, books_router, progress_router, users_router, stats_router, notes_router, backup_router

app = FastAPI(title="Bookshelf", docs_url="/api/docs")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router,     prefix="/api/auth",     tags=["auth"])
app.include_router(books_router.router,    prefix="/api/books",    tags=["books"])
app.include_router(progress_router.router, prefix="/api/progress", tags=["progress"])
app.include_router(users_router.router,    prefix="/api/users",    tags=["users"])
app.include_router(stats_router.router,    prefix="/api/stats",    tags=["stats"])
app.include_router(notes_router.router,    prefix="/api/notes",    tags=["notes"])
app.include_router(backup_router.router,   prefix="/api/backup",   tags=["backup"])


@app.on_event("startup")
async def startup():
    init_db()
    admin_user = os.getenv("ADMIN_USERNAME", "admin")
    admin_pass = os.getenv("ADMIN_PASSWORD", "changeme")
    db = get_db()
    existing = db.execute("SELECT id FROM users WHERE username=?", (admin_user,)).fetchone()
    if not existing:
        db.execute(
            "INSERT INTO users (username, password_hash, is_admin) VALUES (?,?,1)",
            (admin_user, hash_password(admin_pass)),
        )
        db.commit()
        print(f"[Bookshelf] Admin user '{admin_user}' aangemaakt.")
    db.close()


STATIC_DIR = "static"
if os.path.exists(STATIC_DIR):
    app.mount("/assets", StaticFiles(directory=f"{STATIC_DIR}/assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa_fallback(full_path: str):
        candidate = os.path.join(STATIC_DIR, full_path)
        if full_path and os.path.isfile(candidate):
            return FileResponse(candidate)
        return FileResponse(f"{STATIC_DIR}/index.html")