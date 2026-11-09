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

- [01 — Sinkronisasi Basis Kode ke Workspace Antigravity](issues/01-workspace-codebase-sync.md): Codebase v2.2.0 dipindahkan ke `c:\AG Projects\Chronos`, npm dependencies terpasang, build Vite sukses, git commit `187b279`.
- [03 — Spesifikasi API Jadwal Sholat](issues/03-prayer-times-api-spec.md): Aladhan API (Method 11 Kemenag), deteksi lokasi otomatis IP publik + override manual di Settings, online-only (tersembunyi anggun saat offline).
- [04 — Model Task & Productivity Management](issues/04-task-productivity-model.md): Sub-tugas (checklist anak), level prioritas (High, Med, Low), pengerjaan bertahap per bagian (*incremental*).
- [Keputusan Boss — Prototype First]: Membangun prototype interaktif visual terlebih dahulu di [07 — Prototype Desain UI Baru Chronos v3.0](issues/07-interactive-design-prototype.md) untuk direview dan disepakati sebelum implementasi kode produksi.

## Frontier (Siap Dikerjakan Sekarang)

- [07 — Prototype Desain UI Baru Chronos v3.0 (Interactive Sandbox)](issues/07-interactive-design-prototype.md): Membuat mockup HTML/CSS/JS interaktif yang memvisualisasikan layout baru, sidebar collapsible, kartu jadwal sholat online, to-do bertingkat, dan opsi tema visual baru.

## Not yet specified

- **Spesifikasi Tema Baru**: Palet warna, tipografi, nuansa estetika, dan dark/light contrast (menunggu arahan spesifik dari Boss).
- **Format Notifikasi Adzan**: Apakah cukup alert ringtone suara adzan + kartu overlay di tray, atau butuh pengaturan per-waktu sholat (Subuh, Dzuhur, Ashar, Maghrib, Isya).
- **Statistik & Rekap Produktivitas**: Visualisasi ringkasan fokus harian/mingguan di dashboard.
- **Sistem Peluncuran / Rilis v3.0**: Paket installer NSIS v3.0.0 dan penanganan updater.

## Out of scope

- Sinkronisasi cloud berbayar / akun online (data tetap tersimpan lokal di mesin user).
- Rewrite total ke framework berat seperti Electron atau Next.js (tetap Tauri v2 + Vite ringan).
