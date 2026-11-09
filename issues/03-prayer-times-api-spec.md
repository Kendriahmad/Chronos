# 03 — Spesifikasi API & Desain UI Jadwal Sholat (Online-only)

Type: research
Status: closed
Blocked by: none

## Resolution

- **API Penyedia**: Aladhan API (`api.aladhan.com`), metode hisab Kemenag RI (Method 11).
- **Deteksi Lokasi**: Otomatis berdasarkan Geolocation IP publik saat pertama kali terhubung, dengan opsi ganti kota secara manual pada menu *Settings*.
- **Perilaku Koneksi**: Fitur bersifat *online-only*. Jika tidak ada internet / offline, widget jadwal sholat tidak dimunculkan (tersembunyi secara anggun), sesuai instruksi Boss.
- **Caching**: Data jadwal sholat per hari disimpan di cache lokal (localStorage) agar tidak boros request saat aplikasi diminimalkan/dibuka kembali dalam hari yang sama.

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
