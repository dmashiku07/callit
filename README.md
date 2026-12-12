# LIGI · League operations in 3D space

Flask + raw SQL. Postgres on Railway, SQLite on your own computer.

## Pages
| Path | What it is | Who |
|---|---|---|
| `/` | 3D scroll-through promo with sign in and create account | everyone |
| `/app` | Match list: live now, recent (video badge, calls open or read-only), coming up | signed in |
| `/match/<id>` | The match remote: pitch, call keys, feed, timeline, players, referee review, Watch-the-play popout | signed in (any role can make calls) |
| `/match/<id>/3d` | The original 3D match centre with contributor tools and clips | signed in |
| `/map` | GPS map dashboard: stadiums in 3D, player and league timelines | signed in |
| `/stadium/<site>` | 3D stadium, map-style orbit or game-style walking, rooms locked by role | signed in |
| `/admin` | Moderation, match control, match video and call window, users and roles, CSV of who agreed | admin |
| `/healthz` | Health check for Railway | everyone |

## Roles
fan, contributor, player, staff (stadium staff), admin (everything). New sign-ups choose fan or contributor; admins change roles on `/admin`.

## Calls, video and the call window
Anyone signed in can make a call on a live match. After full time a match stays open for calls (stamped with the timeline moment the fan picked) for a set number of hours, then becomes read-only. On `/admin`, pick a match to set the default window in hours (0 = read-only at full time, default 24), keep one match open, or close it now. Matches seeded as past history have no kick-off time, so they are read-only unless an admin keeps them open.
Also on `/admin`, paste a YouTube link for a match and say where each half starts in the video. Calls and timeline markers then get a Watch button that opens YouTube 10 seconds before the play. No new variables or services are needed on Railway: the new tables are created at startup.

## Run it locally
```
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
set ADMIN_PASSWORD and DEMO_PASSWORD (see .env.example), then:
python wsgi.py
```
Open http://localhost:5000. Leave DATABASE_URL empty to use SQLite. Delete `ligi_local.db` to start with fresh sample data.

## Sample data
On first start the app creates clubs, venues, 126 fictional players, 12 school and academy prospects, a full season of fixtures with stats,
and two matches live right now. A live match ends on its own 110 minutes after kick-off; restart any match from `/admin` or the match centre.

## Real stadium models
See `ligi/static/models/README.md`.
