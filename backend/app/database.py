"""SQLite storage. One table. No IP addresses, user agents or user IDs are stored."""
import json
import os
import sqlite3
from contextlib import contextmanager, nullcontext
from typing import List, Optional

from app import config


@contextmanager
def connect():
    conn = sqlite3.connect(config.DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    os.makedirs(os.path.dirname(config.DB_PATH) or ".", exist_ok=True)
    with connect() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS reports (
                seq          INTEGER PRIMARY KEY AUTOINCREMENT,
                id           TEXT UNIQUE,
                category     TEXT NOT NULL,
                text         TEXT NOT NULL,
                indicators   TEXT NOT NULL,
                url_analysis TEXT NOT NULL,
                risk         TEXT NOT NULL,
                campaign_id  TEXT,
                created_at   TEXT NOT NULL
            )
            """
        )

        conn.execute("""
            CREATE TABLE IF NOT EXISTS report_requests (
                request_key TEXT PRIMARY KEY,
                payload_hash TEXT NOT NULL,
                report_id TEXT NOT NULL
            )
        """)


def _to_dict(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "category": row["category"],
        "text": row["text"],
        "indicators": json.loads(row["indicators"]),
        "url_analysis": json.loads(row["url_analysis"]),
        "risk": json.loads(row["risk"]),
        "campaign_id": row["campaign_id"],
        "created_at": row["created_at"],
    }


def insert_report(category: str, text: str, indicators: dict, url_analysis: dict, created_at: str, *, connection=None) -> str:
    placeholder_risk = {"score": 0, "level": "low", "reasons": []}
    with (connect() if connection is None else nullcontext(connection)) as conn:
        cur = conn.execute(
            "INSERT INTO reports (category, text, indicators, url_analysis, risk, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (category, text, json.dumps(indicators), json.dumps(url_analysis),
             json.dumps(placeholder_risk), created_at),
        )
        report_id = f"r{cur.lastrowid}"
        conn.execute("UPDATE reports SET id = ? WHERE seq = ?", (report_id, cur.lastrowid))
    return report_id


def update_derived(report_id: str, risk: dict, campaign_id: Optional[str], *, connection=None) -> None:
    with (connect() if connection is None else nullcontext(connection)) as conn:
        conn.execute(
            "UPDATE reports SET risk = ?, campaign_id = ? WHERE id = ?",
            (json.dumps(risk), campaign_id, report_id),
        )


def list_reports(*, connection=None) -> List[dict]:
    with (connect() if connection is None else nullcontext(connection)) as conn:
        rows = conn.execute("SELECT * FROM reports ORDER BY seq").fetchall()
    return [_to_dict(r) for r in rows]


def get_report(report_id: str, *, connection=None) -> Optional[dict]:
    with (connect() if connection is None else nullcontext(connection)) as conn:
        row = conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
    return _to_dict(row) if row else None


def count_reports() -> int:
    with connect() as conn:
        return conn.execute("SELECT COUNT(*) FROM reports").fetchone()[0]


def clear_all() -> None:
    with connect() as conn:
        conn.execute("DELETE FROM report_requests")
        conn.execute("DELETE FROM reports")
        conn.execute("DELETE FROM sqlite_sequence WHERE name = 'reports'")
