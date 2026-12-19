"""The match remote: fan calls, reactions, referee votes, the match video and the call window."""
import re

from flask import Blueprint, jsonify

from .api import YT, bad, body, lineup, settle_live
from .db import execute, now, query
from .tl import timeline_for
from .util import current_user, login_required, roles_required

bp = Blueprint("calls", __name__)

CALL_KEYS = ("yellow", "red", "foul", "penalty", "corner", "offside", "freekick", "goal", "great", "keypass", "save", "dive")
FT_SECONDS = 5400          # the remote's timeline runs 0 to 90 minutes
FINISH_AFTER = 110 * 60    # a live match ends on its own this long after kick-off (see settle_live)
DEFAULT_WINDOW_H = 24      # hours calls stay open after full time, until an admin changes it


def window_hours():
    r = query("SELECT val FROM settings WHERE name='call_window_hours'", one=True)
    try:
        return max(0, int(r["val"])) if r else DEFAULT_WINDOW_H
    except (TypeError, ValueError):
        return DEFAULT_WINDOW_H


def rules(f):
    """Can people post calls on this match right now? Live: yes. Finished: until the window closes. Admin can force open or closed."""
    r = query("SELECT mode FROM match_rules WHERE fixture_id=%s", (f["id"],), one=True)
    mode = r["mode"] if r else None
    hours, closes = window_hours(), None
    if f["status"] == "live":
        is_open = True
    elif f["status"] == "finished":
        closes = f["kickoff_ts"] + FINISH_AFTER + hours * 3600 if f["kickoff_ts"] else None
        is_open = bool(closes and now() < closes)
    else:
        is_open = False
    if mode == "closed":
        is_open = False
    elif mode == "open" and f["status"] != "scheduled":
        is_open = True
    return {"open": is_open, "mode": mode, "hours": hours, "closes_ts": closes}


def clock(f):
    if f["status"] == "finished":
        return FT_SECONDS
    if f["status"] != "live" or not f["kickoff_ts"]:
        return 0
    return max(0, min(FT_SECONDS, now() - f["kickoff_ts"]))


def short_name(n):
    p = (n or "Fan").split()
    return p[0] + (" " + p[-1][0] + "." if len(p) > 1 else "")


def get_fixture(fid):
    settle_live()
    return query("SELECT * FROM fixtures WHERE id=%s", (fid,), one=True)


@bp.get("/fixtures/<int:fid>/remote")
@login_required
def remote(fid):
    f = get_fixture(fid)
    if not f:
        return bad("No such match.", 404)
    u = current_user()
    clubs = {c["id"]: {"name": c["name"], "short": c["short"], "color": c["color"]}
             for c in query("SELECT * FROM clubs WHERE id IN (%s,%s)", (f["home"], f["away"]))}
    players = [{"id": p["id"], "club": f[side], "no": p["no"], "name": p["name"], "pos": p["pos"], "slot": p["slot"], "bench": p["bench"]}
               for side in ("home", "away") for p in lineup(fid, f[side])]
    events = [{"minute": e["minute"], "type": e["type"], "player_id": e["player_id"]}
              for e in query("SELECT minute, type, player_id FROM match_events WHERE fixture_id=%s ORDER BY minute, id", (fid,))]
    react = {}
    for r in query("SELECT r.call_id, r.kind, r.user_id FROM call_reactions r JOIN calls c ON c.id=r.call_id WHERE c.fixture_id=%s", (fid,)):
        d = react.setdefault(r["call_id"], {"like": 0, "agree": 0, "disagree": 0, "mine": []})
        d[r["kind"]] += 1
        if r["user_id"] == u["id"]:
            d["mine"].append(r["kind"])
    comments = {}
    for cm in query("SELECT cm.id, cm.call_id, cm.body, cm.created_at, u.name FROM call_comments cm JOIN calls c ON c.id=cm.call_id JOIN users u ON u.id=cm.user_id "
                    "WHERE c.fixture_id=%s ORDER BY cm.id", (fid,)):
        comments.setdefault(cm["call_id"], []).append({"id": cm["id"], "who": short_name(cm["name"]), "text": cm["body"], "at": cm["created_at"]})
    mine_hidden = {h["call_id"] for h in query("SELECT h.call_id FROM call_hides h JOIN calls c ON c.id=h.call_id WHERE c.fixture_id=%s AND h.user_id=%s", (fid, u["id"]))}

    def out(c):
        d = react.get(c["id"], {"like": 0, "agree": 0, "disagree": 0, "mine": []})
        return {"id": c["id"], "who": short_name(c["name"]), "pid": c["player_id"], "call": c["kind"], "text": c["note"] or "", "t": c["t"], "live": c["live"],
                "likes": d["like"], "agree": d["agree"], "disagree": d["disagree"], "mine": d["mine"], "comments": comments.get(c["id"], []), "hid": c["id"] in mine_hidden}
    rows = query("SELECT c.id, c.player_id, c.kind, c.note, c.t, c.live, c.hidden, u.name FROM calls c JOIN users u ON u.id=c.user_id WHERE c.fixture_id=%s ORDER BY c.t, c.id", (fid,))
    calls = [out(c) for c in rows if not c["hidden"]]
    removed = [out(c) for c in rows if c["hidden"]] if u["role"] == "admin" else []   # removed for everyone by an admin; only admins see these
    votes = {}
    for v in query("SELECT decision_id, choice, user_id FROM contributions WHERE fixture_id=%s AND kind='verdict'", (fid,)):
        votes.setdefault(v["decision_id"], []).append(v)
    review = None   # the latest referee call that is still open for the crowd's verdict
    for d in query("SELECT * FROM ref_decisions WHERE fixture_id=%s AND confirmed_at IS NULL ORDER BY minute DESC, id DESC LIMIT 1", (fid,)):
        vs = votes.get(d["id"], [])
        yes = sum(1 for v in vs if v["choice"] in ("agree", d["decision"]))
        mine = next((v for v in vs if v["user_id"] == u["id"]), None)
        review = {"id": d["id"], "minute": d["minute"], "decision": d["decision"], "player_id": d["player_id"], "description": d["description"],
                  "yes": yes, "no": len(vs) - yes, "mine": None if not mine else ("yes" if mine["choice"] in ("agree", d["decision"]) else "no")}
    v = query("SELECT * FROM match_videos WHERE fixture_id=%s", (fid,), one=True)
    st = {"finished": "ft", "live": "live", "scheduled": "ns"}[f["status"]]
    return jsonify(fixture={"id": f["id"], "st": st, "hs": f["home_score"], "as": f["away_score"], "home": f["home"], "away": f["away"]},
                   server_ts=now(), t=clock(f), clubs=clubs, players=players, events=events, calls=calls, removed=removed, tl=timeline_for(fid), review=review,
                   video={"yt": v["youtube_id"], "k1": v["k1"] or 0, "k2": v["k2"], "lead": v["lead"] if v["lead"] is not None else 10} if v else None,
                   rules=rules(f), me={"id": u["id"], "is_admin": u["role"] == "admin"})


@bp.post("/fixtures/<int:fid>/calls")
@login_required
def make_call(fid):
    f = get_fixture(fid)
    if not f:
        return bad("No such match.", 404)
    if not rules(f)["open"]:
        return bad("Calls are closed for this match.", 403)
    b, u = body(), current_user()
    kind = b.get("call")
    if kind not in CALL_KEYS:
        return bad("Pick a call.")
    try:
        pid = int(b.get("player_id") or 0)
    except (TypeError, ValueError):
        return bad("Pick a player.")
    if not query("SELECT id FROM appearances WHERE fixture_id=%s AND player_id=%s", (fid, pid), one=True):
        return bad("That player is not in this match.")
    live = f["status"] == "live"
    if live:
        t = clock(f)
    else:
        try:
            t = max(0, min(FT_SECONDS, int(b.get("t"))))
        except (TypeError, ValueError):
            return bad("Pick a moment on the timeline first.")
    if query("SELECT COUNT(*) AS n FROM calls WHERE user_id=%s AND created_at>%s", (u["id"], now() - 60), one=True)["n"] >= 6:
        return bad("Slow down a little: six calls a minute is the limit.", 429)
    row = execute("INSERT INTO calls (fixture_id, user_id, player_id, kind, note, t, live, created_at) VALUES (%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id",
                  (fid, u["id"], pid, kind, (b.get("text") or "").strip()[:280] or None, t, 1 if live else 0, now()))
    return jsonify(id=row["id"], t=t)


@bp.post("/calls/<int:cid>/react")
@login_required
def react(cid):
    if not query("SELECT id FROM calls WHERE id=%s AND hidden=0", (cid,), one=True):
        return bad("That call is gone.", 404)
    kind, u = body().get("kind"), current_user()
    if kind not in ("like", "agree", "disagree"):
        return bad("Unknown reaction.")
    if query("SELECT call_id FROM call_reactions WHERE call_id=%s AND user_id=%s AND kind=%s", (cid, u["id"], kind), one=True):
        execute("DELETE FROM call_reactions WHERE call_id=%s AND user_id=%s AND kind=%s", (cid, u["id"], kind))
    else:
        if kind != "like":   # agree and disagree replace each other
            execute("DELETE FROM call_reactions WHERE call_id=%s AND user_id=%s AND kind IN ('agree','disagree')", (cid, u["id"]))
        execute("INSERT INTO call_reactions (call_id, user_id, kind) VALUES (%s,%s,%s)", (cid, u["id"], kind))
    return jsonify(ok=True)


@bp.post("/calls/<int:cid>/hide")
@roles_required("admin")
def hide(cid):
    """Admin moderation: remove a call for everyone. It stays in the admin's Removed list and can be restored."""
    execute("UPDATE calls SET hidden=1 WHERE id=%s", (cid,))
    return jsonify(ok=True)


@bp.post("/calls/<int:cid>/restore")
@roles_required("admin")
def restore(cid):
    execute("UPDATE calls SET hidden=0 WHERE id=%s", (cid,))
    return jsonify(ok=True)


@bp.post("/calls/<int:cid>/hide-me")
@login_required
def hide_me(cid):
    """Personal: hide a call from my own feed, or bring it back (on=false). Hidden calls are listed under Hidden."""
    if not query("SELECT id FROM calls WHERE id=%s", (cid,), one=True):
        return bad("That call is gone.", 404)
    u = current_user()
    execute("DELETE FROM call_hides WHERE call_id=%s AND user_id=%s", (cid, u["id"]))
    if body().get("on", True):
        execute("INSERT INTO call_hides (call_id, user_id) VALUES (%s,%s)", (cid, u["id"]))
    return jsonify(ok=True)


@bp.post("/calls/<int:cid>/comments")
@login_required
def comment(cid):
    if not query("SELECT id FROM calls WHERE id=%s AND hidden=0", (cid,), one=True):
        return bad("That call is gone.", 404)
    u, text = current_user(), (body().get("text") or "").strip()[:280]
    if not text:
        return bad("Write something first.")
    if query("SELECT COUNT(*) AS n FROM call_comments WHERE user_id=%s AND created_at>%s", (u["id"], now() - 60), one=True)["n"] >= 10:
        return bad("Slow down a little: ten comments a minute is the limit.", 429)
    row = execute("INSERT INTO call_comments (call_id, user_id, body, created_at) VALUES (%s,%s,%s,%s) RETURNING id", (cid, u["id"], text, now()))
    return jsonify(id=row["id"])


@bp.post("/decisions/<int:did>/vote")
@login_required
def vote(did):
    d = query("SELECT * FROM ref_decisions WHERE id=%s", (did,), one=True)
    if not d:
        return bad("Unknown referee decision.", 404)
    u = current_user()
    choice = "agree" if body().get("choice") == "yes" else "disagree"
    execute("DELETE FROM contributions WHERE kind='verdict' AND decision_id=%s AND user_id=%s", (did, u["id"]))
    execute("INSERT INTO contributions (fixture_id, user_id, kind, minute, player_id, choice, decision_id, created_at) VALUES (%s,%s,'verdict',%s,%s,%s,%s,%s)",
            (d["fixture_id"], u["id"], d["minute"], d["player_id"], choice, did, now()))
    return jsonify(ok=True)


# ---------------------------------------------------------------- admin: match video and the call window
def secs(v, default=0):
    """Seconds from 90, 1:30 or 1:02:03."""
    try:
        n = 0
        for part in str(v).strip().split(":"):
            n = n * 60 + int(part)
        return max(0, n)
    except (TypeError, ValueError):
        return default


@bp.post("/fixtures/<int:fid>/video")
@roles_required("admin")
def set_video(fid):
    b = body()
    url = (b.get("url") or "").strip()
    execute("DELETE FROM match_videos WHERE fixture_id=%s", (fid,))
    if not url:
        return jsonify(ok=True, removed=True)
    m = YT.search(url) or re.fullmatch(r"([A-Za-z0-9_-]{11})", url)
    if not m:
        return bad("Paste a YouTube link.")
    k1 = secs(b.get("k1"))
    k2 = secs(b.get("k2"), k1 + 60 * 60) if str(b.get("k2") or "").strip() else k1 + 60 * 60
    execute("INSERT INTO match_videos (fixture_id, youtube_id, k1, k2, lead) VALUES (%s,%s,%s,%s,%s)",
            (fid, m.group(1), k1, k2, min(60, secs(b.get("lead"), 10))))
    return jsonify(ok=True)


@bp.post("/fixtures/<int:fid>/call-window")
@roles_required("admin")
def set_mode(fid):
    mode = body().get("mode")
    if mode not in ("auto", "open", "closed"):
        return bad("Pick auto, open or closed.")
    execute("DELETE FROM match_rules WHERE fixture_id=%s", (fid,))
    if mode != "auto":
        execute("INSERT INTO match_rules (fixture_id, mode) VALUES (%s,%s)", (fid, mode))
    return jsonify(ok=True)


@bp.post("/settings/call-window")
@roles_required("admin")
def set_window():
    try:
        hours = max(0, min(24 * 90, int(body().get("hours"))))
    except (TypeError, ValueError):
        return bad("Enter a number of hours.")
    execute("DELETE FROM settings WHERE name='call_window_hours'")
    execute("INSERT INTO settings (name, val) VALUES ('call_window_hours', %s)", (str(hours),))
    return jsonify(ok=True, hours=hours)
