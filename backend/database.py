import sqlite3
import os
from pathlib import Path

DB_PATH = os.getenv("DB_PATH", "/app/data/bookshelf.db")


def get_db():
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")  # per verbinding nodig voor ON DELETE CASCADE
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
            sort_order  INTEGER DEFAULT 0,
            file_type   TEXT DEFAULT 'pdf',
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
            finished     INTEGER DEFAULT 0,
            epub_cfi     TEXT,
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

        CREATE TABLE IF NOT EXISTS notes (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id    INTEGER NOT NULL,
            book_id    INTEGER NOT NULL,
            page       INTEGER NOT NULL,
            text       TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
        );
    """)

    def add_col(table, col, definition):
        cols = [r[1] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()]
        if col not in cols:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN {col} {definition}")

    add_col("books",    "cover_page",  "INTEGER DEFAULT 1")
    add_col("books",    "sort_order",  "INTEGER DEFAULT 0")
    add_col("books",    "file_type",   "TEXT DEFAULT 'pdf'")
    add_col("progress", "finished",    "INTEGER DEFAULT 0")
    add_col("progress", "epub_cfi",    "TEXT")

    conn.commit()
    conn.close()