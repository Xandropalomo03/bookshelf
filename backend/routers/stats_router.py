from datetime import date, timedelta
from fastapi import APIRouter, Depends
from .auth_router import get_current_user
from database import get_db

router = APIRouter()


@router.get("/summary")
async def stats_summary(current_user=Depends(get_current_user)):
    db = get_db()
    user_id = current_user["id"]

    progress_rows = db.execute(
        "SELECT current_page, total_pages FROM progress WHERE user_id = ?", (user_id,)
    ).fetchall()
    books_started  = sum(1 for r in progress_rows if (r["current_page"] or 0) > 1)
    books_finished = sum(1 for r in progress_rows
                          if r["total_pages"] and (r["current_page"] or 0) >= r["total_pages"])

    total_books = db.execute("SELECT COUNT(*) AS c FROM books").fetchone()["c"]

    total_pages_read = db.execute(
        "SELECT COALESCE(SUM(pages_read), 0) AS total FROM reading_log WHERE user_id = ?", (user_id,)
    ).fetchone()["total"]

    today = date.today()
    pages_today = db.execute(
        "SELECT COALESCE(SUM(pages_read), 0) AS total FROM reading_log WHERE user_id = ? AND date = ?",
        (user_id, today.isoformat()),
    ).fetchone()["total"]

    week_start = (today - timedelta(days=6)).isoformat()
    pages_week = db.execute(
        "SELECT COALESCE(SUM(pages_read), 0) AS total FROM reading_log WHERE user_id = ? AND date >= ?",
        (user_id, week_start),
    ).fetchone()["total"]

    # Leesreeks: opeenvolgende dagen met activiteit, terugtellend vanaf vandaag
    rows = db.execute(
        "SELECT DISTINCT date FROM reading_log WHERE user_id = ? AND pages_read > 0",
        (user_id,),
    ).fetchall()
    active_dates = {r["date"] for r in rows}

    streak = 0
    cursor = today
    if today.isoformat() not in active_dates:
        cursor = today - timedelta(days=1)
    while cursor.isoformat() in active_dates:
        streak += 1
        cursor -= timedelta(days=1)

    db.close()
    return {
        "total_books": total_books,
        "books_started": books_started,
        "books_finished": books_finished,
        "total_pages_read": total_pages_read,
        "pages_today": pages_today,
        "pages_this_week": pages_week,
        "current_streak": streak,
    }


@router.get("/daily")
async def stats_daily(days: int = 30, current_user=Depends(get_current_user)):
    db = get_db()
    user_id = current_user["id"]
    today = date.today()
    start = today - timedelta(days=days - 1)

    rows = db.execute(
        "SELECT date, SUM(pages_read) AS pages FROM reading_log WHERE user_id = ? AND date >= ? GROUP BY date",
        (user_id, start.isoformat()),
    ).fetchall()
    db.close()

    by_date = {r["date"]: r["pages"] for r in rows}
    return [
        {"date": (start + timedelta(days=i)).isoformat(), "pages": by_date.get((start + timedelta(days=i)).isoformat(), 0)}
        for i in range(days)
    ]


@router.get("/per-series")
async def stats_per_series(current_user=Depends(get_current_user)):
    db = get_db()
    user_id = current_user["id"]
    rows = db.execute("""
        SELECT b.series, b.total_pages, p.current_page
        FROM books b
        LEFT JOIN progress p ON p.book_id = b.id AND p.user_id = ?
    """, (user_id,)).fetchall()
    db.close()

    series_map = {}
    for r in rows:
        key = (r["series"] or "Overige").strip() or "Overige"
        entry = series_map.setdefault(key, {"series": key, "total_pages": 0, "current_pages": 0, "books": 0, "finished": 0})
        total = r["total_pages"] or 0
        current = min(r["current_page"] or 0, total) if total else 0
        entry["books"] += 1
        entry["total_pages"] += total
        entry["current_pages"] += current
        if total and current >= total:
            entry["finished"] += 1

    result = []
    for v in series_map.values():
        pct = round((v["current_pages"] / v["total_pages"]) * 100) if v["total_pages"] else 0
        result.append({**v, "pct": pct})
    result.sort(key=lambda x: x["pct"], reverse=True)
    return result