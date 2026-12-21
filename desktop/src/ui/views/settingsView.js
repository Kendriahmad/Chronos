import { APP_VERSION, DEFAULT_NOTIF_COLORS, DEFAULT_PRAYER_ALERTS } from "../../core/constants.js";
import { esc } from "../../core/date.js";
import { getNotifBadgeSVG, NOTIF_CATEGORIES, NOTIF_SWATCHES } from "../notifBadges.js";

const SETTINGS_TABS = [
  { id: "display", label: "Display" },
  { id: "island", label: "Dynamic Island" },
  { id: "notifications", label: "Notifications" },
  { id: "islamic", label: "Islamic & Audio" },
  { id: "system", label: "System" }
];

const PRAYER_NAMES = [
  { key: "Fajr", label: "Subuh" },
  { key: "Dhuhr", label: "Dzuhur" },
  { key: "Asr", label: "Ashar" },
  { key: "Maghrib", label: "Maghrib" },
  { key: "Isha", label: "Isya" }
];

export function renderSettingsView(state, ui) {
  const tab = SETTINGS_TABS.some((t) => t.id === ui.settingsTab) ? ui.settingsTab : "display";
  const ringOpts = [
    { v: "chime", label: "Chime" },
    { v: "bell", label: "Bell" },
    { v: "digital", label: "Digital" },
    ...(state.ringtones || []).map((r) => ({ v: `rt:${r.id}`, label: r.name }))
  ];

  const notifColors = { ...DEFAULT_NOTIF_COLORS, ...(state.notifColors || {}) };
  const prayerAlerts = { ...DEFAULT_PRAYER_ALERTS, ...(state.prayerAlerts || {}) };
  const dwellSec = ((Number(state.notifDwellMs) || 1500) / 1000).toFixed(1);

  let panelHtml = "";

  if (tab === "display") {
    panelHtml = `
      <section class="flex flex-col gap-2.5">
        <h3 class="text-xs font-mono-num font-bold uppercase tracking-[0.22em] text-[var(--crimson-vivid)]">DISPLAY &amp; LAYOUT</h3>

        <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Dashboard Layout</div>
            <div class="text-xs text-[var(--ash)]">Choose between Arcana (Asymmetric) or Eclipse (Centered)</div>
          </div>
          <div class="flex gap-1.5">
            <button type="button" data-action="set-layout" data-layout="arcana" class="arc-btn ${state.layout === "arcana" ? "active" : ""}">ARCANA</button>
            <button type="button" data-action="set-layout" data-layout="eclipse" class="arc-btn ${state.layout === "eclipse" ? "active" : ""}">ECLIPSE</button>
          </div>
        </div>

        <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Clock Face</div>
            <div class="text-xs text-[var(--ash)]">Analog Eclipse Dial or Digital Display</div>
          </div>
          <button type="button" data-action="toggle-clock-mode" class="arc-btn active">${state.clockMode.toUpperCase()}</button>
        </div>
      </section>
    `;
  } else if (tab === "island") {
    panelHtml = `
      <section class="flex flex-col gap-2.5">
        <h3 class="text-xs font-mono-num font-bold uppercase tracking-[0.22em] text-[var(--crimson-vivid)]">DYNAMIC ISLAND</h3>

        <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Dock Position</div>
            <div class="text-xs text-[var(--ash)]">Active when minimized or closed while a timer is running</div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-action="set-island-pos" data-pos="top-center" class="arc-btn ${state.islandPosition === "top-center" ? "active" : ""}">TOP CENTER</button>
            <button type="button" data-action="set-island-pos" data-pos="bottom-right" class="arc-btn ${state.islandPosition === "bottom-right" ? "active" : ""}">BOTTOM RIGHT</button>
            <button type="button" data-action="set-island-pos" data-pos="draggable" class="arc-btn ${state.islandPosition === "draggable" ? "active" : ""}">DRAGGABLE</button>
          </div>
        </div>

        <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Visual Style</div>
            <div class="text-xs text-[var(--ash)]">Top-bezel Obsidian Notch or dual-wing Split Telemetry</div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-action="set-island-style" data-style="notch" class="arc-btn ${(state.islandStyle || "notch") === "notch" ? "active" : ""}">V3 · OBSIDIAN NOTCH</button>
            <button type="button" data-action="set-island-style" data-style="split" class="arc-btn ${state.islandStyle === "split" ? "active" : ""}">V4 · SPLIT TELEMETRY</button>
          </div>
        </div>

        <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Expand Trigger</div>
            <div class="text-xs text-[var(--ash)]">How the capsule switches between compact and expanded controls</div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-action="set-island-expand" data-expand="hover" class="arc-btn ${(state.islandExpand || "hover") === "hover" ? "active" : ""}">HOVER</button>
            <button type="button" data-action="set-island-expand" data-expand="click" class="arc-btn ${state.islandExpand === "click" ? "active" : ""}">CLICK</button>
          </div>
        </div>
      </section>
    `;
  } else if (tab === "notifications") {
    const shells = [
      { id: "n1", label: "N1 · CHAMFER" },
      { id: "n2", label: "N2 · SPLIT" },
      { id: "n3", label: "N3 · RIBBON" },
      { id: "n4", label: "N4 · TICKET" }
    ];
    panelHtml = `
      <section class="flex flex-col gap-2.5">
        <h3 class="text-xs font-mono-num font-bold uppercase tracking-[0.22em] text-[var(--crimson-vivid)]">NOTIFICATION CHOREOGRAPHY &amp; ROUTING</h3>

        <div class="card-persona-red p-4 flex items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Quiet Mode (Do Not Disturb)</div>
            <div class="text-xs text-[var(--ash)]">Suppresses visual notification popups while keeping schedules intact</div>
          </div>
          <label class="arc-switch-wrap">
            <span class="sr-only">Toggle Quiet Mode</span>
            <input type="checkbox" switch class="arc-switch" data-action="toggle-notif-dnd" ${state.notifDnd ? "checked" : ""} />
          </label>
        </div>

        <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Card Shell Design</div>
            <div class="text-xs text-[var(--ash)]">Smart Split: Overlay in tray, Toast when focused · Sequential FIFO queue</div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${shells.map((s) => `
              <button type="button" data-action="set-notif-shell" data-shell="${s.id}" class="arc-btn ${(state.notifShell || "n1") === s.id ? "active" : ""}">${s.label}</button>
            `).join("")}
          </div>
        </div>

        <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Desktop Overlay Corner</div>
            <div class="text-xs text-[var(--ash)]">Anchor position for the 3-stage R1 &rarr; E1 overlay window</div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-action="set-notif-pos" data-pos="bottom-right" class="arc-btn ${(state.notifPosition || "bottom-right") === "bottom-right" ? "active" : ""}">BOTTOM RIGHT</button>
            <button type="button" data-action="set-notif-pos" data-pos="top-right" class="arc-btn ${state.notifPosition === "top-right" ? "active" : ""}">TOP RIGHT</button>
            <button type="button" data-action="set-notif-pos" data-pos="top-center" class="arc-btn ${state.notifPosition === "top-center" ? "active" : ""}">TOP CENTER</button>
          </div>
        </div>

        <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Stage 1 Logo Dwell Duration (R1 Raised Emblem)</div>
            <div class="text-xs text-[var(--ash)]">Floating badge pop-in + idle + SFX before E1 Horizontal Unfold</div>
          </div>
          <div class="flex items-center gap-3 w-full sm:w-56">
            <input type="range" min="600" max="2500" step="100" value="${state.notifDwellMs || 1500}" data-action="set-notif-dwell"
                   aria-label="Logo dwell duration" class="flex-1" style="accent-color: var(--crimson-vivid);" />
            <span id="set-dwell-num" class="text-xs font-mono-num font-bold w-10 text-right">${dwellSec}s</span>
          </div>
        </div>

        <div class="card-persona p-4 flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2">
            <div>
              <div class="font-bold text-sm">Category Color Codes &amp; Locked Badge Kit</div>
              <div class="text-xs text-[var(--ash)]">AL-1 · TM-1 · TK-2 · PR-2 · DT-1 — customize each category accent live</div>
            </div>
            <button type="button" data-action="test-alert" class="arc-btn">TEST ALERT</button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            ${Object.values(NOTIF_CATEGORIES).map((cat) => {
              const curColor = notifColors[cat.key] || cat.defaultColor;
              return `
                <div class="border border-[var(--line)] bg-[var(--void)] p-3 flex flex-col gap-2">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5">
                      <div class="w-10 h-10 shrink-0 flex items-center justify-center border" style="border-color:${curColor}66;background:${curColor}14;">
                        ${getNotifBadgeSVG(cat.key, curColor, 28)}
                      </div>
                      <div>
                        <div class="text-xs font-bold">${cat.label}</div>
                        <div class="text-[10px] font-mono-num" style="color:${curColor}">${cat.code} · ${cat.persistent ? "PERSISTENT" : `${cat.durationMs / 1000}S`}</div>
                      </div>
                    </div>
                    <button type="button" data-action="test-notif-cat" data-cat="${cat.key}" class="arc-btn !py-1 !px-2 text-[10px]">TEST</button>
                  </div>
                  <div class="flex items-center gap-1.5 pt-1 border-t border-[var(--line)]">
                    <span class="text-[10px] font-mono-num text-[var(--ash)] mr-1">COLOR</span>
                    ${NOTIF_SWATCHES[cat.key].map((hex) => `
                      <button type="button" data-action="set-notif-color" data-cat="${cat.key}" data-color="${hex}"
                              aria-label="Set ${cat.label} color ${hex}"
                              class="w-4 h-4 border ${curColor === hex ? "border-white scale-110" : "border-white/25"}"
                              style="background:${hex};"></button>
                    `).join("")}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </section>
    `;
  } else if (tab === "islamic") {
    panelHtml = `
      <section class="flex flex-col gap-2.5">
        <h3 class="text-xs font-mono-num font-bold uppercase tracking-[0.22em] text-[var(--crimson-vivid)]">ISLAMIC &amp; PRAYER TIMES</h3>

        <div class="card-persona-red p-4 flex items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Islamic Mode (Opt-In)</div>
            <div class="text-xs text-[var(--ash)]">Enables KHGT Hijri dates, Lunar Astrolabe, Ayyamul Bidh, and online prayer times</div>
          </div>
          <label class="arc-switch-wrap">
            <span class="sr-only">Enable Islamic Mode</span>
            <input type="checkbox" switch class="arc-switch" data-action="toggle-islamic" ${state.islamicMode ? "checked" : ""} />
          </label>
        </div>

        <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-4 ${!state.islamicMode ? "opacity-50" : ""}">
          <div>
            <div class="font-bold text-sm">Hijri Date Adjustment</div>
            <div class="text-xs text-[var(--ash)]">Shift KHGT date by -1 / 0 / +1 day</div>
          </div>
          <div class="flex gap-1.5">
            ${[-1, 0, 1].map((v) => `
              <button type="button" ${!state.islamicMode ? "disabled" : ""} data-action="set-hijri-offset" data-offset="${v}" class="arc-btn ${state.offset === v ? "active" : ""}">
                ${v === 0 ? "0" : v > 0 ? "+1D" : "-1D"}
              </button>
            `).join("")}
          </div>
        </div>

        <div class="card-persona p-4 flex flex-col gap-3 ${!state.islamicMode ? "opacity-50" : ""}">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="font-bold text-sm">Prayer Location (Aladhan Method 11 Kemenag)</div>
              <div class="text-xs text-[var(--ash)]">Online-only: hidden automatically when offline · Status: ${ui.online ? "ONLINE" : "OFFLINE"}</div>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" ${!state.islamicMode ? "disabled" : ""} data-action="prayer-mode" data-mode="auto" class="arc-btn ${state.prayerLocation.mode === "auto" ? "active" : ""}">AUTO IP</button>
              <button type="button" ${!state.islamicMode ? "disabled" : ""} data-action="prayer-mode" data-mode="manual" class="arc-btn ${state.prayerLocation.mode === "manual" ? "active" : ""}">MANUAL</button>
              <button type="button" ${!state.islamicMode || !ui.online ? "disabled" : ""} data-action="prayer-refresh" class="arc-btn">SYNC</button>
            </div>
          </div>
          ${state.prayerLocation.mode === "manual" ? `
            <form data-form="prayer-city" class="flex gap-2">
              <input name="city" type="text" value="${esc(state.prayerLocation.city)}" placeholder="City (e.g. Jakarta)" class="flex-1 bg-[var(--void)] border border-[var(--line)] px-3 py-1.5 text-xs text-[var(--bone)]" />
              <input name="country" type="text" value="${esc(state.prayerLocation.country)}" placeholder="Country" class="w-36 bg-[var(--void)] border border-[var(--line)] px-3 py-1.5 text-xs text-[var(--bone)]" />
              <button type="submit" class="arc-btn-primary !px-3">SAVE</button>
            </form>
          ` : `
            <div class="text-xs font-mono-num text-[var(--ash)]">Active city: ${esc(state.prayerLocation.city || "Detecting...")}, ${esc(state.prayerLocation.country || "Indonesia")}</div>
          `}
          <div class="pt-2.5 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs text-[var(--ash)]">Adzan Notification Filter</span>
            <div class="flex flex-wrap gap-1.5">
              ${PRAYER_NAMES.map((p) => {
                const on = prayerAlerts[p.key] !== false;
                return `<button type="button" ${!state.islamicMode ? "disabled" : ""} data-action="toggle-prayer-alert" data-prayer="${p.key}" class="arc-btn !py-1 !px-2.5 ${on ? "active" : ""}">${p.label.toUpperCase()}</button>`;
              }).join("")}
            </div>
          </div>
        </div>
      </section>

      <section class="flex flex-col gap-2.5 mt-2">
        <h3 class="text-xs font-mono-num font-bold uppercase tracking-[0.22em] text-[var(--crimson-vivid)]">AUDIO &amp; RINGTONES</h3>

        <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Default Ringtone</div>
            <div class="text-xs text-[var(--ash)]">Used for tasks, important dates, alarms, and timers</div>
          </div>
          <div class="flex items-center gap-2">
            <select data-action="set-default-ring" aria-label="Default ringtone"
                    class="bg-[var(--void)] border border-[var(--line)] px-3 py-1.5 text-xs text-[var(--bone)]">
              ${ringOpts.map((o) => `<option value="${esc(o.v)}" ${state.ringPreset === o.v ? "selected" : ""}>${esc(o.label)}</option>`).join("")}
            </select>
            <button type="button" data-action="preview-default-ring" class="arc-btn">PREVIEW</button>
            <button type="button" data-action="stop-sound" class="arc-btn">■ STOP</button>
          </div>
        </div>

        <div class="card-persona p-4 flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="font-bold text-sm">Custom Ringtones (IndexedDB · up to 10 MB)</div>
              <div class="text-xs text-[var(--ash)]">Compatible with legacy Chronos v2.2.0 ringtone vault</div>
            </div>
            <label class="arc-btn">
              <span>+ UPLOAD AUDIO</span>
              <input type="file" accept="audio/*" data-action="upload-ringtone" class="hidden" />
            </label>
          </div>
          ${(state.ringtones || []).length ? `
            <div class="flex flex-col gap-1.5 border-t border-[var(--line)] pt-2">
              ${state.ringtones.map((r) => `
                <div class="flex items-center justify-between gap-2 text-xs font-mono-num">
                  <span class="truncate text-[var(--bone)]">${esc(r.name)} <span class="text-[var(--ash)]">(${Math.round((r.size || 0) / 1024)} KB)</span></span>
                  <div class="flex items-center gap-1.5">
                    <button type="button" data-action="alarm-preview" data-ring="rt:${esc(r.id)}" class="arc-btn !py-0.5 !px-2 text-[11px]">▶</button>
                    <button type="button" data-action="delete-ringtone" data-rt-id="${esc(r.id)}" class="arc-btn !py-0.5 !px-2 text-[11px]">✕</button>
                  </div>
                </div>
              `).join("")}
            </div>
          ` : ""}
        </div>

        <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Master Alert Volume</div>
            <div class="text-xs text-[var(--ash)]">Controls alarm chimes and countdown warning ticks</div>
          </div>
          <div class="flex items-center gap-3 w-full sm:w-56">
            <input type="range" min="0" max="100" step="5" value="${state.volume}" data-action="set-volume"
                   aria-label="Master volume" class="flex-1" style="accent-color: var(--crimson-vivid);" />
            <span id="set-vol-num" class="text-xs font-mono-num font-bold w-10 text-right">${state.volume}%</span>
          </div>
        </div>

        <div class="card-persona p-4 flex items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Last-30s Mechanical Watch Tick</div>
            <div class="text-xs text-[var(--ash)]">Subtle escapement tick during final 30 seconds of countdowns</div>
          </div>
          <label class="arc-switch-wrap">
            <span class="sr-only">Toggle 30s tick</span>
            <input type="checkbox" switch class="arc-switch" data-action="toggle-tick30" ${state.tick30 ? "checked" : ""} />
          </label>
        </div>
      </section>
    `;
  } else {
    panelHtml = `
      <section class="flex flex-col gap-2.5">
        <h3 class="text-xs font-mono-num font-bold uppercase tracking-[0.22em] text-[var(--crimson-vivid)]">DATA &amp; SYSTEM</h3>

        <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="font-bold text-sm">Local Backup (chronos.v1 / v3)</div>
            <div class="text-xs text-[var(--ash)]">Private offline storage per device; export or import JSON anytime</div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-action="backup-export" class="arc-btn">EXPORT JSON</button>
            <label class="arc-btn">
              <span>IMPORT JSON</span>
              <input type="file" accept="application/json,.json" data-action="backup-import" class="hidden" />
            </label>
          </div>
        </div>

        ${ui.inTauri ? `
          <div class="card-persona p-4 flex items-center justify-between gap-4">
            <div>
              <div class="font-bold text-sm">Start Minimized with Windows</div>
              <div class="text-xs text-[var(--ash)]">Keeps tray alarms &amp; timers resident after reboot</div>
            </div>
            <label class="arc-switch-wrap">
              <span class="sr-only">Start with Windows</span>
              <input type="checkbox" switch class="arc-switch" data-action="toggle-autostart" ${ui.autostartEnabled ? "checked" : ""} />
            </label>
          </div>

          <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div class="font-bold text-sm">Desktop Updates</div>
              <div class="text-xs text-[var(--ash)]">${esc(ui.updateStatus || `Current version v${APP_VERSION}`)}</div>
            </div>
            <button type="button" data-action="check-update" class="arc-btn" ${ui.updateBusy ? "disabled" : ""}>CHECK UPDATES</button>
          </div>
        ` : ""}

        <div class="card-persona-red p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Boot &amp; Transitions · Dark Hour</div>
            <div class="text-xs text-[var(--ash)]">11.96s Dark Hour intro with Glass Shatter exit; Guillotine Blind (9 slats) in-app</div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" data-action="demo-shatter" class="arc-btn">SHATTER</button>
            <button type="button" data-action="demo-blind" class="arc-btn">BLIND</button>
            <button type="button" data-action="replay-boot" class="arc-btn-primary clip-slash">REPLAY</button>
          </div>
        </div>
      </section>
    `;
  }

  return `
    <div class="tab-enter max-w-4xl mx-auto w-full flex flex-col gap-5 pb-8">
      <div class="border-b border-[var(--line-red)] pb-4 flex items-end justify-between gap-4">
        <div>
          <span class="arc-label">CHRONOS V${APP_VERSION} // PREFERENCES</span>
          <h2 class="text-3xl font-bold tracking-wider uppercase mt-0.5" style="font-family: var(--font-display);">SETTINGS</h2>
        </div>
        <span class="text-xs font-mono-num text-[var(--ash)]">${ui.inTauri ? "DESKTOP SHELL · TAURI V2" : "WEB RUNTIME"}</span>
      </div>

      <!-- Category Tabs -->
      <div role="tablist" aria-label="Settings Categories" class="flex flex-wrap gap-1.5 border-b border-[var(--line)] pb-3">
        ${SETTINGS_TABS.map((t) => `
          <button type="button" role="tab" aria-selected="${tab === t.id}" data-action="set-settings-tab" data-tab="${t.id}"
                  class="arc-btn ${tab === t.id ? "active" : ""}">
            ${t.label.toUpperCase()}
          </button>
        `).join("")}
      </div>

      <div role="tabpanel" class="flex flex-col gap-4">
        ${panelHtml}
      </div>
    </div>
  `;
}
