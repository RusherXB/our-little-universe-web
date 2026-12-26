# Slot karakter eksternal

Gunakan **Settings → World & hero → Choose File** untuk memilih satu file GLB lokal. Pilihan berlaku selama sesi. **Restore Sarah** atau muat ulang halaman untuk memulihkan karakter bawaan. Slot ini tidak mengunggah file dan tidak memerlukan perubahan kode atau penggantian aset bawaan. Gunakan aset yang lisensinya mengizinkan pemakaian dalam game.

## Kontrak GLB

- Gunakan glTF 2.0 biner dengan rig humanoid. Sertakan semua buffer dan tekstur di dalam berkas. Hindari kompresi yang memerlukan dekoder tambahan.
- Gunakan meter, skala positif 1, sumbu Y ke atas, wajah ke +Z, dan pusat di antara telapak kaki pada y = 0. Target tinggi 1,69 m. Loader menyesuaikan tinggi bounding box ke 1,69 m dan memindahkan bagian terbawah ke lantai. Hindari aksesori di luar batas tubuh saat ekspor. Game memutar model 180° pada sumbu Y agar menghadap −Z.
- Loader memerlukan `Hips`, `Hand_L` dan `Hand_R` atau nama humanoid ekuivalen. Agar transfer gerak bekerja, sertakan `Spine`, `Chest`, `Head`, serta `UpperArm`, `LowerArm`, `Hand`, `Thigh`, `Calf`, `Foot` dengan sufiks `_L` dan `_R`. Gunakan orientasi tulang dan pose istirahat yang kompatibel. Nama humanoid seperti `leftHand` juga dikenali.
- Socket opsional `StaffSocket` di tangan kanan dan `LanternSocket` di kiri. Bila tidak tersedia, loader membuat titik pasang pada tulang tangan. Model yang membawa perlengkapan sendiri dapat memakai grup `Gear_weapon` dan `Gear_secondary` agar tidak diduplikasi.

## Animasi

Paket minimum yang disarankan untuk berjalan, bertarung, dan berinteraksi menggunakan nama persis berikut. Ekspor klip di tempat tanpa perpindahan root.

| Fungsi | Klip |
| --- | --- |
| Diam dan gerak | Idle_Calm, Idle_CombatReady, Walk, Run, Sprint |
| Udara dan air | Jump_Start, Jump_Air, Fall, Land_Soft, Glide, Swim_Idle, Swim_Move |
| Aksi | Dodge_Dash, Hit_React, Interact, Chop_Tree |
| Keahlian | Cast_VoltArc, Cast_StaticSurge, Cast_MendingPulse, Cast_TempestPillar, Cast_StormAegis, Cast_Ultimate |

Untuk cakupan 28 klip, tambahkan Sit, Bench, Boat, Open_Palm, Closed_Fist, Victory_LevelUp. Loader memilih klip bawaan GLB yang namanya cocok. Untuk klip yang hilang loader mencoba menyalin rotasi tulang dari Sarah. Kecocokan sumbu, posisi jari dan kontak kaki bergantung pada rig sumber. Model statis tanpa skeleton tidak didukung.

Implementasi ada di `src/engine/heroLoader.js`. Sarah bawaan tetap di `public/models/hero/sarah/sarah.glb`. Slot hanya menukar visual dan animasi dalam sesi. Potret HUD dan keahlian tetap milik Sarah.
