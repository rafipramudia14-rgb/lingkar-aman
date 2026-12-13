# Skrip Peragaan Lingkar Aman

Durasi sasaran: 6–7 menit. Setiap bagian berisi **Layar** (yang ditampilkan) dan **Narasi** (yang diucapkan).

Siapkan sebelum merekam:
- Tab 1: aplikasi publik https://lingkar-aman.whitesand-94d3501c.eastasia.azurecontainerapps.io
- Tab 2: VS Code berisi folder `lingkar-aman`
- Suara laptop menyala (untuk sirene simulasi)

---

## 1. Pembuka: kenapa dibuat (± 45 detik)

**Layar:** banner aplikasi (foto Merapi).

**Narasi:**
> Kami tim Kiyotaka dari Telkom University Jakarta. Aplikasi kami bernama Lingkar Aman.
>
> PVMBG sudah mengumumkan status gunung api lewat MAGMA. Tetapi warga di lereng gunung masih sering bingung dengan tiga hal. Pertama, apakah rumahnya masuk kawasan rawan bencana. Kedua, apa arti "Waspada" atau "Siaga" bagi keluarganya. Ketiga, apa yang harus dilakukan saat itu juga.
>
> Lingkar Aman menjawab ketiganya dalam satu halaman, tanpa perlu membuat akun.

---

## 2. Apa fungsinya (± 30 detik)

**Layar:** gulir pelan dari banner ke peta, lalu ke bagian Darurat dan Bersiap.

**Narasi:**
> Ada empat fungsi utama.
> Satu, **cek tempatmu**: pilih titik di peta, lalu aplikasi menampilkan status kawasan rawan bencana di titik itu.
> Dua, **status dan rekomendasi resmi** gunung terdekat, ditampilkan apa adanya dari MAGMA.
> Tiga, **alarm** layar penuh jika titik itu berada di kawasan rawan bencana dan gunungnya berstatus Siaga atau Awas.
> Empat, **panduan darurat dan persiapan**: nomor darurat, kirim lokasi ke keluarga, arti level, dan daftar tas siaga.

---

## 3. Alur kerja sistem (± 60 detik)

**Layar:** tampilkan diagram ini (bisa dari README atau slide).

```
Warga (peramban)
   │  1. pilih titik di peta
   ▼
Server Lingkar Aman (Flask, di Azure)
   │  2. cek cache; jika kosong, panggil API MAGMA
   │     - token login disimpan, login paling banyak 1x per jam
   ▼
API MAGMA (PVMBG)
   │  3. kirim data resmi: daftar gunung, KRB titik, rekomendasi
   ▼
Server Lingkar Aman
   │  4. hitung jarak ke 5 gunung terdekat, gabungkan dengan data resmi
   ▼
Peramban
      5. tampilkan panel; jika KRB + Siaga/Awas -> alarm
```

**Narasi:**
> Peramban warga tidak pernah memegang kunci API. Semua permintaan lewat server kami.
>
> Server memanggil empat layanan yang tercantum di dokumentasi resmi:
> - login;
> - daftar gunung api;
> - laporan dan rekomendasi;
> - layanan lokasi, yang memberi status kawasan rawan bencana untuk satu titik.
>
> Peta kawasan rawan bencananya diambil dari layer WMS resmi PVMBG.
>
> Hasilnya disimpan sementara, jadi server tidak membebani API MAGMA, dan login hanya terjadi paling banyak sekali per jam.
>
> Yang dihitung aplikasi hanyalah jarak dan arah menjauh, dan keduanya diberi label "bukan informasi resmi". Level, kawasan rawan bencana, dan rekomendasi tidak kami ubah sama sekali.

---

## 4. Peragaan aplikasi (± 2,5 menit)

### 4a. Cek tempat
**Layar:** tekan "Cek lokasi saya", atau gulir ke peta lalu ketuk lereng selatan Merapi (sekitar Kaliurang).

**Narasi:**
> Saya ketuk satu titik di lereng Merapi. Panel kiri langsung menampilkan wilayahnya, yaitu Sleman, Yogyakarta. Titik ini berada di Kawasan Rawan Bencana 3 Gunung Merapi, lengkap dengan keterangan resminya. Status Merapi saat ini juga terlihat.

### 4b. Layer KRB
**Layar:** perbesar peta sampai warna KRB muncul, lalu tunjuk legenda di kanan bawah.

**Narasi:**
> Warna di peta adalah layer kawasan rawan bencana resmi dari PVMBG. Legendanya ada di kanan bawah.

### 4c. Rekomendasi resmi
**Layar:** di panel "Gunung api terdekat", ketuk Merapi.

**Narasi:**
> Di daftar gunung terdekat, saya ketuk Merapi. Muncul rekomendasi resmi PVMBG, persis seperti yang diterbitkan, beserta tanggal laporannya.

### 4d. Simulasi alarm
**Layar:** tekan "Uji alarm". Biarkan sirene berbunyi 3 detik, lalu tunjuk label SIMULASI dan langkah-langkahnya. Tekan "Saya mengerti, matikan alarm".

**Narasi:**
> Ini simulasi alarm. Labelnya jelas tertulis "Simulasi, bukan kejadian nyata". Alarm sungguhan hanya muncul jika titik berada di kawasan rawan bencana dan status resmi gunungnya Siaga atau Awas. Isinya langkah-langkah tenang dan rekomendasi resmi. Tombol telepon 112 juga langsung tersedia.

### 4e. Darurat dan Bersiap
**Layar:** klik menu "Darurat", tunjuk tombol 112/115, "Kirim lokasi via WhatsApp", "Arah menjauh dari gunung", lalu pilih tab tempat aman (misalnya "Di dalam rumah"). Klik menu "Bersiap", tunjuk kartu level dan centang dua barang tas siaga.

**Narasi:**
> Di bagian Darurat, warga bisa langsung menelepon 112, mengirim lokasinya ke keluarga lewat WhatsApp atau SMS, dan membuka arah menjauh dari gunung. Arah ini hasil hitungan aplikasi, bukan jalur evakuasi resmi, dan itu ditulis jelas.
>
> Di bagian Bersiap ada arti empat level dan daftar tas siaga. Centangnya tersimpan di perangkat warga, tanpa akun.

---

## 5. Bedah kode (± 90 detik)

**Layar:** VS Code, buka berkas sesuai urutan berikut.

| Urutan | Berkas | Yang ditunjukkan | Narasi singkat |
|---|---|---|---|
| 1 | `backend/magma_client.py` → `_login` | batas 1 jam, `Retry-After` | "Login hanya dari server, paling banyak sekali per jam. Kalau MAGMA meminta menunggu, kami patuhi." |
| 2 | `magma_client.py` → `volcanoes`, `report`, `my_location` | cache 5 menit, 30 menit, 1 jam | "Setiap data disimpan sementara supaya API tidak dipanggil berulang-ulang." |
| 3 | `backend/app.py` → `location` | jarak + gabung data KRB | "Endpoint ini menggabungkan data KRB resmi dengan jarak ke lima gunung terdekat." |
| 4 | `app.py` → `rate_limit`, `security_headers` | 60 permintaan/menit, CSP | "Ada pembatas per IP dan header keamanan." |
| 5 | `frontend/app.js` → `maybeAlarm` | syarat alarm | "Alarm hanya menyala jika KRB dan status resmi Siaga atau Awas, sekali per sesi." |
| 6 | `.gitignore`, `Dockerfile` | `.env` tidak ikut | "Kunci API hanya ada di server dan secret Azure, tidak ada di kode." |

---

## 6. Penutup (± 20 detik)

**Layar:** kembali ke banner.

**Narasi:**
> Lingkar Aman membantu warga memahami informasi resmi PVMBG dan langsung tahu apa yang harus dilakukan. Aplikasi ini bukan kanal peringatan resmi, jadi saat genting tetap ikuti arahan PVMBG dan BPBD setempat.
>
> Kode, dokumentasi, dan cara menjalankannya ada di README. Terima kasih.
