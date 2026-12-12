"""Sessions, roles, CSRF and the stadium access rules shared by pages and API."""
import secrets
from functools import wraps

from flask import abort, g, jsonify, redirect, request, session, url_for

from .db import query

ROLES = ["fan", "contributor", "player", "staff", "admin"]
ROLE_NAMES = {"fan": "Fan", "contributor": "Contributor", "player": "Player", "staff": "Stadium staff", "admin": "Admin"}

# Stadium element -> software function -> who may open it (same table the 3D stadium uses)
ROOMS = {
    "pitch": ("Football pitch", "Player activity and match analytics", ["fan", "contributor", "player", "staff", "admin"]),
    "scoreboard": ("Scoreboard", "Announcements and live match information", ["fan", "contributor", "player", "staff", "admin"]),
    "dressing": ("Dressing rooms", "Squad and team management", ["player", "admin"]),
    "technical": ("Technical area", "Coaching and tactical information", ["player", "admin"]),
    "control": ("Stadium control room", "Match operations", ["staff", "admin"]),
    "medical": ("Medical room", "Player medical records and clearance", ["player", "admin"]),
    "office": ("Stadium office", "Bookings, scheduling and venue administration", ["staff", "admin"]),
    "server": ("Server room", "Historical stadium and match data", ["admin"]),
    "waiting": ("Spectator waiting area", "Fan zone with advertising", ["fan", "contributor", "player", "staff", "admin"]),
    "stands": ("Stands", "Seats, camera points and following the match", ["fan", "contributor", "player", "staff", "admin"]),
}


def can_open(role, room):
    return room in ROOMS and role in ROOMS[room][2]


def current_user():
    if "user" in g:
        return g.user
    uid = session.get("uid")
    g.user = query("SELECT id, name, email, phone, role, club_id, player_id FROM users WHERE id=%s", (uid,), one=True) if uid else None
    return g.user


def login_required(view):
    @wraps(view)
    def wrapped(*a, **kw):
        if not current_user():
            if request.path.startswith("/api/"):
                return jsonify(error="Please sign in"), 401
            return redirect(url_for("views.home"))
        return view(*a, **kw)
    return wrapped


def roles_required(*roles):
    def deco(view):
        @wraps(view)
        def wrapped(*a, **kw):
            u = current_user()
            if not u:
                if request.path.startswith("/api/"):
                    return jsonify(error="Please sign in"), 401
                return redirect(url_for("views.home"))
            if u["role"] not in roles and u["role"] != "admin":
                if request.path.startswith("/api/"):
                    return jsonify(error="Your role cannot do this"), 403
                abort(403)
            return view(*a, **kw)
        return wrapped
    return deco


def csrf_token():
    if "csrf" not in session:
        session["csrf"] = secrets.token_urlsafe(32)
    return session["csrf"]


def register_security(app):
    @app.before_request
    def check_csrf():
        if request.method in ("POST", "PUT", "PATCH", "DELETE"):
            sent = request.headers.get("X-CSRF-Token") or request.form.get("csrf")
            if not sent or not secrets.compare_digest(sent, session.get("csrf", "")):
                if request.path.startswith("/api/"):
                    return jsonify(error="Session expired. Reload the page."), 400
                abort(400, "Session expired. Reload the page.")

    @app.context_processor
    def inject():
        return {"csrf_token": csrf_token, "me": current_user(), "ROLE_NAMES": ROLE_NAMES}

    @app.after_request
    def headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        return resp
