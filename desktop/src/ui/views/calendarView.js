import { G_DAYS_SHORT, G_MONTHS, H_MONTHS, H_SHORT } from "../../core/constants.js";
import { daysInG, dn, dnOfDate, dnToISO, esc, isoToDn, ymdOf } from "../../core/date.js";
import { eventsOf, hijriOfShown, hijriSpanOfMonth, isAyyamulBidh } from "../../hijri/khgt.js";
import { getLunarPhase } from "../../hijri/lunar.js";
import { getNextPrayer, isPrayerVisible, PRAYER_NAMES } from "../../prayer/prayerService.js";
import { tasksDueOn } from "../../tasks/taskService.js";

const AYYAMUL_YELLOW = "#f2c94c";
const CAL_SWATCHES = [
  { hex: "#ff2846", label: "Crimson" },
  { hex: "#38bdf8", label: "Sky" },
  { hex: "#22c55e", label: "Emerald" },
  { hex: "#a855f7", label: "Violet" },
  { hex: "#f97316", label: "Amber" },
  { hex: "#f0e8dc", label: "Bone" }
];

function buildMonthCells(year, month1) {
  const firstDn = dn(year, month1, 1);
  const firstDow = ymdOf(firstDn).wd;
  const totalDays = daysInG(year, month1);
  const totalCells = Math.ceil((firstDow + totalDays) / 7) * 7;
  const cells = [];
  for (let i = 0; i < totalCells; i++) {
    const dayNum = firstDn - firstDow + i;
    const g = ymdOf(dayNum);
    cells.push({
      dn: dayNum,
      iso: dnToISO(dayNum),
      day: g.d,
      inMonth: g.m === month1 && g.y === year
    });
  }
  return cells;
}

function renderAstronomicalMoonSVG(dateISO, isBidh) {
  const [y, m, d] = dateISO.split("-").map(Number);
  const moon = getLunarPhase(new Date(Date.UTC(y, m - 1, d, 12, 0, 0)));
  const frac = moon.phase01;
  const cx = 90;
  const cy = 90;
  const R = 44;
  const angle = frac * 2 * Math.PI;
  const cosA = Math.cos(angle);
  const rx = Math.max(0.4, Math.abs(cosA) * R);

  let litPath = "";
  if (moon.illuminationPct <= 2) {
    litPath = "";
  } else if (moon.illuminationPct >= 98) {
    litPath = `M ${cx} ${cy - R} A ${R} ${R} 0 1 1 ${cx} ${cy + R} A ${R} ${R} 0 1 1 ${cx} ${cy - R} Z`;
  } else if (moon.waxing) {
    const innerSweep = cosA > 0 ? 0 : 1;
    litPath = `M ${cx} ${cy - R} A ${R} ${R} 0 0 1 ${cx} ${cy + R} A ${rx.toFixed(2)} ${R} 0 0 ${innerSweep} ${cx} ${cy - R} Z`;
  } else {
    const innerSweep = cosA > 0 ? 1 : 0;
    litPath = `M ${cx} ${cy - R} A ${R} ${R} 0 0 0 ${cx} ${cy + R} A ${rx.toFixed(2)} ${R} 0 0 ${innerSweep} ${cx} ${cy - R} Z`;
  }

  const ringAccent = isBidh ? AYYAMUL_YELLOW : "#ff2846";
  let ticks = "";
  for (let i = 0; i < 36; i++) {
    const a = ((i * 10 - 90) * Math.PI) / 180;
    const major = i % 3 === 0;
    const r1 = major ? 69 : 73;
    const r2 = 79;
    ticks += `<line x1="${(cx + Math.cos(a) * r1).toFixed(1)}" y1="${(cy + Math.sin(a) * r1).toFixed(1)}" x2="${(cx + Math.cos(a) * r2).toFixed(1)}" y2="${(cy + Math.sin(a) * r2).toFixed(1)}" stroke="${major ? ringAccent : "rgba(240,232,220,0.22)"}" stroke-width="${major ? 1.6 : 1}" />`;
  }

  return {
    moon,
    svg: `
      <svg width="176" height="176" viewBox="0 0 180 180" aria-hidden="true" class="shrink-0 overflow-visible">
        <defs>
          <radialGradient id="moon-lit-grad" cx="36%" cy="32%" r="72%">
            <stop offset="0%" stop-color="${isBidh ? "#fff9e6" : "#fcf7f0"}" />
            <stop offset="55%" stop-color="${isBidh ? "#f4d26a" : "#e8dfd2"}" />
            <stop offset="100%" stop-color="${isBidh ? "#c89b2b" : "#a99e93"}" />
          </radialGradient>
          <radialGradient id="moon-dark-grad" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stop-color="#17141c" />
            <stop offset="100%" stop-color="#09080a" />
          </radialGradient>
          <radialGradient id="moon-halo" cx="50%" cy="50%" r="50%">
            <stop offset="32%" stop-color="${isBidh ? "rgba(242,201,76,0.34)" : "rgba(240,232,220,0.08)"}" />
            <stop offset="68%" stop-color="${isBidh ? "rgba(242,201,76,0.12)" : "rgba(255,40,70,0.06)"}" />
            <stop offset="100%" stop-color="rgba(9,8,10,0)" />
          </radialGradient>
          ${isBidh ? `
            <radialGradient id="bidh-aura-outer" cx="50%" cy="50%" r="50%">
              <stop offset="48%" stop-color="rgba(242,201,76,0.18)" />
              <stop offset="78%" stop-color="rgba(242,201,76,0.06)" />
              <stop offset="100%" stop-color="rgba(242,201,76,0)" />
            </radialGradient>
            <filter id="bidh-soft-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4.5" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          ` : ""}
        </defs>
        ${isBidh ? `
          <circle cx="${cx}" cy="${cy}" r="88" fill="url(#bidh-aura-outer)" class="eclipse-pulse" />
          <circle cx="${cx}" cy="${cy}" r="54" fill="none" stroke="rgba(242,201,76,0.28)" stroke-width="1" class="eclipse-pulse" />
        ` : ""}
        <circle cx="${cx}" cy="${cy}" r="70" fill="url(#moon-halo)" />
        <circle cx="${cx}" cy="${cy}" r="83" fill="none" stroke="${isBidh ? "rgba(242,201,76,0.22)" : "rgba(240,232,220,0.12)"}" stroke-width="1" />
        <circle cx="${cx}" cy="${cy}" r="62" fill="none" stroke="${ringAccent}" stroke-width="1.1" stroke-dasharray="14 6 3 6" opacity="0.72" />
        ${ticks}
        <polygon points="90,2 86.5,10 93.5,10" fill="${ringAccent}" />
        <polygon points="90,178 86.5,170 93.5,170" fill="${ringAccent}" />
        <polygon points="2,90 10,86.5 10,93.5" fill="${ringAccent}" />
        <polygon points="178,90 170,86.5 170,93.5" fill="${ringAccent}" />
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#moon-dark-grad)" stroke="rgba(240,232,220,0.22)" stroke-width="1" />
        ${litPath ? `<path d="${litPath}" fill="url(#moon-lit-grad)" ${isBidh ? 'filter="url(#bidh-soft-glow)"' : ""} />` : ""}
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${isBidh ? AYYAMUL_YELLOW : "rgba(240,232,220,0.42)"}" stroke-width="${isBidh ? 1.5 : 1}" />
      </svg>
    `
  };
}

export function renderCalendarView(state, ui) {
  const todayDn = dnOfDate(new Date());
  const todayISO = dnToISO(todayDn);
  const viewY = ui.calYear;
  const viewM = ui.calMonth; // 1..12
  const selIso = ui.selectedIso || todayISO;
  const selDn = isoToDn(selIso) ?? todayDn;
  const selHijri = hijriOfShown(selDn, state.offset);
  const selBidh = state.islamicMode && isAyyamulBidh(selDn, state.offset);
  const { moon: selMoon, svg: moonSvg } = renderAstronomicalMoonSVG(selIso, selBidh);
  const cells = buildMonthCells(viewY, viewM);

  const selTasks = tasksDueOn(state.categories, selDn);
  const selDates = state.customDates.filter((d) => d.date === selIso);
  const selBuiltins = state.islamicMode
    ? eventsOf(selDn)
    : eventsOf(selDn).filter((e) => e.type === "holiday" && !/Ramadhan|Idul|Muharam|Hijri|Maulid|Isra|Arafah|Tasyrik|Nuzulul|Islamic/i.test(e.name));

  const showPrayer = isPrayerVisible(state, ui.online);
  const timings = ui.prayerData?.timings;
  const nextP = timings ? getNextPrayer(timings, new Date()) : null;

  return `
    <div class="tab-enter w-full flex flex-col gap-5">
      <div class="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line-red)] pb-4">
        <div>
          <span class="arc-label">${state.islamicMode ? "ECLIPSE LUNAR ASTROLABE · HIJRI ACTIVE" : "CALENDAR"}</span>
          <h2 class="text-2xl sm:text-3xl font-bold tracking-wider uppercase mt-0.5" style="font-family: var(--font-display);">
            ${G_MONTHS[viewM - 1]} ${viewY}
            ${state.islamicMode ? `<span class="text-base sm:text-lg font-mono-num text-[var(--ash)] ml-2">· ${esc(hijriSpanOfMonth(viewY, viewM, state.offset))}</span>` : ""}
          </h2>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          ${state.islamicMode ? `
            <div class="inline-flex items-center border border-[var(--line)] bg-[var(--surface)]" role="group" aria-label="Hijri date adjustment">
              <span class="px-2 text-[11px] font-mono-num text-[var(--ash)]">HIJRI:</span>
              ${[-1, 0, 1].map((v) => `
                <button type="button" data-action="set-hijri-offset" data-offset="${v}" class="px-2 py-1.5 text-xs font-mono-num font-bold transition ${state.offset === v ? "bg-[var(--bone)] text-[var(--void)]" : "text-[var(--ash)] hover:text-[var(--bone)]"}">
                  ${v === 0 ? "0" : v > 0 ? "+1D" : "-1D"}
                </button>
              `).join("")}
            </div>
          ` : ""}
          <button type="button" data-action="toggle-islamic" class="arc-btn ${state.islamicMode ? "active" : ""}">
            ISLAMIC: ${state.islamicMode ? "ON" : "OFF"}
          </button>
          <div class="inline-flex items-center gap-1">
            <button type="button" data-action="cal-shift" data-delta="-1" class="arc-btn" aria-label="Previous month">◀</button>
            <button type="button" data-action="cal-today" class="arc-btn">TODAY</button>
            <button type="button" data-action="cal-shift" data-delta="1" class="arc-btn" aria-label="Next month">▶</button>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <aside class="lg:col-span-4 flex flex-col gap-4">
          <div class="card-persona-red clip-tr p-5 flex flex-col items-center text-center gap-3"
               style="${selBidh ? "background: radial-gradient(circle at 50% 34%, rgba(242,201,76,0.12) 0%, rgba(18,16,20,1) 68%); border-color: rgba(242,201,76,0.55);" : ""}">
            ${state.islamicMode ? `
              ${moonSvg}
              <div class="space-y-1">
                <div class="text-xs font-mono-num uppercase tracking-widest" style="color: ${selBidh ? AYYAMUL_YELLOW : "var(--crimson-vivid)"};">
                  ${esc(selMoon.name)} · ${selMoon.illuminationPct}% LIT
                </div>
                <div class="text-xl font-bold font-mono-num">${esc(selIso)}</div>
                <div class="text-xs font-mono-num text-[var(--ash)]">
                  ${selHijri.hd} ${H_MONTHS[selHijri.mi]} ${selHijri.hy} H ${state.offset !== 0 ? `(ADJ ${state.offset > 0 ? "+" : ""}${state.offset}D)` : "(KHGT)"}
                </div>
                ${selBidh ? `
                  <div class="pt-1">
                    <span class="inline-block px-2.5 py-0.5 text-xs font-mono-num font-bold uppercase tracking-wider border"
                          style="color: ${AYYAMUL_YELLOW}; border-color: ${AYYAMUL_YELLOW}; background: rgba(242,201,76,0.14);">
                      AYYAMUL BIDH · DAY ${selHijri.hd}
                    </span>
                  </div>
                ` : ""}
              </div>
            ` : `
              <div class="w-32 h-32 border border-[var(--line-red)] bg-[var(--void)] flex flex-col items-center justify-center">
                <span class="text-xs font-mono-num uppercase tracking-widest text-[var(--crimson-vivid)]">${G_MONTHS[ymdOf(selDn).m - 1].slice(0, 3).toUpperCase()}</span>
                <span class="text-5xl font-bold leading-none mt-1" style="font-family: var(--font-display);">${ymdOf(selDn).d}</span>
                <span class="text-xs font-mono-num text-[var(--ash)] mt-1">${ymdOf(selDn).y}</span>
              </div>
              <div class="text-xs font-mono-num text-[var(--ash)]">${esc(selIso)} · NEUTRAL MODE</div>
            `}
          </div>

          ${showPrayer ? `
            <div class="card-persona p-4 flex flex-col gap-2">
              <div class="flex items-center justify-between border-b border-[var(--line)] pb-2">
                <span class="text-xs font-mono-num font-bold uppercase tracking-widest text-[var(--crimson-vivid)]">PRAYER LADDER</span>
                <span class="text-[11px] font-mono-num text-[var(--ash)]">${esc(state.prayerLocation.city || "Jakarta")} · M11</span>
              </div>
              ${timings ? PRAYER_NAMES.map((name) => {
                const isNext = nextP && nextP.name === name;
                return `
                  <div class="flex items-center justify-between px-3 py-2 border ${isNext ? "border-[var(--crimson-vivid)] bg-[var(--crimson-soft)]" : "border-[var(--line)] bg-[var(--surface-2)]"}">
                    <span class="text-xs font-mono-num uppercase ${isNext ? "text-[var(--crimson-vivid)] font-bold" : "text-[var(--ash)]"}">${name}${isNext ? ` · ${nextP.countdownText}` : ""}</span>
                    <span class="text-sm font-mono-num font-bold text-[var(--bone)]">${esc(timings[name])}</span>
                  </div>
                `;
              }).join("") : `
                <div class="text-xs font-mono-num text-[var(--ash)] py-2">${ui.prayerLoading ? "Fetching Aladhan Method 11..." : "Prayer schedule unavailable."}</div>
              `}
            </div>
          ` : ""}
        </aside>

        <div class="lg:col-span-8 flex flex-col gap-4">
          <div class="grid grid-cols-7 gap-1.5 text-center text-xs font-mono-num text-[var(--ash)] tracking-widest">
            ${G_DAYS_SHORT.map((w) => `<div>${w.toUpperCase()}</div>`).join("")}
          </div>

          <div class="grid grid-cols-7 gap-1.5">
            ${cells.map((c) => {
              const h = hijriOfShown(c.dn, state.offset);
              const bidh = state.islamicMode && isAyyamulBidh(c.dn, state.offset);
              const dayTasks = tasksDueOn(state.categories, c.dn);
              const dayDates = state.customDates.filter((d) => d.date === c.iso);
              const isToday = c.iso === todayISO;
              const isSel = c.iso === selIso;

              return `
                <button type="button" data-action="cal-select" data-iso="${c.iso}"
                  class="p-2.5 border text-left flex flex-col justify-between min-h-[76px] transition ${
                    isSel
                      ? "border-[var(--crimson-vivid)] bg-[var(--crimson)] text-[var(--bone)] clip-tr"
                      : isToday
                        ? "border-[var(--bone)] bg-[var(--surface-2)]"
                        : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--crimson)]"
                  } ${!c.inMonth ? "opacity-35" : ""}"
                  style="${bidh && !isSel ? `border-color: ${AYYAMUL_YELLOW}; box-shadow: inset 0 2px 0 ${AYYAMUL_YELLOW};` : ""}">
                  <div class="flex justify-between items-start w-full gap-1">
                    <span class="text-lg font-bold leading-none" style="font-family: var(--font-display);">${c.day}</span>
                    <span class="flex items-center gap-1">
                      ${bidh ? `<span class="w-2 h-2 rotate-45 shrink-0" style="background: ${AYYAMUL_YELLOW};" title="Ayyamul Bidh (${h.hd} ${H_MONTHS[h.mi]})"></span>` : ""}
                      ${dayTasks.length ? `<span class="text-[11px] font-mono-num font-bold ${isSel ? "text-[var(--bone)]" : "text-[var(--ash)]"}">${dayTasks.length}</span>` : ""}
                    </span>
                  </div>
                  <div class="w-full flex flex-col gap-1 mt-1.5">
                    ${dayDates.length ? `
                      <div class="flex flex-wrap items-center gap-1">
                        ${dayDates.slice(0, 3).map((ev) => `
                          <span class="h-1.5 flex-1 min-w-[10px] max-w-[22px]" style="background: ${esc(ev.color || "#ff2846")};" title="${esc(ev.name)}"></span>
                        `).join("")}
                      </div>
                    ` : ""}
                    <div class="text-[11px] font-mono-num truncate ${isSel ? "text-[var(--bone)]" : "text-[var(--ash)]"}" style="${bidh && !isSel ? `color: ${AYYAMUL_YELLOW};` : ""}">
                      ${state.islamicMode ? `${h.hd} ${H_SHORT[h.mi]}` : (isToday ? "TODAY" : "")}
                    </div>
                  </div>
                </button>
              `;
            }).join("")}
          </div>

          <div class="flex flex-wrap items-center gap-4 text-xs font-mono-num text-[var(--ash)]">
            <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 border border-[var(--bone)] inline-block"></span> TODAY</span>
            ${state.islamicMode ? `
              <span class="inline-flex items-center gap-1.5" style="color: ${AYYAMUL_YELLOW};">
                <span class="w-2 h-2 rotate-45 inline-block" style="background: ${AYYAMUL_YELLOW};"></span>
                AYYAMUL BIDH (13–15 HIJRI)
              </span>
            ` : ""}
            <span class="inline-flex items-center gap-1.5">
              <span class="w-4 h-1.5 inline-block" style="background: ${esc(ui.calNewColor)};"></span>
              IMPORTANT DATE (CUSTOM COLOR)
            </span>
          </div>

          <div class="card-persona p-4 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div class="flex flex-col gap-2.5">
              <div class="flex items-center justify-between border-b border-[var(--line)] pb-1.5">
                <span class="text-xs font-mono-num font-bold uppercase tracking-widest text-[var(--crimson-vivid)]">SCHEDULE ON ${esc(selIso)}</span>
                <span class="text-[11px] font-mono-num text-[var(--ash)]">${selDates.length + selTasks.length + selBuiltins.length} ITEMS</span>
              </div>

              ${selDates.map((ev) => `
                <div class="p-2.5 bg-[var(--void)] border flex items-center justify-between gap-2" style="border-color: ${esc(ev.color || "#ff2846")}; border-left-width: 4px;">
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-[var(--bone)] truncate">${esc(ev.name)}</div>
                    <div class="text-[11px] font-mono-num text-[var(--ash)]">${ev.time ? esc(ev.time) : "ALL DAY"} · IMPORTANT DATE</div>
                  </div>
                  <button type="button" data-action="cal-del-date" data-date-id="${esc(ev.id)}" class="arc-btn !py-1 !px-2 text-xs" aria-label="Remove ${esc(ev.name)}">✕</button>
                </div>
              `).join("")}

              ${selTasks.map((t) => `
                <div class="p-2.5 bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-xs font-semibold truncate ${t.done ? "line-through text-[var(--ash)]" : "text-[var(--bone)]"}">${esc(t.title)}</div>
                    <div class="text-[11px] font-mono-num text-[var(--ash)]">${t.dueTime ? `${esc(t.dueTime)} · ` : ""}TASK · ${esc(t.priority)}</div>
                  </div>
                  <button type="button" data-action="switch-tab" data-tab="tasks" class="text-[11px] font-mono-num uppercase text-[var(--ash)] hover:text-[var(--bone)]">OPEN ▸</button>
                </div>
              `).join("")}

              ${selBuiltins.map((b) => `
                <div class="p-2 bg-[var(--void)]/60 border border-[var(--line)] flex items-center justify-between gap-2">
                  <span class="text-xs text-[var(--bone)]">${esc(b.name)}</span>
                  <span class="text-[10px] font-mono-num uppercase text-[var(--ash)]">${esc(b.type)}</span>
                </div>
              `).join("")}

              ${selDates.length + selTasks.length + selBuiltins.length === 0 ? `
                <p class="text-xs font-mono-num text-[var(--ash)] py-3">No important dates or due tasks on ${esc(selIso)}.</p>
              ` : ""}
            </div>

            <form data-form="cal-add-date" class="flex flex-col gap-2.5">
              <div class="text-xs font-mono-num font-bold uppercase tracking-widest text-[var(--bone)] border-b border-[var(--line)] pb-1.5">
                + ADD IMPORTANT DATE
              </div>
              <div>
                <label for="cal-ev-name" class="sr-only">Important date title</label>
                <input id="cal-ev-name" name="evName" type="text" placeholder="Event or milestone name..."
                       class="w-full bg-[var(--void)] border border-[var(--line)] px-3 py-2 text-xs text-[var(--bone)] focus:border-[var(--crimson-vivid)]" />
              </div>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-1.5" role="group" aria-label="Choose custom date color">
                  ${CAL_SWATCHES.map((sw) => `
                    <button type="button" data-action="cal-color" data-color="${sw.hex}" title="${sw.label}" aria-label="Color ${sw.label}"
                            class="w-6 h-6 border transition ${ui.calNewColor.toLowerCase() === sw.hex.toLowerCase() ? "scale-110 border-[var(--bone)] ring-1 ring-[var(--bone)]" : "border-white/25 opacity-80 hover:opacity-100"}"
                            style="background: ${sw.hex};"></button>
                  `).join("")}
                </div>
                <label class="inline-flex items-center gap-1.5 text-[11px] font-mono-num text-[var(--ash)]">
                  <span>CUSTOM</span>
                  <input type="color" name="evColor" value="${esc(ui.calNewColor)}" data-action="cal-color-input"
                         class="w-7 h-6 bg-transparent border border-[var(--line)] p-0 cursor-pointer" aria-label="Pick custom hex color" />
                </label>
              </div>
              <div class="flex gap-2 pt-0.5">
                <label for="cal-ev-time" class="sr-only">Reminder time</label>
                <input id="cal-ev-time" name="evTime" type="time" class="flex-1 bg-[var(--void)] border border-[var(--line)] px-2.5 py-1.5 text-xs font-mono-num text-[var(--bone)]" />
                <button type="submit" class="arc-btn-primary clip-slash">+ SAVE DATE</button>
              </div>
              ${ui.calFormError ? `<div role="alert" class="text-xs font-mono-num text-[var(--crimson-vivid)]">${esc(ui.calFormError)}</div>` : ""}
            </form>
          </div>
        </div>
      </div>
    </div>
  `;
}
