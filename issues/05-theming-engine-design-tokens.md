# 05 — Sistem Desain & Theming Engine (Design Tokens)

Type: prototype
Status: open
Blocked by: 02

## Question

Membangun arsitektur theming berbasis CSS Variables (Design Tokens) yang siap menerima tema baru dari Boss tanpa merusak styling komponen:

1. **Struktur Token**:
   - Memisahkan definisi token: warna latar (`--bg-primary`, `--bg-surface`, `--bg-card`), teks (`--fg-primary`, `--fg-muted`), aksen utama (`--accent`, `--accent-hover`), garis tepi (`--border-subtle`), status (`--danger`, `--success`, `--warning`).
2. **Fleksibilitas Pergantian Tema**:
   - Memungkinkan tema baru (yang akan didefinisikan secara spesifik oleh Boss) diterapkan cukup dengan mengubah sekumpulan CSS tokens di root file tema (`src/styles/theme-*.css`).
3. **Dukungan Dark & Light Mode**:
   - Menyediakan kontras yang nyaman baik di pencahayaan redup maupun terang.
