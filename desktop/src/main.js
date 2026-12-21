import "./styles/theme.css";

import { createAudioEngine, RINGTONE_MAX_BYTES } from "./audio/audioEngine.js";
import { APP_VERSION, uid } from "./core/constants.js";
import { dnOfDate, dnToISO, esc, isoToDn, pad, ymdOf } from "./core/date.js";
import { createStore, exportBackupJSON, importBackupJSON } from "./core/state.js";
import { getQuoteDurationMs, QUOTES } from "./data/quotes.js";
import { eventsOf } from "./hijri/khgt.js";
import {
  detectLocationByIP,
  fetchPrayerTimes,
  getCachedPrayer,
  isPrayerVisible
} from "./prayer/prayerService.js";
import {
  addSubtask,
  addTaskToDeck,
  createDeck,
  deleteDeck,
  deleteSubtask,
  deleteTask,
  findTaskById,
  moveTask,
  renameDeck,
  reorderDecks,
  toggleSubtask,
  toggleTaskDone,
  updateDeckFlags,
  updateTask
} from "./tasks/taskService.js";
import { alarmDaysLabel, evaluateAlarms } from "./timer/alarmEngine.js";
import {
  createTimerRuntime,
  fmtSecs,
  parseDur,
  pauseTimer,
  resetTimer,
  restoreTimersRuntime,
  startTimer,
  tickTimer
} from "./timer/timerEngine.js";
import { createDarkHourBoot } from "./ui/bootDarkHour.js";
import { attachDeckDragController } from "./ui/deckDrag.js";
import { getNotifBadgeSVG, NOTIF_CATEGORIES } from "./ui/notifBadges.js";
import {
  checkDesktopUpdate,
  closeDesktopOverlay,
  getAutostartStatus,
  installDesktopUpdate,
  invokeIslandCommand,
  isTauriDesktop,
  notifyDesktopOverlay,
  setAutostartEnabled,
  updateDesktopOverlay
} from "./ui/tauriBridge.js";
import { createGuillotineFX, createShatterFX, createTransitionSFX } from "./ui/transitions.js";
import { renderAlarmsView } from "./ui/views/alarmsView.js";
import { renderCalendarView } from "./ui/views/calendarView.js";
import { renderNowView } from "./ui/views/nowView.js";
import { renderQuotesView } from "./ui/views/quotesView.js";
import { renderSettingsView } from "./ui/views/settingsView.js";
import { renderTasksView } from "./ui/views/tasksView.js";
import { renderTimerView } from "./ui/views/timerView.js";

/* =========================================================================
   STORE, AUDIO, TRANSITIONS & RUNTIME STATE
   ========================================================================= */
const store = createStore();

// Seed a sensible default Pomodoro preset ONLY for brand-new empty users (never touches migrated v1 users!)
if (store.getState().timerGroups.length === 0 && !store.migratedFromV1) {
  const defId = uid();
  store.setState((prev) => ({
    ...prev,
    pinnedTimerId: defId,
    timerGroups: [
      {
        id: defId,
        name: "Deep Focus",
        type: "sequence",
        ring: "preset",
        color: "",
        tick30: true,
        steps: [
          { id: uid(), name: "Focus", secs: 25 * 60 },
          { id: uid(), name: "Break", secs: 5 * 60 }
        ]
      }
    ]
  }));
}

const audioEngine = createAudioEngine({
  getVolume: () => store.getState().volume,
  getCustomAudio: () => store.getState().customAudio
});

const transitionSFX = createTransitionSFX({
  getVolume: () => store.getState().volume,
  isEnabled: () => true
});

const shatterFX = createShatterFX(transitionSFX);
const guillotineFX = createGuillotineFX(transitionSFX);

const todayDate = new Date();
const todayISO = dnToISO(dnOfDate(todayDate));
const todayYmd = ymdOf(dnOfDate(todayDate));

const ui = {
  activeTab: "now",
  online: typeof navigator !== "undefined" ? navigator.onLine : true,
  inTauri: isTauriDesktop(),
  autostartEnabled: false,
  updateStatus: "",
  updateBusy: false,
  showQuickAdd: false,

  // Calendar UI
  calYear: todayYmd.y,
  calMonth: todayYmd.m,
  selectedIso: todayISO,
  calNewColor: "#ff2846",
  calFormError: "",

  // Tasks UI
  activeDeckId: "ALL",
  taskFilter: "ALL",
  taskSearch: "",
  showNewDeck: false,
  renamingDeckId: null,
  editingTaskId: null,

  // Timer UI & Runtime
  activeTimerId: store.getState().pinnedTimerId || store.getState().timerGroups[0]?.id || null,
  islandTimerId: null,
  timerRuntimes: {},
  lateTimerIds: new Set(),

  // Modal Draft for + NEW PRESET
  presetModalOpen: false,
  presetDraft: null,

  // Alarms UI & Active Ringing
  alarmShowAdd: false,
  alarmDraftDays: [1, 2, 3, 4, 5],
  alarmFormError: "",
  ringingAlarm: null,
  ringingInterval: null,
  alarmAutoSnoozeTimer: null,
  alarmSnoozeWakeTimer: null,

  // Quotes Sanctum
  quoteIdx: Math.floor(Math.random() * QUOTES.length),
  quotePaused: false,
  quoteAutoTimer: null,

  // Prayer Schedule (online-only)
  prayerData: null,
  prayerLoading: false,

  // Settings Category Tab
  settingsTab: "display",

  getTimerRuntime(group) {
    if (!ui.timerRuntimes[group.id]) {
      ui.timerRuntimes[group.id] = createTimerRuntime(group);
    }
    return ui.timerRuntimes[group.id];
  }
};

// Restore persisted running timers from localStorage
{
  const restored = restoreTimersRuntime(store.getState().timerGroups, store.getState().tmrRun, Date.now());
  ui.timerRuntimes = restored.runtimes;
  restored.lateIds.forEach((id) => ui.lateTimerIds.add(id));
}

let bootDone = false;
const pendingAlerts = [];

/* =========================================================================
   TOASTS, NOTIFICATIONS & ALARM RINGING BAR
   ========================================================================= */
const overlayAudioMap = new Map();
let activeOverlayAudioId = null;

function toast(title, sub = "", meta = null) {
  const wrap = document.getElementById("toast-wrap");
  if (!wrap) return null;
  const catKey = meta?.cat || null;
  const cat = catKey ? NOTIF_CATEGORIES[catKey] : null;
  const color = cat ? (store.getState().notifColors?.[catKey] || cat.defaultColor) : "var(--crimson-vivid)";
  const el = document.createElement("div");
  el.className = "toast-card clip-tr";
  el.style.borderColor = `${color}88`;
  el.innerHTML = cat
    ? `<div class="flex items-start gap-2.5">
         <div class="w-8 h-8 shrink-0 flex items-center justify-center border" style="border-color:${color}66;background:${color}14;">${getNotifBadgeSVG(catKey, color, 22)}</div>
         <div class="min-w-0 flex-1">
           <div class="text-[10px] font-mono-num font-bold tracking-[0.16em]" style="color:${color}">${cat.eyebrow}</div>
           <div class="text-xs font-bold uppercase tracking-wider text-[var(--bone)] mt-0.5 truncate">${esc(title)}</div>
           ${sub ? `<div class="text-xs text-[var(--ash)] mt-0.5 truncate">${esc(sub)}</div>` : ""}
         </div>
       </div>`
    : `<div class="text-xs font-bold uppercase tracking-wider text-[var(--crimson-vivid)]">${esc(title)}</div>${sub ? `<div class="text-xs text-[var(--bone)] mt-0.5">${esc(sub)}</div>` : ""}`;
  wrap.appendChild(el);
  const removeToast = () => {
    if (!el.isConnected) return;
    el.style.transition = "opacity 0.35s ease";
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 380);
  };
  if (!meta?.manualDismiss) {
    setTimeout(removeToast, Math.max(3500, Number(meta?.durationMs) || 6000));
  }
  return { el, remove: removeToast };
}

function buildOverlayPayload(catKey, title, body, extra = {}) {
  const state = store.getState();
  const cat = NOTIF_CATEGORIES[catKey] || NOTIF_CATEGORIES.timer;
  const color = state.notifColors?.[catKey] || cat.defaultColor;
  const now = new Date();
  return {
    id: uid(),
    cat: cat.key,
    title: String(title || "Chronos"),
    body: String(body || ""),
    color,
    shell: state.notifShell || "n1",
    position: state.notifPosition || "bottom-right",
    dwellMs: state.notifDwellMs || 1500,
    durationMs: cat.durationMs,
    persistent: cat.persistent,
    audioSynced: !cat.persistent,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    ...extra
  };
}

function playNotificationAudioSynced(ringName, dwellMs, { onDuration, onDone }) {
  const startedAt = Date.now();
  const minVisibleMs = dwellMs + 3200;
  let endTimer = null;
  let finished = false;

  const finishWhenReady = () => {
    if (finished) return;
    finished = true;
    const elapsed = Date.now() - startedAt;
    const waitMore = Math.max(0, minVisibleMs - elapsed);
    if (waitMore <= 50) {
      onDone?.();
    } else {
      endTimer = setTimeout(() => onDone?.(), waitMore);
    }
  };

  audioEngine.playRing(ringName, {
    onDuration: (audioMs) => {
      const cardDurMs = Math.max(3200, audioMs - dwellMs);
      onDuration?.(cardDurMs);
    },
    onEnded: finishWhenReady
  });

  return () => {
    finished = true;
    if (endTimer) clearTimeout(endTimer);
  };
}

function showAlert(title, body, ring, key, silent = false, meta = {}) {
  const state = store.getState();
  const catKey = meta?.cat || (String(key || "").startsWith("alarm") ? "alarm"
    : String(key || "").startsWith("task") ? "task"
    : String(key || "").startsWith("prayer") ? "prayer"
    : String(key || "").startsWith("date") || String(key || "").startsWith("builtin") ? "date"
    : "timer");
  const rName = !ring || ring === "preset" ? state.ringPreset : ring;

  // Quiet Mode suppresses visual popups (non-alarm audio plays only if not silent)
  if (state.notifDnd && catKey !== "alarm") {
    if (!silent) audioEngine.playRing(rName);
    return;
  }

  // Smart Split: in-app toast when focused (except alarm overlay or explicit forceOverlay)
  const isFocused = typeof document !== "undefined" && document.hasFocus() && document.visibilityState === "visible";
  const useOverlay = ui.inTauri && (!isFocused || meta?.forceOverlay || catKey === "alarm");

  if (useOverlay) {
    const payload = buildOverlayPayload(catKey, title, body, {
      ...meta,
      audioSynced: catKey !== "alarm" && !silent
    });
    if (catKey !== "alarm" && !silent) {
      overlayAudioMap.set(payload.id, { ring: rName, dwellMs: payload.dwellMs });
    }
    notifyDesktopOverlay(payload);
  } else {
    if (catKey !== "alarm" && !silent) {
      const tHandle = toast(title, body, { cat: catKey, manualDismiss: true });
      playNotificationAudioSynced(rName, 0, {
        onDone: () => tHandle?.remove()
      });
    } else {
      toast(title, body, { cat: catKey });
    }
  }
}

function fireOnce(key, title, body, ring, silent = false, meta = {}) {
  const today = dnToISO(dnOfDate(new Date()));
  const state = store.getState();
  if (key) {
    const k = `${key}@${today}`;
    if (state.fired[k]) return;
    const nextFired = { ...state.fired, [k]: 1 };
    const keys = Object.keys(nextFired);
    if (keys.length >= 40) {
      for (const oldK of keys) {
        if (!oldK.includes(`@${today}`)) delete nextFired[oldK];
      }
    }
    store.setState((prev) => ({ ...prev, fired: nextFired }));
  }
  if (!bootDone) {
    pendingAlerts.push({ title, body, ring, key, silent, meta });
    return;
  }
  showAlert(title, body, ring, key, silent, meta);
}

function flushPendingAlerts() {
  if (!pendingAlerts.length) return;
  const list = pendingAlerts.splice(0, pendingAlerts.length);
  list.forEach((a, i) => {
    setTimeout(() => showAlert(a.title, a.body, a.ring, a.key, a.silent, a.meta), i * 450);
  });
}

function renderAlarmRingBar() {
  const bar = document.getElementById("alarm-ring-bar");
  if (!bar) return;
  if (!ui.ringingAlarm) {
    bar.classList.add("hidden");
    return;
  }
  bar.classList.remove("hidden");
  document.getElementById("alarm-ring-title").textContent = ui.ringingAlarm.name;
  if (ui.ringingAlarm.state === "snoozed") {
    const d = new Date(ui.ringingAlarm.resumeAt);
    const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    document.getElementById("alarm-ring-sub").textContent = `SNOOZED · NEXT RING AT ${hm} · PRESS STOP TO DISMISS`;
  } else {
    document.getElementById("alarm-ring-sub").textContent = `RINGING · ${ui.ringingAlarm.time} · AUTO-SNOOZE AFTER 1 MIN`;
  }
}

function clearAlarmTimers() {
  if (ui.ringingInterval) { clearInterval(ui.ringingInterval); ui.ringingInterval = null; }
  if (ui.alarmAutoSnoozeTimer) { clearTimeout(ui.alarmAutoSnoozeTimer); ui.alarmAutoSnoozeTimer = null; }
  if (ui.alarmSnoozeWakeTimer) { clearTimeout(ui.alarmSnoozeWakeTimer); ui.alarmSnoozeWakeTimer = null; }
}

function enterAlarmSnooze(mins = 5, auto = false) {
  if (!ui.ringingAlarm) return;
  clearAlarmTimers();
  audioEngine.stopAllSound();
  const resumeAt = Date.now() + mins * 60 * 1000;
  const d = new Date(resumeAt);
  const nextHM = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  ui.ringingAlarm = { ...ui.ringingAlarm, state: "snoozed", resumeAt };
  renderAlarmRingBar();

  const snoozeBody = `${auto ? "Auto-snoozed after 1m" : `Snoozed ${mins}m`} · Next ring at ${nextHM}`;
  if (ui.inTauri) {
    updateDesktopOverlay({ alarmState: "snoozed", body: snoozeBody });
  }
  ui.alarmSnoozeWakeTimer = setTimeout(() => {
    if (ui.ringingAlarm && ui.ringingAlarm.state === "snoozed") {
      startAlarmRing(ui.ringingAlarm, { alreadyOpen: true });
    }
  }, mins * 60 * 1000);
}

function startAlarmRing(alarm, { alreadyOpen = false } = {}) {
  clearAlarmTimers();
  const ring = !alarm.ring || alarm.ring === "preset" ? store.getState().ringPreset : alarm.ring;
  ui.ringingAlarm = {
    id: alarm.id,
    name: alarm.name,
    time: alarm.time,
    ring,
    state: "ringing",
    until: Date.now() + 60_000
  };
  renderAlarmRingBar();

  const playLoop = () => {
    if (!ui.ringingAlarm || ui.ringingAlarm.state !== "ringing") return;
    audioEngine.playRing(ui.ringingAlarm.ring, {
      onEnded: () => {
        if (!ui.ringingAlarm || ui.ringingAlarm.state !== "ringing") return;
        ui.ringingInterval = setTimeout(playLoop, 1200);
      }
    });
  };
  playLoop();

  if (alreadyOpen && ui.inTauri) {
    updateDesktopOverlay({ alarmState: "ringing", body: `${alarm.time} · Ringing · Press Stop to dismiss` });
  }

  // After 1 minute (60s) active without pressing STOP, automatically enter 5m Snooze mode
  ui.alarmAutoSnoozeTimer = setTimeout(() => {
    if (ui.ringingAlarm && ui.ringingAlarm.state === "ringing") {
      enterAlarmSnooze(5, true);
    }
  }, 60_000);
}

function stopAlarmRing() {
  const had = !!ui.ringingAlarm;
  clearAlarmTimers();
  ui.ringingAlarm = null;
  audioEngine.stopAllSound();
  renderAlarmRingBar();
  if (ui.inTauri) closeDesktopOverlay();
  if (had) toast("Alarm stopped", "Silenced until next scheduled trigger.");
}

/* =========================================================================
   PRAYER TIMES (ONLINE-ONLY ALADHAN METHOD 11 KEMENAG)
   ========================================================================= */
async function syncPrayerTimes({ force = false } = {}) {
  const state = store.getState();
  if (!isPrayerVisible(state, ui.online)) {
    ui.prayerData = null;
    ui.prayerLoading = false;
    return;
  }

  const today = dnToISO(dnOfDate(new Date()));
  let loc = state.prayerLocation;

  if (!force) {
    const cached = getCachedPrayer(state.prayerCache, today, loc);
    if (cached) {
      ui.prayerData = cached;
      return;
    }
  }

  ui.prayerLoading = true;
  if (ui.activeTab === "now" || ui.activeTab === "calendar") renderView(false);

  if (loc.mode === "auto" && (force || loc.lat === null || loc.lon === null)) {
    const detected = await detectLocationByIP();
    if (detected) {
      loc = { ...loc, ...detected };
      store.setState((prev) => ({ ...prev, prayerLocation: loc }));
    }
  }

  const res = await fetchPrayerTimes({ location: loc, dateISO: today });
  ui.prayerLoading = false;
  if (res.ok && res.data) {
    ui.prayerData = res.data;
    store.setState((prev) => ({ ...prev, prayerCache: res.data }));
  }
  if (ui.activeTab === "now" || ui.activeTab === "calendar") renderView(false);
}

/* =========================================================================
   TIMESTAMP-ACCURATE TIMER ENGINE + ALERTS SWEEP
   ========================================================================= */
function persistTimerRuntimes() {
  const out = {};
  for (const [gid, rt] of Object.entries(ui.timerRuntimes)) {
    out[gid] = {
      step: rt.step,
      remaining: rt.remaining,
      targetEnd: rt.targetEnd,
      running: !!rt.running,
      done: !!rt.done
    };
  }
  store.setState((prev) => ({ ...prev, tmrRun: out }));
}

function tickAllTimers() {
  const state = store.getState();
  const now = Date.now();
  let needsFullRerender = false;

  for (const g of state.timerGroups) {
    const rt = ui.timerRuntimes[g.id];
    if (!rt || !rt.running) continue;
    const res = tickTimer(g, rt, now, { globalTick30: state.tick30 });
    ui.timerRuntimes[g.id] = res.runtime;

    if (res.shouldTick30) {
      audioEngine.playEscapementTick();
    }

    if (res.finishedSteps.length > 0) {
      needsFullRerender = true;
      persistTimerRuntimes();
      const lastStep = res.finishedSteps[res.finishedSteps.length - 1];
      const nextStep = g.steps[res.runtime.step];
      let body = g.type === "sequence" && res.runtime.running && nextStep
        ? `"${lastStep.name}" done. Starting "${nextStep.name}".`
        : `"${lastStep.name}" complete.`;
      if (ui.lateTimerIds.has(g.id)) {
        body += " Restored from saved end time.";
        ui.lateTimerIds.delete(g.id);
      }
      showAlert(`TIMER · ${g.name}`, body, g.ring, `timer:${g.id}:${now}`, false, { cat: "timer" });
    }
  }

  if (needsFullRerender && (ui.activeTab === "now" || ui.activeTab === "timer")) {
    renderView(false);
  }
}

function checkAllAlerts() {
  const state = store.getState();
  const now = new Date();
  const todayDn = dnOfDate(now);
  const curHM = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

  // Tasks due today
  for (const dk of state.categories) {
    for (const t of dk.tasks) {
      if (!t.due || t.done || t.alert === false) continue;
      if (isoToDn(t.due) === todayDn) {
        if (t.dueTime) {
          if (curHM >= t.dueTime) {
            fireOnce(`task:${t.id}@${t.dueTime}`, `TASK DUE (${t.dueTime})`, `"${t.title}" · ${dk.name}`, state.ringPreset, false, { cat: "task", taskId: t.id });
          }
        } else {
          fireOnce(`task:${t.id}`, "TASK DUE TODAY", `"${t.title}" · ${dk.name}`, state.ringPreset, false, { cat: "task", taskId: t.id });
        }
      }
    }
  }

  // Custom dates
  for (const d of state.customDates) {
    if (d.alert === false) continue;
    if (isoToDn(d.date) === todayDn) {
      if (d.time) {
        if (curHM >= d.time) {
          fireOnce(`date:${d.id}@${d.time}`, `${d.name} (${d.time})`, `Reminder for today at ${d.time}`, d.ring, false, { cat: "date" });
        }
      } else {
        fireOnce(`date:${d.id}`, d.name, "Important date today", d.ring, false, { cat: "date" });
      }
    }
  }

  // Built-in holidays
  if (state.alertImportant) {
    const todayIso = dnToISO(todayDn);
    for (const ev of eventsOf(todayDn)) {
      if (ev.type === "holiday") {
        fireOnce(`builtin:${todayIso}:${ev.name}`, ev.name, "Important date today", state.ringPreset, false, { cat: "date" });
      }
    }
  }

  // Online-only Prayer / Adzan alerts (per-prayer toggle)
  if (state.islamicMode && ui.online && ui.prayerData?.timings) {
    const pLabels = { Fajr: "Subuh", Dhuhr: "Dzuhur", Asr: "Ashar", Maghrib: "Maghrib", Isha: "Isya" };
    for (const [k, label] of Object.entries(pLabels)) {
      if (state.prayerAlerts && state.prayerAlerts[k] === false) continue;
      const raw = String(ui.prayerData.timings[k] || "").slice(0, 5);
      if (/^\d{2}:\d{2}$/.test(raw) && curHM === raw) {
        fireOnce(`prayer:${k}`, `WAKTU ${label.toUpperCase()}`, `${raw} · Kemenag Method 11 · Adzan`, state.ringPreset, false, { cat: "prayer" });
      }
    }
  }

  // Multi-alarms (overdue >120m alarms are silently skipped, no missed-alarm alerts)
  const { toRing } = evaluateAlarms(state.alarms, state.fired, now);
  for (const r of toRing) {
    fireOnce(`alarm:${r.alarm.id}`, `ALARM · ${r.alarm.name}`, `${r.alarm.time} · ${alarmDaysLabel(r.alarm)}`, null, true, { cat: "alarm", alarmId: r.alarm.id });
    startAlarmRing(r.alarm);
  }
}

/* =========================================================================
   SURGICAL 1HZ DOM UPDATER (Zero innerHTML rebuilds -> Zero Jitter!)
   ========================================================================= */
function updateLiveTickDOM() {
  const now = new Date();
  const state = store.getState();

  // 1. Dashboard Clock
  if (!boot.isActive() && ui.activeTab === "now") {
    if (state.clockMode === "analog") {
      const sec = now.getSeconds();
      const min = now.getMinutes() + sec / 60;
      const hr = (now.getHours() % 12) + min / 60;
      document.getElementById("clock-hand-h")?.setAttribute("transform", `rotate(${hr * 30} 120 120)`);
      document.getElementById("clock-hand-m")?.setAttribute("transform", `rotate(${min * 6} 120 120)`);
      document.getElementById("clock-hand-s")?.setAttribute("transform", `rotate(${sec * 6} 120 120)`);
    } else {
      const hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      const ss = pad(now.getSeconds());
      document.querySelectorAll("[data-live-hm]").forEach((el) => { el.textContent = hm; });
      document.querySelectorAll("[data-live-s]").forEach((el) => { el.textContent = ss; });
    }
  }

  // 2. Dashboard Mini Timer
  const dDigits = document.getElementById("dash-timer-digits");
  if (dDigits) {
    const gid = dDigits.dataset.timerId;
    const g = state.timerGroups.find((x) => x.id === gid);
    if (g) {
      const rt = ui.getTimerRuntime(g);
      const step = g.steps[rt.step] || g.steps[0];
      const pct01 = step.secs > 0 ? Math.max(0, Math.min(1, (step.secs - rt.remaining) / step.secs)) : 0;
      dDigits.textContent = fmtSecs(rt.remaining);
      const arc = document.getElementById("dash-timer-arc");
      if (arc) {
        const circ = parseFloat(arc.dataset.circ || "226.2");
        arc.setAttribute("stroke-dashoffset", (circ * (1 - pct01)).toFixed(1));
      }
      document.getElementById("dash-sand-top")?.setAttribute("opacity", (1 - pct01 * 0.7).toFixed(2));
      document.getElementById("dash-sand-bot")?.setAttribute("opacity", (0.35 + pct01 * 0.65).toFixed(2));
    }
  }

  // 3. Timer Studio Hero Hourglass
  const sDigits = document.getElementById("studio-timer-digits");
  if (sDigits) {
    const gid = sDigits.dataset.timerId;
    const g = state.timerGroups.find((x) => x.id === gid);
    if (g) {
      const rt = ui.getTimerRuntime(g);
      const step = g.steps[rt.step] || g.steps[0];
      const pct01 = step.secs > 0 ? Math.max(0, Math.min(1, (step.secs - rt.remaining) / step.secs)) : 0;
      sDigits.textContent = fmtSecs(rt.remaining);
      const arc = document.getElementById("studio-timer-arc");
      if (arc) {
        const circ = parseFloat(arc.dataset.circ || "578.1");
        arc.setAttribute("stroke-dashoffset", (circ * (1 - pct01)).toFixed(1));
      }
      const sTop = document.getElementById("studio-sand-top");
      const sBot = document.getElementById("studio-sand-bot");
      const sStream = document.getElementById("studio-sand-stream");
      if (sTop && sBot) {
        const topY = 58 + pct01 * 38;
        const topW = (1 - pct01) * 28;
        const botPeakY = 148 - pct01 * 34;
        sTop.setAttribute("points", `${(105 - topW).toFixed(1)},${topY.toFixed(1)} ${(105 + topW).toFixed(1)},${topY.toFixed(1)} 105,101`);
        sTop.setAttribute("opacity", pct01 < 0.99 ? "1" : "0");
        sBot.setAttribute("points", `105,${botPeakY.toFixed(1)} 132,152 78,152`);
        sBot.setAttribute("opacity", pct01 > 0.01 ? "1" : "0");
        if (sStream) sStream.setAttribute("y2", botPeakY.toFixed(1));
      }
    }
  }

  // 4. Keep Tauri Dynamic Island synced if active
  const islandGroup =
    (ui.islandTimerId && state.timerGroups.find((g) => g.id === ui.islandTimerId)) ||
    getActiveRunningTimer(state)?.group ||
    state.timerGroups.find((g) => g.id === state.pinnedTimerId) ||
    state.timerGroups[0];
  if (ui.inTauri && islandGroup) {
    const rt = ui.getTimerRuntime(islandGroup);
    invokeIslandCommand("update_island", {
      payload: buildIslandPayload(state, islandGroup, rt),
      style: state.islandStyle || "notch",
      expandMode: state.islandExpand || "hover"
    });
  }
}

/* =========================================================================
   PRESET CREATOR MODAL (+ NEW PRESET)
   ========================================================================= */
function openPresetModal() {
  ui.presetModalOpen = true;
  ui.presetDraft = {
    name: "",
    type: "single",
    ring: "preset",
    tick30: true,
    steps: [{ name: "Focus", dur: "25m" }]
  };
  renderPresetModal();
}

function closePresetModal() {
  ui.presetModalOpen = false;
  ui.presetDraft = null;
  const modal = document.getElementById("preset-modal");
  if (modal) {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }
}

function renderPresetModal() {
  const modal = document.getElementById("preset-modal");
  if (!modal || !ui.presetDraft) return;
  modal.classList.remove("hidden");
  modal.classList.add("flex");

  const d = ui.presetDraft;
  const state = store.getState();
  const ringOpts = [
    { v: "preset", label: "Default Ringtone" },
    { v: "chime", label: "Chime" },
    { v: "bell", label: "Bell" },
    { v: "digital", label: "Digital" },
    ...(state.ringtones || []).map((r) => ({ v: `rt:${r.id}`, label: r.name }))
  ];

  modal.innerHTML = `
    <div class="w-full max-w-lg border border-[var(--line-red)] bg-[var(--surface)] clip-tr p-6 flex flex-col gap-4 shadow-[10px_10px_0_var(--crimson-deep)]">
      <div class="flex items-center justify-between border-b border-[var(--line)] pb-3">
        <div>
          <div class="text-xs font-mono-num tracking-[0.22em] text-[var(--crimson-vivid)] uppercase">PRESET EDITOR</div>
          <h3 class="text-xl font-bold uppercase tracking-wider mt-0.5" style="font-family: var(--font-display);">CREATE CUSTOM TIMER</h3>
        </div>
        <button type="button" data-action="pm-close" class="arc-btn !py-1 !px-2.5" aria-label="Close modal">✕</button>
      </div>

      <form data-form="preset-save" class="flex flex-col gap-3">
        <div>
          <label for="pm-name" class="block text-xs font-mono-num tracking-widest uppercase text-[var(--ash)] mb-1">Preset Name</label>
          <input id="pm-name" name="name" type="text" value="${esc(d.name)}" placeholder="e.g. Deep Coding Chain"
                 class="w-full bg-[var(--void)] border border-[var(--line)] px-3 py-2 text-xs text-[var(--bone)] focus:border-[var(--crimson-vivid)]" />
        </div>

        <div>
          <span class="block text-xs font-mono-num tracking-widest uppercase text-[var(--ash)] mb-1">Timer Type</span>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" data-action="pm-type" data-type="single" class="arc-btn ${d.type === "single" ? "active" : ""}">SINGLE TIMER</button>
            <button type="button" data-action="pm-type" data-type="sequence" class="arc-btn ${d.type === "sequence" ? "active" : ""}">CHAINED SEQUENCE</button>
          </div>
        </div>

        <div class="border border-[var(--line)] bg-[var(--void)] p-3 flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-mono-num uppercase tracking-widest text-[var(--ash)]">${d.type === "sequence" ? "STEPS (E.G. 25M, 5M, 90S)" : "DURATION (E.G. 25M, 1:30:00)"}</span>
            ${d.type === "sequence" ? `<button type="button" data-action="pm-add-step" class="arc-btn !py-0.5 !px-2">+ ADD STEP</button>` : ""}
          </div>
          <div class="flex flex-col gap-2 max-h-44 overflow-y-auto">
            ${(d.type === "single" ? d.steps.slice(0, 1) : d.steps).map((st, idx) => `
              <div class="flex items-center gap-2">
                <input type="text" name="stepName" data-step-idx="${idx}" value="${esc(st.name)}" placeholder="Step name" class="flex-1 bg-[var(--surface)] border border-[var(--line)] px-2.5 py-1.5 text-xs text-[var(--bone)]" />
                <input type="text" name="stepDur" data-step-idx="${idx}" value="${esc(st.dur)}" placeholder="25m" class="w-24 bg-[var(--surface)] border border-[var(--line)] px-2.5 py-1.5 text-xs font-mono-num text-[var(--bone)]" />
                ${d.type === "sequence" && d.steps.length > 1 ? `<button type="button" data-action="pm-del-step" data-step-idx="${idx}" class="arc-btn !py-1 !px-2 text-xs">✕</button>` : ""}
              </div>
            `).join("")}
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="pm-ring" class="block text-xs font-mono-num tracking-widest uppercase text-[var(--ash)] mb-1">Ringtone</label>
            <select id="pm-ring" name="ring" class="w-full bg-[var(--void)] border border-[var(--line)] px-2.5 py-2 text-xs text-[var(--bone)]">
              ${ringOpts.map((o) => `<option value="${esc(o.v)}" ${d.ring === o.v ? "selected" : ""}>${esc(o.label)}</option>`).join("")}
            </select>
          </div>
          <div class="flex flex-col justify-end">
            <button type="button" data-action="pm-tick30" class="arc-btn ${d.tick30 ? "active" : ""} w-full">30S WARN TICK: ${d.tick30 ? "ON" : "OFF"}</button>
          </div>
        </div>

        <div class="flex items-center justify-end gap-2 border-t border-[var(--line)] pt-3">
          <button type="button" data-action="pm-close" class="arc-btn">CANCEL</button>
          <button type="submit" class="arc-btn-primary clip-slash">SAVE PRESET</button>
        </div>
      </form>
    </div>
  `;
}

/* =========================================================================
   VIEW RENDERING, NAV & QUOTES AUTO-ROTATION
   ========================================================================= */
function clearQuoteTimer() {
  if (ui.quoteAutoTimer) {
    clearTimeout(ui.quoteAutoTimer);
    ui.quoteAutoTimer = null;
  }
}

function scheduleQuoteAuto() {
  clearQuoteTimer();
  if (ui.activeTab !== "quotes" || ui.quotePaused) return;
  const q = QUOTES[ui.quoteIdx % QUOTES.length];
  ui.quoteAutoTimer = setTimeout(() => {
    ui.quoteIdx = (ui.quoteIdx + 1) % QUOTES.length;
    if (ui.activeTab === "quotes") renderView(false);
  }, getQuoteDurationMs(q.t));
}

function syncNavActive() {
  document.querySelectorAll("[data-nav-tab]").forEach((btn) => {
    const isAct = btn.dataset.navTab === ui.activeTab;
    btn.classList.toggle("active", isAct);
    if (isAct) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
}

function renderView(animate = false) {
  const mount = document.getElementById("view-mount");
  if (!mount) return;
  clearQuoteTimer();
  syncNavActive();
  const state = store.getState();

  if (ui.activeTab === "calendar") mount.innerHTML = renderCalendarView(state, ui);
  else if (ui.activeTab === "tasks") mount.innerHTML = renderTasksView(state, ui);
  else if (ui.activeTab === "timer") mount.innerHTML = renderTimerView(state, ui);
  else if (ui.activeTab === "alarms") mount.innerHTML = renderAlarmsView(state, ui);
  else if (ui.activeTab === "quotes") mount.innerHTML = renderQuotesView(state, ui);
  else if (ui.activeTab === "settings") mount.innerHTML = renderSettingsView(state, ui);
  else mount.innerHTML = renderNowView(state, ui);

  if (!animate && mount.firstElementChild) {
    mount.firstElementChild.classList.remove("tab-enter");
  }
  if (ui.activeTab === "tasks") {
    mount.querySelectorAll('input[data-task-indeterminate="true"]').forEach((cb) => {
      cb.indeterminate = true;
    });
  }
  if (ui.activeTab === "quotes") {
    scheduleQuoteAuto();
  }
}

function switchTab(nextTab) {
  if (nextTab === ui.activeTab) return;
  audioEngine.playUiTick(1600);
  guillotineFX.start(() => {
    ui.activeTab = nextTab;
    renderView(true);
  });
}

/* =========================================================================
   EVENT DELEGATION (ALL 7 VIEWS + SHELL + MODAL)
   ========================================================================= */
document.addEventListener("click", (e) => {
  audioEngine.unlock();

  const navBtn = e.target.closest("[data-nav-tab]");
  if (navBtn) {
    switchTab(navBtn.dataset.navTab);
    return;
  }

  const el = e.target.closest("[data-action]");
  if (!el) return;
  // Let checkbox/select/file inputs handle via `change` event
  if (el.tagName === "INPUT" || el.tagName === "SELECT") return;

  const act = el.dataset.action;
  const state = store.getState();

  switch (act) {
    case "switch-tab":
      switchTab(el.dataset.tab);
      break;
    case "toggle-clock-mode":
      audioEngine.playUiTick(1520);
      store.setState((prev) => ({ ...prev, clockMode: prev.clockMode === "analog" ? "digital" : "analog" }));
      renderView(false);
      break;
    case "set-layout": {
      const nextLayout = el.dataset.layout;
      if (state.layout === nextLayout) break;
      guillotineFX.start(() => {
        store.setState((prev) => ({ ...prev, layout: nextLayout }));
        renderView(true);
      });
      break;
    }
    case "set-island-pos":
      store.setState((prev) => ({ ...prev, islandPosition: el.dataset.pos }));
      renderView(false);
      toast("Dynamic Island anchor", `Set to ${el.dataset.pos}.`);
      break;
    case "set-island-style":
      store.setState((prev) => ({ ...prev, islandStyle: el.dataset.style }));
      renderView(false);
      toast("Dynamic Island style", el.dataset.style === "split" ? "V4 · Split Telemetry" : "V3 · Obsidian Notch");
      break;
    case "set-island-expand":
      store.setState((prev) => ({ ...prev, islandExpand: el.dataset.expand }));
      renderView(false);
      toast("Dynamic Island expand", `Set to ${el.dataset.expand}.`);
      break;
    case "open-island": {
      if (!getActiveRunningTimer(state)) {
        toast("Dynamic Island", "Start a timer first to activate Dynamic Island.");
        break;
      }
      openNativeIsland().then((ok) => {
        if (!ok) toast("Dynamic Island", "Native always-on-top island is available in the desktop app.");
      });
      break;
    }
    case "toggle-islamic":
      audioEngine.playUiTick(1480);
      store.setState((prev) => ({ ...prev, islamicMode: !prev.islamicMode }));
      renderView(false);
      if (store.getState().islamicMode) syncPrayerTimes();
      break;
    case "set-hijri-offset": {
      const off = parseInt(el.dataset.offset, 10) || 0;
      store.setState((prev) => ({ ...prev, offset: off }));
      renderView(false);
      break;
    }
    case "prayer-mode": {
      const mode = el.dataset.mode === "manual" ? "manual" : "auto";
      store.setState((prev) => ({ ...prev, prayerLocation: { ...prev.prayerLocation, mode } }));
      renderView(false);
      syncPrayerTimes({ force: true });
      break;
    }
    case "prayer-refresh":
      syncPrayerTimes({ force: true });
      break;
    case "cal-shift": {
      const delta = parseInt(el.dataset.delta, 10) || 0;
      let m = ui.calMonth + delta;
      let y = ui.calYear;
      if (m < 1) { m = 12; y--; }
      if (m > 12) { m = 1; y++; }
      ui.calMonth = m;
      ui.calYear = y;
      renderView(false);
      break;
    }
    case "cal-today": {
      const nowYmd = ymdOf(dnOfDate(new Date()));
      ui.calYear = nowYmd.y;
      ui.calMonth = nowYmd.m;
      ui.selectedIso = dnToISO(dnOfDate(new Date()));
      renderView(false);
      break;
    }
    case "cal-select": {
      ui.selectedIso = el.dataset.iso;
      const d = ymdOf(isoToDn(ui.selectedIso));
      ui.calYear = d.y;
      ui.calMonth = d.m;
      renderView(false);
      break;
    }
    case "cal-color":
      ui.calNewColor = el.dataset.color;
      renderView(false);
      break;
    case "cal-del-date":
      store.setState((prev) => ({
        ...prev,
        customDates: prev.customDates.filter((d) => d.id !== el.dataset.dateId)
      }));
      renderView(false);
      break;

    // Tasks T06 actions
    case "toggle-quick-add":
      ui.showQuickAdd = !ui.showQuickAdd;
      renderView(false);
      if (ui.showQuickAdd) document.getElementById("quick-task-input")?.focus();
      break;
    case "toggle-task":
      store.setState((prev) => ({ ...prev, categories: toggleTaskDone(prev.categories, el.dataset.taskId) }));
      renderView(false);
      break;
    case "tasks-toggle-shelf":
      store.setState((prev) => ({ ...prev, taskShelfOpen: !prev.taskShelfOpen }));
      renderView(false);
      break;
    case "tasks-cols":
      store.setState((prev) => ({ ...prev, taskDeckColumns: parseInt(el.dataset.cols, 10) || 2 }));
      renderView(false);
      break;
    case "tasks-toggle-new-deck":
      ui.showNewDeck = !ui.showNewDeck;
      renderView(false);
      if (ui.showNewDeck) document.getElementById("new-deck-name")?.focus();
      break;
    case "tasks-filter":
      ui.taskFilter = el.dataset.filter;
      renderView(false);
      break;
    case "tasks-active-deck":
      ui.activeDeckId = el.dataset.deckId;
      renderView(false);
      break;
    case "deck-move": {
      const idx = state.categories.findIndex((c) => c.id === el.dataset.deckId);
      const nextIdx = idx + (parseInt(el.dataset.dir, 10) || 0);
      if (idx >= 0 && nextIdx >= 0 && nextIdx < state.categories.length) {
        const targetId = state.categories[nextIdx].id;
        store.setState((prev) => ({ ...prev, categories: reorderDecks(prev.categories, el.dataset.deckId, targetId) }));
        renderView(false);
      }
      break;
    }
    case "deck-span": {
      const dk = state.categories.find((c) => c.id === el.dataset.deckId);
      if (dk) {
        store.setState((prev) => ({
          ...prev,
          categories: updateDeckFlags(prev.categories, dk.id, { span: dk.span === 2 ? 1 : 2 })
        }));
        renderView(false);
      }
      break;
    }
    case "deck-frame": {
      const dk = state.categories.find((c) => c.id === el.dataset.deckId);
      if (dk) {
        store.setState((prev) => ({
          ...prev,
          categories: updateDeckFlags(prev.categories, dk.id, { priorityFrame: !dk.priorityFrame })
        }));
        renderView(false);
      }
      break;
    }
    case "deck-rename":
      ui.renamingDeckId = ui.renamingDeckId === el.dataset.deckId ? null : el.dataset.deckId;
      renderView(false);
      document.getElementById("rename-deck-inp")?.focus();
      break;
    case "deck-collapse": {
      const dk = state.categories.find((c) => c.id === el.dataset.deckId);
      if (dk) {
        store.setState((prev) => ({
          ...prev,
          categories: updateDeckFlags(prev.categories, dk.id, { collapsed: !dk.collapsed })
        }));
        renderView(false);
      }
      break;
    }
    case "deck-delete":
      store.setState((prev) => ({ ...prev, categories: deleteDeck(prev.categories, el.dataset.deckId, { migrateTasks: true }) }));
      if (ui.activeDeckId === el.dataset.deckId) ui.activeDeckId = "ALL";
      renderView(false);
      toast("Deck removed", "Remaining tasks migrated safely.");
      break;
    case "task-cycle-prio": {
      const found = findTaskById(state.categories, el.dataset.taskId);
      if (found) {
        const nextP = found.task.priority === "HIGH" ? "MED" : found.task.priority === "MED" ? "LOW" : "HIGH";
        store.setState((prev) => ({ ...prev, categories: updateTask(prev.categories, el.dataset.taskId, { priority: nextP }) }));
        renderView(false);
      }
      break;
    }
    case "bind-task":
      store.setState((prev) => ({ ...prev, boundTaskId: el.dataset.taskId || null }));
      renderView(false);
      break;
    case "task-drawer":
      ui.editingTaskId = ui.editingTaskId === el.dataset.taskId ? null : el.dataset.taskId;
      renderView(false);
      break;
    case "delete-subtask":
      store.setState((prev) => ({ ...prev, categories: deleteSubtask(prev.categories, el.dataset.taskId, el.dataset.subId) }));
      renderView(false);
      break;
    case "task-nudge": {
      const dk = state.categories.find((c) => c.id === el.dataset.deckId);
      if (dk) {
        const idx = dk.tasks.findIndex((t) => t.id === el.dataset.taskId);
        const dir = parseInt(el.dataset.dir, 10) || 0;
        const targetIdx = idx + dir;
        if (idx >= 0 && targetIdx >= 0 && targetIdx < dk.tasks.length) {
          store.setState((prev) => ({ ...prev, categories: moveTask(prev.categories, el.dataset.taskId, dk.id, targetIdx) }));
          renderView(false);
        }
      }
      break;
    }
    case "task-alert": {
      const found = findTaskById(state.categories, el.dataset.taskId);
      if (found) {
        store.setState((prev) => ({ ...prev, categories: updateTask(prev.categories, el.dataset.taskId, { alert: !found.task.alert }) }));
        renderView(false);
      }
      break;
    }
    case "task-delete":
      store.setState((prev) => ({
        ...prev,
        boundTaskId: prev.boundTaskId === el.dataset.taskId ? null : prev.boundTaskId,
        categories: deleteTask(prev.categories, el.dataset.taskId)
      }));
      renderView(false);
      break;

    // Timer Studio actions
    case "timer-toggle": {
      const g = state.timerGroups.find((x) => x.id === el.dataset.timerId);
      if (!g) break;
      const cur = ui.getTimerRuntime(g);
      ui.timerRuntimes[g.id] = cur.running ? pauseTimer(cur, Date.now()) : startTimer(g, cur, Date.now());
      persistTimerRuntimes();
      renderView(false);
      break;
    }
    case "timer-reset": {
      const g = state.timerGroups.find((x) => x.id === el.dataset.timerId);
      if (!g) break;
      ui.timerRuntimes[g.id] = resetTimer(g);
      audioEngine.stopAllSound();
      persistTimerRuntimes();
      renderView(false);
      break;
    }
    case "timer-jump-step": {
      const g = state.timerGroups.find((x) => x.id === el.dataset.timerId);
      const stepIdx = parseInt(el.dataset.step, 10);
      if (!g || !g.steps[stepIdx]) break;
      ui.timerRuntimes[g.id] = {
        step: stepIdx,
        remaining: g.steps[stepIdx].secs,
        targetEnd: 0,
        running: false,
        done: false
      };
      persistTimerRuntimes();
      renderView(false);
      break;
    }
    case "timer-select":
      ui.activeTimerId = el.dataset.timerId;
      renderView(false);
      break;
    case "timer-pin":
      store.setState((prev) => ({ ...prev, pinnedTimerId: el.dataset.timerId }));
      renderView(false);
      break;
    case "timer-delete":
      delete ui.timerRuntimes[el.dataset.timerId];
      store.setState((prev) => {
        const nextGroups = prev.timerGroups.filter((g) => g.id !== el.dataset.timerId);
        return {
          ...prev,
          timerGroups: nextGroups,
          pinnedTimerId: prev.pinnedTimerId === el.dataset.timerId ? (nextGroups[0]?.id || null) : prev.pinnedTimerId
        };
      });
      renderView(false);
      break;
    case "timer-open-modal":
      openPresetModal();
      break;
    case "pm-close":
      closePresetModal();
      break;
    case "pm-type":
      if (ui.presetDraft) {
        syncPresetDraftInputs();
        ui.presetDraft.type = el.dataset.type === "sequence" ? "sequence" : "single";
        if (ui.presetDraft.type === "sequence" && ui.presetDraft.steps.length < 2) {
          ui.presetDraft.steps.push({ name: "Break", dur: "5m" });
        }
        renderPresetModal();
      }
      break;
    case "pm-add-step":
      if (ui.presetDraft) {
        syncPresetDraftInputs();
        ui.presetDraft.steps.push({ name: `Step ${ui.presetDraft.steps.length + 1}`, dur: "5m" });
        renderPresetModal();
      }
      break;
    case "pm-del-step":
      if (ui.presetDraft && ui.presetDraft.steps.length > 1) {
        syncPresetDraftInputs();
        ui.presetDraft.steps.splice(parseInt(el.dataset.stepIdx, 10), 1);
        renderPresetModal();
      }
      break;
    case "pm-tick30":
      if (ui.presetDraft) {
        syncPresetDraftInputs();
        ui.presetDraft.tick30 = !ui.presetDraft.tick30;
        renderPresetModal();
      }
      break;

    // Alarms A02 actions
    case "alarm-toggle-add":
      ui.alarmShowAdd = !ui.alarmShowAdd;
      ui.alarmFormError = "";
      renderView(false);
      break;
    case "alarm-draft-day": {
      const d = parseInt(el.dataset.day, 10);
      const has = ui.alarmDraftDays.includes(d);
      ui.alarmDraftDays = has ? ui.alarmDraftDays.filter((x) => x !== d) : [...ui.alarmDraftDays, d].sort();
      renderView(false);
      break;
    }
    case "toggle-alarm":
      store.setState((prev) => ({
        ...prev,
        alarms: prev.alarms.map((a) => (a.id === el.dataset.alarmId ? { ...a, enabled: !a.enabled } : a))
      }));
      renderView(false);
      break;
    case "alarm-toggle-day": {
      const dayNum = parseInt(el.dataset.day, 10);
      store.setState((prev) => ({
        ...prev,
        alarms: prev.alarms.map((a) => {
          if (a.id !== el.dataset.alarmId) return a;
          const curDays = a.daily !== false ? [0, 1, 2, 3, 4, 5, 6] : [...(a.days || [])];
          const nextDays = curDays.includes(dayNum)
            ? curDays.filter((x) => x !== dayNum)
            : [...curDays, dayNum].sort();
          const isDaily = nextDays.length === 7;
          return { ...a, daily: isDaily, days: isDaily ? [] : nextDays };
        })
      }));
      renderView(false);
      break;
    }
    case "alarm-preview": {
      const ring = el.dataset.ring === "preset" ? state.ringPreset : el.dataset.ring;
      audioEngine.playRing(ring);
      break;
    }
    case "alarm-delete":
      store.setState((prev) => ({ ...prev, alarms: prev.alarms.filter((a) => a.id !== el.dataset.alarmId) }));
      renderView(false);
      break;
    case "alarm-stop":
      stopAlarmRing();
      break;

    // Quotes actions
    case "next-quote":
      ui.quoteIdx = (ui.quoteIdx + 1) % QUOTES.length;
      renderView(false);
      break;
    case "quote-toggle-pause":
      ui.quotePaused = !ui.quotePaused;
      renderView(false);
      break;

    // Settings S03 actions
    case "preview-default-ring":
      audioEngine.playRing(state.ringPreset);
      break;
    case "stop-sound":
      audioEngine.stopAllSound();
      toast("Audio silenced", "All playback stopped.");
      break;
    case "delete-ringtone": {
      const rtId = el.dataset.rtId;
      audioEngine.rtDel(rtId).catch(() => {});
      store.setState((prev) => ({
        ...prev,
        ringtones: prev.ringtones.filter((r) => r.id !== rtId),
        ringPreset: prev.ringPreset === `rt:${rtId}` ? "chime" : prev.ringPreset
      }));
      renderView(false);
      break;
    }
    // Settings tabbed controls
    case "set-settings-tab":
      ui.settingsTab = el.dataset.tab || "display";
      renderView(false);
      break;
    case "set-notif-shell":
      store.setState((prev) => ({ ...prev, notifShell: el.dataset.shell }));
      renderView(false);
      break;
    case "set-notif-pos":
      store.setState((prev) => ({ ...prev, notifPosition: el.dataset.pos }));
      renderView(false);
      break;
    case "set-notif-color":
      store.setState((prev) => ({
        ...prev,
        notifColors: { ...(prev.notifColors || {}), [el.dataset.cat]: el.dataset.color }
      }));
      renderView(false);
      break;
    case "toggle-prayer-alert": {
      const pKey = el.dataset.prayer;
      store.setState((prev) => ({
        ...prev,
        prayerAlerts: {
          ...(prev.prayerAlerts || {}),
          [pKey]: prev.prayerAlerts?.[pKey] === false
        }
      }));
      renderView(false);
      break;
    }
    case "test-notif-cat": {
      const cKey = el.dataset.cat || "timer";
      const now = new Date();
      const curHM = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      if (cKey === "alarm") {
        const testAlarm = { id: "test-alarm", name: "TEST ALARM · TAHADJUD", time: curHM, ring: state.ringPreset };
        showAlert(`ALARM · ${testAlarm.name}`, `${curHM} · Ringing · Auto-snooze in 1m`, null, null, true, {
          cat: "alarm",
          alarmId: testAlarm.id,
          alarmState: "ringing",
          forceOverlay: true
        });
        startAlarmRing(testAlarm);
        break;
      }
      const samples = {
        timer: { title: "POMODORO · DEEP FOCUS", body: "25m focus session complete." },
        task: { title: `TASK DUE (${curHM})`, body: "Sample task reminder · Engineering" },
        prayer: { title: "WAKTU MAGHRIB", body: "17:58 · Kemenag Method 11 · Adzan" },
        date: { title: "AYYAMUL BIDH (13 RAJAB)", body: "Recommended Sunnah fasting day" }
      };
      const smp = samples[cKey] || samples.timer;
      showAlert(smp.title, smp.body, state.ringPreset, null, false, { cat: cKey, forceOverlay: true });
      break;
    }
    case "test-alert":
      showAlert("CHRONOS TEST ALERT", "Audio-synced 3-stage notification overlay active.", state.ringPreset, null, false, { cat: "timer", forceOverlay: true });
      break;
    case "backup-export": {
      const blob = new Blob([exportBackupJSON(state)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `chronos-v3-backup-${dnToISO(dnOfDate(new Date()))}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast("Backup exported", a.download);
      break;
    }
    case "check-update":
      runDesktopUpdateCheck(true);
      break;
    case "demo-shatter":
      shatterFX.start(null);
      break;
    case "demo-blind":
      guillotineFX.start(null);
      break;
    case "replay-boot":
      boot.start();
      break;
  }
});

document.addEventListener("change", (e) => {
  const el = e.target;
  const act = el.dataset?.action;
  if (!act) return;

  switch (act) {
    case "toggle-task":
      store.setState((prev) => ({ ...prev, categories: toggleTaskDone(prev.categories, el.dataset.taskId) }));
      renderView(false);
      break;
    case "toggle-subtask":
      store.setState((prev) => ({ ...prev, categories: toggleSubtask(prev.categories, el.dataset.taskId, el.dataset.subId) }));
      renderView(false);
      break;
    case "task-field":
      store.setState((prev) => ({ ...prev, categories: updateTask(prev.categories, el.dataset.taskId, { [el.dataset.field]: el.value }) }));
      renderView(false);
      break;
    case "task-move-deck":
      store.setState((prev) => ({ ...prev, categories: moveTask(prev.categories, el.dataset.taskId, el.value) }));
      renderView(false);
      break;
    case "timer-bind-select":
      store.setState((prev) => ({ ...prev, boundTaskId: el.value || null }));
      renderView(false);
      break;
    case "toggle-alarm":
      store.setState((prev) => ({
        ...prev,
        alarms: prev.alarms.map((a) => (a.id === el.dataset.alarmId ? { ...a, enabled: el.checked } : a))
      }));
      renderView(false);
      break;
    case "toggle-islamic":
      store.setState((prev) => ({ ...prev, islamicMode: el.checked }));
      renderView(false);
      if (el.checked) syncPrayerTimes();
      break;
    case "toggle-tick30":
      store.setState((prev) => ({ ...prev, tick30: el.checked }));
      break;
    case "toggle-notif-dnd":
      store.setState((prev) => ({ ...prev, notifDnd: el.checked }));
      toast(el.checked ? "Quiet Mode ON" : "Quiet Mode OFF", el.checked ? "Visual notification popups suppressed." : "Notifications resumed.");
      break;
    case "set-default-ring":
      store.setState((prev) => ({ ...prev, ringPreset: el.value }));
      audioEngine.playRing(el.value);
      break;
    case "set-volume": {
      const vol = parseInt(el.value, 10);
      store.setState((prev) => ({ ...prev, volume: vol }));
      audioEngine.playPreset("chime");
      break;
    }
    case "upload-ringtone": {
      const file = el.files?.[0];
      el.value = "";
      if (!file) return;
      if (file.size > RINGTONE_MAX_BYTES) {
        toast("File too large", "Limit is 10 MB per custom ringtone.");
        return;
      }
      const id = uid();
      const name = file.name.replace(/\.[^.]+$/, "");
      audioEngine.rtPut(id, file).then(() => {
        store.setState((prev) => ({
          ...prev,
          ringtones: [...prev.ringtones, { id, name, size: file.size, type: file.type || "" }]
        }));
        renderView(false);
        toast("Ringtone saved", name);
      }).catch(() => toast("Upload failed", "IndexedDB storage refused the file."));
      break;
    }
    case "backup-import": {
      const file = el.files?.[0];
      el.value = "";
      if (!file) return;
      const fr = new FileReader();
      fr.onload = () => {
        const res = importBackupJSON(String(fr.result || ""));
        if (!res.ok) {
          toast("Import failed", res.error);
          return;
        }
        store.setState(res.state);
        const restored = restoreTimersRuntime(res.state.timerGroups, res.state.tmrRun, Date.now());
        ui.timerRuntimes = restored.runtimes;
        renderView(false);
        toast("Backup imported", "Categories, dates, timers, alarms, and settings restored.");
      };
      fr.readAsText(file);
      break;
    }
    case "toggle-autostart":
      setAutostartEnabled(el.checked)
        .then((on) => {
          ui.autostartEnabled = !!on;
          toast(on ? "Autostart enabled" : "Autostart disabled", on ? "Launches hidden in tray on sign-in." : "Manual launch only.");
        })
        .catch(() => {
          renderView(false);
          toast("Autostart error", "Could not update Windows sign-in entry.");
        });
      break;
  }
});

document.addEventListener("input", (e) => {
  const el = e.target;
  const act = el.dataset?.action;
  if (act === "tasks-search") {
    ui.taskSearch = el.value;
    renderView(false);
    const inp = document.getElementById("tasks-deck-search");
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
  } else if (act === "cal-color-input") {
    ui.calNewColor = el.value;
  } else if (act === "set-notif-dwell") {
    const ms = Math.max(600, Math.min(2500, parseInt(el.value, 10) || 1500));
    const lbl = document.getElementById("set-dwell-num");
    if (lbl) lbl.textContent = `${(ms / 1000).toFixed(1)}s`;
    store.setState((prev) => ({ ...prev, notifDwellMs: ms }));
  } else if (act === "set-volume") {
    const lbl = document.getElementById("set-vol-num");
    if (lbl) lbl.textContent = `${el.value}%`;
  }
});

function syncPresetDraftInputs() {
  const modal = document.getElementById("preset-modal");
  if (!modal || !ui.presetDraft) return;
  const nameInp = modal.querySelector("#pm-name");
  if (nameInp) ui.presetDraft.name = nameInp.value;
  const ringSel = modal.querySelector("#pm-ring");
  if (ringSel) ui.presetDraft.ring = ringSel.value;
  modal.querySelectorAll('input[name="stepName"]').forEach((inp) => {
    const i = parseInt(inp.dataset.stepIdx, 10);
    if (ui.presetDraft.steps[i]) ui.presetDraft.steps[i].name = inp.value;
  });
  modal.querySelectorAll('input[name="stepDur"]').forEach((inp) => {
    const i = parseInt(inp.dataset.stepIdx, 10);
    if (ui.presetDraft.steps[i]) ui.presetDraft.steps[i].dur = inp.value;
  });
}

document.addEventListener("submit", (e) => {
  const form = e.target.closest("[data-form]");
  if (!form) return;
  e.preventDefault();
  const kind = form.dataset.form;
  const fd = new FormData(form);

  if (kind === "quick-task") {
    const title = String(fd.get("title") || "").trim();
    if (!title) return;
    store.setState((prev) => {
      let cats = prev.categories;
      if (cats.length === 0) {
        cats = createDeck(cats, { name: "Core" }).categories;
      }
      return { ...prev, categories: addTaskToDeck(cats, cats[0].id, { title, priority: "MED" }).categories };
    });
    ui.showQuickAdd = false;
    renderView(false);
  } else if (kind === "new-deck") {
    const name = String(fd.get("deckName") || "").trim();
    if (!name) return;
    store.setState((prev) => ({ ...prev, categories: createDeck(prev.categories, { name }).categories }));
    ui.showNewDeck = false;
    renderView(false);
  } else if (kind === "rename-deck") {
    const name = String(fd.get("deckName") || "").trim();
    if (name) {
      store.setState((prev) => ({ ...prev, categories: renameDeck(prev.categories, form.dataset.deckId, name) }));
    }
    ui.renamingDeckId = null;
    renderView(false);
  } else if (kind === "deck-add-task") {
    const title = String(fd.get("title") || "").trim();
    if (!title) return;
    const priority = String(fd.get("priority") || "MED");
    store.setState((prev) => ({
      ...prev,
      categories: addTaskToDeck(prev.categories, form.dataset.deckId, { title, priority }).categories
    }));
    renderView(false);
  } else if (kind === "add-subtask") {
    const text = String(fd.get("subtext") || "").trim();
    if (!text) return;
    store.setState((prev) => ({ ...prev, categories: addSubtask(prev.categories, form.dataset.taskId, text) }));
    renderView(false);
  } else if (kind === "cal-add-date") {
    const name = String(fd.get("evName") || "").trim();
    if (!name) {
      ui.calFormError = "Enter an event title before saving.";
      renderView(false);
      return;
    }
    ui.calFormError = "";
    store.setState((prev) => ({
      ...prev,
      customDates: [
        ...prev.customDates,
        {
          id: uid(),
          date: ui.selectedIso,
          time: String(fd.get("evTime") || ""),
          name,
          alert: true,
          ring: "bell",
          color: String(fd.get("evColor") || ui.calNewColor || "#ff2846")
        }
      ]
    }));
    renderView(false);
    toast("Important date saved", `${name} · ${ui.selectedIso}`);
  } else if (kind === "add-alarm") {
    const time = String(fd.get("time") || "");
    const name = String(fd.get("name") || "").trim() || "Alarm";
    const ring = String(fd.get("ring") || "preset");
    if (!/^\d{2}:\d{2}$/.test(time)) {
      ui.alarmFormError = "Pick a valid HH:MM time.";
      renderView(false);
      return;
    }
    const days = [...ui.alarmDraftDays].sort();
    const isDaily = days.length === 0 || days.length === 7;
    store.setState((prev) => ({
      ...prev,
      alarms: [...prev.alarms, { id: uid(), name, time, daily: isDaily, days: isDaily ? [] : days, enabled: true, ring, color: "" }]
    }));
    ui.alarmShowAdd = false;
    ui.alarmFormError = "";
    renderView(false);
    toast("Alarm armed", `${time} · ${name}`);
  } else if (kind === "preset-save") {
    syncPresetDraftInputs();
    const d = ui.presetDraft;
    const name = (d.name || "").trim() || "Custom Timer";
    const rawSteps = d.type === "single" ? d.steps.slice(0, 1) : d.steps;
    const steps = rawSteps.map((s, idx) => ({
      id: uid(),
      name: (s.name || "").trim() || `Step ${idx + 1}`,
      secs: Math.max(1, parseDur(s.dur) || 300)
    }));
    const newGroup = { id: uid(), name, type: d.type, ring: d.ring || "preset", color: "", tick30: !!d.tick30, steps };
    store.setState((prev) => ({
      ...prev,
      timerGroups: [...prev.timerGroups, newGroup],
      pinnedTimerId: prev.pinnedTimerId || newGroup.id
    }));
    ui.activeTimerId = newGroup.id;
    ui.timerRuntimes[newGroup.id] = createTimerRuntime(newGroup);
    closePresetModal();
    renderView(false);
    toast("Preset created", `${name} · ${steps.length} step(s)`);
  } else if (kind === "prayer-city") {
    const city = String(fd.get("city") || "").trim() || "Jakarta";
    const country = String(fd.get("country") || "").trim() || "Indonesia";
    store.setState((prev) => ({
      ...prev,
      prayerLocation: { ...prev.prayerLocation, mode: "manual", city, country }
    }));
    toast("Prayer city updated", `${city}, ${country}`);
    syncPrayerTimes({ force: true });
  }
});

/* =========================================================================
   TAURI DESKTOP HOOKS & BOOT SEQUENCE
   ========================================================================= */
async function runDesktopUpdateCheck(manual = false) {
  if (!ui.inTauri || ui.updateBusy) return;
  ui.updateBusy = true;
  if (manual) {
    ui.updateStatus = "Checking for updates...";
    if (ui.activeTab === "settings") renderView(false);
  }
  try {
    const r = await checkDesktopUpdate();
    if (!r || !r.available) {
      ui.updateStatus = `Up to date · v${APP_VERSION}`;
    } else {
      ui.updateStatus = `v${r.version} available`;
      if (manual && confirm(`Chronos v${r.version} is available. Download and install now?`)) {
        ui.updateStatus = `Installing v${r.version}...`;
        if (ui.activeTab === "settings") renderView(false);
        await installDesktopUpdate();
      }
    }
  } catch (err) {
    ui.updateStatus = `Update check failed: ${err?.message || err}`;
  } finally {
    ui.updateBusy = false;
    if (ui.activeTab === "settings") renderView(false);
  }
}

function buildIslandPayload(state, group, rt) {
  const step = group.steps[rt.step] || group.steps[0];
  const pct = step && step.secs > 0 ? Math.round(((step.secs - rt.remaining) / step.secs) * 100) : 0;
  const bound = state.boundTaskId ? findTaskById(state.categories, state.boundTaskId) : null;
  return {
    digits: fmtSecs(rt.remaining),
    remaining: rt.remaining,
    label: step ? step.name : "Chronos",
    preset: group.name,
    task: bound ? bound.task.title : "",
    taskDone: bound ? !!bound.task.done : false,
    running: !!rt.running,
    pct,
    steps: (group.steps || []).map((st) => ({ name: st.name, secs: st.secs })),
    stepIdx: rt.step || 0
  };
}

function getActiveRunningTimer(state = store.getState()) {
  const groups = state.timerGroups || [];
  const pinned = groups.find((g) => g.id === state.pinnedTimerId);
  if (pinned) {
    const rt = ui.getTimerRuntime(pinned);
    if (rt?.running) return { group: pinned, rt };
  }
  for (const g of groups) {
    const rt = ui.getTimerRuntime(g);
    if (rt?.running) return { group: g, rt };
  }
  return null;
}

function openNativeIsland() {
  const state = store.getState();
  const active = getActiveRunningTimer(state);
  if (!active) return Promise.resolve(false);
  const { group, rt } = active;
  ui.islandTimerId = group.id;
  return invokeIslandCommand("show_island", {
    position: state.islandPosition,
    style: state.islandStyle || "notch",
    expandMode: state.islandExpand || "hover",
    payload: buildIslandPayload(state, group, rt)
  });
}

let cancelActiveOverlayAudio = null;

// Rust triggers this right when an overlay card actually starts showing (FIFO queue sync!)
window.__chronosOverlayPresented = (id) => {
  const entry = overlayAudioMap.get(id);
  if (!entry) return;
  overlayAudioMap.delete(id);
  activeOverlayAudioId = id;
  if (cancelActiveOverlayAudio) {
    cancelActiveOverlayAudio();
    cancelActiveOverlayAudio = null;
  }
  cancelActiveOverlayAudio = playNotificationAudioSynced(entry.ring, entry.dwellMs, {
    onDuration: (cardDurMs) => {
      if (activeOverlayAudioId === id) {
        updateDesktopOverlay({ durationMs: cardDurMs });
      }
    },
    onDone: () => {
      if (activeOverlayAudioId === id) {
        activeOverlayAudioId = null;
        closeDesktopOverlay();
      }
    }
  });
};

// Allow Tauri Overlay window to dispatch quick actions cleanly back to main
window.__chronosNotifAction = (action, payload) => {
  if (action === "stop-alarm") {
    stopAlarmRing();
  } else if (action === "snooze") {
    enterAlarmSnooze(5, false);
  } else if (action === "dismiss") {
    if (cancelActiveOverlayAudio) { cancelActiveOverlayAudio(); cancelActiveOverlayAudio = null; }
    activeOverlayAudioId = null;
    if (!ui.ringingAlarm) audioEngine.stopAllSound();
  } else if (action === "mark-done" && payload?.taskId) {
    if (cancelActiveOverlayAudio) { cancelActiveOverlayAudio(); cancelActiveOverlayAudio = null; }
    activeOverlayAudioId = null;
    if (!ui.ringingAlarm) audioEngine.stopAllSound();
    store.setState((prev) => ({ ...prev, categories: toggleTaskDone(prev.categories, payload.taskId) }));
    renderView(false);
    toast("Task completed", payload.title || "Marked done.", { cat: "task" });
  } else if (action === "open-calendar") {
    if (cancelActiveOverlayAudio) { cancelActiveOverlayAudio(); cancelActiveOverlayAudio = null; }
    activeOverlayAudioId = null;
    if (!ui.ringingAlarm) audioEngine.stopAllSound();
    ui.activeTab = "calendar";
    renderView(true);
  } else if (action === "open-app") {
    if (cancelActiveOverlayAudio) { cancelActiveOverlayAudio(); cancelActiveOverlayAudio = null; }
    activeOverlayAudioId = null;
    if (!ui.ringingAlarm) audioEngine.stopAllSound();
  }
};

// Rust Minimize (-) and Close (X) hooks -> morph into Dynamic Island ONLY when a timer is actively running
window.__chronosOnMinimize = () => {
  openNativeIsland();
};
window.__chronosOnClose = () => {
  openNativeIsland();
};

// Allow Tauri Island window to dispatch actions cleanly back to main
window.__chronosIslandAction = (action) => {
  const act = String(action || "");
  if (act.startsWith("pos:")) {
    const pos = act.slice(4);
    store.setState((prev) => ({ ...prev, islandPosition: pos }));
    if (ui.activeTab === "settings") renderView(false);
    return;
  }
  const state = store.getState();
  if (act === "toggle-task") {
    if (!state.boundTaskId) return;
    store.setState((prev) => ({ ...prev, categories: toggleTaskDone(prev.categories, state.boundTaskId) }));
    renderView(false);
    updateLiveTickDOM();
    return;
  }
  const target =
    (ui.islandTimerId && state.timerGroups.find((g) => g.id === ui.islandTimerId)) ||
    state.timerGroups.find((g) => g.id === state.pinnedTimerId) ||
    state.timerGroups[0];
  if (!target) return;
  if (act.startsWith("jump-step:")) {
    const idx = parseInt(act.slice(10), 10);
    if (!Number.isInteger(idx) || idx < 0 || idx >= target.steps.length) return;
    const cur = ui.getTimerRuntime(target);
    const secs = target.steps[idx].secs;
    const nowMs = Date.now();
    ui.timerRuntimes[target.id] = {
      step: idx,
      remaining: secs,
      running: !!cur.running,
      done: false,
      targetEnd: cur.running ? nowMs + secs * 1000 : null,
      lastTickSec: null
    };
    persistTimerRuntimes();
    renderView(false);
    updateLiveTickDOM();
    return;
  }
  if (act === "toggle") {
    const cur = ui.getTimerRuntime(target);
    ui.timerRuntimes[target.id] = cur.running ? pauseTimer(cur, Date.now()) : startTimer(target, cur, Date.now());
    persistTimerRuntimes();
    renderView(false);
    updateLiveTickDOM();
  } else if (act === "restart") {
    ui.timerRuntimes[target.id] = resetTimer(target);
    audioEngine.stopAllSound();
    persistTimerRuntimes();
    renderView(false);
    updateLiveTickDOM();
  }
};

const boot = createDarkHourBoot({
  getState: () => store.getState(),
  transitionSFX,
  shatterFX,
  onComplete: () => {
    bootDone = true;
    renderView(true);
    checkAllAlerts();
    flushPendingAlerts();
  }
});

// Wire T06 Drag & Drop on #view-mount
const mountEl = document.getElementById("view-mount");
if (mountEl) {
  attachDeckDragController(mountEl, {
    onReorderDeck: (fromId, toId) => {
      store.setState((prev) => ({ ...prev, categories: reorderDecks(prev.categories, fromId, toId) }));
      renderView(false);
    },
    onMoveTask: (taskId, targetDeckId, targetTaskId, placeAfter) => {
      store.setState((prev) => {
        let targetIndex = null;
        if (targetTaskId) {
          const dk = prev.categories.find((c) => c.id === targetDeckId);
          if (dk) {
            const idx = dk.tasks.findIndex((t) => t.id === targetTaskId);
            if (idx >= 0) targetIndex = placeAfter ? idx + 1 : idx;
          }
        }
        return { ...prev, categories: moveTask(prev.categories, taskId, targetDeckId, targetIndex) };
      });
      renderView(false);
    }
  });
}

// Boot skip & global keyboard shortcuts
document.getElementById("boot-screen")?.addEventListener("dblclick", () => {
  if (boot.isActive()) boot.exit();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (ui.presetModalOpen) { closePresetModal(); return; }
    if (ui.ringingAlarm) { stopAlarmRing(); return; }
    if (boot.isActive()) { boot.exit(); return; }
    if (audioEngine.isSoundPlaying()) { audioEngine.stopAllSound(); return; }
  }
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
  if (e.key === "Enter" && boot.isActive()) boot.exit();
});

// Online/Offline listeners (strictly hides/shows Prayer Times in real time)
window.addEventListener("online", () => {
  ui.online = true;
  if (store.getState().islamicMode) syncPrayerTimes();
  else renderView(false);
});
window.addEventListener("offline", () => {
  ui.online = false;
  ui.prayerData = null;
  renderView(false);
});

// Wake/focus catch-up for timestamp-accurate timers & alarms
function syncNow() {
  tickAllTimers();
  checkAllAlerts();
  updateLiveTickDOM();
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) syncNow(); });
window.addEventListener("focus", syncNow);
window.addEventListener("pageshow", syncNow);

// 1Hz surgical live tick + 5s alert sweep
setInterval(() => {
  tickAllTimers();
  updateLiveTickDOM();
}, 1000);
setInterval(checkAllAlerts, 5000);

// Tauri startup status
if (ui.inTauri) {
  getAutostartStatus().then((on) => {
    if (on !== null) ui.autostartEnabled = on;
  });
  setTimeout(() => runDesktopUpdateCheck(false), 6000);
}

// Initial render + prayer sync + launch Dark Hour boot
renderView(false);
if (store.getState().islamicMode && ui.online) syncPrayerTimes();
if (store.migratedFromV1) {
  setTimeout(() => toast("Chronos v3.0 Upgraded", "All legacy chronos.v1 data preserved safely."), 2200);
}
boot.start();
