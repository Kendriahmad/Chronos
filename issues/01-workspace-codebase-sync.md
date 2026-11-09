# 01 — Sinkronisasi Basis Kode ke Workspace Antigravity

Type: task
Status: open
Blocked by: none

## Question

Memindahkan dan menyinkronkan basis kode Chronos v2.2.0 dari `C:\Hermes Project\Big brain\Chronos` ke folder aktif Antigravity `c:\AG Projects\Chronos`.

Langkah kerja:
1. Salin seluruh file sumber proyek (termasuk `Chronos.html`, `desktop/`, aset ikon, skrip peluncur) dengan mengecualikan cache besar `target/` (~5.5 GB) dan `node_modules/`.
2. Inisialisasi git repository di `c:\AG Projects\Chronos` atau sambungkan remote jika relevan.
3. Jalankan `npm install` di `desktop/` untuk memastikan toolchain Vite siap dipakai.
4. Verifikasi bahwa build debug atau dev server dapat berjalan tanpa error.
