-- LIGI schema. Written for Postgres; db.py adapts SERIAL and DOUBLE PRECISION for local SQLite.
-- Dates are 'YYYY-MM-DD' text, moments are Unix seconds (BIGINT), JSON is stored as TEXT.

CREATE TABLE IF NOT EXISTS clubs (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    short TEXT NOT NULL,
    color TEXT NOT NULL,
    hq_site TEXT,
    home_site TEXT
);

CREATE TABLE IF NOT EXISTS sites (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,              -- hq | stadium | club | booking
    name TEXT NOT NULL,
    city TEXT,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    bearing DOUBLE PRECISION DEFAULT 0,
    capacity INTEGER,
    manager TEXT,
    track INTEGER DEFAULT 0,
    club_id TEXT
);

CREATE TABLE IF NOT EXISTS players (
    id SERIAL PRIMARY KEY,
    club_id TEXT,
    name TEXT NOT NULL,
    pos TEXT NOT NULL,               -- GK | DF | MF | FW
    shirt INTEGER,
    age INTEGER,
    national INTEGER DEFAULT 0,
    prospect INTEGER DEFAULT 0,      -- 1 = school / academy / upcoming club player
    school TEXT,
    bio TEXT
);

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'fan', -- fan | contributor | player | staff | admin
    club_id TEXT,
    player_id INTEGER,
    created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS fixtures (
    id SERIAL PRIMARY KEY,
    day TEXT NOT NULL,
    home TEXT NOT NULL,
    away TEXT NOT NULL,
    venue TEXT NOT NULL,
    competition TEXT DEFAULT 'league',
    status TEXT NOT NULL DEFAULT 'scheduled', -- scheduled | live | finished
    home_score INTEGER DEFAULT 0,
    away_score INTEGER DEFAULT 0,
    kickoff_ts BIGINT
);

CREATE TABLE IF NOT EXISTS appearances (
    id SERIAL PRIMARY KEY,
    fixture_id INTEGER NOT NULL,
    player_id INTEGER NOT NULL,
    slot INTEGER,                    -- 0..10 starting position, NULL on the bench
    minutes INTEGER DEFAULT 0,
    goals INTEGER DEFAULT 0,
    assists INTEGER DEFAULT 0,
    rating DOUBLE PRECISION,
    distance DOUBLE PRECISION,
    sprints INTEGER,
    passes INTEGER,
    pass_acc INTEGER,
    tackles INTEGER,
    touches TEXT,                    -- JSON [[minute, x, y, goal], ...] in pitch metres
    bench INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS player_events (
    id SERIAL PRIMARY KEY,
    player_id INTEGER NOT NULL,
    day TEXT NOT NULL,
    type TEXT NOT NULL,              -- injury | medical | national | media | contract
    note TEXT
);

CREATE TABLE IF NOT EXISTS match_events (
    id SERIAL PRIMARY KEY,
    fixture_id INTEGER NOT NULL,
    minute INTEGER NOT NULL,
    type TEXT NOT NULL,              -- goal | yellow | red
    player_id INTEGER,
    club_id TEXT,
    note TEXT,
    created_at BIGINT
);

CREATE TABLE IF NOT EXISTS ref_decisions (
    id SERIAL PRIMARY KEY,
    fixture_id INTEGER NOT NULL,
    minute INTEGER NOT NULL,
    player_id INTEGER,
    decision TEXT NOT NULL,          -- yellow | red | penalty | no_foul | goal | offside
    description TEXT,
    agreed INTEGER DEFAULT 0,
    total INTEGER DEFAULT 0,
    confirmed_at BIGINT,
    created_by INTEGER,
    created_at BIGINT
);

CREATE TABLE IF NOT EXISTS contributions (
    id SERIAL PRIMARY KEY,
    fixture_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    kind TEXT NOT NULL,              -- card | note | verdict | clip
    minute INTEGER,
    player_id INTEGER,
    choice TEXT,
    note TEXT,
    decision_id INTEGER,
    youtube_id TEXT,
    clip_start INTEGER,
    clip_end INTEGER,
    status TEXT NOT NULL DEFAULT 'counted', -- counted | confirmed | reviewed | rejected
    created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
    id SERIAL PRIMARY KEY,
    scope TEXT NOT NULL,             -- league or a site id
    body TEXT NOT NULL,
    day TEXT NOT NULL,
    created_by INTEGER
);

CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY,
    venue TEXT NOT NULL,
    requested_by TEXT NOT NULL,
    purpose TEXT NOT NULL,
    day TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    decided_by INTEGER
);

CREATE TABLE IF NOT EXISTS venue_models (
    site_id TEXT PRIMARY KEY,
    main_file TEXT NOT NULL,         -- path of the .glb or .gltf inside the venue's folder in MODELS_DIR
    active INTEGER DEFAULT 0,        -- 0 = everyone sees the built-in model, 1 = everyone sees this upload
    size_m DOUBLE PRECISION,         -- longest side in metres
    rot DOUBLE PRECISION DEFAULT 0,  -- turn in degrees, on the venue page and on the map
    parts TEXT,                      -- JSON {function: [part names]}
    credit TEXT,                     -- JSON title, author, license, source (read from the file)
    size_bytes BIGINT,
    uploaded_at BIGINT,
    uploaded_by INTEGER
);

-- Match remote: fan calls, reactions, match video, calls window
CREATE TABLE IF NOT EXISTS calls (
    id SERIAL PRIMARY KEY,
    fixture_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    player_id INTEGER NOT NULL,
    kind TEXT NOT NULL,              -- yellow | red | foul | penalty | corner | offside | freekick | goal | great | keypass | save | dive
    note TEXT,
    t INTEGER NOT NULL,              -- match clock in seconds (0..5400)
    live INTEGER DEFAULT 1,          -- 1 = posted while the match was live, 0 = posted in review
    hidden INTEGER DEFAULT 0,        -- 1 = hidden by an admin
    created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS call_reactions (
    call_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    kind TEXT NOT NULL,              -- like | agree | disagree
    PRIMARY KEY (call_id, user_id, kind)
);

CREATE TABLE IF NOT EXISTS match_videos (
    fixture_id INTEGER PRIMARY KEY,
    youtube_id TEXT NOT NULL,
    k1 INTEGER DEFAULT 0,            -- video second where the 1st half kicks off
    k2 INTEGER,                      -- video second where the 2nd half starts
    lead INTEGER DEFAULT 10          -- seconds of build-up before the play
);

CREATE TABLE IF NOT EXISTS match_rules (
    fixture_id INTEGER PRIMARY KEY,
    mode TEXT NOT NULL               -- open = always open, closed = read-only now; no row = follow the default window
);

CREATE TABLE IF NOT EXISTS settings (
    name TEXT PRIMARY KEY,
    val TEXT
);

CREATE INDEX IF NOT EXISTS ix_fix_day ON fixtures(day);
CREATE INDEX IF NOT EXISTS ix_app_fix ON appearances(fixture_id);
CREATE INDEX IF NOT EXISTS ix_app_player ON appearances(player_id);
CREATE INDEX IF NOT EXISTS ix_pev_player ON player_events(player_id);
CREATE INDEX IF NOT EXISTS ix_mev_fix ON match_events(fixture_id);
CREATE INDEX IF NOT EXISTS ix_con_fix ON contributions(fixture_id);
CREATE INDEX IF NOT EXISTS ix_con_user ON contributions(user_id);
CREATE INDEX IF NOT EXISTS ix_dec_fix ON ref_decisions(fixture_id);
CREATE INDEX IF NOT EXISTS ix_calls_fix ON calls(fixture_id);

CREATE TABLE IF NOT EXISTS call_comments (
    id SERIAL PRIMARY KEY,
    call_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    body TEXT NOT NULL,
    created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS call_hides (
    call_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    PRIMARY KEY (call_id, user_id)
);

CREATE INDEX IF NOT EXISTS ix_comments_call ON call_comments(call_id);

CREATE TABLE IF NOT EXISTS timeline_events (
    id SERIAL PRIMARY KEY,
    fixture_id INTEGER NOT NULL,
    minute INTEGER NOT NULL,
    extra INTEGER DEFAULT 0,
    kind TEXT NOT NULL,
    detail TEXT,
    club TEXT,
    player_id INTEGER,
    player_name TEXT,
    assist_name TEXT,
    off_name TEXT,
    source TEXT,
    created_at BIGINT
);

CREATE INDEX IF NOT EXISTS ix_timeline_fix ON timeline_events(fixture_id)
