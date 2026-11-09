# 04 — Desain Spesifikasi Task Management & Productivity Overhaul

Type: grilling
Status: open
Blocked by: none

## Question

Merancang arsitektur data dan interaksi pengguna baru untuk manajemen tugas dan produktivitas di Chronos v3.0:

1. **Struktur Tugas (Task Schema)**:
   - Dukungan sub-tugas (*checklist item* bertingkat di dalam satu tugas).
   - Tingkat prioritas (misal: P1 Tinggi / P2 Sedang / P3 Rendah dengan aksen visual).
   - Pengingat waktu spesifik dan perulangan tugas (*recurring tasks*: Harian, Mingguan, dll.).
2. **Productivity Management**:
   - Integrasi Timer Fokus / Pomodoro yang bisa ditautkan langsung ke tugas yang sedang dikerjakan.
   - Tracker kebiasaan harian (*Daily Habit / Routine Check*) yang terpisah dari daftar to-do biasa.
   - Ringkasan statistik produktivitas (jumlah tugas tuntas & total durasi fokus per minggu).
3. **Migrasi Data Lama**:
   - Bagaimana membaca format `chronos.v1` lama dari pengguna dan memperbaruinya (*upgrade schema*) ke format `chronos.v2` tanpa menghilangkan data kategori dan tugas yang sudah ada.
