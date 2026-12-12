from flask import Blueprint, flash, redirect, request, session, url_for
from werkzeug.security import check_password_hash, generate_password_hash

from .db import execute, now, query

bp = Blueprint("auth", __name__)


@bp.post("/login")
def login():
    email = (request.form.get("email") or "").strip().lower()
    pw = request.form.get("password") or ""
    u = query("SELECT id, password_hash FROM users WHERE email=%s", (email,), one=True)
    if not u or not check_password_hash(u["password_hash"], pw):
        flash("That email and password do not match.", "error")
        return redirect(url_for("views.home") + "#signin")
    session.clear()
    session["uid"] = u["id"]
    session.permanent = True
    return redirect(url_for("views.app_home"))


@bp.post("/register")
def register():
    name = (request.form.get("name") or "").strip()
    email = (request.form.get("email") or "").strip().lower()
    phone = (request.form.get("phone") or "").strip()
    pw = request.form.get("password") or ""
    role = request.form.get("role") if request.form.get("role") in ("fan", "contributor") else "fan"
    if len(name) < 2 or "@" not in email or len(pw) < 8:
        flash("Enter your name, a valid email and a password of at least 8 characters.", "error")
        return redirect(url_for("views.home") + "#signin")
    if query("SELECT id FROM users WHERE email=%s", (email,), one=True):
        flash("That email already has an account. Sign in instead.", "error")
        return redirect(url_for("views.home") + "#signin")
    row = execute(
        "INSERT INTO users (name, email, phone, password_hash, role, created_at) VALUES (%s,%s,%s,%s,%s,%s) RETURNING id",
        (name, email, phone or None, generate_password_hash(pw), role, now()),
    )
    session.clear()
    session["uid"] = row["id"]
    session.permanent = True
    return redirect(url_for("views.app_home"))


@bp.post("/logout")
def logout():
    session.clear()
    return redirect(url_for("views.home"))
