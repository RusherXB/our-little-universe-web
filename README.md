# Our Little Universe

Jelajahi dunia 3D bergaya *cozy fantasy* di browser. Mulai dari kebun dan peternakan Haven, ikuti sungai dengan perahu, lalu buka atlas untuk memilih jalur ke pulau atau gerbang dungeon berikutnya. Game ini menggunakan **Three.js 0.180.0**, Vite dan Web Audio.

![Tampilan permainan dan minimap 3D](docs/screenshots/hud.webp)

[Kontrol](#kontrol) · [Menjalankan game](#menjalankan-game) · [Hasil QA](#hasil-qa) · [Panduan GLB](HERO_SLOT_GUIDE.md)

## Dunia dan perjalanan

[Survei ketinggian](src/world/survey.js) menghitung **6.481.902 m²** daratan di atas permukaan laut pada kisi satu meter. Sel yang bersentuhan pada sisi membentuk satu benua dan empat pulau terpisah. Enam bioma membagi dunia menjadi [36 distrik](src/world/districts.js).

| Bioma | Distrik | Daratan (m²) |
| --- | ---: | ---: |
| Haven Heartlands | 8 | 605.796 |
| Sunlit Reach | 6 | 1.268.077 |
| Emberleaf Valley | 6 | 808.433 |
| Azure Reef Lagoon | 6 | 912.914 |
| Frostveil Highlands | 5 | 1.797.376 |
| Tempest Headland | 5 | 1.089.306 |

- **Jalur darat dan air.** Temukan 12 tengara, lintasi 12 jembatan, atau gunakan enam perahu di enam dermaga. Sungai bisa dilayari dari danau hingga laut lepas. Air terjun Haven dan Sunlit memiliki tebing, mata air, kolam dan aliran keluar.
- **Atlas 3D dan minimap 3D.** Pantau sekitar lewat minimap di sudut HUD. Buka atlas penuh untuk memfilter distrik dan pin berdasarkan kategori, memilih tujuan perjalanan cepat atau menandai waypoint. Saat keluar dari salah satu dari 16 dungeon, posisi XYZ dan arah kamera horizontal (yaw) kembali ke titik masuk.
- **Kehidupan desa.** Ada 68 warga dengan delapan arketipe. Ayam mematuk tanah, sapi merumput dan bebek meninggalkan riak. Hewan dan warga memperlambat langkah saat mendekati tujuan dan mempertahankan sisi penghindaran agar tidak berbalik berulang kali. Batas kandang, jarak dari jerami, kemiringan tanah dan penempatan rumput ikut diperhitungkan.
- **Tampilan.** HUD, atlas dan panel pengaturan memakai warna perkamen, kayu dan kuningan. Atur jarak pandang dari 180 hingga 2.400 m atau pilih **Unlimited** (10.000 m). Mode foto menyediakan bokeh, fokus potret dan pengaturan waktu.
- **Pemuatan.** Tampilan awal memprioritaskan Haven. Pemanasan shader bioma lain dibagi ke beberapa tahap saat menu terbuka. Editor OLU Studio dimuat saat diminta melalui F9.

| Air terjun Sunlit | Marigold Pasture |
| --- | --- |
| ![Tebing dan aliran air di Sunlit](docs/screenshots/sunlit-front.webp) | ![Pagar dan hewan di Marigold Pasture](docs/screenshots/pasture.webp) |

### Karakter aktif

[sarah.glb](public/models/hero/sarah/sarah.glb) memiliki **52 sendi dan 28 klip animasi**. Untuk mencoba satu GLB eksternal, buka **Settings → World & Hero → Choose File**. Model lokal berlaku selama sesi itu. Pilih **Restore Sarah** atau muat ulang halaman untuk kembali ke Sarah. Periksa [skala, orientasi, rig, socket dan nama klip](HERO_SLOT_GUIDE.md) sebelum mengimpor.

## Kontrol

| Konteks | Tombol atau gestur | Aksi |
| --- | --- | --- |
| Gerak | W A S D | Maju, kiri, mundur, kanan |
| Gerak | Shift | Tekan untuk mengelak, tahan untuk bergerak cepat |
| Gerak | Spasi | Lompat, tahan saat turun untuk melayang, lepas untuk menutup glider |
| Interaksi | E | Gunakan objek terdekat, masuk atau keluar dungeon, naik atau turun perahu |
| Perahu | W / S, A / D, Shift | Maju atau mundur, kemudi, percepat |
| Pertarungan | 1 / 2 / 3 | Volt Arc / Static Surge / Mending Pulse |
| Pertarungan | 4 / 5 / 6 atau Q untuk slot 6 | Tempest Pillar / Storm Aegis / Celestial Storm |
| Kamera | Klik area permainan, gerakkan mouse, gulir | Kunci penunjuk, lihat sekeliling, atur jarak |
| Kursor | Ketuk Ctrl | Beralih antara kursor dan kendali kamera |
| Panel | C atau I, X, Esc | Perlengkapan, alat eksplorasi, jeda atau kembali |
| Terbang lewat alat eksplorasi | Spasi, Z atau F, Shift | Naik, turun, percepat |
| Atlas | Tab atau M | Buka atau tutup atlas 3D |
| Atlas | Seret kiri, seret kanan, gulir, klik | Geser, orbit, zoom, pilih lokasi atau pin |
| Foto | F8, Esc | Buka atau tutup mode foto, keluar |
| OLU Studio | F9 | Buka atau tutup editor |
| Studio → Scene | W / E / R | Pindah, putar, ubah skala |
| Studio → Prefabs | Q / R, Esc | Putar pratinjau ke kiri atau kanan, batalkan penempatan |
| Studio | Ctrl+Z, Ctrl+Shift+Z atau Ctrl+Y | Urungkan, ulangi perubahan |

Sumber kontrol [permainan](src/main.js), [atlas](src/ui/map3d.js) dan [Studio](src/studio/index.js).

## Menjalankan game

Gunakan Node.js dengan npm dan browser berkemampuan WebGL 2. Verifikasi lokal menggunakan Node.js 26.13.0. Paket proyek tidak menetapkan versi minimum Node melalui `engines`.

```sh
npm install
npm run dev
```

Buka alamat lokal yang ditampilkan Vite. Untuk memeriksa versi produksi, jalankan perintah berikut dari root proyek.

```sh
npm test
npm run build
npm run preview
```

Saat melakukan deployment, sajikan **seluruh folder `dist/`** melalui HTTP(S), termasuk modul Studio, model dan tekstur. Uji browser Pass #6 memakai Playwright Core dan Chrome yang terpasang di mesin penguji.

## Struktur proyek

| Lokasi | Isi |
| --- | --- |
| [src/](src/) | Loop permainan, kamera, gerak, air, cuaca dan audio |
| [src/world/](src/world/) | Medan, distrik, pelayaran, fauna dan perilaku warga |
| [src/engine/](src/engine/) dan [src/rpg/](src/rpg/) | Loader, rig, progres, skill dan pertarungan |
| [src/ui/](src/ui/) dan [src/studio/](src/studio/) | HUD, atlas, tema dan editor terpisah |
| [public/models/](public/models/) | Model GLB yang dimuat game |
| [blender/](blender/) | Sumber dan skrip produksi aset |
| [tests/](tests/) | Tes otomatis dan skenario browser |
| [docs/](docs/) | Catatan arsitektur, arahan visual dan gambar README |
| [review/pass6/](review/pass6/) | Screenshot dan data mentah pengujian |

## Hasil QA

**187 dari 187 tes lulus** pada Pass #6, tanpa tes dilewati. Pengujian mencakup pemutaran dan pengambilan sampel 16 GLB beranimasi, pemeriksaan klip delapan profesi warga serta ayam dan sapi, kemiringan 15°, dan simulasi kandang delapan titik awal selama 60 detik per titik.

| Pemeriksaan produksi | Hasil |
| --- | --- |
| Menu dan HUD Chrome | 1280×720, 1440×900, 1920×1080 |
| Penempatan dan kontak tanah | 40.580 objek diaudit, 0 pelanggaran |
| Pelayaran sungai | 941 titik lolos dari z = −460 hingga 480 |
| Kembali dari dungeon | 16/16 posisi XYZ dan yaw sesuai |
| Konsol browser | 0 error, 0 warning |
| Studio saat boot | `lazyChunkNotLoadedOnBoot: true` |

Build Vite pada checkout bersih di Windows memproses 108 modul. Ukuran keluaran sebelum kompresi dalam kB desimal, di luar model dan aset statis lainnya, adalah **0,79 kB HTML**, **2.617,09 kB JS** dan **15,94 kB CSS** utama, serta **152,98 kB JS** dan **27,62 kB CSS** Studio yang dimuat terpisah.

### Performa enam bioma

Windows, Chrome (Chromium), ANGLE D3D11, NVIDIA GeForce RTX 3060, 1440×900, Cinematic. VSync dan batas FPS dinonaktifkan. [Pengukuran tanpa screenshot](review/pass6/bench.json) mengambil 180 frame per bioma setelah pemanasan menu. Transisi adalah frame terlama dari 12 frame pertama sejak teleport.

| Bioma | FPS rata-rata | P99 (ms) | Maksimum (ms) | Transisi (ms) |
| --- | ---: | ---: | ---: | ---: |
| Haven | 203,90 | 8,6 | 9,0 | 8,2 |
| Sunlit | 185,49 | 13,1 | 57,2 | 57,2 |
| Emberleaf | 252,49 | 12,5 | 16,3 | 16,3 |
| Azure | 264,39 | 9,0 | 11,1 | 11,1 |
| Frostveil | 234,68 | 11,0 | 11,5 | 11,0 |
| Tempest | 280,33 | 9,1 | 9,8 | 9,1 |

Waktu dari awal pemuatan hingga judul mencapai **13,340 detik** dan transisi Tempest **9,1 ms**. Pengukuran sebelumnya dengan pemanasan penuh mencatat 35,867 detik dan 205,4 ms. Isi build berubah di antara pengukuran ini.

### Keterbatasan dan rencana

- Semua P99 di bawah 16,6 ms dalam sampel ini. Sunlit masih mencapai 57,2 ms. [Sesi lengkap dengan screenshot](review/pass6/full.json) mencatat maksimum 83,2 ms di Haven. Satu tahap pemanasan menu memakan hingga 232,1 ms. Prioritas berikutnya adalah membagi pekerjaan menu lebih lanjut dan menguji transisi lebih lama.
- Penggantian permanen dengan karakter dari web masih direncanakan. Rig dan lisensi setiap aset perlu diperiksa sebelum distribusi.
- Beberapa ikon dan detail properti masih dapat dipoles. Buka [review.html](review.html) secara lokal untuk melihat galeri perbandingan. [Skrip QA](tests/pass6-review.mjs) menyimpan hasilnya di folder review.

[Lisensi MIT](LICENSE)
