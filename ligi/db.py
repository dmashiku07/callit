"""Raw SQL helpers. Postgres on Railway (DATABASE_URL), SQLite locally when DATABASE_URL is empty.

Write every query with %s placeholders (Postgres style); they are converted for SQLite.
"""
import os
import sqlite3
import time

from flask import g

DB_URL = os.environ.get("DATABASE_URL", "").strip()
IS_PG = DB_URL.startswith("postgres")

if IS_PG:
    import psycopg
    from psycopg.rows import dict_row


def _dict_factory(cur, row):
    return {d[0]: row[i] for i, d in enumerate(cur.description)}


def connect():
    if IS_PG:
        url = DB_URL.replace("postgres://", "postgresql://", 1)
        return psycopg.connect(url, row_factory=dict_row)
    conn = sqlite3.connect(os.environ.get("SQLITE_PATH", "ligi_local.db"), timeout=15)
    conn.row_factory = _dict_factory
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


def get_db():
    if "db" not in g:
        g.db = connect()
    return g.db


def close_db(exc=None):
    db = g.pop("db", None)
    if db is None:
        return
    try:
        if exc is None:
            db.commit()
        else:
            db.rollback()
    finally:
        db.close()


def _sql(sql):
    return sql if IS_PG else sql.replace("%s", "?")


def query(sql, args=(), one=False, db=None):
    db = db or get_db()
    cur = db.execute(_sql(sql), tuple(args))
    rows = cur.fetchall() if cur.description else []
    if one:
        return rows[0] if rows else None
    return rows


def execute(sql, args=(), db=None):
    """Run a write. Add RETURNING id to get the new row back."""
    db = db or get_db()
    cur = db.execute(_sql(sql), tuple(args))
    return cur.fetchone() if cur.description else None


def executemany(sql, rows, db=None):
    db = db or get_db()
    cur = db.cursor()
    cur.executemany(_sql(sql), [tuple(r) for r in rows])


def commit():
    get_db().commit()


def now():
    return int(time.time())


def init_db():
    """Create tables, load sample data once, make sure the admin exists. Safe with several workers."""
    from .seed import seed, ensure_accounts

    lockfile = None
    if not IS_PG:  # several local workers: let only one create and seed at a time
        try:
            import fcntl
            lockfile = open(os.environ.get("SQLITE_PATH", "ligi_local.db") + ".lock", "w")
            fcntl.flock(lockfile, fcntl.LOCK_EX)
        except ImportError:  # Windows: run a single process locally (python wsgi.py)
            lockfile = None
    db = connect()
    try:
        if IS_PG:
            db.execute("SELECT pg_advisory_lock(424242)")
        path = os.path.join(os.path.dirname(__file__), "schema.sql")
        schema = open(path, encoding="utf-8").read()
        schema = "\n".join(line.split("--")[0] for line in schema.splitlines())
        if not IS_PG:
            schema = schema.replace("SERIAL PRIMARY KEY", "INTEGER PRIMARY KEY AUTOINCREMENT")
            schema = schema.replace("DOUBLE PRECISION", "REAL")
        for stmt in schema.split(";"):
            if stmt.strip():
                db.execute(stmt)
        db.commit()
        n = query("SELECT COUNT(*) AS n FROM clubs", one=True, db=db)["n"]
        if n == 0:
            seed(db)
            db.commit()
        ensure_accounts(db)
        db.commit()
    finally:
        if IS_PG:
            db.execute("SELECT pg_advisory_unlock(424242)")
            db.commit()
        db.close()
        if lockfile:
            lockfile.close()
