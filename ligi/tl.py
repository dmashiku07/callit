"""Official timeline events (goals, cards, substitutions, VAR) with the stoppage minute and detail.
They come from the match API, from the sample loader, or by hand, and feed the remote and the 3D match centre."""
from .db import query


def timeline_for(fid):
    return [{"id": r["id"], "minute": r["minute"], "extra": r["extra"] or 0, "kind": r["kind"], "detail": r["detail"] or "", "club": r["club"],
             "player_id": r["player_id"], "player": r["player_name"] or "", "assist": r["assist_name"] or "", "off": r["off_name"] or "", "source": r["source"]}
            for r in query("SELECT * FROM timeline_events WHERE fixture_id=%s ORDER BY minute, extra, id", (fid,))]
