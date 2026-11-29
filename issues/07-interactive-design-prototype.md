# 07 — Prototype Desain UI Baru Chronos v3.0 (Interactive Sandbox)

Type: prototype
Status: closed
Blocked by: none

## Progress & Decisions (Design Comparison — 3 Prototypes)

- **Artefak Prototype 1 (Cyber-Brutalist Terminal)**: `prototype-v3.html`
  - Layout terpilih sebelumnya: **Variant C — Tactical Split** (Bar F-Keys + 3 kolom padat) dengan palet **Amber Gold**, **CRT Phosphor Warm**, dan **Matrix Emerald**.
- **Artefak Prototype 2 (Y2K + Retro Interactive Desktop OS)**: `prototype-v3-y2k.html`
  - Gaya Y2K / Retro Desktop OS (window frames `[-][□][X]`, taskbar `[❖ START]`, shortcut desktop) dengan palet **Y2K Cream & Cobalt**, **Win98 Teal & Gray**, **Blueprint Ink Paper**, dan **Dark Brutalist**.
- **Artefak Prototype 3 (Nocturne Arcana — Minimalist Persona × Cultist Red & Black) [DIKUNCI SEBAGAI DESAIN RESMI v3.0]**: `prototype-v3-arcana.html`
  - **Status**: **LOCKED** oleh Boss (24 Nov 2026) sebagai desain utama yang digunakan; revisi detail lanjutan akan dilanjutkan di sesi baru.
  - **Palet Terkunci**: **Crimson Obsidian** (`#09080A` obsidian + `#C91832`/`#E6243D` scarlet + `#F0E8DC` warm bone ivory).
  - **2 Mode Layout Pilihan**: **Arcana** (Asymmetric Monolith) & **Eclipse** (Centered Sanctum), bisa diganti bebas di header maupun Settings.
  - **Unified Minimalist Top Bar**: Konsisten untuk kedua layout, menampilkan seluruh 7 fitur (`Now · Calendar · Tasks · Timer · Alarms · Quotes · Settings`) dengan efek hover/aktif *crimson slash* ala Persona.
  - **Timer & Aksen Visual**: Cincin/busur waktu (*circular arc*) + ikon jam pasir mini berdenyut di dalam kartu Timer; sudut potongan tajam (*clipped*), aksen halftone pojok, dan simbol fase gerhana/bulan yang hidup.
  - **Netral by Default + Opt-in Islamic Mode**: Tampilan standar bersih dan netral (tanpa label Muhammadiyah/Islamic). Fitur Hijriah, penanda puasa, dan jadwal sholat online hanya muncul ketika **Islamic Mode** diaktifkan di Settings.
- **Boot-up Intro (10 Detik — 3 Fase dengan Hold Ketat)**:
  - **0.0s – 6.5s**: Pasir mengalir mengikuti gravitasi layar sambil jam pasir dither 3D berputar mulus dan melambat berhenti tepat di 6.5s.
  - **6.5s – 8.0s**: Jam pasir membalik 180° secara 3D (`spinY` dikunci, hanya rotasi balik).
  - **8.0s – 10.0s**: Jam pasir **diam terkunci 100% di posisinya** selama 2.0 detik penuh tanpa berputar/bergetar sebelum transisi.
- **Animasi Transisi & SFX**:
  - **4-Stage CRT Collapse-to-Black**: Layar menyusut vertikal menjadi garis horizontal → garis menyusut ke tengah hingga hilang 100% → layar hitam pekat 380ms → menyala kembali ke Desktop UI.
  - **Procedural Web Audio SFX Engine**: Tick konsol & klik UI, servo flip jam pasir, lock chime di 8.0s, serta suara CRT power-off sweep dan startup chime.

## Question

Membuat prototype interaktif visual (HTML/CSS/JS standalone di folder `prototype/` atau artefak visual) sebelum menulis kode produksi dan integrasi fitur penuh.

Yang dimuat dalam prototype ini untuk direview oleh Boss:
1. **Layout & Shell Baru**:
   - Sidebar navigasi yang lebih modern, ramping, dan collapsible (bisa diciutkan jadi ikon-only).
   - Topbar ringkas untuk status tanggal & waktu, plus indikator koneksi online/offline.
2. **Dashboard V3**:
   - Grid kartu modular yang seimbang:
     - Kartu Jam & Kalender Hijriah (KHGT Muhammadiyah).
     - Kartu Jadwal Sholat baru (mockup interaktif dengan deteksi waktu sholat berikutnya, countdown, dan simulasi mode online/offline).
     - Kartu To-Do List dengan dukungan sub-tugas dan badge level prioritas (High, Med, Low).
     - Kartu Next Alarm & Quick Focus Timer.
3. **Theming Sandbox**:
   - Switcher tema sementara dengan beberapa alternatif palet warna baru (misal: Emerald Islamic Modern, Deep Obsidian Gold, Sapphire Midnight, dsb.) agar Boss bisa melihat langsung, memilih, dan memberikan arahan warna spesifik yang diinginkan.
4. **Interaktivitas Mockup**:
   - Bisa diklik dan dicoba langsung oleh Boss di browser sebelum kita kunci desainnya untuk masuk tahap implementasi kode.
