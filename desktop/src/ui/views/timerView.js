import { getRingtoneLabel } from "../../audio/audioEngine.js";
import { esc } from "../../core/date.js";
import { findTaskById } from "../../tasks/taskService.js";
import { fmtSecs, totalSecs } from "../../timer/timerEngine.js";

function renderHeroHourglassSVG(pct01, running, size = 212) {
  const r = 92;
  const circ = 2 * Math.PI * r;
  const dashOff = circ * (1 - pct01);
  const topY = 58 + pct01 * 38;
  const topW = (1 - pct01) * 28;
  const botPeakY = 148 - pct01 * 34;

  return `
    <div class="relative inline-flex items-center justify-center shrink-0" style="width:${size}px;height:${size}px;">
      <svg width="${size}" height="${size}" viewBox="0 0 210 210" class="absolute inset-0 spin-slow opacity-45 pointer-events-none" aria-hidden="true">
        <circle cx="105" cy="105" r="101" fill="none" stroke="var(--crimson-deep)" stroke-width="1.2" stroke-dasharray="18 10 4 10" />
        <g fill="var(--crimson-vivid)">
          <polygon points="105,1 102,9 108,9" />
          <polygon points="105,209 102,201 108,201" />
          <polygon points="1,105 9,102 9,108" />
          <polygon points="209,105 201,102 201,108" />
        </g>
      </svg>

      <svg width="${size}" height="${size}" viewBox="0 0 210 210" class="-rotate-90 relative z-10" aria-hidden="true">
        <circle cx="105" cy="105" r="${r}" fill="var(--void)" stroke="var(--line)" stroke-width="4" />
        <circle id="studio-timer-arc" data-circ="${circ.toFixed(1)}" cx="105" cy="105" r="${r}" fill="none" stroke="var(--crimson-vivid)" stroke-width="5"
                stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dashOff.toFixed(1)}"
                stroke-linecap="square" style="transition: stroke-dashoffset 0.4s ease;" />
      </svg>

      <svg width="${size}" height="${size}" viewBox="0 0 210 210" class="absolute inset-0 z-20 pointer-events-none" aria-hidden="true">
        <rect x="66" y="48" width="78" height="5" fill="var(--bone)" />
        <rect x="66" y="157" width="78" height="5" fill="var(--bone)" />
        <line x1="72" y1="53" x2="72" y2="157" stroke="var(--ash)" stroke-opacity="0.45" stroke-width="1.5" />
        <line x1="138" y1="53" x2="138" y2="157" stroke="var(--ash)" stroke-opacity="0.45" stroke-width="1.5" />
        <path d="M74 55 L136 55 L108 104 L136 155 L74 155 L102 104 Z" fill="rgba(18,16,20,0.72)" stroke="var(--bone)" stroke-opacity="0.6" stroke-width="1.6" />
        <polygon id="studio-sand-top" points="${(105 - topW).toFixed(1)},${topY.toFixed(1)} ${(105 + topW).toFixed(1)},${topY.toFixed(1)} 105,101" fill="var(--crimson-vivid)" opacity="${pct01 < 0.99 ? 1 : 0}" />
        <polygon id="studio-sand-bot" points="105,${botPeakY.toFixed(1)} 132,152 78,152" fill="var(--crimson)" opacity="${pct01 > 0.01 ? 1 : 0}" />
        <line id="studio-sand-stream" x1="105" y1="102" x2="105" y2="${botPeakY.toFixed(1)}" stroke="var(--crimson-vivid)" stroke-width="2" class="sand-trickle" style="display:${running ? "inline" : "none"};" />
        <line x1="76" y1="126" x2="134" y2="86" stroke="var(--bone)" stroke-opacity="0.24" stroke-width="1.5" />
      </svg>
    </div>
  `;
}

export function renderTimerView(state, ui) {
  const presets = state.timerGroups;
  const activeId = ui.activeTimerId && presets.some((p) => p.id === ui.activeTimerId)
    ? ui.activeTimerId
    : (state.pinnedTimerId || presets[0]?.id || null);
  const preset = presets.find((p) => p.id === activeId) || null;
  const allTasks = state.categories.flatMap((c) => c.tasks);
  const bound = state.boundTaskId ? findTaskById(state.categories, state.boundTaskId) : null;

  if (!preset) {
    return `
      <div class="tab-enter flex-1 flex flex-col items-center justify-center gap-4 card-persona-red clip-br-tl p-10 text-center">
        <span class="arc-label">TIMER STUDIO · 01 MONOLITH SPLIT</span>
        <h2 class="text-3xl font-bold uppercase tracking-wider" style="font-family: var(--font-display);">No Timer Presets Yet</h2>
        <p class="text-xs text-[var(--ash)] max-w-md">Create a single focus timer or a chained Pomodoro sequence. Countdowns stay timestamp-accurate even when minimized to tray.</p>
        <button type="button" data-action="timer-open-modal" class="arc-btn-primary clip-slash">+ CREATE FIRST PRESET</button>
      </div>
    `;
  }

  const rt = ui.getTimerRuntime(preset);
  const step = preset.steps[rt.step] || preset.steps[0];
  const pct01 = step.secs > 0 ? Math.max(0, Math.min(1, (step.secs - rt.remaining) / step.secs)) : 0;
  const totalMin = `${Math.max(1, Math.round(totalSecs(preset) / 60))}M`;

  const focusBar = `
    <div class="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border border-[var(--line)] bg-[var(--void)]">
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="px-1.5 py-0.5 text-xs font-mono-num font-bold bg-[var(--crimson)] text-[var(--bone)]">TARGET</span>
        <select data-action="timer-bind-select" aria-label="Bind focus task"
                class="bg-transparent text-xs font-bold text-[var(--bone)] border-none focus:outline-none truncate max-w-[280px]">
          <option value="" style="background:#09080a;" ${!bound ? "selected" : ""}>No linked task (Free Focus)</option>
          ${allTasks.map((t) => `
            <option value="${esc(t.id)}" style="background:#09080a;" ${bound && bound.task.id === t.id ? "selected" : ""}>
              ${t.done ? "✓ " : ""}${esc(t.title)} [${esc(t.priority)}]
            </option>
          `).join("")}
        </select>
      </div>
      ${bound ? `
        <button type="button" data-action="toggle-task" data-task-id="${esc(bound.task.id)}" class="px-2 py-0.5 text-xs font-mono-num font-bold border ${bound.task.done ? "border-[var(--crimson-vivid)] bg-[var(--crimson)] text-[var(--bone)]" : "border-[var(--line)] text-[var(--ash)] hover:text-[var(--bone)]"}">
          ${bound.task.done ? "DONE ✓" : "MARK DONE"}
        </button>
      ` : ""}
    </div>
  `;

  const sequenceBar = preset.steps.length <= 1 ? `
    <div class="px-3.5 py-2 border border-[var(--line)] bg-[var(--void)] flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num text-[var(--ash)]">
      <span>SINGLE SESSION · ${totalMin} · ${esc(getRingtoneLabel(preset.ring, state.ringtones))}</span>
      <span>${preset.tick30 ? "30S WARN: ON" : "30S WARN: OFF"}</span>
    </div>
  ` : `
    <div class="flex flex-col gap-2">
      <div class="flex items-center justify-between text-xs font-mono-num text-[var(--ash)] uppercase tracking-widest">
        <span>CHAINED SEQUENCE · STEP ${rt.step + 1}/${preset.steps.length}</span>
        <span>${esc(getRingtoneLabel(preset.ring, state.ringtones))} · ${totalMin}</span>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        ${preset.steps.map((st, idx) => {
          const isCur = idx === rt.step && !rt.done;
          const isDone = idx < rt.step || rt.done;
          return `
            <button type="button" data-action="timer-jump-step" data-timer-id="${esc(preset.id)}" data-step="${idx}" class="p-2 border text-left transition ${isCur ? "border-[var(--crimson-vivid)] bg-[var(--crimson-soft)] clip-tr" : isDone ? "border-[var(--line)] bg-[var(--void)] opacity-55" : "border-[var(--line)] bg-[var(--void)] hover:border-[var(--crimson)]"}">
              <div class="flex items-center justify-between text-xs font-mono-num">
                <span style="color: ${isCur ? "var(--crimson-vivid)" : "var(--ash)"};">0${idx + 1}</span>
                <span class="font-bold text-[var(--bone)]">${fmtSecs(st.secs)}</span>
              </div>
              <div class="text-xs font-bold truncate mt-0.5 ${isDone ? "line-through text-[var(--ash)]" : "text-[var(--bone)]"}">${esc(st.name)}</div>
            </button>
          `;
        }).join("")}
      </div>
    </div>
  `;

  return `
    <div class="tab-enter flex-1 flex flex-col gap-6 pb-8">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch flex-1">
        <section class="lg:col-span-7 card-persona-red clip-br-tl p-6 md:p-7 flex flex-col justify-between gap-5 overflow-hidden">
          <div class="absolute left-0 bottom-0 w-44 h-44 halftone-red opacity-20 pointer-events-none" aria-hidden="true"></div>

          <div class="flex flex-wrap items-center justify-between gap-2 relative z-10">
            <div>
              <span class="arc-label">TIMER STUDIO · ${preset.type === "sequence" ? "CHAINED SEQUENCE" : "SINGLE SESSION"}</span>
              <h1 class="text-2xl sm:text-3xl font-bold uppercase tracking-wider mt-0.5" style="font-family: var(--font-display);">${esc(preset.name)}</h1>
            </div>
            <button type="button" data-action="open-island" class="arc-btn">▾ DYNAMIC ISLAND</button>
          </div>

          <div class="relative z-10">${focusBar}</div>

          <div class="my-2 flex flex-col sm:flex-row items-center justify-center gap-7 relative z-10">
            ${renderHeroHourglassSVG(pct01, rt.running, 212)}
            <div class="flex flex-col items-center sm:items-start gap-3">
              <span class="px-2.5 py-0.5 text-xs font-mono-num font-bold uppercase tracking-widest bg-[var(--crimson-deep)] text-[var(--bone)]">
                ${rt.done ? "COMPLETE" : esc(step.name)}
              </span>
              <div id="studio-timer-digits" data-timer-id="${esc(preset.id)}" class="text-6xl xl:text-7xl font-mono-num font-extrabold leading-none tracking-tight">
                ${fmtSecs(rt.remaining)}
              </div>
              <div class="flex items-center gap-2 mt-1">
                <button type="button" data-action="timer-toggle" data-timer-id="${esc(preset.id)}" class="arc-btn-primary clip-slash !px-6">
                  ${rt.running ? "PAUSE" : rt.done ? "START AGAIN" : "START"}
                </button>
                <button type="button" data-action="timer-reset" data-timer-id="${esc(preset.id)}" class="arc-btn">↻ RESTART</button>
              </div>
            </div>
          </div>

          <div class="relative z-10">${sequenceBar}</div>
        </section>

        <section class="lg:col-span-5 flex flex-col gap-3">
          <div class="flex items-center justify-between">
            <span class="text-xs font-mono-num tracking-[0.2em] uppercase text-[var(--ash)]">PRESETS VAULT (${presets.length})</span>
            <button type="button" data-action="timer-open-modal" class="arc-btn-primary !py-1 !px-3 clip-slash">+ NEW PRESET</button>
          </div>

          <div class="flex flex-col gap-2.5">
            ${presets.map((pr) => {
              const isCur = pr.id === preset.id;
              const isPin = pr.id === state.pinnedTimerId;
              const pMin = `${Math.max(1, Math.round(totalSecs(pr) / 60))}M`;
              return `
                <div class="p-4 border transition flex flex-col justify-between gap-2.5 ${isCur ? "border-[var(--crimson-vivid)] bg-[var(--surface-2)] clip-tr" : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--crimson)]"}">
                  <div class="flex items-start justify-between gap-2">
                    <button type="button" data-action="timer-select" data-timer-id="${esc(pr.id)}" class="text-left min-w-0 flex-1">
                      <div class="text-base font-bold uppercase tracking-wider truncate" style="font-family: var(--font-display);">${esc(pr.name)}</div>
                      <div class="text-xs font-mono-num text-[var(--ash)] mt-0.5">
                        ${pr.type === "sequence" ? `CHAIN (${pr.steps.length} STEPS) · ${pMin}` : `SINGLE · ${pMin}`}
                      </div>
                    </button>
                    <div class="flex items-center gap-1 shrink-0">
                      <button type="button" data-action="timer-pin" data-timer-id="${esc(pr.id)}" class="px-2 py-0.5 text-xs font-mono-num font-bold border ${isPin ? "border-[var(--crimson-vivid)] bg-[var(--crimson)] text-[var(--bone)]" : "border-[var(--line)] text-[var(--ash)] hover:text-[var(--bone)]"}">
                        ${isPin ? "PINNED ★" : "PIN"}
                      </button>
                      <button type="button" data-action="timer-delete" data-timer-id="${esc(pr.id)}" class="px-1.5 py-0.5 text-xs font-mono-num border border-[var(--line)] text-[var(--ash)] hover:text-[var(--crimson-vivid)]" aria-label="Delete ${esc(pr.name)}">✕</button>
                    </div>
                  </div>
                  <div class="flex items-center justify-between text-xs font-mono-num text-[var(--ash)] border-t border-[var(--line)] pt-2">
                    <span>${esc(getRingtoneLabel(pr.ring, state.ringtones))}</span>
                    <button type="button" data-action="timer-select" data-timer-id="${esc(pr.id)}" class="font-bold uppercase ${isCur ? "text-[var(--crimson-vivid)]" : "text-[var(--bone)] hover:text-[var(--crimson-vivid)]"}">
                      ${isCur ? "● ACTIVE" : "LOAD ▸"}
                    </button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </section>
      </div>
    </div>
  `;
}
