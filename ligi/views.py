import csv
import io

from flask import Blueprint, Response, abort, redirect, render_template, url_for

from .api import matching, settle_live
from .calls import rules
from .db import query
from .venue_models import DEFAULT_SIZE, PERSISTENT, model_for
from .util import ROOMS, current_user, login_required, roles_required

bp = Blueprint("views", __name__)


@bp.get("/healthz")
def healthz():
    query("SELECT 1 AS ok", one=True)
    return {"ok": True}


@bp.get("/")
def home():
    if current_user():
        return redirect(url_for("views.app_home"))
    prospects = query("SELECT name, pos, age, school FROM players WHERE prospect=1 ORDER BY id LIMIT 8")
    return render_template("login.html", prospects=prospects)


MATCH_SQL = ("SELECT f.*, h.name AS hname, h.short AS hshort, h.color AS hcolor, a.name AS aname, a.short AS ashort, a.color AS acolor, "
             "(SELECT COUNT(*) FROM match_videos v WHERE v.fixture_id=f.id) AS videos, "
             "(SELECT COUNT(*) FROM calls c WHERE c.fixture_id=f.id AND c.hidden=0) AS ncalls "
             "FROM fixtures f JOIN clubs h ON h.id=f.home JOIN clubs a ON a.id=f.away WHERE f.status=%s ORDER BY f.day {d}, f.id {d} LIMIT %s")


@bp.get("/app")
@login_required
def app_home():
    """Match list: live now, recent (with video and call window state), coming up."""
    settle_live()
    live = query(MATCH_SQL.format(d="DESC"), ("live", 10))
    recent = query(MATCH_SQL.format(d="DESC"), ("finished", 16))
    for f in recent:
        f["open"] = rules(f)["open"]
    soon = query(MATCH_SQL.format(d="ASC"), ("scheduled", 10))
    return render_template("matches.html", live=live, recent=recent, soon=soon)


@bp.get("/map")
@login_required
def map_home():
    return render_template("dashboard.html")


@bp.get("/match/<int:fid>")
@login_required
def match(fid):
    if not query("SELECT id FROM fixtures WHERE id=%s", (fid,), one=True):
        abort(404)
    return render_template("remote.html", fid=fid)


@bp.get("/match/<int:fid>/3d")
@login_required
def match_3d(fid):
    if not query("SELECT id FROM fixtures WHERE id=%s", (fid,), one=True):
        abort(404)
    return render_template("match.html", fid=fid)


@bp.get("/stadium/<site_id>")
@bp.get("/venue/<site_id>")
@login_required
def stadium(site_id):
    """3D page for any venue: stadium, TFF HQ, club headquarters or training ground."""
    s = query("SELECT * FROM sites WHERE id=%s", (site_id,), one=True)
    if not s:
        abort(404)
    club = query("SELECT name, color FROM clubs WHERE id=%s", (s["club_id"],), one=True) if s["club_id"] else None
    rooms = {k: {"name": v[0], "function": v[1], "roles": v[2]} for k, v in ROOMS.items()}
    return render_template("stadium.html", site=s, club=club, rooms=rooms, model=model_for(site_id),
                           persistent=PERSISTENT, default_size=DEFAULT_SIZE.get(s["type"], 100))


@bp.get("/admin")
@roles_required("admin")
def admin():
    fixtures = query("SELECT f.*, h.short AS hs_name, a.short AS as_name FROM fixtures f JOIN clubs h ON h.id=f.home JOIN clubs a ON a.id=f.away "
                     "WHERE f.status IN ('live','finished','scheduled') ORDER BY CASE f.status WHEN 'live' THEN 0 WHEN 'scheduled' THEN 1 ELSE 2 END, "
                     "f.day DESC LIMIT 60")
    return render_template("admin.html", fixtures=fixtures)


@bp.get("/admin/decisions/<int:did>.csv")
@roles_required("admin")
def decision_csv(did):
    d = query("SELECT * FROM ref_decisions WHERE id=%s", (did,), one=True)
    if not d:
        abort(404)
    agree, related = matching(d)
    ids = {c["id"] for c in agree}
    users = {u["id"]: u for u in query("SELECT id, name, email, phone FROM users")}
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["name", "email", "phone", "type", "their call", "minute", "agreed with referee"])
    for c in related:
        u = users[c["user_id"]]
        w.writerow([u["name"], u["email"], u["phone"] or "", c["kind"], c["choice"], c["minute"], "yes" if c["id"] in ids else "no"])
    return Response(buf.getvalue(), mimetype="text/csv", headers={"Content-Disposition": f"attachment; filename=decision-{did}-contributors.csv"})
