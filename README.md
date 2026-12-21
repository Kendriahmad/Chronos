# Chronos

An offline-first Windows desktop productivity and Islamic time-management application built with **Tauri v2**, **Vite**, and **Rust**.

Designed with the **Nocturne Arcana** dark obsidian and crimson aesthetic, Chronos runs privately on your device with zero accounts, zero telemetry, and zero cloud dependencies.

## Download & Install (Windows)

1. Download **`Chronos_3.2.0_x64-setup.exe`** from [GitHub Releases](https://github.com/Kendriahmad/Chronos/releases/latest).
2. Run the installer. No administrator privileges required (installs per-user with a Start Menu entry and uninstaller).
3. Because the build is unsigned, Windows SmartScreen may prompt once: click **More info**, then **Run anyway**.

## Key Features

- **Now Dashboard:** Dual layout options (**Arcana** asymmetric or **Eclipse** centered) with Analog Eclipse Dial or Digital clock, live focus timer widget, upcoming tasks, and next alarm readout.
- **Dynamic Island (Windows Always-on-Top):** Automatically activates when minimizing or closing Chronos while a timer is running. Supports **V3 Obsidian Notch** and **V4 Split Telemetry** styles, **Hover** or **Click** expand modes, `TOP` / `BR` / `DRAG` positioning, bound task quick-check, chained sequence step switching, and a final 30-second warning state.
- **3-Stage Notification System:** Grounded always-on-top notification cards with Smart Split routing (Desktop Overlay in background/tray, In-App Toast when focused), Sequential FIFO queue, 4 selectable card shells (**N1 Chamfer**, **N2 Split**, **N3 Ribbon**, **N4 Ticket**), 3 corner anchors, Quiet Mode (Do Not Disturb), custom per-category color codes, and audio-synced lifetime.
- **Alarms:** Unlimited daily or weekday alarms with persistent ringing, **1-minute auto-snooze** (5-minute cycle), and explicit **Stop Alarm** control.
- **Tasks Studio:** Draggable and customizable category decks (1/2/3 columns), collapsible category shelf, subtasks with indeterminate progress, priorities, due-time alerts, and direct binding to the focus timer.
- **Timer Studio:** Single countdowns and chained sequences (e.g., Pomodoro Focus -> Break), timestamp-accurate background catch-up, final 30-second mechanical escapement tick, and custom ringtones up to 10 MB stored locally in IndexedDB.
- **Calendar & Islamic Mode (Opt-In):** Gregorian and **Muhammadiyah KHGT Hijri** calendar (60 verified month starts covering 2026 to 2030), Eclipse Lunar Astrolabe, Ayyamul Bidh (13 to 15 Hijri) highlights, custom color-coded important dates, and online-only **Aladhan Method 11 (Kemenag)** prayer times with per-prayer Adzan notification filters (Subuh to Isya).
- **Quotes Sanctum:** Minimalist distraction-free quote stage with 50+ curated quotes and adaptive reading cadence.
- **Local Privacy & Backup:** All state stays locally on your device (`chronos.v1` compatible with automatic pre-upgrade backup) with one-click JSON export and import.

## Development

```bash
cd desktop
npm install
npm test          # Run Vitest unit test suite
npm run build     # Build production web bundle
npm run tauri dev # Launch native Tauri v2 desktop window
```

To build the Windows NSIS installer:

```bash
cd desktop
npx tauri build --bundles nsis
```
