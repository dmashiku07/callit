"""Sample data for the first build. Players, clubs' results and events are fictional.
Venue positions are approximate. Replace with real data as it becomes available."""
import datetime as dt
import json
import os
import random
import secrets

from werkzeug.security import generate_password_hash

from .db import executemany, execute, now, query

CLUBS = [
    ("simba", "Simba SC", "SIM", "#d61f2c", "hq-simba", "mkapa"),
    ("yanga", "Young Africans SC", "YAN", "#1f9a46", "hq-yanga", "mkapa"),
    ("azam", "Azam FC", "AZM", "#2a6fd6", "hq-azam", "chamazi"),
    ("coastal", "Coastal Union", "COA", "#e08a12", "hq-coastal", "mkwakwani"),
    ("mbeya", "Mbeya City", "MBC", "#7a3fc4", "hq-mbeya", "sokoine"),
    ("pamba", "Pamba Jiji", "PAM", "#0d8a8a", "hq-pamba", "kirumba"),
    ("dodoma", "Dodoma Jiji", "DOD", "#b8336a", "hq-dodoma", "jamhuri"),
]

# id, type, name, city, lat, lng, bearing, capacity, manager, track, club
SITES = [
    ("tff", "hq", "TFF Headquarters", "Karume, Ilala · Dar es Salaam", -6.8282, 39.2652, 15, None, None, 0, None),
    ("mkapa", "stadium", "Benjamin Mkapa Stadium", "Dar es Salaam", -6.8536, 39.2738, -8, 60000, "Neema Kibona", 1, None),
    ("uhuru", "stadium", "Uhuru Stadium", "Dar es Salaam", -6.85568, 39.27267, 22, 23000, "Salim Mwinyi", 1, None),
    ("chamazi", "stadium", "Azam Complex", "Chamazi · Dar es Salaam", -6.9550, 39.2350, 0, 10000, "Grace Mollel", 0, None),
    ("kirumba", "stadium", "CCM Kirumba", "Mwanza", -2.5110, 32.9130, 40, 35000, "Paulo Masanja", 1, None),
    ("jamhuri", "stadium", "Jamhuri Stadium", "Dodoma", -6.1730, 35.7420, -20, 30000, "Rehema Lusinde", 1, None),
    ("sokoine", "stadium", "Sokoine Stadium", "Mbeya", -8.9070, 33.4600, 10, 20000, "Daudi Mwakalinga", 1, None),
    ("amri", "stadium", "Sheikh Amri Abeid Stadium", "Arusha", -3.3700, 36.6880, -35, 20000, "Lilian Lyimo", 1, None),
    ("mkwakwani", "stadium", "Mkwakwani Stadium", "Tanga", -5.0740, 39.0990, 5, 15000, "Ally Sheshe", 0, None),
    ("hq-simba", "club", "Simba SC headquarters", "Msimbazi, Kariakoo", -6.8210, 39.2745, 0, None, None, 0, "simba"),
    ("hq-yanga", "club", "Young Africans headquarters", "Jangwani", -6.8130, 39.2680, 0, None, None, 0, "yanga"),
    ("hq-azam", "club", "Azam FC headquarters", "Chamazi", -6.9528, 39.2392, 0, None, None, 0, "azam"),
    ("hq-coastal", "club", "Coastal Union headquarters", "Tanga", -5.0690, 39.1050, 0, None, None, 0, "coastal"),
    ("hq-mbeya", "club", "Mbeya City headquarters", "Mbeya", -8.9020, 33.4530, 0, None, None, 0, "mbeya"),
    ("hq-pamba", "club", "Pamba Jiji headquarters", "Mwanza", -2.5180, 32.9030, 0, None, None, 0, "pamba"),
    ("hq-dodoma", "club", "Dodoma Jiji headquarters", "Dodoma", -6.1650, 35.7510, 0, None, None, 0, "dodoma"),
    ("leaders", "booking", "Leaders Club pitch", "Kinondoni · training ground", -6.7720, 39.2730, 30, None, None, 0, None),
    ("gymkhana", "booking", "Gymkhana ground", "City centre · training ground", -6.8150, 39.2920, -10, None, None, 0, None),
]

FIRST = ["Baraka", "Juma", "Ibrahim", "Saidi", "Hamisi", "Abdallah", "Emmanuel", "Yusuph", "Ramadhani", "Athumani", "Nassoro", "Haji",
         "Selemani", "Denis", "Frank", "Omari", "Zawadi", "Iddi", "Godfrey", "Kassimu", "Bakari", "Lameck", "Rashidi", "Tumaini"]
LAST = ["Mwakyusa", "Mrisho", "Kassim", "Mollel", "Swai", "Massawe", "Shabani", "Hassani", "Mfuko", "Chande", "Mbwana", "Ngowi",
        "Matola", "Kombo", "Mushi", "Kitwana", "Mlay", "Sanga", "Mapunda", "Kimaro", "Mwasi", "Temba"]
POS = ["GK", "GK", "DF", "DF", "DF", "DF", "DF", "DF", "MF", "MF", "MF", "MF", "MF", "MF", "FW", "FW", "FW", "FW"]
NUMS = [1, 30, 2, 3, 4, 5, 15, 23, 6, 8, 10, 14, 16, 18, 7, 9, 11, 19]
SCHOOLS = ["Bahari Youth Academy", "Kilele United U-17", "Pwani Stars Academy", "Mlimani Schools League", "Ziwa Rising FC", "Nyota Secondary League"]
# 4-3-3 slots in pitch metres, home team attacking +x
FORMATION = [(-47, 0), (-32, -24), (-34, -8), (-34, 8), (-32, 24), (-14, -16), (-16, 0), (-14, 16), (6, -22), (10, 0), (6, 22)]
ZONES = {"GK": (-50, -40), "DF": (-40, -5), "MF": (-20, 25), "FW": (0, 50)}


def in_season(d):
    return d.month <= 5 or d.month >= 8


def pick_xi(R, squad):
    by = {p: [x for x in squad if x["pos"] == p] for p in ("GK", "DF", "MF", "FW")}
    return [by["GK"][0]] + R.sample(by["DF"], 4) + R.sample(by["MF"], 3) + R.sample(by["FW"], 3)


def touches_for(R, pos, mins, attack, goal_minutes):
    z = ZONES[pos]
    n = 22 if pos == "GK" else R.randint(40, 70)
    out = []
    for k in range(n):
        x = (z[0] + R.random() * (z[1] - z[0])) * attack
        out.append([int(k / n * mins), round(x, 1), round((R.random() - 0.5) * 62, 1), 0])
    for m in goal_minutes:
        out.append([m, round((44 + R.random() * 6) * attack, 1), round((R.random() - 0.5) * 14, 1), 1])
    out.sort(key=lambda t: t[0])
    return out


def seed(db):
    R = random.Random(2026)
    today = dt.date.today()
    jan1 = dt.date(today.year, 1, 1)
    days_in_year = (dt.date(today.year + 1, 1, 1) - jan1).days
    iso = lambda d: d.isoformat()

    executemany("INSERT INTO clubs (id, name, short, color, hq_site, home_site) VALUES (%s,%s,%s,%s,%s,%s)", CLUBS, db=db)
    executemany("INSERT INTO sites (id, type, name, city, lat, lng, bearing, capacity, manager, track, club_id) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)", SITES, db=db)

    squads = {}
    for c in CLUBS:
        squads[c[0]] = []
        for k, pos in enumerate(POS):
            name = f"{R.choice(FIRST)} {R.choice(LAST)}"
            nat = 1 if R.random() < 0.22 else 0
            row = execute("INSERT INTO players (club_id, name, pos, shirt, age, national) VALUES (%s,%s,%s,%s,%s,%s) RETURNING id",
                          (c[0], name, pos, NUMS[k], 19 + R.randint(0, 13), nat), db=db)
            squads[c[0]].append({"id": row["id"], "pos": pos, "nat": nat})
    for k in range(12):
        execute("INSERT INTO players (club_id, name, pos, shirt, age, prospect, school, bio) VALUES (NULL,%s,%s,%s,%s,1,%s,%s)",
                (f"{R.choice(FIRST)} {R.choice(LAST)}", R.choice(["DF", "MF", "FW", "FW"]), R.randint(2, 23), 15 + R.randint(0, 3),
                 R.choice(SCHOOLS), "Sample prospect: scouted at school and youth tournaments."), db=db)

    # fixtures: one round every weekend in season, some midweek cup games
    clubs = [c[0] for c in CLUBS]
    home_of = {c[0]: c[5] for c in CLUBS}
    fixtures = []
    for d_i in range(days_in_year):
        d = jan1 + dt.timedelta(days=d_i)
        if not in_season(d) or d.weekday() != 5:
            continue
        order = clubs[:]
        R.shuffle(order)
        for k in range(3):
            day = d + dt.timedelta(days=1 if R.random() < 0.45 else 0)
            if day == today or day.year != today.year:
                continue
            fixtures.append((day, order[2 * k], order[2 * k + 1], "league"))
        if R.random() < 0.35:
            day = d + dt.timedelta(days=4)
            if day != today and day.year == today.year:
                a, b = R.sample(clubs, 2)
                fixtures.append((day, a, b, "cup"))
    fixtures.sort(key=lambda f: f[0])

    app_rows, ev_rows = [], []
    for day, home, away, comp in fixtures:
        played = day < today
        hs = int(R.random() * R.random() * 5) if played else 0
        as_ = int(R.random() * R.random() * 4) if played else 0
        row = execute("INSERT INTO fixtures (day, home, away, venue, competition, status, home_score, away_score, kickoff_ts) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id",
                      (iso(day), home, away, home_of[home], comp, "finished" if played else "scheduled", hs, as_, None), db=db)
        if played:
            fid = row["id"]
            for club, score, attack in ((home, hs, 1), (away, as_, -1)):
                app_rows += lineup_rows(R, fid, club, squads[club], score, attack, 90, ev_rows)

    # two matches live right now
    t = now()
    for home, away, venue, minute, goals in (("simba", "coastal", "mkapa", 63, [("simba", 12), ("coastal", 40), ("simba", 51)]),
                                              ("azam", "mbeya", "chamazi", 21, [])):
        hs = sum(1 for g in goals if g[0] == home)
        as_ = len(goals) - hs
        row = execute("INSERT INTO fixtures (day, home, away, venue, competition, status, home_score, away_score, kickoff_ts) VALUES (%s,%s,%s,%s,'league','live',%s,%s,%s) RETURNING id",
                      (iso(today), home, away, venue, hs, as_, t - minute * 60), db=db)
        fid = row["id"]
        for club, attack in ((home, 1), (away, -1)):
            gm = [m for c, m in goals if c == club]
            app_rows += lineup_rows(R, fid, club, squads[club], len(gm), attack, minute, ev_rows, goal_minutes=gm)

    executemany("INSERT INTO appearances (fixture_id, player_id, slot, minutes, goals, assists, rating, distance, sprints, passes, pass_acc, tackles, touches, bench) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)", app_rows, db=db)
    executemany("INSERT INTO match_events (fixture_id, minute, type, player_id, club_id, note, created_at) VALUES (%s,%s,%s,%s,%s,%s,%s)", ev_rows, db=db)

    # player events: injuries, national team camps, medicals, media, contracts
    pev = []
    windows = [((3, 20), (3, 31)), ((6, 1), (6, 10)), ((9, 1), (9, 9)), ((10, 6), (10, 14)), ((11, 10), (11, 18))]
    for club in clubs:
        for p in squads[club]:
            if R.random() < 0.6:
                start = jan1 + dt.timedelta(days=R.randint(30, 300))
                for k in range(R.randint(6, 24)):
                    pev.append((p["id"], iso(start + dt.timedelta(days=k)), "injury", "Rehabilitation (sample)"))
            if p["nat"]:
                for (m1, d1), (m2, d2) in windows:
                    d = dt.date(today.year, m1, d1)
                    while d <= dt.date(today.year, m2, d2):
                        pev.append((p["id"], iso(d), "national", "National team camp"))
                        d += dt.timedelta(days=1)
            for m in range(1, 13):
                pev.append((p["id"], iso(dt.date(today.year, m, 5)), "medical", "Monthly medical check"))
            for k in range(R.randint(8, 20)):
                pev.append((p["id"], iso(jan1 + dt.timedelta(days=R.randint(0, days_in_year - 1))), "media", "Media duty"))
            pev.append((p["id"], iso(jan1 + dt.timedelta(days=R.randint(0, days_in_year - 1))), "contract", "Contract review"))
    executemany("INSERT INTO player_events (player_id, day, type, note) VALUES (%s,%s,%s,%s)", pev, db=db)

    ann = [("league", "Matchday 14 kicks off this weekend: all clubs submit squad lists by Friday 18:00", -1),
           ("mkapa", "Gates open 2 hours before kick-off. Fan accounts can scan tickets at Gate B", 0),
           ("league", "January registration window opens on 1 January", -3),
           ("chamazi", "Pitch maintenance Monday: no training bookings", -2)]
    executemany("INSERT INTO announcements (scope, body, day) VALUES (%s,%s,%s)",
                [(s, b, iso(today + dt.timedelta(days=o))) for s, b, o in ann], db=db)
    bk = [("mkapa", "Simba SC", "Matchday training", 1, "pending"), ("uhuru", "Under-20 national team", "Training camp", 2, "pending"),
          ("leaders", "Young Africans SC", "Recovery session", 1, "approved"), ("kirumba", "Pamba Jiji", "League match", 3, "approved"),
          ("gymkhana", "Referees academy", "Fitness test", 5, "pending"), ("mkapa", "Concert promoter", "Non-football event", 9, "declined"),
          ("jamhuri", "Dodoma Jiji", "Friendly match", 6, "pending")]
    executemany("INSERT INTO bookings (venue, requested_by, purpose, day, status) VALUES (%s,%s,%s,%s,%s)",
                [(v, w, p, iso(today + dt.timedelta(days=o)), s) for v, w, p, o, s in bk], db=db)
    sample_calls(db)


def sample_calls(db):
    """A few fan calls on the first live match so the feed is not empty on a fresh database. The fans cannot sign in."""
    f = query("SELECT id, home, away, kickoff_ts FROM fixtures WHERE status='live' ORDER BY id LIMIT 1", one=True, db=db)
    if not f:
        return
    uid = []
    for name in ("Neema Kimaro", "Baraka Tarimo", "Amina Selemani", "Ibrahim Mussa"):
        row = execute("INSERT INTO users (name, email, password_hash, role, created_at) VALUES (%s,%s,%s,'fan',%s) RETURNING id",
                      (name, name.split()[0].lower() + "@sample.invalid", generate_password_hash(secrets.token_urlsafe(16)), now()), db=db)
        uid.append(row["id"])
    xi = {}
    for r in query("SELECT a.player_id, a.slot, p.club_id FROM appearances a JOIN players p ON p.id=a.player_id "
                   "WHERE a.fixture_id=%s AND a.bench=0 ORDER BY a.slot", (f["id"],), db=db):
        xi[(r["club_id"], r["slot"])] = r["player_id"]
    played = max(0, now() - f["kickoff_ts"])
    rows = [(0, f["home"], 9, "goal", "Took one touch and buried it far post."), (1, f["away"], 4, "yellow", "Late from behind, no attempt on the ball. Clear yellow."),
            (2, f["home"], 8, "penalty", "Clipped as he cut inside. The ref waved it away."), (3, f["away"], 9, "great", "Curled it over the wall. Keeper had no chance."),
            (0, f["home"], 10, "great", "Cut inside onto his left and finished low."), (1, f["home"], 5, "red", "Studs up on the ankle. Yellow is too soft."),
            (2, f["away"], 9, "offside", "Shoulder was past the last defender when the ball was played.")]
    for k, (who, club, slot, kind, text) in enumerate(rows):
        t = min(played - 30, [12 * 60 + 41, 27 * 60 + 2, 34 * 60 + 51, 40 * 60 + 25, 51 * 60 + 20, 58 * 60 + 40, 61 * 60 + 58][k])
        pid = xi.get((club, slot))
        if t < 0 or not pid:
            continue
        c = execute("INSERT INTO calls (fixture_id, user_id, player_id, kind, note, t, live, created_at) VALUES (%s,%s,%s,%s,%s,%s,1,%s) RETURNING id",
                    (f["id"], uid[who], pid, kind, text, t, now()), db=db)
        for j, other in enumerate(uid):
            if other != uid[who]:
                execute("INSERT INTO call_reactions (call_id, user_id, kind) VALUES (%s,%s,%s)", (c["id"], other, "agree" if (j + k) % 3 else "disagree"), db=db)
                if (j + k) % 2:
                    execute("INSERT INTO call_reactions (call_id, user_id, kind) VALUES (%s,%s,'like')", (c["id"], other), db=db)


def lineup_rows(R, fid, club, squad, score, attack, mins, ev_rows, goal_minutes=None):
    xi = pick_xi(R, squad)
    weights = [{"GK": 0, "DF": 0.7, "MF": 2.5, "FW": 5}[p["pos"]] for p in xi]
    gm = goal_minutes if goal_minutes is not None else sorted(R.randint(2, 90) for _ in range(score))
    scorers = {}
    assists = {}
    for m in gm:
        s = R.choices(range(11), weights=weights)[0]
        scorers.setdefault(s, []).append(m)
        ev_rows.append((fid, m, "goal", xi[s]["id"], club, None, now()))
        if R.random() < 0.7:
            a = R.choice([k for k in range(1, 11) if k != s])
            assists[a] = assists.get(a, 0) + 1
    for _ in range(R.randint(0, 3)):
        k = R.randint(1, 10)
        ev_rows.append((fid, R.randint(10, max(11, mins)), "yellow", xi[k]["id"], club, None, now()))
    rows = []
    for slot, p in enumerate(xi):
        g = scorers.get(slot, [])
        rating = round(6 + R.random() * 2.4 + 0.5 * len(g), 1)
        dist = round((4 + R.random() * 1.5) if p["pos"] == "GK" else (8 + R.random() * 3.4) * mins / 90, 1)
        rows.append((fid, p["id"], slot, mins, len(g), assists.get(slot, 0), rating, dist,
                     2 if p["pos"] == "GK" else R.randint(12, 34), R.randint(20, 70), R.randint(68, 94),
                     R.randint(0, 7 if p["pos"] == "DF" else 3), json.dumps(touches_for(R, p["pos"], mins, attack, g)), 0))
    bench = [p for p in squad if p not in xi]
    for p in R.sample(bench, 4):
        rows.append((fid, p["id"], None, 0, 0, 0, None, None, None, None, None, None, None, 1))
    return rows


def ensure_accounts(db):
    email = (os.environ.get("ADMIN_EMAIL") or "admin@ligi.local").strip().lower()
    if not query("SELECT id FROM users WHERE email=%s", (email,), one=True, db=db):
        pw = os.environ.get("ADMIN_PASSWORD")
        if not pw:
            pw = secrets.token_urlsafe(12)
            print(f"[LIGI] No ADMIN_PASSWORD set. Admin {email} created with password: {pw}", flush=True)
        execute("INSERT INTO users (name, email, password_hash, role, created_at) VALUES (%s,%s,%s,'admin',%s)",
                ("League admin", email, generate_password_hash(pw), now()), db=db)
    demo = os.environ.get("DEMO_PASSWORD")
    if demo:
        player = query("SELECT id, club_id FROM players WHERE club_id='simba' AND pos='FW' ORDER BY id LIMIT 1", one=True, db=db)
        for role in ("fan", "contributor", "player", "staff"):
            e = f"{role}@ligi.demo"
            if not query("SELECT id FROM users WHERE email=%s", (e,), one=True, db=db):
                execute("INSERT INTO users (name, email, password_hash, role, club_id, player_id, created_at) VALUES (%s,%s,%s,%s,%s,%s,%s)",
                        (f"Demo {role}", e, generate_password_hash(demo), role,
                         player["club_id"] if role == "player" else None, player["id"] if role == "player" else None, now()), db=db)
