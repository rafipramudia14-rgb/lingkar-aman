"""Klien API MAGMA (MAGMA OPEN API v2) dengan cache.

Hanya memakai endpoint yang tercantum di dokumentasi resmi:
  POST /api/login/stakeholder                       (login, query app_id & secret_key)
  GET  /api/v2/volcano/list                         (daftar gunung api + level resmi)
  GET  /api/v2/volcano/var/{code}                   (laporan aktivitas + rekomendasi resmi)
  GET  /api/public/geohazard/my-location            (cek titik di dalam KRB, tanpa token)
Dokumentasi: https://documenter.getpostman.com/view/8106830/2sBY4Mu1rW

Aturan yang dijaga di sini:
- App ID, Secret Key, dan token hanya ada di server (environment / berkas lokal yang di-.gitignore).
- Login sukses paling banyak 1x per jam; token disimpan di berkas dan dipakai ulang sampai kedaluwarsa.
- Jika API membalas 429, nilai Retry-After dipatuhi; tidak ada retry berulang.
- Semua data di-cache (>= 60 detik); tidak ada polling.
- Data diteruskan apa adanya: level, label, rekomendasi, dan KRB tidak diubah atau ditebak.
"""
import json
import logging
import os
import pathlib
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

log = logging.getLogger("magma")

BASE_DIR = pathlib.Path(__file__).resolve().parent
SAMPLE_FILE = BASE_DIR / "data" / "sample_volcanoes.json"
TOKEN_FILE = BASE_DIR / ".token_cache"  # masuk .gitignore

SOURCE = "MAGMA Indonesia, PVMBG"
DISCLAIMER = ("Aplikasi ini bukan kanal peringatan resmi PVMBG. "
              "Ikuti arahan resmi PVMBG dan BPBD setempat.")
# Label level persis seperti yang dipakai MAGMA (lihat dokumentasi "Tingkat Aktivitas").
LEVEL_LABEL = {1: "Level I (Normal)", 2: "Level II (Waspada)",
               3: "Level III (Siaga)", 4: "Level IV (Awas)"}
CODE_RE = re.compile(r"^[A-Z]{3}$")
USER_AGENT = "LingkarAman/1.0 (MAGMA API Hack 2026)"


def _cfg(name, default=""):
    return os.getenv(name, default)


class MagmaError(Exception):
    pass


class MagmaClient:
    def __init__(self):
        self.mode = _cfg("MAGMA_MODE", "mock")
        self.base = _cfg("MAGMA_BASE_URL", "https://vsi.esdm.go.id/data").rstrip("/")
        self.ttl = max(60, int(_cfg("CACHE_TTL_SECONDS", "300")))
        self.stale_after = int(_cfg("STALE_AFTER_SECONDS", str(6 * 3600)))
        self._lock = threading.RLock()
        self._list_cache = None          # (epoch, items)
        self._var_cache = {}             # code -> (epoch, report)
        self._loc_cache = {}             # (lat, lon) -> (epoch, data)
        self._token = None
        self._expired_at = None          # "YYYY-MM-DD HH:MM:SS" dari API
        self._last_login = 0.0
        self._blocked_until = 0.0        # login: dari Retry-After / kegagalan login
        self._data_blocked_until = 0.0   # data: dari Retry-After (429)
        self._load_token()

    # ---------------- token ----------------
    def _load_token(self):
        if not TOKEN_FILE.exists():
            return
        try:
            saved = json.loads(TOKEN_FILE.read_text(encoding="utf-8"))
        except (ValueError, OSError):
            return
        self._token = saved.get("token")
        self._expired_at = saved.get("expired_at")
        self._last_login = float(saved.get("at", 0))
        self._blocked_until = float(saved.get("blocked_until", 0))

    def _save_token(self):
        TOKEN_FILE.write_text(json.dumps({
            "token": self._token, "expired_at": self._expired_at,
            "at": self._last_login, "blocked_until": self._blocked_until,
        }), encoding="utf-8")

    def _token_valid(self):
        if not self._token:
            return False
        if self._expired_at:
            try:
                # Token habis pada akhir hari expired_at (00:00 UTC hari berikutnya).
                day = datetime.strptime(self._expired_at[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
                if time.time() >= day.timestamp() + 86400:
                    return False
            except ValueError:
                pass
        return True

    def _login(self):
        now = time.time()
        if now < self._blocked_until:
            raise MagmaError("Login ditunda sesuai Retry-After dari API")
        if now - self._last_login < 3600:
            raise MagmaError("Login dibatasi 1x per jam")
        app_id = _cfg("MAGMA_APP_ID").strip()
        secret = _cfg("MAGMA_SECRET_KEY").strip()
        if not (app_id and secret):
            raise MagmaError("MAGMA_APP_ID / MAGMA_SECRET_KEY belum diisi di .env")
        query = urllib.parse.urlencode({"app_id": app_id, "secret_key": secret})
        req = urllib.request.Request(
            f"{self.base}/api/login/stakeholder?{query}", data=b"", method="POST",
            headers={"Accept": "application/json", "User-Agent": USER_AGENT})
        self._last_login = now
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = json.loads(resp.read())
        except urllib.error.HTTPError as exc:
            wait = _retry_after(exc, default=3600)
            self._blocked_until = now + wait
            self._save_token()
            log.warning("Login MAGMA gagal: HTTP %s, tunggu %ss", exc.code, wait)
            raise MagmaError(f"Login gagal (HTTP {exc.code})") from None
        except (urllib.error.URLError, TimeoutError, ValueError) as exc:
            # Gagal jaringan tetap dihitung; tunggu 1 jam agar tidak membebani layanan.
            self._blocked_until = now + 3600
            self._save_token()
            log.warning("Login MAGMA tidak terhubung: %s", type(exc).__name__)
            raise MagmaError("Login gagal (jaringan)") from None
        token = data.get("token")
        if not token:
            raise MagmaError("Respons login tidak berisi token")
        self._token = token
        self._expired_at = data.get("expired_at")
        self._blocked_until = 0.0
        self._save_token()
        log.info("Login MAGMA sukses; token berlaku sampai %s", self._expired_at)
        return token

    # ---------------- HTTP ----------------
    def _request(self, path, auth=True):
        now = time.time()
        if now < self._data_blocked_until and auth:
            raise MagmaError("Permintaan ditunda sesuai Retry-After dari API")
        headers = {"Accept": "application/json", "User-Agent": USER_AGENT}
        if auth:
            if not self._token_valid():
                self._login()
            headers["Authorization"] = f"Bearer {self._token}"
        req = urllib.request.Request(self.base + path, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                return json.loads(resp.read())
        except urllib.error.HTTPError as exc:
            if exc.code == 429:
                wait = _retry_after(exc, default=60)
                if auth:
                    self._data_blocked_until = now + wait
                log.warning("MAGMA 429 di %s, tunggu %ss", path.split("?")[0], wait)
            elif exc.code == 401 and auth:
                self._token = None   # token dicabut/kedaluwarsa; login ulang tetap ikut batas 1x/jam
                self._save_token()
            log.warning("MAGMA HTTP %s di %s", exc.code, path.split("?")[0])
            raise MagmaError(f"HTTP {exc.code}") from None
        except (urllib.error.URLError, TimeoutError, ValueError) as exc:
            log.warning("MAGMA tidak terhubung di %s: %s", path.split("?")[0], type(exc).__name__)
            raise MagmaError("jaringan") from None

    # ---------------- data: daftar gunung api ----------------
    def volcanoes(self):
        """Kembalikan (daftar, meta). Jika API gagal, data lama tetap dikirim dan ditandai."""
        with self._lock:
            now = time.time()
            if self._list_cache and now - self._list_cache[0] < self.ttl:
                return self._list_cache[1], self._meta(self._list_cache[0])
            try:
                if self.mode == "live":
                    raw = self._request("/api/v2/volcano/list")
                    items = [normalize_volcano(v) for v in raw if _has_coords(v)]
                else:
                    items = json.loads(SAMPLE_FILE.read_text(encoding="utf-8"))["volcanoes"]
                self._list_cache = (now, items)
            except MagmaError:
                if not self._list_cache:
                    raise
            return self._list_cache[1], self._meta(self._list_cache[0])

    # ---------------- data: laporan aktivitas (rekomendasi resmi) ----------------
    def report(self, code):
        if not CODE_RE.match(code or ""):
            raise ValueError("kode gunung tidak valid")
        with self._lock:
            now = time.time()
            hit = self._var_cache.get(code)
            if hit and now - hit[0] < max(self.ttl, 1800):
                return hit[1]
            try:
                if self.mode == "live":
                    raw = self._request(f"/api/v2/volcano/var/{code}")
                    rep = normalize_report(raw)
                else:
                    sample = {v["code"]: v for v in self.volcanoes()[0]}
                    v = sample.get(code, {})
                    rep = {"recommendation": v.get("recommendation", ""), "date": v.get("issued_at"),
                           "noticenumber": None, "visual": "", "share_url": None}
                self._var_cache[code] = (now, rep)
            except MagmaError:
                if not hit:
                    raise
                return dict(hit[1], stale=True)
            return rep

    # ---------------- data: cek titik di KRB (publik) ----------------
    def my_location(self, lat, lon):
        key = (round(lat, 4), round(lon, 4))
        with self._lock:
            now = time.time()
            hit = self._loc_cache.get(key)
            if hit and now - hit[0] < 3600:
                return hit[1]
            if self.mode != "live":
                return {"provinsi": None, "kab_kota": None, "volcano": None,
                        "volcano_advisory": None, "ground_movement": None,
                        "earthquake": None, "tsunami": None}
            q = urllib.parse.urlencode({"lat": key[0], "lng": key[1]})
            raw = self._request(f"/api/public/geohazard/my-location?{q}", auth=False)
            data = raw.get("data") if isinstance(raw, dict) else None
            if not isinstance(data, dict):
                raise MagmaError("format my-location tidak dikenal")
            if len(self._loc_cache) > 2000:
                self._loc_cache.clear()
            self._loc_cache[key] = (now, data)
            return data

    def _meta(self, fetched_at):
        return {
            "source": SOURCE,
            "mode": self.mode,
            "fetched_at": datetime.fromtimestamp(fetched_at, timezone.utc).isoformat(),
            "stale": time.time() - fetched_at > self.stale_after,
            "disclaimer": DISCLAIMER,
        }


def _retry_after(exc, default):
    try:
        return max(1, int(exc.headers.get("Retry-After", default)))
    except (TypeError, ValueError):
        return default


def _has_coords(v):
    return v.get("ga_lat_gapi") is not None and v.get("ga_lon_gapi") is not None


def normalize_volcano(v):
    """Memetakan nama field API ke nama internal. Nilai tidak diubah."""
    level = v.get("ga_status")
    since = v.get("since") or {}
    return {
        "code": v.get("ga_code"),
        "name": v.get("ga_nama_gapi"),
        "lat": float(v["ga_lat_gapi"]),
        "lon": float(v["ga_lon_gapi"]),
        "elevation_m": v.get("ga_elev_gapi"),
        "regency": v.get("ga_kab_gapi"),
        "province": v.get("ga_prov_gapi"),
        "level": level,
        "level_label": LEVEL_LABEL.get(level, f"Level {level}"),
        "level_since": since.get("date"),
        "level_since_tz": since.get("timezone"),
        "has_vona": bool(v.get("has_vona")),
    }


def normalize_report(raw):
    items = raw.get("data") if isinstance(raw, dict) else None
    if not items:
        return {"recommendation": "", "date": None, "noticenumber": None, "visual": "", "share_url": None}
    first = items[0]
    rep = first.get("laporan_terakhir") or {}
    share = first.get("share") or {}
    return {
        "recommendation": rep.get("rekomendasi") or "",
        "date": rep.get("tanggal"),
        "noticenumber": rep.get("noticenumber"),
        "visual": (rep.get("visual") or {}).get("deskripsi") or "",
        "share_url": share.get("url"),
    }
