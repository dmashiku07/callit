import datetime as dt
import json
import re

from flask import Blueprint, abort, jsonify, request

from .db import execute, now, query
from .tl import timeline_for
from .util import ROLES, ROOMS, can_open, current_user, login_required, roles_required

bp = Blueprint("api", __name__)

YT = re.compile(r"(?:v=|youtu\.be/|shorts/|embed/|live/)([A-Za-z0-9_-]{11})")
CARD_WINDOW = 5  # minutes either side of a referee decision that still count as the same incident


# ---------------------------------------------------------------- helpers
def year_info():
    today = dt.date.today()
    jan1 = dt.date(today.year, 1, 1)
    return today, jan1, (today - jan1).days


def day_index(day_text, jan1):
    return (dt.date.fromisoformat(day_text) - jan1).days


def live_minute(f):
    if f["status"] != "live" or not f["kickoff_ts"]:
        return None
    return max(0, min(90, int((now() - f["kickoff_ts"]) / 60)))


def settle_live():
    """A live match ends on its own 110 minutes after kick-off (90 + half time + stoppage)."""
    execute("UPDATE fixtures SET status='finished' WHERE status='live' AND kickoff_ts < %s", (now() - 110 * 60,))


def fx_out(f, jan1):
    st = {"finished": "ft", "live": "live", "scheduled": "ns"}[f["status"]]
    return {"id": f["id"], "i": day_index(f["day"], jan1), "day": f["day"], "home": f["home"], "away": f["away"], "venue": f["venue"],
            "hs": f["home_score"], "as": f["away_score"], "st": st, "min": live_minute(f), "cup": f["competition"] == "cup"}


def body():
    return request.get_json(silent=True) or {}


def bad(msg, code=400):
    return jsonify(error=msg), code


# ---------------------------------------------------------------- map dashboard
@bp.get("/bootstrap")
@login_required
def bootstrap():
    settle_live()
    today, jan1, ti = year_info()
    u = current_user()
    clubs = {c["id"]: {"name": c["name"], "sh": c["short"], "color": c["color"], "hq": c["hq_site"], "home": c["home_site"]}
             for c in query("SELECT * FROM clubs ORDER BY name")}
    sites = [{"id": s["id"], "type": s["type"], "name": s["name"], "city": s["city"], "lat": s["lat"], "lng": s["lng"],
              "bearing": s["bearing"] or 0, "cap": s["capacity"], "manager": s["manager"], "track": s["track"], "club": s["club_id"]}
             for s in query("SELECT * FROM sites")]
    players = [{"id": p["id"], "club": p["club_id"], "pos": p["pos"], "no": p["shirt"], "name": p["name"], "age": p["age"], "nat": p["national"]}
               for p in query("SELECT * FROM players WHERE club_id IS NOT NULL ORDER BY club_id, shirt")]
    y0, y1 = jan1.isoformat(), dt.date(today.year, 12, 31).isoformat()
    fixtures = [fx_out(f, jan1) for f in query("SELECT * FROM fixtures WHERE day BETWEEN %s AND %s ORDER BY day, id", (y0, y1))]
    ann = [{"id": a["id"], "scope": a["scope"], "t": a["body"], "d": day_index(a["day"], jan1)}
           for a in query("SELECT * FROM announcements ORDER BY day DESC, id DESC LIMIT 60")]
    bk = [{"id": b["id"], "venue": b["venue"], "who": b["requested_by"], "what": b["purpose"], "when": day_index(b["day"], jan1), "st": b["status"]}
          for b in query("SELECT * FROM bookings ORDER BY day, id")]
    cards = [[day_index(r["day"], jan1), r["n"]] for r in query(
        "SELECT f.day AS day, COUNT(*) AS n FROM match_events e JOIN fixtures f ON f.id=e.fixture_id "
        "WHERE e.type IN ('yellow','red') AND f.day BETWEEN %s AND %s GROUP BY f.day", (y0, y1))]
    return jsonify(me={"name": u["name"], "role": u["role"], "player_id": u["player_id"]}, year=today.year, today=ti,
                   clubs=clubs, sites=sites, players=players, fixtures=fixtures, ann=ann, bk=bk, cards=cards)


@bp.get("/players")
@login_required
def players_search():
    q = (request.args.get("q") or "").strip().lower()
    pos = request.args.get("pos")
    sql = "SELECT p.*, c.name AS club_name FROM players p LEFT JOIN clubs c ON c.id=p.club_id WHERE 1=1"
    args = []
    if request.args.get("prospects") == "1":
        sql += " AND p.prospect=1"
    if pos in ("GK", "DF", "MF", "FW"):
        sql += " AND p.pos=%s"
        args.append(pos)
    if q:
        sql += " AND (LOWER(p.name) LIKE %s OR LOWER(COALESCE(c.name,'')) LIKE %s OR LOWER(COALESCE(p.school,'')) LIKE %s)"
        args += [f"%{q}%"] * 3
    sql += " ORDER BY p.prospect, p.club_id, p.shirt LIMIT 60"
    return jsonify([{"id": p["id"], "name": p["name"], "club": p["club_id"], "club_name": p["club_name"], "pos": p["pos"], "no": p["shirt"],
                     "age": p["age"], "prospect": p["prospect"], "school": p["school"]} for p in query(sql, args)])


@bp.post("/players")
@roles_required("admin")
def player_create():
    b = body()
    name = (b.get("name") or "").strip()
    if len(name) < 3 or b.get("pos") not in ("GK", "DF", "MF", "FW"):
        return bad("Give the player's full name and position.")
    club = b.get("club") or None
    if club and not query("SELECT id FROM clubs WHERE id=%s", (club,), one=True):
        return bad("Unknown club.")
    row = execute("INSERT INTO players (club_id, name, pos, shirt, age, prospect, school) VALUES (%s,%s,%s,%s,%s,%s,%s) RETURNING id",
                  (club, name, b["pos"], int(b.get("no") or 0) or None, int(b.get("age") or 0) or None, 0 if club else 1,
                   (b.get("school") or "").strip() or None))
    return jsonify(id=row["id"])


@bp.get("/players/<int:pid>/timeline")
@login_required
def player_timeline(pid):
    settle_live()
    p = query("SELECT * FROM players WHERE id=%s", (pid,), one=True)
    if not p:
        abort(404)
    today, jan1, ti = year_info()
    y0, y1 = jan1.isoformat(), dt.date(today.year, 12, 31).isoformat()
    ndays = (dt.date(today.year + 1, 1, 1) - jan1).days
    pev = query("SELECT day, type, note FROM player_events WHERE player_id=%s AND day BETWEEN %s AND %s", (pid, y0, y1))
    injured = {e["day"] for e in pev if e["type"] == "injury"}
    national = {e["day"] for e in pev if e["type"] == "national"}
    fixtures = {f["day"]: f for f in query("SELECT * FROM fixtures WHERE (home=%s OR away=%s) AND day BETWEEN %s AND %s",
                                            (p["club_id"], p["club_id"], y0, y1))} if p["club_id"] else {}
    apps = {a["fixture_id"]: a for a in query("SELECT * FROM appearances WHERE player_id=%s", (pid,))}
    events = []
    for i in range(ndays):
        d = (jan1 + dt.timedelta(days=i)).isoformat()
        fut = i > ti
        f = fixtures.get(d)
        if d in national:
            events.append({"i": i, "type": "national", "fut": fut})
        elif f:
            fo = fx_out(f, jan1)
            a = apps.get(f["id"])
            if f["status"] == "scheduled":
                events.append({"i": i, "type": "match", "fx": fo, "fut": True})
            elif d in injured:
                events.append({"i": i, "type": "injury"})
            elif a and not a["bench"]:
                mins = live_minute(f) if f["status"] == "live" else a["minutes"]
                events.append({"i": i, "type": "match", "fx": fo, "st": {
                    "mins": mins, "goals": a["goals"], "ast": a["assists"], "rating": a["rating"], "dist": a["distance"],
                    "sprints": a["sprints"], "passes": a["passes"], "acc": a["pass_acc"], "tackles": a["tackles"],
                    "touches": [{"m": t[0], "x": t[1], "y": t[2], "goal": t[3]} for t in json.loads(a["touches"] or "[]") if t[0] <= mins]}})
            else:
                events.append({"i": i, "type": "bench", "fx": fo})
        elif d in injured:
            events.append({"i": i, "type": "injury"})
        elif p["club_id"] and not (dt.date(today.year, 6, 1) <= jan1 + dt.timedelta(days=i) < dt.date(today.year, 7, 6)) \
                and (jan1 + dt.timedelta(days=i)).weekday() != 0:
            events.append({"i": i, "type": "training", "fut": fut, "load": 55 + (pid * 31 + i * 17) % 41})
    for e in pev:
        if e["type"] in ("medical", "media", "contract"):
            i = day_index(e["day"], jan1)
            events.append({"i": i, "type": e["type"], "fut": i > ti, "note": e["note"]})
    club = query("SELECT name FROM clubs WHERE id=%s", (p["club_id"],), one=True) if p["club_id"] else None
    return jsonify(player={"id": p["id"], "name": p["name"], "club": p["club_id"], "club_name": club["name"] if club else None,
                           "pos": p["pos"], "no": p["shirt"], "age": p["age"], "prospect": p["prospect"], "school": p["school"]},
                   events=events, today=ti, year=today.year)


@bp.post("/announcements")
@roles_required("admin")
def announce():
    b = body()
    text = (b.get("body") or "").strip()
    scope = b.get("scope") or "league"
    if len(text) < 5:
        return bad("Write the announcement first.")
    if scope != "league" and not query("SELECT id FROM sites WHERE id=%s", (scope,), one=True):
        return bad("Unknown stadium.")
    row = execute("INSERT INTO announcements (scope, body, day, created_by) VALUES (%s,%s,%s,%s) RETURNING id",
                  (scope, text[:400], dt.date.today().isoformat(), current_user()["id"]))
    return jsonify(id=row["id"])


@bp.post("/bookings")
@login_required
def booking_request():
    b = body()
    if not query("SELECT id FROM sites WHERE id=%s", (b.get("venue"),), one=True):
        return bad("Pick a venue.")
    try:
        day = dt.date.fromisoformat(b.get("day") or "")
    except ValueError:
        return bad("Pick a date.")
    purpose = (b.get("purpose") or "").strip()
    if len(purpose) < 3:
        return bad("Say what the booking is for.")
    row = execute("INSERT INTO bookings (venue, requested_by, purpose, day) VALUES (%s,%s,%s,%s) RETURNING id",
                  (b["venue"], current_user()["name"], purpose[:120], day.isoformat()))
    return jsonify(id=row["id"])


@bp.post("/bookings/<int:bid>")
@roles_required("staff")
def booking_decide(bid):
    st = body().get("status")
    if st not in ("approved", "declined", "pending"):
        return bad("Unknown status.")
    execute("UPDATE bookings SET status=%s, decided_by=%s WHERE id=%s", (st, current_user()["id"], bid))
    return jsonify(ok=True)


# ---------------------------------------------------------------- match centre
def lineup(fid, club):
    rows = query("SELECT a.slot, a.bench, p.id, p.name, p.shirt, p.pos FROM appearances a JOIN players p ON p.id=a.player_id "
                 "WHERE a.fixture_id=%s AND p.club_id=%s ORDER BY a.bench, a.slot", (fid, club))
    if not rows:  # scheduled match: show the likely XI
        squad = query("SELECT id, name, shirt, pos FROM players WHERE club_id=%s ORDER BY id", (club,))
        by = {k: [p for p in squad if p["pos"] == k] for k in ("GK", "DF", "MF", "FW")}
        xi = by["GK"][:1] + by["DF"][:4] + by["MF"][:3] + by["FW"][:3]
        rows = [dict(p, slot=k, bench=0) for k, p in enumerate(xi)]
    return [{"id": r["id"], "name": r["name"], "no": r["shirt"], "pos": r["pos"], "slot": r["slot"], "bench": r["bench"]} for r in rows]


@bp.get("/fixtures/<int:fid>/live")
@login_required
def fixture_live(fid):
    settle_live()
    f = query("SELECT * FROM fixtures WHERE id=%s", (fid,), one=True)
    if not f:
        abort(404)
    u = current_user()
    _, jan1, _ = year_info()
    clubs = {c["id"]: {"name": c["name"], "sh": c["short"], "color": c["color"]}
             for c in query("SELECT * FROM clubs WHERE id IN (%s,%s)", (f["home"], f["away"]))}
    venue = query("SELECT id, name, city FROM sites WHERE id=%s", (f["venue"],), one=True)
    events = query("SELECT e.minute, e.type, e.player_id, e.club_id, p.name FROM match_events e LEFT JOIN players p ON p.id=e.player_id "
                   "WHERE e.fixture_id=%s ORDER BY e.minute, e.id", (fid,))
    cons = query("SELECT c.*, u.name AS user_name FROM contributions c JOIN users u ON u.id=c.user_id WHERE c.fixture_id=%s ORDER BY c.id DESC", (fid,))
    crowd = {}
    for c in cons:
        if c["kind"] == "card" and c["player_id"]:
            crowd.setdefault(str(c["player_id"]), {"yellow": 0, "red": 0})[c["choice"]] += 1
    decisions = []
    for d in query("SELECT d.*, p.name AS player_name FROM ref_decisions d LEFT JOIN players p ON p.id=d.player_id WHERE d.fixture_id=%s ORDER BY d.minute", (fid,)):
        votes = {}
        mine = None
        for c in cons:
            if c["kind"] == "verdict" and c["decision_id"] == d["id"]:
                votes[c["choice"]] = votes.get(c["choice"], 0) + 1
                if c["user_id"] == u["id"]:
                    mine = c["choice"]
        same = sum(1 for c in cons if c["kind"] == "card" and c["player_id"] == d["player_id"] and c["choice"] == d["decision"]
                   and c["minute"] is not None and abs(c["minute"] - d["minute"]) <= CARD_WINDOW)
        decisions.append({"id": d["id"], "minute": d["minute"], "player_id": d["player_id"], "player": d["player_name"], "decision": d["decision"],
                          "description": d["description"], "votes": votes, "mine": mine, "matching_cards": same,
                          "agreed": d["agreed"], "total": d["total"], "confirmed": bool(d["confirmed_at"])})
    clips = [{"id": c["id"], "yt": c["youtube_id"], "start": c["clip_start"], "end": c["clip_end"], "minute": c["minute"], "note": c["note"],
              "by": c["user_name"], "status": c["status"]} for c in cons if c["kind"] == "clip" and c["status"] != "rejected"]
    notes = [{"minute": c["minute"], "note": c["note"], "by": c["user_name"], "status": c["status"]} for c in cons if c["kind"] == "note"][:40]
    mine = [{"kind": c["kind"], "minute": c["minute"], "player_id": c["player_id"], "choice": c["choice"], "note": c["note"], "status": c["status"]}
            for c in cons if c["user_id"] == u["id"]][:30]
    return jsonify(tl=timeline_for(fid), fixture=fx_out(f, jan1), minute=live_minute(f), kickoff_ts=f["kickoff_ts"], server_ts=now(), venue=venue, clubs=clubs,
                   lineups={"home": lineup(fid, f["home"]), "away": lineup(fid, f["away"])},
                   events=[{"minute": e["minute"], "type": e["type"], "player_id": e["player_id"], "club": e["club_id"], "name": e["name"]} for e in events],
                   decisions=decisions, crowd=crowd, clips=clips, notes=notes, mine=mine,
                   counts={"contributors": len({c["user_id"] for c in cons}), "contributions": len(cons)},
                   me={"role": u["role"], "can_contribute": u["role"] in ("contributor", "admin"), "is_admin": u["role"] == "admin"})


@bp.post("/fixtures/<int:fid>/contribute")
@roles_required("contributor")
def contribute(fid):
    f = query("SELECT * FROM fixtures WHERE id=%s", (fid,), one=True)
    if not f:
        abort(404)
    b = body()
    kind = b.get("kind")
    u = current_user()
    minute = b.get("minute")
    minute = live_minute(f) if minute in (None, "") else max(0, min(130, int(minute)))
    row = None
    if kind == "card":
        if b.get("choice") not in ("yellow", "red"):
            return bad("Pick yellow or red.")
        pid = int(b.get("player_id") or 0)
        if not query("SELECT id FROM appearances WHERE fixture_id=%s AND player_id=%s", (fid, pid), one=True) and f["status"] != "scheduled":
            return bad("That player is not in this match.")
        row = execute("INSERT INTO contributions (fixture_id, user_id, kind, minute, player_id, choice, created_at) VALUES (%s,%s,'card',%s,%s,%s,%s) RETURNING id",
                      (fid, u["id"], minute, pid, b["choice"], now()))
    elif kind == "note":
        note = (b.get("note") or "").strip()
        if len(note) < 3:
            return bad("Write what you saw.")
        row = execute("INSERT INTO contributions (fixture_id, user_id, kind, minute, player_id, note, created_at) VALUES (%s,%s,'note',%s,%s,%s,%s) RETURNING id",
                      (fid, u["id"], minute, b.get("player_id") or None, note[:280], now()))
    elif kind == "verdict":
        d = query("SELECT * FROM ref_decisions WHERE id=%s AND fixture_id=%s", (b.get("decision_id"), fid), one=True)
        if not d:
            return bad("Unknown referee decision.")
        choice = b.get("choice")
        if choice not in ("agree", "yellow", "red", "penalty", "no_foul", "goal", "offside"):
            return bad("Unknown verdict.")
        execute("DELETE FROM contributions WHERE kind='verdict' AND decision_id=%s AND user_id=%s", (d["id"], u["id"]))
        row = execute("INSERT INTO contributions (fixture_id, user_id, kind, minute, player_id, choice, decision_id, created_at) VALUES (%s,%s,'verdict',%s,%s,%s,%s,%s) RETURNING id",
                      (fid, u["id"], d["minute"], d["player_id"], choice, d["id"], now()))
    elif kind == "clip":
        m = YT.search(b.get("url") or "")
        if not m:
            return bad("Paste a YouTube link.")
        s, e = int(b.get("start") or 0), int(b.get("end") or 0)
        if s < 0 or e <= s or e - s > 120:
            return bad("A clip runs between 1 and 120 seconds: the end must come after the start.")
        row = execute("INSERT INTO contributions (fixture_id, user_id, kind, minute, youtube_id, clip_start, clip_end, note, created_at) VALUES (%s,%s,'clip',%s,%s,%s,%s,%s,%s) RETURNING id",
                      (fid, u["id"], minute, m.group(1), s, e, (b.get("note") or "").strip()[:140] or None, now()))
    else:
        return bad("Unknown contribution.")
    return jsonify(id=row["id"])


# ---------------------------------------------------------------- admin: match control + moderation
@bp.post("/fixtures/<int:fid>/control")
@roles_required("admin")
def control(fid):
    f = query("SELECT * FROM fixtures WHERE id=%s", (fid,), one=True)
    if not f:
        abort(404)
    b = body()
    act = b.get("action")
    if act == "start":
        execute("UPDATE fixtures SET status='live', kickoff_ts=%s, home_score=0, away_score=0, day=%s WHERE id=%s",
                (now(), dt.date.today().isoformat(), fid))
        execute("DELETE FROM match_events WHERE fixture_id=%s", (fid,))
        if not query("SELECT id FROM appearances WHERE fixture_id=%s LIMIT 1", (fid,), one=True):
            for club in (f["home"], f["away"]):
                for slot, p in enumerate(lineup(fid, club)):
                    execute("INSERT INTO appearances (fixture_id, player_id, slot, minutes, goals, assists, rating, touches, bench) VALUES (%s,%s,%s,0,0,0,6.5,'[]',0)",
                            (fid, p["id"], slot))
    elif act in ("goal", "yellow", "red"):
        if f["status"] != "live":
            return bad("Start the match first.")
        pid = int(b.get("player_id") or 0)
        p = query("SELECT club_id FROM players WHERE id=%s", (pid,), one=True)
        if not p or p["club_id"] not in (f["home"], f["away"]):
            return bad("Pick a player from this match.")
        minute = live_minute(f)
        execute("INSERT INTO match_events (fixture_id, minute, type, player_id, club_id, created_at) VALUES (%s,%s,%s,%s,%s,%s)",
                (fid, minute, act, pid, p["club_id"], now()))
        if act == "goal":
            col = "home_score" if p["club_id"] == f["home"] else "away_score"
            execute(f"UPDATE fixtures SET {col}={col}+1 WHERE id=%s", (fid,))
            execute("UPDATE appearances SET goals=goals+1 WHERE fixture_id=%s AND player_id=%s", (fid, pid))
    elif act == "end":
        execute("UPDATE fixtures SET status='finished' WHERE id=%s", (fid,))
    else:
        return bad("Unknown action.")
    return jsonify(ok=True)


@bp.post("/fixtures/<int:fid>/decisions")
@roles_required("admin")
def decision_create(fid):
    b = body()
    if b.get("decision") not in ("yellow", "red", "penalty", "no_foul", "goal", "offside"):
        return bad("Pick the referee's decision.")
    row = execute("INSERT INTO ref_decisions (fixture_id, minute, player_id, decision, description, created_by, created_at) VALUES (%s,%s,%s,%s,%s,%s,%s) RETURNING id",
                  (fid, int(b.get("minute") or 0), int(b.get("player_id") or 0) or None, b["decision"],
                   (b.get("description") or "").strip()[:200] or None, current_user()["id"], now()))
    return jsonify(id=row["id"])


def matching(d):
    """Contributions that backed the referee's call: same card on the same player near the minute, or a verdict vote that agrees."""
    cons = query("SELECT * FROM contributions WHERE fixture_id=%s AND kind IN ('card','verdict')", (d["fixture_id"],))
    agree, related = [], []
    for c in cons:
        if c["kind"] == "verdict" and c["decision_id"] == d["id"]:
            related.append(c)
            if c["choice"] in ("agree", d["decision"]):
                agree.append(c)
        elif c["kind"] == "card" and d["player_id"] and c["player_id"] == d["player_id"] and c["minute"] is not None \
                and abs(c["minute"] - d["minute"]) <= CARD_WINDOW:
            related.append(c)
            if c["choice"] == d["decision"]:
                agree.append(c)
    return agree, related


@bp.post("/decisions/<int:did>/confirm")
@roles_required("admin")
def decision_confirm(did):
    d = query("SELECT * FROM ref_decisions WHERE id=%s", (did,), one=True)
    if not d:
        abort(404)
    agree, related = matching(d)
    ids_agree = {c["id"] for c in agree}
    for c in related:
        execute("UPDATE contributions SET status=%s WHERE id=%s", ("confirmed" if c["id"] in ids_agree else "reviewed", c["id"]))
    execute("UPDATE ref_decisions SET agreed=%s, total=%s, confirmed_at=%s WHERE id=%s", (len(ids_agree), len(related), now(), did))
    return jsonify(agreed=len(ids_agree), total=len(related))


@bp.get("/decisions/<int:did>/people")
@roles_required("admin")
def decision_people(did):
    d = query("SELECT * FROM ref_decisions WHERE id=%s", (did,), one=True)
    if not d:
        abort(404)
    agree, related = matching(d)
    ids_agree = {c["id"] for c in agree}
    users = {u["id"]: u for u in query("SELECT id, name, email, phone FROM users")}
    return jsonify([{"name": users[c["user_id"]]["name"], "email": users[c["user_id"]]["email"], "phone": users[c["user_id"]]["phone"],
                     "kind": c["kind"], "choice": c["choice"], "minute": c["minute"], "agreed": c["id"] in ids_agree} for c in related])


@bp.post("/contributions/<int:cid>/status")
@roles_required("admin")
def contribution_status(cid):
    st = body().get("status")
    if st not in ("counted", "confirmed", "rejected"):
        return bad("Unknown status.")
    execute("UPDATE contributions SET status=%s WHERE id=%s", (st, cid))
    return jsonify(ok=True)


@bp.get("/users")
@roles_required("admin")
def users_list():
    rows = query("SELECT u.id, u.name, u.email, u.phone, u.role, u.player_id, u.created_at, "
                 "(SELECT COUNT(*) FROM contributions c WHERE c.user_id=u.id) AS contributions, "
                 "(SELECT COUNT(*) FROM contributions c WHERE c.user_id=u.id AND c.status='confirmed') AS confirmed "
                 "FROM users u ORDER BY u.id DESC LIMIT 500")
    return jsonify(rows)


@bp.post("/users/<int:uid>")
@roles_required("admin")
def user_update(uid):
    b = body()
    if b.get("role") not in ROLES:
        return bad("Unknown role.")
    if uid == current_user()["id"] and b["role"] != "admin":
        return bad("You cannot remove your own admin role.")
    pid = int(b.get("player_id") or 0) or None
    club = None
    if pid:
        p = query("SELECT club_id FROM players WHERE id=%s", (pid,), one=True)
        if not p:
            return bad("Unknown player id.")
        club = p["club_id"]
    execute("UPDATE users SET role=%s, player_id=%s, club_id=%s WHERE id=%s", (b["role"], pid, club, uid))
    return jsonify(ok=True)


# ---------------------------------------------------------------- 3D stadium rooms
@bp.get("/stadium/<site_id>/room/<room>")
@login_required
def stadium_room(site_id, room):
    u = current_user()
    s = query("SELECT * FROM sites WHERE id=%s", (site_id,), one=True)
    if not s or room not in ROOMS:
        abort(404)
    name, function, who = ROOMS[room]
    if not can_open(u["role"], room):
        return jsonify(error=f"{name} is locked for your role.", room=room, allowed=who), 403
    today, jan1, ti = year_info()
    home_club = query("SELECT * FROM clubs WHERE home_site=%s ORDER BY id LIMIT 1", (site_id,), one=True)
    out = {"room": room, "name": name, "function": function}
    fx = lambda rows: [fx_out(f, jan1) for f in rows]
    if room in ("pitch", "technical"):
        f = query("SELECT * FROM fixtures WHERE venue=%s AND status='live' ORDER BY id DESC LIMIT 1", (site_id,), one=True) or \
            query("SELECT * FROM fixtures WHERE venue=%s AND status='finished' ORDER BY day DESC LIMIT 1", (site_id,), one=True)
        out["fixture"] = fx_out(f, jan1) if f else None
        if f and room == "technical":
            out["lineups"] = {"home": lineup(f["id"], f["home"]), "away": lineup(f["id"], f["away"])}
    elif room == "scoreboard":
        out["announcements"] = [{"t": a["body"], "day": a["day"], "scope": a["scope"]} for a in
                                query("SELECT * FROM announcements WHERE scope IN ('league', %s) ORDER BY day DESC LIMIT 10", (site_id,))]
    elif room == "dressing":
        club = home_club
        if u["role"] == "player" and u["club_id"]:
            club = query("SELECT * FROM clubs WHERE id=%s", (u["club_id"],), one=True)
        out["club"] = club["name"] if club else None
        out["squad"] = query("SELECT id, name, shirt, pos FROM players WHERE club_id=%s ORDER BY shirt", (club["id"],)) if club else []
    elif room == "medical":
        d = today.isoformat()
        if u["role"] == "player":
            rows = query("SELECT id, name, shirt, pos FROM players WHERE id=%s", (u["player_id"] or 0,))
            out["note"] = "Players see only their own record."
        else:
            rows = query("SELECT id, name, shirt, pos FROM players WHERE club_id=%s ORDER BY shirt", (home_club["id"],)) if home_club else []
        injured = {r["player_id"] for r in query("SELECT player_id FROM player_events WHERE day=%s AND type='injury'", (d,))}
        out["records"] = [dict(r, cleared=r["id"] not in injured) for r in rows]
    elif room == "control":
        out["today"] = fx(query("SELECT * FROM fixtures WHERE venue=%s AND day=%s", (site_id, today.isoformat())))
        out["checklist"] = ["Gates and turnstiles", "CCTV", "Floodlights", "Public address", "VAR link", "Medical team in place"]
    elif room == "office":
        out["bookings"] = query("SELECT id, requested_by, purpose, day, status FROM bookings WHERE venue=%s ORDER BY day", (site_id,))
    elif room == "server":
        out["stats"] = query("SELECT COUNT(DISTINCT f.id) AS matches, COUNT(a.id) AS records, COUNT(DISTINCT a.player_id) AS players "
                             "FROM fixtures f LEFT JOIN appearances a ON a.fixture_id=f.id WHERE f.venue=%s AND f.status<>'scheduled'", (site_id,), one=True)
    elif room == "waiting":
        out["next"] = fx(query("SELECT * FROM fixtures WHERE venue=%s AND day>=%s ORDER BY day LIMIT 4", (site_id, today.isoformat())))
    elif room == "stands":
        out["capacity"] = s["capacity"]
    return jsonify(out)
