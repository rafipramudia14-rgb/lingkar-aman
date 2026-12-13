// Konten edukasi umum. Tidak berisi status gunung tertentu.
window.LEVELS = [
  {
    level: 1, name: "Normal",
    meaning: "Aktivitas gunung berada pada kondisi dasarnya. Tidak ada perubahan berarti.",
    actions: ["Beraktivitas seperti biasa di luar zona larangan kawah.",
              "Kenali jalur evakuasi dan titik kumpul di desamu.",
              "Siapkan tas siaga sejak sekarang."]
  },
  {
    level: 2, name: "Waspada",
    meaning: "Aktivitas meningkat di atas normal, misalnya kegempaan atau hembusan gas bertambah.",
    actions: ["Patuhi radius larangan yang ditetapkan PVMBG.",
              "Pantau informasi resmi dari PVMBG dan BPBD.",
              "Periksa kembali isi tas siaga dan kontak darurat."]
  },
  {
    level: 3, name: "Siaga",
    meaning: "Aktivitas makin meningkat dan dapat mengarah ke erupsi.",
    actions: ["Jangan masuk ke radius bahaya yang direkomendasikan.",
              "Siapkan evakuasi: kendaraan, bahan bakar, obat-obatan, dokumen.",
              "Utamakan lansia, anak, ibu hamil, dan penyandang disabilitas."]
  },
  {
    level: 4, name: "Awas",
    meaning: "Erupsi sedang terjadi atau diperkirakan segera terjadi.",
    actions: ["Segera ikuti perintah evakuasi dari pemerintah daerah.",
              "Gunakan masker dan lindungi mata dari abu.",
              "Jangan kembali ke zona bahaya sebelum dinyatakan aman."]
  }
];

window.BAG_ITEMS = [
  "Air minum untuk 3 hari",
  "Makanan tahan lama",
  "Masker (N95 atau masker kain berlapis)",
  "Kacamata pelindung",
  "Obat-obatan pribadi dan P3K",
  "Senter dan baterai cadangan",
  "Power bank terisi penuh",
  "Fotokopi KTP, KK, dan dokumen penting (dalam plastik)",
  "Uang tunai secukupnya",
  "Pakaian ganti dan selimut",
  "Peluit",
  "Daftar nomor darurat keluarga, BPBD, dan desa"
];

// Panduan umum tempat aman saat gunung api meningkat aktivitasnya.
// Disusun dari panduan kesiapsiagaan umum BNPB (Buku Saku Tanggap Tangkas Tangguh
// Menghadapi Bencana) dan materi edukasi MAGMA Indonesia. Bukan perintah resmi.
window.SAFE_PLACES = [
  { id: "rumah", label: "Di rumah", steps: [
    "Tarik napas, tenangkan diri. Kumpulkan anggota keluarga di satu ruangan.",
    "Tutup pintu, jendela, dan ventilasi agar abu tidak masuk.",
    "Pakai masker atau kain basah untuk menutup hidung dan mulut.",
    "Ambil tas siaga, matikan listrik dan kompor sebelum keluar.",
    "Jika ada perintah evakuasi, ikuti jalur evakuasi desa menuju titik kumpul. Jangan menunggu barang." ] },
  { id: "gedung", label: "Di gedung / sekolah / kantor", steps: [
    "Jangan berlari dan jangan berdesakan. Ikuti petugas dan tanda jalur keluar.",
    "Gunakan tangga, bukan lift.",
    "Jauhi kaca dan atap yang bisa runtuh karena beban abu.",
    "Berkumpul di titik kumpul gedung, lalu ikuti arahan evakuasi daerah.",
    "Bantu anak, lansia, dan penyandang disabilitas di sekitarmu." ] },
  { id: "luar", label: "Di luar ruangan", steps: [
    "Lindungi kepala dari lontaran batu dengan tas atau helm.",
    "Tutup hidung dan mulut, lindungi mata dengan kacamata.",
    "Cari bangunan kokoh terdekat untuk berlindung dari hujan abu.",
    "Bergerak menjauhi gunung, bukan mendekat untuk melihat atau memotret." ] },
  { id: "kendaraan", label: "Di kendaraan", steps: [
    "Nyalakan lampu dan kurangi kecepatan; jalan berabu sangat licin.",
    "Tutup jendela dan matikan sirkulasi udara dari luar.",
    "Jangan melintasi jembatan atau dasar sungai yang berhulu di gunung.",
    "Ikuti rambu jalur evakuasi dan arahan petugas di jalan." ] },
  { id: "sungai", label: "Dekat sungai / lembah", steps: [
    "Segera menjauh dari sungai dan lembah yang berhulu di gunung: lahar dan awan panas mengalir lewat jalur ini.",
    "Pindah ke tempat yang lebih tinggi dan jauh dari alur sungai.",
    "Jangan menyeberang sungai saat hujan di sekitar puncak.",
    "Jangan kembali sebelum ada pernyataan aman dari petugas." ] }
];

window.SAFE_PLACES_SOURCE = "Panduan umum kesiapsiagaan (BNPB, edukasi MAGMA Indonesia). Selalu utamakan arahan PVMBG, BPBD, dan aparat setempat.";
