# MAP — Chronos v3.0 (Perombakan UI & Fitur Produktivitas/Islami)

## Destination

Merilis **Chronos v3.0** sebagai aplikasi desktop Windows (Tauri v2) dan web mandiri:
1. **Arsitektur Modular** berbasis Vite (pemecahan kode monolitik `Chronos.html` menjadi modul-modul terstruktur yang mudah dipelihara dan diuji).
2. **Perombakan UI Modern** dengan tema baru (menunggu arahan spesifik Boss), sidebar fleksibel/collapsible, dan tata letak dashboard widget modular.
3. **Fitur Baru Jadwal Sholat** (online-only, otomatis muncul saat terhubung internet, anggun/tersembunyi saat offline).
4. **Perombakan Sistem Task & Productivity Management** (subtasks, prioritas, integrasi timer fokus/Pomodoro, dan habit tracking).
5. Tetap mempertahankan prinsip inti: **offline-first, zero-dependency runtime di luar installer, data privat lokal per perangkat, dan tray-resident dengan alert overlay**.

## Notes

- **Domain**: Aplikasi produktivitas keislaman & manajemen waktu.
- **Runtime**: Tauri v2 + Vite + Rust + WebView2 (desktop Windows) + build output single-file HTML offline.
- **Skill relevan**: `wayfinder`, `grilling`, `domain-modeling`, `single-file-web-apps`.
- **Aturan kerja**:
  - UI dalam Bahasa Inggris, komunikasi/chat Bahasa Indonesia.
  - Panggil user "Boss", respons ringkas dan langsung pada inti.
  - Jangan hilangkan data lama pengguna (`chronos.v1`), sediakan migrasi skema yang aman.
  - Verifikasi perubahan di jendela aplikasi nyata sebelum mengklaim tuntas.

## Decisions so far

- [Q1 — Destination Target v3.0]: Rilis utama versi 3.0 dengan bentuk aplikasi desktop Windows berbasis Tauri v2 dan versi web single-file.
- [Q2 — Modularisasi]: Kode monolitik dipecah ke modul-modul di bawah Vite untuk mempermudah perombakan UI dan penambahan fitur besar.
- [Q3 — Tema Baru]: Akan mengadopsi tema visual baru (spesifikasi tema akan diberikan Boss secara khusus).
- [Q4 — Fitur Inti v3.0]: Jadwal sholat online-only, perombakan task management, dan productivity management.
- [Q5 — Workspace]: Seluruh pelacakan dan pengerjaan dipusatkan di folder proyek Antigravity: `c:\AG Projects\Chronos`.

## Not yet specified

- **Spesifikasi Tema Baru**: Palet warna, tipografi, nuansa estetika, dan dark/light contrast (menunggu arahan spesifik dari Boss).
- **Format Notifikasi Adzan**: Apakah cukup alert ringtone suara adzan + kartu overlay di tray, atau butuh pengaturan per-waktu sholat (Subuh, Dzuhur, Ashar, Maghrib, Isya).
- **Statistik & Rekap Produktivitas**: Visualisasi ringkasan fokus harian/mingguan di dashboard.
- **Sistem Peluncuran / Rilis v3.0**: Paket installer NSIS v3.0.0 dan penanganan updater.

## Out of scope

- Sinkronisasi cloud berbayar / akun online (data tetap tersimpan lokal di mesin user).
- Rewrite total ke framework berat seperti Electron atau Next.js (tetap Tauri v2 + Vite ringan).
