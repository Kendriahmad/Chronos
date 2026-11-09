# Chronos

A single-file Islamic calendar dashboard — offline, zero dependencies.

## Desktop app (Windows)

Chronos also ships as a **Windows desktop app**: its own window, a tray icon,
and reminders that keep working after you close the window.

1. Download **`Chronos_2.2.0_x64-setup.exe`** from [Releases](https://github.com/Zetron116/Chronos/releases/latest).
2. Run it. No admin rights — it installs for the current user and adds a Start-menu entry.
3. The build is **unsigned**, so SmartScreen may warn once: *More info → Run anyway*.

Closing the window keeps Chronos in the tray, so alarms and timers still ring.
Every alert also raises an always-on-top card in the bottom-right corner, even
while the window is hidden. **Settings → Start with Windows** launches it
quietly at sign-in.

The desktop build keeps its own local data — nothing is uploaded anywhere. To
bring history over from the browser version, use *Settings → Export backup*
there and *Import* in the app.

**Chronos.html** (one file, open in any browser):

- **Dashboard** — today (Gregorian + Hijri), live clock, tasks with check-off, personal date reminders
- **Calendar** — month grid, Gregorian primary with Hijri (Muhammadiyah KHGT) under every date, fasting/holiday markers, click any day to add your own important date (with per-date alarm + ringtone)
- **Timer** — build your own presets: *single* countdowns or *chained sequences* (step 2 starts automatically when step 1 ends). Click the duration number and **type it** (digits fill `HH:MM:SS` — no unit suffixes), or open the wheel picker with the ⏱ button and nudge each column with ▲/▼ arrows. Per-preset ringtone, start/pause/reset, progress bar, Windows notification on every finished step
- **Alarms** — as many as you want, each with its own time, ringtone and colour. Repeat **Daily** or pick **specific weekdays** (Mon–Fri, weekends, any combination). Rings repeatedly until you press Stop (auto-silences after 5 minutes); the next alarm is shown on the dashboard clock card
- **Motivational** — 50+ quotes from famous figures on perseverance, struggle, learning and the meaning of life. A random quote appears each time you open the tab; ⟳ picks another
- **Settings** — test alert, ringtone manager, volume, dark/light mode, Hijri adjustment and important-date alerts in one place
- **To-do** — user-created categories (deadline or checklist mode), add/remove/check tasks, optional per-task reminder time
- **Alerts** — Windows notifications + ringtone presets or *multiple* named custom ringtones (mp3/wav/ogg up to 10 MB each, kept in IndexedDB), once-per-day per item
- **Colour coding** — 8-swatch palette on categories, tasks, date reminders and timer presets; click any colour chip to re-label later
- **Dark/light mode** — gold accent in dark mode
- Persistence: browser localStorage (settings, tasks, dates, timers, running countdowns) + IndexedDB (ringtone audio), bound to the file path

## Changelog

- **v2.2.0** — desktop app (Windows installer):
  - **Installable app** — `Chronos_2.2.0_x64-setup.exe` installs per-user (no admin), with a Start-menu entry and uninstaller; Tauri v2 shell, ~2.4 MB installer.
  - **Tray-resident** — closing the window hides it to the tray instead of quitting, so alarms and timers keep running.
  - **Always-on-top alert card** — every alert (alarm, timer step, important date, task due) also appears as a card in the bottom-right corner, above other windows, even while Chronos is hidden in the tray. Clicking it brings Chronos back.
  - **Start with Windows** — new Settings toggle (on by default on a fresh install) that launches Chronos silently into the tray at sign-in.
  - **Desktop-only chrome** — the "bring your data over" banner no longer appears inside the desktop app, and the version block reports `desktop app`.
  - Timers stay absolute-timestamp based; measured firing delay in the tray is ~20 ms.
- **v2.1.1** — Alarms get their own tab (sidebar: Dashboard · Calendar · To-do · Timer · **Alarms** · Motivational · Settings) instead of sharing the Timer page; sidebar + Settings show the running version and a **↻ Reload app** button; the `?v=` cache-buster on both Windows shortcuts stops Edge from showing a cached build; Windows startup and the desktop shortcut stay on the offline `file://` app (the notification launcher is opt-in again).
- **v2.1.0** — alarms and a faster timer duration input:
  - **Alarms** — unlimited custom alarms with time, label, ringtone (default or any saved custom ringtone) and colour. Repeat **Daily** or choose **specific days**; enable/disable with one tap, preview the ringtone from the list, edit or delete. A ringing alarm shows a Stop bar, re-rings every 4.5 s and auto-silences after 5 minutes; an alarm missed by more than two hours (PC off) is reported as missed instead of ringing late. The dashboard clock card shows the next alarm.
  - **Type the timer duration** — the duration is now an editable field: click it and type digits (`130` → `01:30`, `13000` → `1:30:00`) or `1:30`-style; `↑`/`↓` nudge by a minute, Enter/blur commits. The wheel picker stays available via the ⏱ button or a double-click.
  - **Wheel arrows** — every picker column got ▲/▼ buttons that step the value (with wrap-around), so you can set a duration without dragging.
  - **Startup stays offline** — Windows startup and the desktop shortcut still open the `file://` build (the notification launcher is opt-in: run `Chronos-Server.bat` yourself if you want native notifications). Both shortcuts now carry a `?v=` cache-buster so Edge picks up a new build instead of a cached one.
  - **Version stamp** — the sidebar and Settings now show the running version (and, in Settings, which window you are in plus the file's save time), with a **↻ Reload app** button, so you can always tell whether you are looking at the new build.
- **v2.0.3** — background-accurate timers, reminder reliability, colours, ticking sound, sound control:
  - **Timer rewrite** — countdowns are computed from an absolute end timestamp (Web Worker + 1 s backup beat + exact-end timeout), so hiding the window, minimizing the app or sleeping the PC no longer loses time. Every wake signal (`visibilitychange`, `focus`, `pageshow`) re-syncs instantly; chained sequences carry elapsed time into following steps instead of restarting them. Running timers are **persisted**, so even a reload/restart resumes the real remaining time and reports what finished while the app was closed.
  - **Reminder fixes** — alerts that come due during the 5-second intro splash are queued and delivered immediately after it (they used to fire *behind* the splash, which looked like "reminders never work"); a date reminder can no longer be saved with an empty day (previously it silently became 1970-01-01); specific **times** for date and task reminders (`HH:MM`) fire as soon as the clock passes them, including on first open.
  - **Windows notifications** — new **Enable notifications** button with honest state reporting, and a rewritten launcher (`Chronos-Server.bat` + `run-chronos.ps1`) that serves the app from `http://localhost` with a built-in .NET HTTP server (**no Python required**) and opens Edge/Chrome app mode only after the port is listening.
  - **Colour coding** — 8 swatches (incl. "no colour") on categories, tasks, date reminders and timer presets, shown as dots, left borders and calendar markers; new colour chips cycle a label after creation.
  - **30-second tick** — procedural mechanical escapement tick (alternating 1900/1350 Hz bandpass bursts) during the last 30 seconds, with a global switch and a per-preset switch.
  - **Sound control** — every preview is single-instance (no overlapping ringtones) plus **Stop all sound** buttons in Settings, the ringtone manager and the timer editor, a per-timer silence button, and `Esc` to silence.
- **v2.0.2** — Timer duration picker fixed and extended: the scroll wheels now move and settle exactly (the CSS scroll-snap that fought the manual snapping is gone, and every value including `00` can centre), plus a **type-in field** for exact durations (`90s`, `10m`, `1h30m`, `1:30`, `1:30:00`, bare number = minutes) with clear error messages
- **v2.0.1** — Google-Timer-style duration picker; multiple named custom ringtones (upload, rename, delete, preview) with a 10 MB per-file limit stored in IndexedDB; new Settings tab (test alert, ringtone manager, volume, theme, Hijri adjust, important-date alerts); new Motivational tab with 53 sourced quotes and a refresh button
- **v2.0.0** — Timer tab (custom presets, single & chained-sequence timers, per-preset ringtone, step notifications); dashboard tasks card enlarged with check-off buttons and bullets; "Date reminders" now lists only dates you marked with an alarm
- **v1.0.0** — initial release: dual calendar (Muhammadiyah KHGT), to-do, alerts, themes

## Hijri source

Hijri dates follow the **Muhammadiyah KHGT calendar** — 60 verified month starts (Hijri 1447–1451, covering Gregorian 2026–2030), with a tabular fallback (marked "approx.") outside that range.

## Run

- **Quick:** double-click `Chronos.html` — everything works except native Windows notifications (a `file://` page is blocked from the Notification API).
- **With Windows notifications:** double-click `Chronos-Server.bat`. It starts a built-in local server (no Python needed), opens the app at `http://localhost:54321` in an Edge/Chrome app window, then press **Settings → Enable notifications → Allow** once. Keep that console window open while you use it.

The included `hourglass.ico` is used by the Windows shortcuts. Windows **startup** and the desktop `Chronos.lnk` open the offline `file://` build, with a `?v=` cache-buster. Native notifications are opt-in — start `Chronos-Server.bat` when you want them.
