# 02 — Arsitektur Modularisasi Kode (Vite + Component Structure)

Type: task
Status: open
Blocked by: 01

## Question

Bagaimana cara memecah file monolitik `Chronos.html` (3.120+ baris) ke dalam struktur modul yang bersih dan modular di bawah bundler Vite (`desktop/src/`), sekaligus tetap mempertahankan kemampuan menghasilkan output rilis web single-file (`dist/Chronos-3.0.0.html`)?

Rencana struktur folder modul:
- `src/core/`: Konstanta (`MS`, `LS_KEY`), `state.js` (store sentral & persistensi localStorage), helper waktu & tanggal.
- `src/hijri/`: Tabel hisab KHGT Muhammadiyah 60 bulan, algoritma konversi penanggalan Hijriah-Masehi, dan event kalender.
- `src/audio/`: Ringtone manager, Web Audio API procedural escapement tick 30s, integrasi IndexedDB untuk audio kustom.
- `src/prayer/`: Layanan kalkulasi/API jadwal sholat (online-only) dan status konektivitas.
- `src/tasks/`: Model data to-do baru, manajemen kategori, subtasks, deadline, dan priority.
- `src/timer/`: Logika timer presisi (Web Worker + absolute timestamp), chained sequence, dan multi-alarm.
- `src/ui/`: Komponen tampilan (Dashboard, Calendar, Tasks, Timer, Alarms, Quotes, Settings), modal dialogs, dan overlay.
- `src/styles/`: Design tokens CSS (variabel warna, tipografi, spacing, dark/light theme).
