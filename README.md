# Lingkar Aman

Aplikasi web yang menjawab satu pertanyaan warga: **seberapa dekat rumah saya dengan gunung api aktif, dan apakah rumah saya masuk radius bahaya yang direkomendasikan PVMBG?**

> Aplikasi ini bukan kanal peringatan resmi PVMBG. Sumber informasi: MAGMA Indonesia, PVMBG.

## Masalah
Status gunung api sudah diumumkan di MAGMA, tapi warga sering tidak tahu jarak rumahnya ke kawah, apakah rumahnya masuk radius larangan, dan apa arti "Waspada" atau "Siaga" bagi keluarganya.

## Fitur utama
1. Peta gunung api dengan warna sesuai level resmi MAGMA.
2. Pilih lokasi (ketuk peta atau GPS), lalu muncul 5 gunung api terdekat beserta jarak.
3. Lingkaran radius dari rekomendasi resmi dan keterangan apakah lokasi berada di dalamnya.
4. Teks rekomendasi resmi ditampilkan apa adanya, lengkap dengan waktu terbit.
5. Penjelasan empat level aktivitas dan tindakan yang disarankan.
6. Daftar tas siaga keluarga (tersimpan di perangkat).

## Pemanfaatan API MAGMA
- Server mengambil daftar gunung api, level, rekomendasi, dan waktu terbit dari API MAGMA.
- Login dilakukan dari server, paling banyak 1x per jam; token disimpan di server dan dipakai ulang.
- Data di-cache minimal 60 detik (default 300 detik). Tidak ada polling di bawah 3 detik.
- Jika data lebih tua dari 6 jam, aplikasi menampilkan peringatan "data mungkin tidak terkini".
- Level dan status tidak diubah atau diprakirakan oleh aplikasi.

## Teknologi
| Komponen | Versi | Sumber | Lisensi |
|---|---|---|---|
| Python | 3.11+ | python.org | PSF |
| Flask | 3.1.2 | pypi.org/project/Flask | BSD-3-Clause |
| Leaflet | 1.9.4 | leafletjs.com | BSD-2-Clause |
| Peta OpenStreetMap | - | openstreetmap.org | ODbL |

## Cara menjalankan
```bash
pip install -r requirements.txt
cp .env.example .env      # isi kredensial MAGMA, ubah MAGMA_MODE=live
python backend/app.py     # buka http://127.0.0.1:8080
```
Tanpa kredensial, aplikasi berjalan dengan data contoh (`MAGMA_MODE=mock`) dan menampilkan label "Mode contoh".

## Keamanan
- Secret Key dan token hanya di `.env` / server, tidak ada di kode atau peramban (`.env` dan `.token_cache` masuk `.gitignore`).
- Validasi masukan lat/lon, pembatas 60 permintaan per menit per IP, header CSP dan nosniff.
- Tidak ada fitur unggah berkas maupun halaman admin.
- Hasil `pip-audit`: _(lampirkan sebelum pengumpulan)_.

## Penggunaan asisten AI
- Claude (Anthropic), lewat Claude Code: membantu menyusun kerangka kode, tampilan, dan dokumentasi. Seluruh kode ditinjau dan dipahami tim.

## Rencana pengembangan
- Notifikasi saat level gunung di sekitar lokasi berubah (Web Push / ntfy, keduanya open source).
- Rute ke titik kumpul terdekat (OSRM, open source).
- Data gempa bumi, tsunami, dan gerakan tanah bila tersedia di API MAGMA.
- Mode luring (PWA) untuk daerah sinyal lemah.
