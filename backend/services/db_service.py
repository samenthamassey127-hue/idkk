"""
SQLite Database & Authentication/Progress Service.
Stores users, session tokens, and persistent learning/exploration progress.
Uses stdlib sqlite3 + PBKDF2-HMAC-SHA256 (zero extra dependencies).
"""
from __future__ import annotations
import hashlib
import json
import os
import secrets
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_DEFAULT_DB_PATH = _BACKEND_DIR / "orbitly.db"
if os.environ.get("VERCEL"):
    _DEFAULT_DB_PATH = Path("/tmp/orbitly.db")

DB_PATH = Path(os.environ.get("ORBITLY_DB_PATH", str(_DEFAULT_DB_PATH)))


def _get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Initialize SQLite tables if they do not exist."""
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with _get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                salt TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'student',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS user_progress (
                user_id INTEGER PRIMARY KEY,
                xp INTEGER NOT NULL DEFAULT 0,
                satellites_tracked TEXT NOT NULL DEFAULT '[]',
                quizzes_completed TEXT NOT NULL DEFAULT '[]',
                quiz_score INTEGER NOT NULL DEFAULT 0,
                conjunctions_screened INTEGER NOT NULL DEFAULT 0,
                passes_planned INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            );
            """
        )


def _hash_password(password: str, salt: str) -> str:
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return dk.hex()


def _format_user(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "username": row["username"],
        "email": row["email"],
        "role": row["role"],
        "created_at": row["created_at"],
    }


def _format_progress(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "xp": row["xp"],
        "satellites_tracked": json.loads(row["satellites_tracked"] or "[]"),
        "quizzes_completed": json.loads(row["quizzes_completed"] or "[]"),
        "quiz_score": row["quiz_score"],
        "conjunctions_screened": row["conjunctions_screened"],
        "passes_planned": row["passes_planned"],
        "updated_at": row["updated_at"],
    }


def register_user(username: str, email: str, password: str, role: str = "student") -> dict[str, Any]:
    init_db()
    clean_user = username.strip()
    clean_email = email.strip().lower()
    if len(clean_user) < 2:
        raise ValueError("Username must be at least 2 characters.")
    if "@" not in clean_email:
        raise ValueError("Please enter a valid email address.")
    if len(password) < 4:
        raise ValueError("Password must be at least 4 characters.")

    salt = secrets.token_hex(16)
    pw_hash = _hash_password(password, salt)
    now = datetime.now(timezone.utc).isoformat()
    token = secrets.token_urlsafe(32)

    with _get_conn() as conn:
        try:
            cur = conn.execute(
                "INSERT INTO users (username, email, password_hash, salt, role, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (clean_user, clean_email, pw_hash, salt, role, now),
            )
            user_id = cur.lastrowid
        except sqlite3.IntegrityError:
            raise ValueError("Username or email is already registered.")

        conn.execute(
            "INSERT INTO user_progress (user_id, updated_at) VALUES (?, ?)",
            (user_id, now),
        )
        conn.execute(
            "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
            (token, user_id, now),
        )
        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        prog_row = conn.execute("SELECT * FROM user_progress WHERE user_id = ?", (user_id,)).fetchone()

    return {
        "token": token,
        "user": _format_user(user_row),
        "progress": _format_progress(prog_row),
    }


def login_user(identifier: str, password: str) -> dict[str, Any]:
    init_db()
    ident = identifier.strip()
    ident_lower = ident.lower()

    with _get_conn() as conn:
        user_row = conn.execute(
            "SELECT * FROM users WHERE LOWER(username) = ? OR LOWER(email) = ?",
            (ident_lower, ident_lower),
        ).fetchone()
        if not user_row:
            raise ValueError("Invalid username/email or password.")

        expected_hash = _hash_password(password, user_row["salt"])
        if not secrets.compare_digest(expected_hash, user_row["password_hash"]):
            raise ValueError("Invalid username/email or password.")

        token = secrets.token_urlsafe(32)
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
            (token, user_row["id"], now),
        )
        prog_row = conn.execute(
            "SELECT * FROM user_progress WHERE user_id = ?", (user_row["id"],)
        ).fetchone()
        if not prog_row:
            conn.execute("INSERT INTO user_progress (user_id, updated_at) VALUES (?, ?)", (user_row["id"], now))
            prog_row = conn.execute(
                "SELECT * FROM user_progress WHERE user_id = ?", (user_row["id"],)
            ).fetchone()

    return {
        "token": token,
        "user": _format_user(user_row),
        "progress": _format_progress(prog_row),
    }


def get_session_user(token: str) -> Optional[dict[str, Any]]:
    init_db()
    if not token:
        return None
    with _get_conn() as conn:
        sess = conn.execute("SELECT user_id FROM sessions WHERE token = ?", (token,)).fetchone()
        if not sess:
            return None
        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (sess["user_id"],)).fetchone()
        if not user_row:
            return None
        prog_row = conn.execute(
            "SELECT * FROM user_progress WHERE user_id = ?", (user_row["id"],)
        ).fetchone()
    return {
        "user": _format_user(user_row),
        "progress": _format_progress(prog_row) if prog_row else {},
    }


def logout_session(token: str) -> None:
    init_db()
    with _get_conn() as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))


def record_progress(user_id: int, event_type: str, item_id: Optional[str] = None, correct: bool = False) -> dict[str, Any]:
    init_db()
    now = datetime.now(timezone.utc).isoformat()
    with _get_conn() as conn:
        row = conn.execute("SELECT * FROM user_progress WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            conn.execute("INSERT INTO user_progress (user_id, updated_at) VALUES (?, ?)", (user_id, now))
            row = conn.execute("SELECT * FROM user_progress WHERE user_id = ?", (user_id,)).fetchone()

        xp = row["xp"]
        sats = json.loads(row["satellites_tracked"] or "[]")
        quizzes = json.loads(row["quizzes_completed"] or "[]")
        quiz_score = row["quiz_score"]
        conjunctions = row["conjunctions_screened"]
        passes = row["passes_planned"]

        if event_type == "satellite_viewed" and item_id:
            if item_id not in sats:
                sats.append(item_id)
                xp += 10
        elif event_type == "quiz_answered" and item_id:
            if item_id not in quizzes:
                quizzes.append(item_id)
                if correct:
                    quiz_score += 1
                    xp += 25
                else:
                    xp += 5
        elif event_type == "conjunction_screened":
            conjunctions += 1
            xp += 20
        elif event_type == "pass_planned":
            passes += 1
            xp += 20

        conn.execute(
            """
            UPDATE user_progress
            SET xp = ?, satellites_tracked = ?, quizzes_completed = ?, quiz_score = ?,
                conjunctions_screened = ?, passes_planned = ?, updated_at = ?
            WHERE user_id = ?
            """,
            (xp, json.dumps(sats), json.dumps(quizzes), quiz_score, conjunctions, passes, now, user_id),
        )
        updated = conn.execute("SELECT * FROM user_progress WHERE user_id = ?", (user_id,)).fetchone()
    return _format_progress(updated)
