# Lingkar Aman

Aplikasi web untuk warga: **apakah tempat saya masuk kawasan rawan bencana (KRB) gunung api, bagaimana status resmi gunung terdekat, dan apa yang harus saya lakukan?**

- Aplikasi: https://lingkar-aman.whitesand-94d3501c.eastasia.azurecontainerapps.io
- Repo: https://github.com/rafipramudia14-rgb/lingkar-aman
- Demo: `docs/DEMO.md` (tutorial bergambar) dan `docs/SKRIP_PERAGAAN.md` (skrip video: alasan, fungsi, alur kerja, peragaan, bedah kode)
- Tim Kiyotaka, Telkom University Jakarta — MAGMA API Hack 2026

> Aplikasi ini **bukan kanal peringatan resmi PVMBG**. Sumber data: MAGMA Indonesia, PVMBG.

## Masalah
Status gunung api sudah diumumkan di MAGMA, tetapi warga sering tidak tahu apakah rumahnya masuk KRB, apa arti "Waspada" atau "Siaga", dan apa yang harus dilakukan saat itu juga.

## Fitur
1. **Peta** gunung api berwarna sesuai level resmi, plus layer KRB resmi (WMS PVMBG).
2. **Cek tempatmu**: ketuk peta atau pakai GPS. Muncul wilayah, status KRB, pemodelan sementara (jika ada), bahaya lain (gerakan tanah, gempa, tsunami), dan 5 gunung terdekat beserta jarak.
3. **Rekomendasi resmi PVMBG** ditampilkan apa adanya, lengkap dengan tanggal laporan.
4. **Alarm layar penuh** (sirene + getar) jika lokasi berada di KRB **dan** gunungnya berstatus resmi Siaga/Awas. Ada tombol uji alarm berlabel SIMULASI.
5. **Darurat**: telepon 112/115, kirim lokasi via WhatsApp/SMS, arah menjauh dari gunung (OpenStreetMap), panduan tempat aman.
6. **Bersiap**: arti empat level aktivitas dan daftar tas siaga (tersimpan di perangkat).
7. Tanpa akun dan tanpa login pengguna.

## Pemanfaatan API MAGMA
Hanya endpoint yang tercantum di dokumentasi resmi:

| Endpoint | Dipakai untuk |
|---|---|
| `POST /api/login/stakeholder` | Login dari server, paling banyak 1x per jam; token disimpan dan dipakai ulang; `Retry-After` dipatuhi |
| `GET /api/v2/volcano/list` | Daftar gunung api, level, dan waktu berlaku (cache 5 menit) |
| `GET /api/v2/volcano/var/{kode}` | Rekomendasi dan laporan terakhir (cache 30 menit) |
| `GET /api/public/geohazard/my-location` | Wilayah, KRB, pemodelan sementara, bahaya lain (cache 1 jam per titik) |
| WMS `pmbgi:KRB_GA_2023_KSP` | Layer KRB di peta (hanya dari zoom 9) |

Level, KRB, dan rekomendasi **tidak diubah atau diprakirakan**. Jarak dan arah menjauh dihitung aplikasi dan diberi label "bukan informasi resmi". Data lebih tua dari 6 jam diberi peringatan.

## Struktur
```
backend/app.py           server Flask: API /api/*, header keamanan, pembatas per IP
backend/magma_client.py  klien MAGMA: login, cache token & data
frontend/                index.html, style.css, app.js (peta & alur), alarm.js, hero.js (banner), content.js (teks panduan)
Dockerfile               image produksi (gunicorn, 1 worker)
```

## Menjalankan
Lokal:
```bash
pip install -r requirements.txt
cp .env.example .env          # isi MAGMA_BASE_URL, MAGMA_APP_ID, MAGMA_SECRET_KEY, lalu MAGMA_MODE=live
python backend/app.py         # http://127.0.0.1:8080
```
Tanpa kredensial, aplikasi berjalan dengan data contoh (`MAGMA_MODE=mock`) dan menampilkan label "Mode contoh".

Docker:
```bash
docker build -t lingkar-aman .
docker run -p 8080:8080 --env-file .env lingkar-aman
```

## Deploy
Berjalan di **Azure Container Apps** (grup resource sendiri `rg-lingkar-aman`, 1 replika 0,25 vCPU). App ID dan Secret Key disimpan sebagai *secret* Container Apps, tidak ada di repo maupun image.

Alternatif open source (aturan 10.5): image yang sama bisa dijalankan di server/VPS mana pun dengan Docker atau Podman, di belakang Caddy atau Nginx. Azure dipilih karena tersedia gratis lewat Azure for Students dan memberi alamat HTTPS publik tanpa server sendiri.

## Keamanan
- Secret Key dan token hanya di server (`.env`, secret Azure). `.env` dan `.token_cache` ada di `.gitignore` dan `.dockerignore`.
- Peramban tidak pernah memanggil API MAGMA yang butuh token; semuanya lewat server.
- Validasi lat/lon dan kode gunung, 60 permintaan/menit per IP, CSP, nosniff, hanya berkas statis yang terdaftar yang disajikan.
- `pip-audit` (13 Des 2026): tidak ada kerentanan diketahui (Flask dinaikkan ke 3.1.3).

## Lisensi komponen
| Komponen | Versi | Lisensi |
|---|---|---|
| Python | 3.12 | PSF |
| Flask | 3.1.3 | BSD-3-Clause |
| Gunicorn | 23.0.0 | MIT |
| Leaflet | 1.9.4 | BSD-2-Clause |
| Peta dasar OpenStreetMap | - | ODbL (© kontributor OpenStreetMap) |
| Data MAGMA & layer KRB | - | PVMBG, dipakai sesuai ketentuan MAGMA API Hack 2026 |

Foto banner (Wikimedia Commons):
| Foto | Pembuat | Lisensi |
|---|---|---|
| Gunung Merapi dari Merbabu (`frontend/merapi.jpg`) | Dave Wiggers | CC0 |
| Search and rescue teams in Yalimo, Papua | Basarnas | Domain publik |
| AW139 TNI AU-Basarnas HEXIA 2025 (3) | Jauhsekali | CC BY-SA 4.0 |

## Penggunaan asisten AI
Claude (Anthropic) lewat Claude Code membantu menyusun kode, tampilan, dan dokumentasi. Seluruh hasil ditinjau tim.

## Rencana pengembangan
- Notifikasi saat level gunung di sekitar lokasi berubah (Web Push / ntfy).
- Rute ke titik kumpul resmi bila datanya tersedia.
- Mode luring (PWA) untuk daerah sinyal lemah.
