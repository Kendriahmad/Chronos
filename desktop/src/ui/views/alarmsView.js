import { getRingtoneLabel } from "../../audio/audioEngine.js";
import { G_DAYS_SHORT } from "../../core/constants.js";
import { esc } from "../../core/date.js";
import { alarmDaysLabel } from "../../timer/alarmEngine.js";

function renderRingtoneOptions(state, selected) {
  const opts = [
    { v: "preset", label: `Default (${getRingtoneLabel(state.ringPreset, state.ringtones)})` },
    { v: "chime", label: "Chime" },
    { v: "bell", label: "Bell" },
    { v: "digital", label: "Digital" },
    ...(state.ringtones || []).map((r) => ({ v: `rt:${r.id}`, label: r.name }))
  ];
  return opts
    .map((o) => `<option value="${esc(o.v)}" ${selected === o.v ? "selected" : ""}>${esc(o.label)}</option>`)
    .join("");
}

export function renderAlarmsView(state, ui) {
  const alarms = [...state.alarms].sort((a, b) => (a.time < b.time ? -1 : 1));
  const armedCount = alarms.filter((a) => a.enabled).length;

  return `
    <div class="tab-enter w-full flex flex-col gap-5">
      <div class="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line-red)] pb-4">
        <div>
          <span class="arc-label">ALARM MODULES · ${armedCount}/${alarms.length} ARMED</span>
          <h2 class="text-3xl font-bold tracking-wider uppercase mt-0.5" style="font-family: var(--font-display);">ALARMS</h2>
        </div>
        <button type="button" data-action="alarm-toggle-add" class="arc-btn-primary clip-slash">
          ${ui.alarmShowAdd ? "CLOSE" : "+ NEW ALARM"}
        </button>
      </div>

      ${ui.alarmShowAdd ? `
        <form data-form="add-alarm" class="card-persona-red clip-tr p-5 max-w-2xl flex flex-col gap-3">
          <div class="text-xs font-mono-num uppercase tracking-widest text-[var(--crimson-vivid)]">NEW ALARM MODULE</div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label for="al-time-inp" class="block text-[11px] font-mono-num uppercase text-[var(--ash)] mb-1">Time</label>
              <input id="al-time-inp" name="time" type="time" value="06:00" class="w-full bg-[var(--void)] border border-[var(--line)] px-3 py-2 text-sm font-mono-num font-bold text-[var(--bone)]" />
            </div>
            <div>
              <label for="al-lbl-inp" class="block text-[11px] font-mono-num uppercase text-[var(--ash)] mb-1">Label</label>
              <input id="al-lbl-inp" name="name" type="text" placeholder="e.g. Morning Focus" class="w-full bg-[var(--void)] border border-[var(--line)] px-3 py-2 text-xs text-[var(--bone)]" />
            </div>
            <div>
              <label for="al-ring-inp" class="block text-[11px] font-mono-num uppercase text-[var(--ash)] mb-1">Ringtone</label>
              <select id="al-ring-inp" name="ring" class="w-full bg-[var(--void)] border border-[var(--line)] px-2.5 py-2 text-xs text-[var(--bone)]">
                ${renderRingtoneOptions(state, "preset")}
              </select>
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div class="flex flex-wrap gap-1.5" role="group" aria-label="Repeat weekdays">
              ${G_DAYS_SHORT.map((d, i) => `
                <button type="button" data-action="alarm-draft-day" data-day="${i}" aria-pressed="${ui.alarmDraftDays.includes(i)}"
                        class="px-2.5 py-1 text-[11px] font-mono-num font-bold border transition ${ui.alarmDraftDays.includes(i) ? "bg-[var(--crimson)] border-[var(--crimson-vivid)] text-[var(--bone)]" : "border-[var(--line)] bg-[var(--void)] text-[var(--ash)]"}">
                  ${d.toUpperCase()}
                </button>
              `).join("")}
            </div>
            <button type="submit" class="arc-btn-primary clip-slash">+ ARM ALARM</button>
          </div>
          ${ui.alarmFormError ? `<div role="alert" class="text-xs font-mono-num text-[var(--crimson-vivid)]">${esc(ui.alarmFormError)}</div>` : ""}
        </form>
      ` : ""}

      ${alarms.length === 0 ? `
        <div class="card-persona p-8 text-center flex flex-col items-center gap-3">
          <div class="text-base font-bold uppercase tracking-wider">No Alarms Scheduled</div>
          <p class="text-xs text-[var(--ash)]">Alarms ring while Chronos is open or resident in the system tray.</p>
          <button type="button" data-action="alarm-toggle-add" class="arc-btn-primary clip-slash">+ CREATE FIRST ALARM</button>
        </div>
      ` : `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${alarms.map((a) => {
            const activeDays = a.daily !== false ? [0, 1, 2, 3, 4, 5, 6] : (a.days || []);
            return `
              <article class="${a.enabled ? "card-persona-red" : "card-persona opacity-60"} clip-tr p-5 flex flex-col justify-between gap-4 transition">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <div class="text-xs font-mono-num uppercase tracking-widest ${a.enabled ? "text-[var(--crimson-vivid)] font-bold" : "text-[var(--ash)]"}">
                      ${a.enabled ? "ARMED" : "STANDBY"}
                    </div>
                    <div class="text-4xl sm:text-5xl font-bold leading-none mt-1 font-mono-num">${esc(a.time)}</div>
                  </div>
                  <label class="arc-switch-wrap">
                    <span class="sr-only">Toggle ${esc(a.name)}</span>
                    <input type="checkbox" switch class="arc-switch" data-action="toggle-alarm" data-alarm-id="${esc(a.id)}" ${a.enabled ? "checked" : ""} />
                  </label>
                </div>

                <div class="space-y-2">
                  <div class="text-base font-bold text-[var(--bone)]">${esc(a.name)}</div>
                  <div class="text-xs font-mono-num text-[var(--ash)]">${esc(alarmDaysLabel(a))} · ${esc(getRingtoneLabel(a.ring, state.ringtones))}</div>
                  <div class="flex flex-wrap gap-1 pt-1">
                    ${G_DAYS_SHORT.map((d, i) => `
                      <button type="button" data-action="alarm-toggle-day" data-alarm-id="${esc(a.id)}" data-day="${i}"
                              class="px-2 py-0.5 text-[10px] font-mono-num font-bold border transition ${activeDays.includes(i) ? "border-[var(--crimson-vivid)] text-[var(--crimson-vivid)] bg-[var(--crimson-soft)]" : "border-[var(--line)] text-[var(--ash)]"}">
                        ${d.toUpperCase()}
                      </button>
                    `).join("")}
                  </div>
                </div>

                <div class="flex items-center justify-between pt-2 border-t border-[var(--line)]">
                  <button type="button" data-action="alarm-preview" data-ring="${esc(a.ring || "preset")}" class="arc-btn !py-1 !px-3 text-xs">PREVIEW TONE</button>
                  <button type="button" data-action="alarm-delete" data-alarm-id="${esc(a.id)}" class="arc-btn !py-1 !px-3 text-xs hover:border-[var(--crimson-vivid)]">DELETE</button>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      `}
    </div>
  `;
}
