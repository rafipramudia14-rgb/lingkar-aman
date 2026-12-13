"""Lingkar Aman - server Flask.

Peramban tidak pernah memegang kredensial MAGMA; semua permintaan lewat server ini.
"""
import logging
import math
import os
import pathlib
import time
from collections import defaultdict, deque

from flask import Flask, abort, jsonify, request, send_from_directory

from magma_client import MagmaClient, MagmaError

ROOT = pathlib.Path(__file__).resolve().parent.parent
FRONTEND = ROOT / "frontend"


def load_env(path):
    """Pembaca .env sederhana supaya tidak perlu dependensi tambahan."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, val = line.split("=", 1)
            os.environ.setdefault(key.strip(), val.strip())


load_env(ROOT / ".env")

app = Flask(__name__, static_folder=None)
if os.getenv("TRUST_PROXY") == "1":
    # Di belakang ingress Azure: pakai IP asli dari X-Forwarded-For untuk pembatas per IP.
    from werkzeug.middleware.proxy_fix import ProxyFix
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1)
client = MagmaClient()

# ---------- pembatas permintaan sederhana per IP ----------
_hits = defaultdict(deque)
RATE_LIMIT = 60  # permintaan per menit per IP


@app.before_request
def rate_limit():
    if not request.path.startswith("/api/"):
        return
    ip = request.remote_addr or "?"
    now = time.time()
    q = _hits[ip]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= RATE_LIMIT:
        abort(429)
    q.append(now)


@app.after_request
def security_headers(resp):
    resp.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self' https://unpkg.com; "
        "style-src 'self' https://unpkg.com; "
        "img-src 'self' data: https://*.tile.openstreetmap.org https://unpkg.com https://vsi.esdm.go.id https://upload.wikimedia.org; "
        "connect-src 'self'; frame-ancestors 'none'"
    )
    resp.headers["X-Content-Type-Options"] = "nosniff"
    # OSM mewajibkan Referer (tile usage policy); kirim origin saja, tanpa path/query.
    resp.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    resp.headers["Permissions-Policy"] = "geolocation=(self)"
    return resp


def haversine_km(lat1, lon1, lat2, lon2):
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def parse_coord(name, lo, hi):
    raw = request.args.get(name, "")
    try:
        val = float(raw)
    except ValueError:
        abort(400, description=f"{name} harus berupa angka")
    if not (lo <= val <= hi) or math.isnan(val):
        abort(400, description=f"{name} di luar rentang")
    return val


@app.get("/api/volcanoes")
def volcanoes():
    try:
        items, meta = client.volcanoes()
    except MagmaError:
        return jsonify(error="Data MAGMA sedang tidak tersedia"), 503
    return jsonify(meta=meta, volcanoes=items)


def _norm_name(s):
    return " ".join((s or "").upper().replace("GUNUNG", "").split())


def _match_volcano(items, krb_name):
    """Cocokkan nama KRB (namobj) dengan daftar gunung api MAGMA, tanpa menebak."""
    key = _norm_name(krb_name)
    if not key:
        return None
    for v in items:
        if _norm_name(v.get("name")) == key:
            return v
    return None


@app.get("/api/location")
def location():
    lat = parse_coord("lat", -11.5, 6.5)   # rentang sesuai dokumentasi my-location
    lon = parse_coord("lon", 94.5, 141.5)
    try:
        items, meta = client.volcanoes()
    except MagmaError:
        return jsonify(error="Data MAGMA sedang tidak tersedia"), 503
    nearest = sorted(
        (dict(v, distance_km=round(haversine_km(lat, lon, v["lat"], v["lon"]), 1)) for v in items),
        key=lambda e: e["distance_km"])[:5]

    geo, geo_error = None, None
    try:
        geo = client.my_location(lat, lon)
    except MagmaError:
        geo_error = "Pengecekan kawasan rawan bencana sedang tidak tersedia"

    krb = None
    if geo and geo.get("volcano"):
        g = geo["volcano"]
        matched = _match_volcano(items, g.get("namobj"))
        krb = {
            "volcano_name": g.get("namobj"),
            "krb_level": g.get("indga"),
            "remark": g.get("remark"),
            "volcano": matched,
        }
    advisory = None
    if geo and geo.get("volcano_advisory"):
        a = geo["volcano_advisory"]
        advisory = {"name": a.get("namobj"), "remark": a.get("remark")}

    # Alarm hanya jika: titik berada di dalam KRB resmi DAN gunung itu berstatus resmi Siaga/Awas.
    alarm = bool(krb and krb["volcano"] and (krb["volcano"].get("level") or 0) >= 3)

    return jsonify(
        meta=meta, origin={"lat": lat, "lon": lon}, volcanoes=nearest,
        area={"provinsi": geo.get("provinsi"), "kab_kota": geo.get("kab_kota")} if geo else None,
        krb=krb, advisory=advisory, alarm=alarm, geo_error=geo_error,
        other_hazards={
            "ground_movement": (geo or {}).get("ground_movement"),
            "earthquake": (geo or {}).get("earthquake"),
            "tsunami": (geo or {}).get("tsunami"),
        },
    )


@app.get("/api/report/<code>")
def report(code):
    try:
        rep = client.report(code.upper())
    except ValueError:
        abort(400, description="kode gunung tidak valid")
    except MagmaError:
        return jsonify(error="Laporan MAGMA sedang tidak tersedia"), 503
    return jsonify(source="MAGMA Indonesia, PVMBG", report=rep)

@app.errorhandler(400)
@app.errorhandler(404)
@app.errorhandler(429)
def http_error(err):
    return jsonify(error=getattr(err, "description", "Permintaan tidak valid")), err.code


@app.get("/")
def index():
    return send_from_directory(FRONTEND, "index.html")


@app.get("/<path:name>")
def static_files(name):
    if name not in {"app.js", "style.css", "content.js", "alarm.js", "hero.js", "gunung.svg", "merapi.jpg"}:
        abort(404)
    return send_from_directory(FRONTEND, name)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    app.run(host=os.getenv("HOST", "127.0.0.1"), port=int(os.getenv("PORT", "8080")), debug=False)
