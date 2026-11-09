# 03 — Spesifikasi API & Desain UI Jadwal Sholat (Online-only)

Type: research
Status: open
Blocked by: none

## Question

Menentukan penyedia API jadwal sholat, kontrak data, deteksi konektivitas internet, dan penyajian visual pada Dashboard:

1. **Pemilihan API**:
   - Kandidat 1: **Aladhan API** (`api.aladhan.com/v1/timingsByCity` atau `timings`), standar internasional, mendukung metode hisab Kemenag RI (Method 11) dan Muslim World League, serta akurasi tinggi.
   - Kandidat 2: **Kemenag RI / myQuran API** (spesifik jadwal Kemenag Indonesia per kota).
2. **Kebutuhan Deteksi Lokasi**:
   - Apakah otomatis via Geolocation IP publik (dengan fallback pilihan kota manual di Settings)?
3. **Perilaku Koneksi Internet**:
   - Sesuai keputusan: fitur ini online-only dan tidak akan muncul jika offline.
   - Bagaimana penanganannya di UI? (Widget tersembunyi sepenuhnya / kartu ramah yang mengabarkan mode offline).
4. **Caching & Efisiensi Panggilan API**:
   - Jadwal harian dapat disimpan di cache lokal per hari agar tidak melakukan request berulang saat aplikasi dibuka-tutup.
