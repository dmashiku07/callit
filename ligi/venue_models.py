"""Uploaded 3D models for any venue (stadiums, TFF HQ, club headquarters, training grounds).

The built-in model stays the one everyone sees until an admin switches a venue to its uploaded model,
and it can be switched back at any time without deleting the upload.
Files live in MODELS_DIR (a Railway Volume, e.g. /data/models), one folder per venue.
"""
import json
import os
import re
import shutil
import struct

from flask import Blueprint, abort, jsonify, request, send_from_directory

from .db import execute, now, query
from .util import current_user, login_required, roles_required

bp = Blueprint("venue_models", __name__)

MODELS_DIR = os.path.abspath(os.environ.get("MODELS_DIR") or os.path.join(os.getcwd(), "venue_models"))
PERSISTENT = bool(os.environ.get("MODELS_DIR"))
ALLOWED = {".gltf", ".glb", ".bin", ".png", ".jpg", ".jpeg", ".webp", ".ktx2"}
DEFAULT_SIZE = {"stadium": 230, "hq": 60, "club": 40, "booking": 120}  # longest side in metres
SAFE_PART = re.compile(r"^[\w .()\-+,'&]+$")


def _site(site_id):
    s = query("SELECT id, type, name FROM sites WHERE id=%s", (site_id,), one=True)
    if not s:
        abort(404)
    return s


def _clean_rel(path):
    parts = [p for p in path.replace("\\", "/").split("/") if p not in ("", ".")]
    if not parts or any(p == ".." or not SAFE_PART.match(p) for p in parts):
        return None
    return "/".join(parts)


def _read_meta(path):
    """The glTF JSON of a .gltf or .glb file."""
    if path.endswith(".gltf"):
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    with open(path, "rb") as f:
        magic, _version, _length = struct.unpack("<4sII", f.read(12))
        if magic != b"glTF":
            raise ValueError("This .glb file is not a valid glTF binary.")
        chunk_len, chunk_type = struct.unpack("<I4s", f.read(8))
        if chunk_type != b"JSON":
            raise ValueError("This .glb file has no JSON chunk.")
        return json.loads(f.read(chunk_len).decode("utf-8"))


def _credit(meta):
    ex = (meta.get("asset") or {}).get("extras") or {}
    keep = {k: str(ex[k])[:200] for k in ("title", "author", "license", "source") if ex.get(k)}
    return keep or None


def out(row):
    if not row:
        return None
    return {
        "url": f"/venue-models/{row['site_id']}/{row['main_file']}",
        "main": row["main_file"],
        "active": bool(row["active"]),
        "size_m": row["size_m"],
        "rot": row["rot"] or 0,
        "parts": json.loads(row["parts"]) if row["parts"] else None,
        "credit": json.loads(row["credit"]) if row["credit"] else None,
        "size_bytes": row["size_bytes"],
        "uploaded_at": row["uploaded_at"],
    }


def model_for(site_id):
    return out(query("SELECT * FROM venue_models WHERE site_id=%s", (site_id,), one=True))


@bp.get("/api/venues/models")
@login_required
def models_list():
    return jsonify({r["site_id"]: out(r) for r in query("SELECT * FROM venue_models")})


@bp.post("/api/venues/<site_id>/model")
@roles_required("admin")
def model_upload(site_id):
    site = _site(site_id)
    files = request.files.getlist("files")
    try:
        paths = json.loads(request.form.get("paths") or "[]")
    except ValueError:
        paths = []
    if not files:
        return jsonify(error="Choose the model folder or a .glb file."), 400
    if len(paths) != len(files):
        paths = [f.filename for f in files]

    rels = []
    for f, p in zip(files, paths):
        rel = _clean_rel(p or f.filename or "")
        if not rel:
            return jsonify(error=f"This file name cannot be used: {p}"), 400
        if os.path.splitext(rel)[1].lower() not in ALLOWED:
            continue  # skip licence texts, readme files and the like
        rels.append((f, rel))
    # a chosen folder arrives as "foldername/scene.gltf": drop that shared top folder
    tops = {r.split("/")[0] for _, r in rels}
    if len(tops) == 1 and all("/" in r for _, r in rels):
        rels = [(f, r.split("/", 1)[1]) for f, r in rels]
    mains = [r for _, r in rels if r.lower().endswith((".glb", ".gltf"))]
    if len(mains) != 1:
        return jsonify(error="Upload exactly one .glb, or one .gltf with its .bin and texture files."), 400

    os.makedirs(MODELS_DIR, exist_ok=True)
    dest = os.path.join(MODELS_DIR, site_id)
    tmp = dest + ".uploading"
    shutil.rmtree(tmp, ignore_errors=True)
    total = 0
    for f, rel in rels:
        target = os.path.join(tmp, *rel.split("/"))
        os.makedirs(os.path.dirname(target), exist_ok=True)
        f.save(target)
        total += os.path.getsize(target)

    main = mains[0]
    try:
        meta = _read_meta(os.path.join(tmp, *main.split("/")))
    except (ValueError, OSError, json.JSONDecodeError) as e:
        shutil.rmtree(tmp, ignore_errors=True)
        return jsonify(error=f"The model could not be read: {e}"), 400

    # files the .gltf points at: put stray textures where the model expects them, report anything missing
    if main.endswith(".gltf"):
        base = os.path.dirname(os.path.join(tmp, *main.split("/")))
        uploaded = {os.path.basename(r): os.path.join(tmp, *r.split("/")) for _, r in rels}
        missing = []
        for item in (meta.get("buffers") or []) + (meta.get("images") or []):
            uri = item.get("uri")
            if not uri or uri.startswith("data:"):
                continue
            rel = _clean_rel(uri.replace("%20", " "))
            want = os.path.join(base, *rel.split("/")) if rel else None
            if want and not os.path.exists(want):
                found = uploaded.get(os.path.basename(want))
                if found and os.path.exists(found):
                    os.makedirs(os.path.dirname(want), exist_ok=True)
                    shutil.copyfile(found, want)
                else:
                    missing.append(uri)
        if missing:
            shutil.rmtree(tmp, ignore_errors=True)
            return jsonify(error="These files are missing from the upload: " + ", ".join(missing[:6])
                           + ". Upload the whole unzipped folder."), 400

    shutil.rmtree(dest, ignore_errors=True)
    os.replace(tmp, dest)
    prev = query("SELECT active, size_m, rot FROM venue_models WHERE site_id=%s", (site_id,), one=True)
    execute(
        "INSERT INTO venue_models (site_id, main_file, active, size_m, rot, parts, credit, size_bytes, uploaded_at, uploaded_by) "
        "VALUES (%s,%s,%s,%s,%s,NULL,%s,%s,%s,%s) "
        "ON CONFLICT (site_id) DO UPDATE SET main_file=EXCLUDED.main_file, parts=NULL, credit=EXCLUDED.credit, "
        "size_bytes=EXCLUDED.size_bytes, uploaded_at=EXCLUDED.uploaded_at, uploaded_by=EXCLUDED.uploaded_by",
        (site_id, main, prev["active"] if prev else 0, prev["size_m"] if prev else DEFAULT_SIZE.get(site["type"], 100),
         prev["rot"] if prev else 0, json.dumps(_credit(meta)) if _credit(meta) else None, total, now(), current_user()["id"]),
    )
    return jsonify(model=model_for(site_id), persistent=PERSISTENT)


@bp.post("/api/venues/<site_id>/model/settings")
@roles_required("admin")
def model_settings(site_id):
    _site(site_id)
    row = query("SELECT site_id FROM venue_models WHERE site_id=%s", (site_id,), one=True)
    if not row:
        return jsonify(error="Upload a model for this venue first."), 400
    b = request.get_json(silent=True) or {}
    if "active" in b:
        execute("UPDATE venue_models SET active=%s WHERE site_id=%s", (1 if b["active"] else 0, site_id))
    if "size_m" in b:
        size = float(b["size_m"] or 0)
        if not 5 <= size <= 2000:
            return jsonify(error="Size must be between 5 and 2000 metres."), 400
        execute("UPDATE venue_models SET size_m=%s WHERE site_id=%s", (size, site_id))
    if "rot" in b:
        execute("UPDATE venue_models SET rot=%s WHERE site_id=%s", (float(b["rot"] or 0) % 360, site_id))
    if "parts" in b:
        parts = b["parts"] or {}
        if not isinstance(parts, dict):
            return jsonify(error="Parts must be a list per function."), 400
        clean = {str(k)[:20]: [str(n)[:120] for n in v][:2000] for k, v in parts.items() if isinstance(v, list)}
        execute("UPDATE venue_models SET parts=%s WHERE site_id=%s", (json.dumps(clean), site_id))
    return jsonify(model=model_for(site_id))


@bp.post("/api/venues/<site_id>/model/delete")
@roles_required("admin")
def model_delete(site_id):
    _site(site_id)
    shutil.rmtree(os.path.join(MODELS_DIR, site_id), ignore_errors=True)
    execute("DELETE FROM venue_models WHERE site_id=%s", (site_id,))
    return jsonify(ok=True)


@bp.post("/api/sites/<site_id>/position")
@roles_required("admin")
def site_position(site_id):
    """Move a venue to its exact GPS position (pin, 3D shape and uploaded model all follow)."""
    _site(site_id)
    b = request.get_json(silent=True) or {}
    try:
        lat, lng = float(b.get("lat")), float(b.get("lng"))
    except (TypeError, ValueError):
        return jsonify(error="Give a latitude and longitude."), 400
    if not (-12.5 <= lat <= -0.5 and 29.0 <= lng <= 41.5):
        return jsonify(error="That position is outside Tanzania."), 400
    execute("UPDATE sites SET lat=%s, lng=%s WHERE id=%s", (round(lat, 7), round(lng, 7), site_id))
    return jsonify(ok=True, lat=round(lat, 7), lng=round(lng, 7))


@bp.get("/venue-models/<site_id>/<path:filename>")
@login_required
def model_file(site_id, filename):
    rel = _clean_rel(filename)
    if not rel:
        abort(404)
    return send_from_directory(os.path.join(MODELS_DIR, site_id), rel, max_age=3600)
