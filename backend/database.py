import sqlite3
import os
from pathlib import Path

DB_PATH = os.getenv("DB_PATH", "/app/data/bookshelf.db")


def get_db():
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


def init_db():
    conn = get_db()
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            username      TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            is_admin      INTEGER DEFAULT 0,
            preferences   TEXT DEFAULT '{}',
            created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS books (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            title       TEXT NOT NULL,
            series      TEXT DEFAULT '',
            volume      INTEGER,
            filename    TEXT NOT NULL UNIQUE,
            file_size   INTEGER DEFAULT 0,
            total_pages INTEGER DEFAULT 0,
            cover_page  INTEGER DEFAULT 1,
            uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS progress (
            user_id      INTEGER NOT NULL,
            book_id      INTEGER NOT NULL,
            current_page INTEGER DEFAULT 1,
            total_pages  INTEGER DEFAULT 0,
            last_read    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (user_id, book_id),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS reading_log (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id     INTEGER NOT NULL,
            book_id     INTEGER NOT NULL,
            date        TEXT NOT NULL,
            pages_read  INTEGER DEFAULT 0,
            UNIQUE(user_id, book_id, date),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
        );
    """)

    # Migratie voor bestaande databases: cover_page kolom toevoegen indien nodig
    cols = [row[1] for row in conn.execute("PRAGMA table_info(books)").fetchall()]
    if "cover_page" not in cols:
        conn.execute("ALTER TABLE books ADD COLUMN cover_page INTEGER DEFAULT 1")

    conn.commit()
    conn.close()