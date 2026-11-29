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
- [07 — Prototype Perbandingan Desain (3 Arah Visual)](issues/07-interactive-design-prototype.md):
  - **Prototype 1 (`prototype-v3.html`)**: Tema Cyber-Brutalist Terminal (Tactical Split 3 kolom, Amber Gold / CRT Phosphor / Matrix Green).
  - **Prototype 2 (`prototype-v3-y2k.html`)**: Tema Y2K + Retro Interactive Desktop OS (Window chrome, taskbar START, shortcut desktop, palet Y2K Cream & Cobalt / Win98 Teal / Blueprint Ink).
  - **Prototype 3 (`prototype-v3-arcana.html`) [DIKUNCI — DESAIN RESMI v3.0]**: Tema **Nocturne Arcana (Crimson Obsidian)** — sudah melalui revisi detail bertahap per bagian:
    1. **Boot-Up Screen [LOCKED]**: `Dark Hour` (11.96s full-bleed kinetic canvas, `CORVUS` branding, 3D Bayer-dithered Hourglass, intense Crimson Shift strike @ 4.25s, dynamic `CHRONOS` card, exact embedded MP3 SFX, zero buttons/process labels).
    2. **Transitions [LOCKED]**: Persona 5 **Clean Glass Shatter** (`0.80s` + exact embedded shatter MP3) khusus **Boot -> Dashboard**; **`02 · Guillotine Blind`** (`0.48s`, 9 louvered slats + mechanical flutter SFX) untuk semua transisi in-app (tab & layout).
    3. **Identity, Typography & Header [LOCKED]**: Logo **`L02 · Razor Hourglass`**, Font Pack **`F04 · Mecha Chamfer`** (`Chakra Petch` + `JetBrains Mono`, embedded offline WOFF2), Top Navigation Bar **`N04 · Persona Stepped HUD`** (`// CORVUS III`, tanpa layout switcher di header).
    4. **Timer Studio & Minimized Dynamic Island [LOCKED]**: Layout **`01 · Monolith Split`** (Hero Razor Hourglass besar, Focus Task binder, Chained Sequence timeline interaktif, `+ NEW PRESET` modal Single/Sequence, ringtone, `30s warn tick`, kontrol ringkas `START/PAUSE` + `↻ RESTART`), polished Dashboard Mini Widget, dan **Minimized Dynamic Island** (`Compact <-> Expanded`, kontrol simpel `START/PAUSE` + `↻ RESTART` + `OPEN ↗`, serta 3 opsi posisi: `Top Center` / `Bottom Right` / `Draggable`).
    5. **Tasks Studio [LOCKED]**: Layout **`T06 · Draggable & Customizable Category Decks`** (Rak kategori kiri collapsible `SHELF: ON/OFF`, switcher `1/2/3 COL`, pointer-capture drag-reorder deck & drag task lintas deck dengan tombol fallback keyboard, lebar per-deck `1×/2×`, aksen crimson `◆`, rename/collapse/delete deck, subtask interaktif + checkbox `:indeterminate`, jadwal `due/dueTime/alert` kompatibel `chronos.v1`, dan binding langsung ke Timer Studio).
    6. **Calendar & Islamic Mode [LOCKED]**: Layout **`C06 · Eclipse Lunar Astrolabe`** (Dial fase bulan astronomis mulus tanpa bintik dengan aura emas lembut khusus **Ayyamul Bidh 13–15 Hijriah** `#f2c94c`, hanya menandai Ayyamul Bidh di grid, **Important Dates dengan custom color swatches + native hex picker**, jadwal sholat **Prayer Ladder** online-only Aladhan Method 11 Kemenag yang hilang anggun saat offline/netral, plus kontrol `HIJRI ADJ -1D/0/+1D`).
    7. **Alarms, Quotes & Settings [LOCKED]**:
       - **Alarms**: **`A02 · Clock Grid`** (grid 2 kolom modul jam besar `HH:MM`, switch ON/OFF native, toggle hari `SUN–SAT` inline, `PREVIEW TONE` Web Audio, `DELETE`, dan drawer `+ NEW ALARM`).
       - **Quotes**: **Zero-Button Minimalist Cultist × Brutalist Sanctum** (auto-ganti adaptif >= 5 detik sesuai panjang kutipan `3.2s + 68ms/char`, nol tombol, backdrop astrolabe ritual + oktagram + watermark angka Romawi tipis + diagonal crimson slash + hairline cadence bar; klik panggung untuk jeda/lanjut).
       - **Settings**: **`S03 · Editorial Ledger`** (1 kolom klasik 4 grup: `01 · Shell & Display`, `02 · Islamic & Prayer`, `03 · Audio & Alerts`, `04 · Data & System`, termasuk switch native, volume slider + preview tone, Hijri `-1D/0/+1D`, Auto IP / Manual City, toggle `NET: ONLINE/OFFLINE`, Backup JSON, dan demo transisi/boot).
    8. **Dashboard Utama (`Now`) [LOCKED]**: Menggunakan desain `Arcana` (Asymmetric Monolith) & `Eclipse` (Centered Altar) yang sudah ada di `prototype-v3-arcana.html` (tanpa revisi tambahan).
    9. **Stability & Visual Polish [VERIFIED]**: Zero 1Hz DOM jitter (`updateLiveTickDOM()`), bulletproof `ShatterFX` (first-rAF `startTime` anchor + watchdog), fix padding `.arc-btn-primary.clip-slash`, dan penghapusan `#dh-corner-stamp` (`CORVUS 00:00`) dari boot-up screen.
- **Keputusan Native Dynamic Island & Backend Tauri v2 [LOCKED]**:
  - **Trigger Dynamic Island Windows**: Muncul saat tombol **Minimize (`-`)** jendela diklik **ATAU** tombol **Island (`▾`)** di dalam aplikasi; tombol **Close (`X`)** tetap masuk system tray diam-diam agar timer/alarm tetap hidup di background.
  - **Arsitektur IPC**: Pertahankan 7 IPC existing (`notify_overlay`, `overlay_payload`, `focus_main`, `autostart_status`, `set_autostart`, `check_update`, `install_update`) + tambah entry `island.html` & 4 IPC ringan (`show_island`, `update_island`, `resize_island`, `island_action`) dengan izin `core:window:allow-start-dragging`.
  - **Catatan Config v3.0**: Naikkan versi `2.2.0` -> `3.0.0` dan cek update `updater.endpoints` di `desktop/src-tauri/tauri.conf.json` (`Zetron116/Chronos` -> `Kendriahmad/Chronos`) saat rilis.
- **GitHub Repository Rule**: Remote `origin` = `https://github.com/Kendriahmad/Chronos` (Public). Sengaja dibiarkan kosong sampai aplikasi produksi benar-benar berfungsi & terverifikasi di jendela nyata, setelah itu push setiap major update (tersimpan di `AGENTS.md`).

## Frontier (Siap Dikerjakan Sekarang)

- [02 — Arsitektur Modular Vite + Migrasi Data `chronos.v1` + Tauri v2](issues/02-modularization-architecture.md):
  Seluruh prototype UI v3.0 (`prototype-v3-arcana.html`) sudah **LOCKED 100%**.
  1. **[SELESAI — 25/25 Vitest PASS]** Fondasi modular `desktop/src/` (`core/constants.js`, `core/date.js`, `core/state.js` + migrasi aman `chronos.v1` & snapshot `chronos.v1.pre-v3-backup`, `hijri/khgt.js`, `hijri/lunar.js`, `prayer/prayerService.js`, `tasks/taskService.js`, `timer/timerEngine.js`, `timer/alarmEngine.js`, `audio/audioEngine.js`, `data/quotes.js`).
  2. **[SELESAI — 29 modul build offline OK]** Shell & UI Produksi Nocturne Arcana (`desktop/index.html`, `src/main.js`, `src/styles/theme.css` + Tailwind v4 build-time, aset lokal WOFF2 & MP3 SFX, Boot `Dark Hour`, `Glass Shatter`, `Guillotine Blind`, serta 7 tab terkunci + T06 drag-and-drop).
  3. **[SELESAI — cargo check & 3-entry Vite build OK]** Integrasi desktop Windows Tauri v2 (`overlay.html` Nocturne Arcana, native borderless always-on-top `island.html` Dynamic Island, 5 IPC Rust + trigger Minimize `-` / tombol `▾` -> Island & Close `X` -> tray, versi `3.0.0`, endpoint `Kendriahmad/Chronos`).
  4. **[BERIKUTNYA — FASE 4]** Verifikasi langsung di jendela aplikasi desktop Windows nyata (`tauri dev`), uji semua 7 tab + tray + overlay + Minimize-to-Island, lalu commit & `git push -u origin main`.

## Not yet specified

- **Spesifikasi Tema Baru**: Palet warna, tipografi, nuansa estetika, dan dark/light contrast (menunggu arahan spesifik dari Boss).
- **Format Notifikasi Adzan**: Apakah cukup alert ringtone suara adzan + kartu overlay di tray, atau butuh pengaturan per-waktu sholat (Subuh, Dzuhur, Ashar, Maghrib, Isya).
- **Statistik & Rekap Produktivitas**: Visualisasi ringkasan fokus harian/mingguan di dashboard.
- **Sistem Peluncuran / Rilis v3.0**: Paket installer NSIS v3.0.0 dan penanganan updater.

## Out of scope

- Sinkronisasi cloud berbayar / akun online (data tetap tersimpan lokal di mesin user).
- Rewrite total ke framework berat seperti Electron atau Next.js (tetap Tauri v2 + Vite ringan).
