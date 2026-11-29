import { APP_VERSION } from "../../core/constants.js";
import { esc } from "../../core/date.js";

export function renderSettingsView(state, ui) {
  const ringOpts = [
    { v: "chime", label: "Chime" },
    { v: "bell", label: "Bell" },
    { v: "digital", label: "Digital" },
    ...(state.ringtones || []).map((r) => ({ v: `rt:${r.id}`, label: r.name }))
  ];

  return `
    <div class="tab-enter max-w-3xl mx-auto w-full flex flex-col gap-6 pb-8">
      <div class="border-b border-[var(--line-red)] pb-4 flex items-end justify-between gap-4">
        <div>
          <span class="arc-label">CHRONOS V${APP_VERSION} // PREFERENCES</span>
          <h2 class="text-3xl font-bold tracking-wider uppercase mt-0.5" style="font-family: var(--font-display);">SETTINGS</h2>
        </div>
        <span class="text-xs font-mono-num text-[var(--ash)]">${ui.inTauri ? "DESKTOP SHELL · TAURI V2" : "WEB RUNTIME"}</span>
      </div>

      <!-- 01 · SHELL & DISPLAY -->
      <section class="flex flex-col gap-2.5">
        <h3 class="text-xs font-mono-num font-bold uppercase tracking-[0.22em] text-[var(--crimson-vivid)]">01 · SHELL &amp; DISPLAY</h3>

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

        <div class="card-persona p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Minimized Dynamic Island</div>
            <div class="text-xs text-[var(--ash)]">Floating capsule dock position when Chronos is minimized</div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-action="set-island-pos" data-pos="top-center" class="arc-btn ${state.islandPosition === "top-center" ? "active" : ""}">TOP CENTER</button>
            <button type="button" data-action="set-island-pos" data-pos="bottom-right" class="arc-btn ${state.islandPosition === "bottom-right" ? "active" : ""}">BOTTOM RIGHT</button>
            <button type="button" data-action="set-island-pos" data-pos="draggable" class="arc-btn ${state.islandPosition === "draggable" ? "active" : ""}">DRAGGABLE</button>
          </div>
        </div>
      </section>

      <!-- 02 · ISLAMIC & PRAYER TIMES -->
      <section class="flex flex-col gap-2.5">
        <h3 class="text-xs font-mono-num font-bold uppercase tracking-[0.22em] text-[var(--crimson-vivid)]">02 · ISLAMIC &amp; PRAYER TIMES</h3>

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
        </div>
      </section>

      <!-- 03 · AUDIO & ALERTS -->
      <section class="flex flex-col gap-2.5">
        <h3 class="text-xs font-mono-num font-bold uppercase tracking-[0.22em] text-[var(--crimson-vivid)]">03 · AUDIO &amp; ALERTS</h3>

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

        <div class="card-persona p-4 flex items-center justify-between gap-4">
          <div>
            <div class="font-bold text-sm">Test Alert &amp; Desktop Overlay</div>
            <div class="text-xs text-[var(--ash)]">Fires ringtone, in-app toast, and Tauri always-on-top notification card</div>
          </div>
          <button type="button" data-action="test-alert" class="arc-btn">SEND TEST</button>
        </div>
      </section>

      <!-- 04 · DATA & SYSTEM -->
      <section class="flex flex-col gap-2.5">
        <h3 class="text-xs font-mono-num font-bold uppercase tracking-[0.22em] text-[var(--crimson-vivid)]">04 · DATA &amp; SYSTEM</h3>

        <div class="card-persona p-4 flex flex-col gap-2.5">
          <div class="flex flex-wrap items-center justify-between gap-3">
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
    </div>
  `;
}
