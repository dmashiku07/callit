"""Import official match events (goals, cards, substitutions, VAR) into the timeline.
normalize() reads the response shape of API-Football's /fixtures/events; load_sample() runs a made-up match through the same path so it can be tried without a key."""
import json
import os
import re
import urllib.request

from flask import Blueprint, jsonify

from .api import bad, body, lineup
from .calls import FT_SECONDS, clock, get_fixture
from .db import execute, now, query
from .util import roles_required

bp = Blueprint("feed", __name__)

# In API-Football a substitution event carries the player going OFF in "player" and the player coming ON in "assist".
# If a real response shows the opposite, flip this one switch.
SUB_PLAYER_IS_OFF = True
API_BASE = "https://v3.football.api-sports.io"


def kind_of(ev):
    t, d = (ev.get("type") or "").lower(), (ev.get("detail") or "").strip()
    if t == "goal":
        dl = d.lower()
        return ("miss", "Penalty missed") if "missed" in dl else ("goal", "Own goal") if "own" in dl else ("goal", "Penalty") if "pen" in dl else ("goal", "Normal goal")
    if t == "card":
        return ("red", d or "Red card") if "red" in d.lower() or "second" in d.lower() else ("yellow", d or "Yellow card")
    if t in ("subst", "substitution"):
        return "sub", d or "Substitution"
    if t == "var":
        return "var", d or "VAR check"
    return None, d


def normalize(api_events, home_team_id):
    """API events -> rows: minute, extra, kind, detail, side, name, assist, off."""
    rows = []
    for ev in api_events or []:
        kind, detail = kind_of(ev)
        if not kind:
            continue
        tm, who, other = ev.get("time") or {}, (ev.get("player") or {}).get("name") or "", (ev.get("assist") or {}).get("name") or ""
        row = {"minute": int(tm.get("elapsed") or 0), "extra": int(tm.get("extra") or 0), "kind": kind, "detail": detail,
               "side": "home" if (ev.get("team") or {}).get("id") == home_team_id else "away", "name": who, "assist": other, "off": ""}
        if kind == "sub":
            row["name"], row["off"], row["assist"] = (other, who, "") if SUB_PLAYER_IS_OFF else (who, other, "")
        rows.append(row)
    return rows


def player_lookup(f):
    names = {}
    for club in (f["home"], f["away"]):
        for p in lineup(f["id"], club):
            names[p["name"].lower()] = p["id"]
    return names


def resolve(names, name):
    n = (name or "").strip().lower()
    if not n:
        return None
    if n in names:
        return names[n]
    last = n.split()[-1]
    hits = [i for k, i in names.items() if k.split()[-1] == last]
    return hits[0] if len(hits) == 1 else None


def store(f, rows, source, sync_core=True):
    """Replace this match's timeline. With sync_core the goals and cards also become the official match events and the score."""
    fid, names = f["id"], player_lookup(f)
    execute("DELETE FROM timeline_events WHERE fixture_id=%s", (fid,))
    if sync_core:
        execute("DELETE FROM match_events WHERE fixture_id=%s", (fid,))
    score = {f["home"]: 0, f["away"]: 0}
    for r in rows:
        club = f[r["side"]]
        pid = resolve(names, r["name"])
        execute("INSERT INTO timeline_events (fixture_id, minute, extra, kind, detail, club, player_id, player_name, assist_name, off_name, source, created_at) "
                "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                (fid, r["minute"], r["extra"], r["kind"], r["detail"], club, pid, r["name"], r["assist"], r["off"], source, now()))
        if sync_core and r["kind"] in ("goal", "yellow", "red"):
            credit = (f["away"] if club == f["home"] else f["home"]) if r["detail"] == "Own goal" else club
            execute("INSERT INTO match_events (fixture_id, minute, type, player_id, club_id, created_at) VALUES (%s,%s,%s,%s,%s,%s)",
                    (fid, r["minute"] + (r["extra"] or 0), r["kind"], pid, credit if r["kind"] == "goal" else club, now()))
            if r["kind"] == "goal":
                score[credit] += 1
    if sync_core:
        execute("UPDATE fixtures SET home_score=%s, away_score=%s WHERE id=%s", (score[f["home"]], score[f["away"]], fid))
    return score


# A made-up match in the API's own shape: (minute, extra, side, type, detail, shirt, other shirt)
SAMPLE = [(12, 0, "H", "Goal", "Normal Goal", 9, 11), (27, 0, "A", "Card", "Yellow Card", 4, 0), (35, 0, "A", "Var", "Penalty awarded", 9, 0), (36, 0, "A", "Goal", "Penalty", 9, 0),
          (45, 2, "H", "Card", "Yellow Card", 6, 0), (45, 2, "A", "Card", "Yellow Card", 8, 0), (58, 0, "H", "subst", "Substitution 1", 14, 17), (63, 0, "A", "Goal", "Own Goal", 5, 0),
          (70, 0, "H", "subst", "Substitution 2", 11, 19), (71, 0, "A", "Card", "Second Yellow card", 4, 0), (78, 0, "A", "subst", "Substitution 1", 10, 14),
          (84, 0, "A", "Var", "Goal cancelled", 9, 0), (90, 3, "H", "Goal", "Normal Goal", 19, 17)]


def sample_events(f, upto=None):
    def who(side, no):
        ps = sorted(lineup(f["id"], f[{"H": "home", "A": "away"}[side]]), key=lambda p: (p["no"] or 99))
        hit = [p for p in ps if p["no"] == no]
        return (hit or [ps[no % len(ps)]])[0]["name"]
    out = []
    for m, x, side, t, d, a, b in SAMPLE:
        if upto is not None and m + x > upto:
            continue
        ev = {"time": {"elapsed": m, "extra": x or None}, "team": {"id": 1 if side == "H" else 2}, "type": t, "detail": d, "player": {"name": who(side, a)}, "assist": {"name": who(side, b) if b else None}}
        out.append(ev)
    return out


def fetch(path, params):
    key = os.environ.get("API_FOOTBALL_KEY")
    if not key:
        raise RuntimeError("API_FOOTBALL_KEY is not set on this server.")
    req = urllib.request.Request(API_BASE + path + "?" + "&".join(f"{k}={v}" for k, v in params.items()), headers={"x-apisports-key": key})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read().decode("utf-8")).get("response", [])


@bp.post("/fixtures/<int:fid>/timeline/sample")
@roles_required("admin")
def timeline_sample(fid):
    f = get_fixture(fid)
    if not f:
        return bad("No such match.", 404)
    upto = clock(f) // 60 if f["status"] == "live" else None     # a live match only gets what its clock has reached
    rows = normalize(sample_events(f, upto), 1)
    score = store(f, rows, "sample")
    return jsonify(ok=True, events=len(rows), score=[score[f["home"]], score[f["away"]]])


@bp.post("/fixtures/<int:fid>/timeline/sync")
@roles_required("admin")
def timeline_sync(fid):
    f = get_fixture(fid)
    ext = re.sub(r"\D", "", str(body().get("ext_id") or ""))
    if not f or not ext:
        return bad("Enter the API-Football fixture id.")
    try:
        home_id = fetch("/fixtures", {"id": ext})[0]["teams"]["home"]["id"]
        rows = normalize(fetch("/fixtures/events", {"fixture": ext}), home_id)
    except Exception as e:     # no key, no network, bad id: say so plainly
        return bad(f"Could not read the API: {e}", 502)
    if not rows:
        return bad("The API returned no events for that fixture.")
    score = store(f, rows, "api")
    return jsonify(ok=True, events=len(rows), score=[score[f["home"]], score[f["away"]]])


@bp.post("/fixtures/<int:fid>/timeline/clear")
@roles_required("admin")
def timeline_clear(fid):
    execute("DELETE FROM timeline_events WHERE fixture_id=%s", (fid,))
    return jsonify(ok=True)
