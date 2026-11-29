import { G_DAYS_SHORT, G_MON } from "../../core/constants.js";
import { dnOfDate, esc, pad } from "../../core/date.js";
import { QUOTES } from "../../data/quotes.js";
import { hijriText } from "../../hijri/khgt.js";
import { getNextPrayer, isPrayerVisible, PRAYER_NAMES } from "../../prayer/prayerService.js";
import { findTaskById, getSubtaskStats } from "../../tasks/taskService.js";
import { fmtSecs, totalSecs } from "../../timer/timerEngine.js";

function renderLivingEclipseClock(size = 232) {
  const now = new Date();
  const sec = now.getSeconds();
  const min = now.getMinutes() + sec / 60;
  const hr = (now.getHours() % 12) + min / 60;

  let ticks = "";
  for (let i = 0; i < 60; i++) {
    const isMajor = i % 5 === 0;
    ticks += `<line x1="120" y1="${isMajor ? 18 : 23}" x2="120" y2="29" stroke="${isMajor ? "var(--bone)" : "var(--ash)"}" stroke-width="${isMajor ? 2.2 : 1}" opacity="${isMajor ? 0.92 : 0.35}" transform="rotate(${i * 6} 120 120)" />`;
  }

  return `
    <div class="relative inline-flex items-center justify-center">
      <svg width="${size + 36}" height="${size + 36}" viewBox="0 0 260 260" class="absolute pointer-events-none orbit-cw opacity-60" aria-hidden="true">
        <circle cx="130" cy="130" r="122" fill="none" stroke="var(--crimson-deep)" stroke-width="1" stroke-dasharray="3 9" />
        <circle cx="130" cy="130" r="115" fill="none" stroke="var(--line-red)" stroke-width="1.2" stroke-dasharray="36 20 8 20" />
      </svg>
      <svg width="${size}" height="${size}" viewBox="0 0 240 240" class="relative z-10" role="img" aria-label="Analog Eclipse Clock">
        <g stroke="var(--crimson-vivid)" stroke-width="1.4" class="eclipse-pulse">
          <line x1="120" y1="2" x2="120" y2="11" />
          <line x1="162" y1="10" x2="158" y2="18" />
          <line x1="78" y1="10" x2="82" y2="18" />
        </g>
        <circle cx="120" cy="120" r="106" fill="var(--void)" stroke="var(--crimson)" stroke-width="1.8" />
        <circle cx="120" cy="120" r="98" fill="none" stroke="var(--line)" stroke-width="1" />
        <circle cx="120" cy="120" r="50" fill="none" stroke="var(--crimson-deep)" stroke-width="1" stroke-dasharray="4 5" />
        <g opacity="0.9">
          <circle cx="120" cy="158" r="11" fill="var(--crimson)" />
          <circle cx="125" cy="156" r="10" fill="var(--void)" />
        </g>
        ${ticks}
        <text x="120" y="47" text-anchor="middle" fill="var(--bone)" font-family="Georgia, serif" font-size="14" letter-spacing="2">XII</text>
        <text x="195" y="124" text-anchor="middle" fill="var(--ash)" font-family="Georgia, serif" font-size="12">III</text>
        <text x="120" y="201" text-anchor="middle" fill="var(--ash)" font-family="Georgia, serif" font-size="12">VI</text>
        <text x="45" y="124" text-anchor="middle" fill="var(--ash)" font-family="Georgia, serif" font-size="12">IX</text>
        <line id="clock-hand-h" x1="120" y1="128" x2="120" y2="66" stroke="var(--bone)" stroke-width="3.6" stroke-linecap="square" transform="rotate(${hr * 30} 120 120)" />
        <line id="clock-hand-m" x1="120" y1="132" x2="120" y2="42" stroke="var(--bone)" stroke-width="2" stroke-linecap="square" transform="rotate(${min * 6} 120 120)" />
        <line id="clock-hand-s" x1="120" y1="138" x2="120" y2="30" stroke="var(--crimson-vivid)" stroke-width="1.6" transform="rotate(${sec * 6} 120 120)" />
        <circle cx="120" cy="120" r="5" fill="var(--crimson-vivid)" />
        <circle cx="120" cy="120" r="2" fill="var(--void)" />
      </svg>
    </div>
  `;
}

function renderDigitalClock() {
  const now = new Date();
  const hh = pad(now.getHours());
  const mm = pad(now.getMinutes());
  const ss = pad(now.getSeconds());
  return `
    <div class="relative py-6 px-4 flex flex-col items-center">
      <div class="flex items-baseline gap-2.5 select-none">
        <span class="text-7xl xl:text-8xl font-extrabold tracking-tight leading-none font-mono-num" style="color: var(--bone);" data-live-hm>${hh}:${mm}</span>
        <span class="text-3xl font-extrabold font-mono-num" style="color: var(--crimson-vivid);" data-live-s>${ss}</span>
      </div>
      <div class="mt-3 flex items-center gap-3">
        <span class="h-[2px] w-10" style="background: var(--crimson);"></span>
        <svg width="18" height="18" viewBox="0 0 36 36" aria-hidden="true">
          <rect x="6" y="4" width="24" height="2.6" fill="#f0e8dc" />
          <rect x="6" y="29.4" width="24" height="2.6" fill="#f0e8dc" />
          <polygon points="8,8 28,8 18,17.5" fill="var(--crimson-vivid)" />
          <polygon points="18,19.5 28,28 8,28" fill="#f0e8dc" />
          <line x1="4" y1="26" x2="32" y2="10" stroke="var(--crimson-vivid)" stroke-width="2.6" />
        </svg>
        <span class="h-[2px] w-10" style="background: var(--crimson);"></span>
      </div>
    </div>
  `;
}

function renderDateBadge(state, centered = false) {
  const now = new Date();
  const dd = pad(now.getDate());
  const sub = `${G_DAYS_SHORT[now.getDay()].toUpperCase()} · ${G_MON[now.getMonth()].toUpperCase()} ${now.getFullYear()}`;
  const hijri = state.islamicMode ? hijriText(dnOfDate(now), state.offset).toUpperCase() : "";
  return `
    <div class="flex flex-col ${centered ? "items-center" : "items-start"} gap-2">
      <div class="inline-flex items-baseline gap-3 px-4 py-1.5 -skew-x-12 shadow-[5px_5px_0px_var(--crimson)]" style="background: var(--bone); color: var(--void);">
        <span class="skew-x-12 text-3xl font-bold leading-none" style="font-family: var(--font-display);">${dd}</span>
        <span class="skew-x-12 text-xs font-bold tracking-[0.18em] uppercase font-mono-num">${sub}</span>
      </div>
      ${hijri ? `<div class="text-xs tracking-[0.2em] uppercase font-semibold font-mono-num" style="color: var(--crimson-vivid);">${esc(hijri)}</div>` : ""}
    </div>
  `;
}

function renderPrayerOneLiner(state, ui) {
  if (!isPrayerVisible(state, ui.online)) return "";
  const timings = ui.prayerData?.timings;
  if (!timings) {
    return `<div class="w-full pt-3 border-t border-[var(--line)] text-xs font-mono-num text-[var(--ash)]">Syncing prayer schedule (Aladhan Method 11)...</div>`;
  }
  const next = getNextPrayer(timings, new Date());
  return `
    <div class="w-full pt-3 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
      ${PRAYER_NAMES.map((name) => {
        const isNext = next && next.name === name;
        return `
          <div class="flex items-center gap-1.5 px-2 py-0.5 ${isNext ? "bg-[var(--crimson)] text-[var(--bone)] font-bold clip-slash px-3.5" : "text-[var(--ash)]"}">
            <span>${name.toUpperCase()}</span>
            <span class="${isNext ? "text-[var(--bone)]" : "opacity-80"}">${esc(timings[name])}</span>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderTimerMiniWidget(state, ui) {
  const preset =
    state.timerGroups.find((g) => g.id === state.pinnedTimerId) ||
    state.timerGroups[0] ||
    null;

  if (!preset) {
    return `
      <div class="card-persona-red p-5 clip-tr flex items-center justify-between gap-4">
        <div>
          <div class="arc-label">TIMER</div>
          <p class="text-xs text-[var(--ash)] mt-1">No timer presets yet. Create one in Timer Studio.</p>
        </div>
        <button type="button" data-action="switch-tab" data-tab="timer" class="arc-btn-primary clip-slash">+ NEW</button>
      </div>
    `;
  }

  const rt = ui.getTimerRuntime(preset);
  const step = preset.steps[rt.step] || preset.steps[0];
  const pct01 = step.secs > 0 ? Math.max(0, Math.min(1, (step.secs - rt.remaining) / step.secs)) : 0;
  const radius = 36;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ * (1 - pct01);
  const bound = state.boundTaskId ? findTaskById(state.categories, state.boundTaskId) : null;

  return `
    <div class="card-persona-red p-5 clip-tr flex flex-col gap-3.5 overflow-hidden">
      <div class="absolute right-0 bottom-0 w-24 h-24 halftone-red opacity-20 pointer-events-none" aria-hidden="true"></div>
      <div class="flex items-center justify-between gap-2 relative z-10">
        <button type="button" data-action="switch-tab" data-tab="timer" class="arc-label hover:text-[var(--crimson-vivid)] transition text-left truncate">
          TIMER · ${esc(preset.name)}
        </button>
        <span class="text-xs font-mono-num font-bold shrink-0" style="color: var(--crimson-vivid);">
          ${preset.type === "sequence" ? `STEP ${rt.step + 1}/${preset.steps.length}` : `${Math.max(1, Math.round(totalSecs(preset) / 60))}M`}
        </span>
      </div>

      <div class="flex items-center justify-between gap-3 relative z-10">
        <div class="flex items-center gap-3.5 min-w-0">
          <div class="relative w-[84px] h-[84px] shrink-0 flex items-center justify-center">
            <svg width="84" height="84" viewBox="0 0 84 84" class="-rotate-90" aria-hidden="true">
              <circle cx="42" cy="42" r="${radius}" fill="var(--void)" stroke="var(--line)" stroke-width="3" />
              <circle id="dash-timer-arc" data-timer-id="${esc(preset.id)}" data-circ="${circ.toFixed(1)}" cx="42" cy="42" r="${radius}" fill="none" stroke="var(--crimson-vivid)" stroke-width="3.5"
                      stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}"
                      stroke-linecap="square" style="transition: stroke-dashoffset 0.35s ease;" />
            </svg>
            <svg width="24" height="28" viewBox="0 0 26 32" class="absolute" aria-hidden="true">
              <line x1="4" y1="3" x2="22" y2="3" stroke="var(--bone)" stroke-width="2" />
              <line x1="4" y1="29" x2="22" y2="29" stroke="var(--bone)" stroke-width="2" />
              <path d="M6 4 L20 4 L14 16 L20 28 L6 28 L12 16 Z" fill="none" stroke="var(--ash)" stroke-width="1.4" />
              <polygon id="dash-sand-top" points="8,7 18,7 13,15" fill="var(--crimson-vivid)" opacity="${(1 - pct01 * 0.7).toFixed(2)}" />
              <polygon id="dash-sand-bot" points="13,20 18,27 8,27" fill="var(--crimson)" opacity="${(0.35 + pct01 * 0.65).toFixed(2)}" />
              ${rt.running ? `<line x1="13" y1="15" x2="13" y2="25" stroke="var(--crimson-vivid)" stroke-width="1.4" class="sand-trickle" />` : ""}
            </svg>
          </div>
          <div class="min-w-0">
            <div id="dash-timer-digits" data-timer-id="${esc(preset.id)}" class="text-4xl font-mono-num font-extrabold tracking-wider leading-none" style="color: var(--bone);">
              ${fmtSecs(rt.remaining)}
            </div>
            <div class="text-xs font-bold uppercase tracking-wider mt-1 truncate text-[var(--bone)]">${esc(step.name)}</div>
            <div class="text-xs text-[var(--ash)] truncate mt-0.5">
              ${bound ? `▸ ${esc(bound.task.title)}` : (rt.running ? "RUNNING" : "READY")}
            </div>
          </div>
        </div>

        <div class="flex flex-col gap-1.5 shrink-0">
          <button type="button" data-action="timer-toggle" data-timer-id="${esc(preset.id)}" class="arc-btn-primary !py-1.5 !px-3.5 clip-slash">
            ${rt.running ? "PAUSE" : "START"}
          </button>
          <div class="flex gap-1">
            <button type="button" data-action="timer-reset" data-timer-id="${esc(preset.id)}" class="arc-btn !py-1 !px-2 flex-1" title="Restart Timer" aria-label="Restart timer">↻</button>
            <button type="button" data-action="open-island" class="arc-btn !py-1 !px-2 flex-1" title="Minimize to Dynamic Island" aria-label="Minimize to Dynamic Island">▾</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderTasksMiniWidget(state, ui) {
  const flatTasks = [];
  for (const dk of state.categories) {
    for (const t of dk.tasks) flatTasks.push({ ...t, deckName: dk.name, deckId: dk.id });
  }
  const done = flatTasks.filter((t) => t.done).length;
  const sorted = [...flatTasks].sort((a, b) => Number(a.done) - Number(b.done));

  return `
    <div class="card-persona p-5 flex flex-col gap-3">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <span class="arc-label">TASKS</span>
          <span class="text-xs font-bold font-mono-num" style="color: var(--crimson-vivid);">${done}/${flatTasks.length}</span>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" data-action="switch-tab" data-tab="tasks" class="text-xs text-[var(--ash)] hover:text-[var(--crimson-vivid)] tracking-widest uppercase">DECKS ▸</button>
          <button type="button" data-action="toggle-quick-add" class="arc-btn !py-0.5 !px-2.5" aria-label="Add quick task">
            ${ui.showQuickAdd ? "✕" : "+"}
          </button>
        </div>
      </div>

      ${ui.showQuickAdd ? `
        <form data-form="quick-task" class="flex gap-2">
          <input id="quick-task-input" name="title" type="text" placeholder="New task..." class="flex-1 bg-[var(--void)] border border-[var(--crimson)] px-3 py-1.5 text-xs text-[var(--bone)] placeholder:text-[var(--ash)]" />
          <button type="submit" class="arc-btn-primary !py-1 !px-3">ADD</button>
        </form>
      ` : ""}

      ${sorted.length === 0 ? `
        <div class="text-xs font-mono-num text-[var(--ash)] py-2">No tasks yet. Press + above or open Tasks decks.</div>
      ` : `
        <div class="flex flex-col gap-1.5">
          ${sorted.slice(0, 4).map((t) => {
            const st = getSubtaskStats(t);
            return `
              <button type="button" data-action="toggle-task" data-task-id="${esc(t.id)}" class="w-full text-left flex items-center justify-between gap-3 py-2 px-3 border transition ${t.done ? "border-transparent bg-[var(--void)]/50 opacity-45" : "border-[var(--line)] bg-[var(--surface-2)] hover:border-[var(--crimson)]"}">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="w-3.5 h-3.5 shrink-0 border ${t.done ? "bg-[var(--crimson)] border-[var(--crimson)]" : st.indeterminate ? "border-[var(--crimson-vivid)] text-[var(--crimson-vivid)]" : "border-[var(--ash)]"} flex items-center justify-center text-xs leading-none">
                    ${t.done ? "✓" : st.indeterminate ? "–" : ""}
                  </span>
                  <span class="truncate text-xs ${t.done ? "line-through text-[var(--ash)]" : "text-[var(--bone)] font-medium"}">${esc(t.title)}</span>
                </span>
                <span class="flex items-center gap-2 shrink-0">
                  ${st.total ? `<span class="text-[11px] font-mono-num text-[var(--ash)]">${st.done}/${st.total}</span>` : ""}
                  <span class="hidden sm:inline text-[11px] font-mono-num text-[var(--ash)] uppercase">${esc(t.deckName.slice(0, 8))}</span>
                  ${t.priority === "HIGH" && !t.done ? `<span class="w-1.5 h-1.5 shrink-0 rotate-45" style="background: var(--crimson-vivid);"></span>` : ""}
                </span>
              </button>
            `;
          }).join("")}
        </div>
      `}
    </div>
  `;
}

function renderAlarmsMiniWidget(state) {
  return `
    <div class="card-persona p-5 flex flex-col gap-3">
      <div class="flex items-center justify-between">
        <span class="arc-label">ALARMS</span>
        <button type="button" data-action="switch-tab" data-tab="alarms" class="text-xs text-[var(--ash)] hover:text-[var(--crimson-vivid)] tracking-widest uppercase">ALL ▸</button>
      </div>
      ${state.alarms.length === 0 ? `
        <div class="text-xs font-mono-num text-[var(--ash)] py-1">No alarms configured. Open Alarms to add one.</div>
      ` : `
        <div class="grid grid-cols-3 gap-2">
          ${state.alarms.slice(0, 6).map((a) => `
            <button type="button" data-action="toggle-alarm" data-alarm-id="${esc(a.id)}" class="p-2.5 border text-left transition ${a.enabled ? "border-[var(--line-red)] bg-[var(--surface-2)]" : "border-[var(--line)] bg-[var(--void)] opacity-45"}">
              <div class="flex items-center justify-between">
                <span class="text-base font-black font-mono-num">${esc(a.time)}</span>
                <span class="w-2 h-2 rotate-45" style="background: ${a.enabled ? "var(--crimson-vivid)" : "var(--ash)"};"></span>
              </div>
              <div class="text-xs text-[var(--ash)] truncate mt-0.5">${esc(a.name)}</div>
            </button>
          `).join("")}
        </div>
      `}
    </div>
  `;
}

export function renderNowView(state, ui) {
  const quote = QUOTES[ui.quoteIdx % QUOTES.length];

  if (state.layout === "eclipse") {
    return `
      <div class="tab-enter flex flex-col justify-between gap-6 flex-1">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center my-auto">
          <div class="lg:col-span-4 flex flex-col gap-5">
            ${renderTasksMiniWidget(state, ui)}
            <button type="button" data-action="next-quote" class="card-persona p-4 text-left hover:border-[var(--crimson)] transition">
              <div class="text-xs italic text-[var(--bone)]">"${esc(quote.t)}"</div>
              <div class="text-xs mt-1.5 tracking-widest uppercase font-mono-num" style="color: var(--crimson-vivid);">✦ ${esc(quote.a)}</div>
            </button>
          </div>

          <div class="lg:col-span-4 flex flex-col items-center text-center gap-6 py-4 relative">
            ${renderDateBadge(state, true)}
            ${state.clockMode === "analog" ? renderLivingEclipseClock(236) : renderDigitalClock()}
            <button type="button" data-action="toggle-clock-mode" class="arc-btn !py-1 !px-3">${state.clockMode === "analog" ? "DIGITAL" : "ANALOG"}</button>
          </div>

          <div class="lg:col-span-4 flex flex-col gap-5">
            ${renderTimerMiniWidget(state, ui)}
            ${renderAlarmsMiniWidget(state)}
          </div>
        </div>

        ${isPrayerVisible(state, ui.online) ? `<div class="max-w-2xl mx-auto w-full">${renderPrayerOneLiner(state, ui)}</div>` : ""}
      </div>
    `;
  }

  return `
    <div class="tab-enter grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch flex-1">
      <section class="lg:col-span-6 card-persona-red clip-br-tl p-6 md:p-8 flex flex-col justify-between relative">
        <div class="absolute left-0 bottom-0 w-40 h-40 halftone-red opacity-20 pointer-events-none" aria-hidden="true"></div>

        <div class="flex items-start justify-between gap-3 relative z-10">
          ${renderDateBadge(state, false)}
          <button type="button" data-action="toggle-clock-mode" class="arc-btn !py-1 !px-3">
            ${state.clockMode === "analog" ? "DIGITAL" : "ANALOG"}
          </button>
        </div>

        <div class="my-8 flex items-center justify-center relative z-10">
          ${state.clockMode === "analog" ? renderLivingEclipseClock(232) : renderDigitalClock()}
        </div>

        <div class="flex flex-col gap-3 relative z-10">
          ${renderPrayerOneLiner(state, ui)}
          <button type="button" data-action="next-quote" class="text-left text-xs italic text-[var(--ash)] hover:text-[var(--bone)] transition">
            "${esc(quote.t)}" <span class="not-italic ml-1 font-mono-num" style="color: var(--crimson-vivid);">· ${esc(quote.a)}</span>
          </button>
        </div>
      </section>

      <section class="lg:col-span-6 flex flex-col justify-between gap-5">
        ${renderTimerMiniWidget(state, ui)}
        ${renderTasksMiniWidget(state, ui)}
        ${renderAlarmsMiniWidget(state)}
      </section>
    </div>
  `;
}
