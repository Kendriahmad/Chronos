import {
  DEFAULT_NOTIF_COLORS,
  DEFAULT_PRAYER_ALERTS,
  DEFAULT_PRAYER_LOCATION,
  DEFAULT_STATE,
  LS_BACKUP_KEY,
  LS_KEY,
  SCHEMA_VERSION,
  uid
} from "./constants.js";

const VALID_PRIORITIES = new Set(["HIGH", "MED", "LOW"]);
const VALID_LAYOUTS = new Set(["arcana", "eclipse"]);
const VALID_CLOCKS = new Set(["analog", "digital"]);
const VALID_ISLAND_POS = new Set(["top-center", "bottom-right", "draggable"]);
const VALID_ISLAND_STYLES = new Set(["notch", "split"]);
const VALID_ISLAND_EXPAND = new Set(["hover", "click"]);
const VALID_NOTIF_SHELLS = new Set(["n1", "n2", "n3", "n4"]);
const VALID_NOTIF_POS = new Set(["bottom-right", "top-right", "top-center"]);

function normalizeSubtasks(rawSubtasks) {
  if (!Array.isArray(rawSubtasks)) return [];
  return rawSubtasks
    .filter((st) => st && typeof st === "object")
    .map((st) => ({
      id: st.id || uid(),
      text: String(st.text ?? st.title ?? "").trim() || "(subtask)",
      done: !!st.done
    }));
}

function normalizeTask(t) {
  const prio = VALID_PRIORITIES.has(t?.priority) ? t.priority : "MED";
  return {
    id: t?.id || uid(),
    title: String(t?.title ?? t?.text ?? "(untitled)"),
    done: !!t?.done,
    due: t?.due || null,
    dueTime: t?.dueTime || "",
    alert: t?.alert !== false,
    color: t?.color || "",
    priority: prio,
    subtasks: normalizeSubtasks(t?.subtasks)
  };
}

function normalizeCategory(c, idx) {
  return {
    id: c?.id || uid(),
    name: String(c?.name || "Category"),
    deadline: !!c?.deadline,
    color: c?.color || "",
    span: c?.span === 2 ? 2 : 1,
    priorityFrame: !!c?.priorityFrame,
    collapsed: !!c?.collapsed,
    order: typeof c?.order === "number" ? c.order : idx,
    tasks: Array.isArray(c?.tasks) ? c.tasks.map(normalizeTask) : []
  };
}

function normalizeTimerGroup(g) {
  const rawSteps = Array.isArray(g?.steps) && g.steps.length
    ? g.steps
    : [{ id: uid(), name: "Focus", secs: 25 * 60 }];
  return {
    id: g?.id || uid(),
    name: String(g?.name || "Preset"),
    type: g?.type === "sequence" ? "sequence" : "single",
    ring: g?.ring || "preset",
    color: g?.color || "",
    tick30: g?.tick30 !== false,
    steps: rawSteps.map((s) => ({
      id: s?.id || uid(),
      name: String(s?.name || "Step"),
      secs: Math.max(1, parseInt(s?.secs, 10) || 300)
    }))
  };
}

function normalizeAlarm(a) {
  return {
    id: a?.id || uid(),
    name: String(a?.name || "Alarm"),
    time: /^\d{2}:\d{2}$/.test(String(a?.time || "")) ? a.time : "07:00",
    daily: a?.daily !== false,
    days: Array.isArray(a?.days)
      ? [...new Set(a.days.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort()
      : [],
    enabled: a?.enabled !== false,
    ring: a?.ring || "preset",
    color: a?.color || ""
  };
}

function normalizeCustomDate(d) {
  return {
    id: d?.id || uid(),
    date: String(d?.date || ""),
    time: d?.time || "",
    name: String(d?.name || "(untitled)"),
    alert: d?.alert !== false,
    ring: d?.ring || "bell",
    color: d?.color || ""
  };
}

/**
 * Safely upgrades any legacy `chronos.v1` state (or partial v3 state) into
 * the normalized Chronos v3.0 schema without losing a single legacy field.
 */
export function normalizeState(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const offset = typeof s.offset === "number" && Number.isFinite(s.offset)
    ? Math.max(-2, Math.min(2, Math.trunc(s.offset)))
    : 0;
  const volume = typeof s.volume === "number" && Number.isFinite(s.volume)
    ? Math.max(0, Math.min(100, Math.round(s.volume)))
    : 80;

  const categories = Array.isArray(s.categories)
    ? s.categories.map(normalizeCategory)
    : [];
  const timerGroups = Array.isArray(s.timerGroups)
    ? s.timerGroups.map(normalizeTimerGroup)
    : [];

  const prayerLoc = {
    ...DEFAULT_PRAYER_LOCATION,
    ...(s.prayerLocation && typeof s.prayerLocation === "object" ? s.prayerLocation : {})
  };
  prayerLoc.mode = prayerLoc.mode === "manual" ? "manual" : "auto";
  prayerLoc.method = typeof prayerLoc.method === "number" ? prayerLoc.method : 11;

  const deckCols = [1, 2, 3].includes(s.taskDeckColumns) ? s.taskDeckColumns : 2;

  return {
    ...DEFAULT_STATE,
    ...s,
    schemaVersion: SCHEMA_VERSION,
    theme: s.theme === "light" ? "light" : "dark",
    layout: VALID_LAYOUTS.has(s.layout) ? s.layout : "arcana",
    clockMode: VALID_CLOCKS.has(s.clockMode) ? s.clockMode : "analog",
    islamicMode: !!s.islamicMode,
    offset,
    alertImportant: s.alertImportant !== false,
    ringPreset: s.ringPreset || "chime",
    customAudio: s.customAudio || null,
    customAudioName: s.customAudioName || null,
    fired: s.fired && typeof s.fired === "object" ? { ...s.fired } : {},
    categories,
    customDates: Array.isArray(s.customDates)
      ? s.customDates.filter((d) => d && d.date).map(normalizeCustomDate)
      : [],
    notifAsked: !!s.notifAsked,
    timerGroups,
    pinnedTimerId: s.pinnedTimerId && timerGroups.some((g) => g.id === s.pinnedTimerId)
      ? s.pinnedTimerId
      : (timerGroups[0]?.id || null),
    boundTaskId: s.boundTaskId || null,
    ringtones: Array.isArray(s.ringtones)
      ? s.ringtones.map((r) => ({
          id: r?.id || uid(),
          name: String(r?.name || "Ringtone"),
          size: Number(r?.size) || 0,
          type: String(r?.type || "")
        }))
      : [],
    volume,
    tick30: s.tick30 !== false,
    tmrRun: s.tmrRun && typeof s.tmrRun === "object" ? { ...s.tmrRun } : {},
    alarms: Array.isArray(s.alarms) ? s.alarms.map(normalizeAlarm) : [],
    prayerLocation: prayerLoc,
    prayerCache: s.prayerCache && typeof s.prayerCache === "object" ? { ...s.prayerCache } : null,
    islandPosition: VALID_ISLAND_POS.has(s.islandPosition) ? s.islandPosition : "top-center",
    islandStyle: VALID_ISLAND_STYLES.has(s.islandStyle) ? s.islandStyle : "notch",
    islandExpand: VALID_ISLAND_EXPAND.has(s.islandExpand) ? s.islandExpand : "hover",
    notifShell: VALID_NOTIF_SHELLS.has(s.notifShell) ? s.notifShell : "n1",
    notifPosition: VALID_NOTIF_POS.has(s.notifPosition) ? s.notifPosition : "bottom-right",
    notifDnd: !!s.notifDnd,
    notifDwellMs:
      typeof s.notifDwellMs === "number" && Number.isFinite(s.notifDwellMs)
        ? Math.max(600, Math.min(2500, Math.round(s.notifDwellMs)))
        : 1500,
    notifColors: {
      ...DEFAULT_NOTIF_COLORS,
      ...(s.notifColors && typeof s.notifColors === "object" ? s.notifColors : {})
    },
    prayerAlerts: {
      ...DEFAULT_PRAYER_ALERTS,
      ...(s.prayerAlerts && typeof s.prayerAlerts === "object" ? s.prayerAlerts : {})
    },
    islandCoords:
      s.islandCoords &&
      typeof s.islandCoords.x === "number" &&
      typeof s.islandCoords.y === "number"
        ? { x: s.islandCoords.x, y: s.islandCoords.y }
        : null,
    taskDeckColumns: deckCols,
    taskShelfOpen: s.taskShelfOpen !== false
  };
}

/**
 * Loads `chronos.v1` from storage. When an unmigrated v1 payload (without `schemaVersion`)
 * is detected, writes a one-time backup snapshot to `chronos.v1.pre-v3-backup` before
 * returning the upgraded v3 state.
 */
export function loadState(storage = globalThis.localStorage) {
  let raw = null;
  let storageBroken = false;
  let migratedFromV1 = false;

  try {
    raw = storage ? storage.getItem(LS_KEY) : null;
  } catch {
    storageBroken = true;
  }

  let parsed = null;
  if (raw) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }

  if (parsed && typeof parsed === "object" && !parsed.schemaVersion) {
    migratedFromV1 = true;
    try {
      if (storage && !storage.getItem(LS_BACKUP_KEY)) {
        storage.setItem(LS_BACKUP_KEY, raw);
      }
    } catch {
      // Non-fatal: continue with normalized state
    }
  }

  return {
    state: normalizeState(parsed),
    storageBroken,
    migratedFromV1
  };
}

export function saveState(state, storage = globalThis.localStorage) {
  try {
    if (!storage) return { ok: false, error: "Storage unavailable" };
    storage.setItem(LS_KEY, JSON.stringify(state));
    return { ok: true, error: null };
  } catch (e) {
    return { ok: false, error: e?.name || e?.message || "Storage write refused" };
  }
}

export function exportBackupJSON(state) {
  return JSON.stringify(state, null, 2);
}

export function importBackupJSON(jsonText) {
  let obj = null;
  try {
    obj = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: "That file is not valid JSON.", state: null };
  }
  const looksValid =
    obj &&
    typeof obj === "object" &&
    (Array.isArray(obj.categories) ||
      Array.isArray(obj.customDates) ||
      Array.isArray(obj.timerGroups) ||
      Array.isArray(obj.alarms));
  if (!looksValid) {
    return { ok: false, error: "That does not look like a Chronos backup.", state: null };
  }
  return { ok: true, error: null, state: normalizeState(obj) };
}

export function createStore(storage = globalThis.localStorage) {
  const loaded = loadState(storage);
  let state = loaded.state;
  const listeners = new Set();

  function getState() {
    return state;
  }

  function persist() {
    return saveState(state, storage);
  }

  function setState(updater, { persistNow = true } = {}) {
    state = typeof updater === "function" ? updater(state) : normalizeState(updater);
    if (persistNow) persist();
    listeners.forEach((fn) => fn(state));
    return state;
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  return {
    getState,
    setState,
    persist,
    subscribe,
    storageBroken: loaded.storageBroken,
    migratedFromV1: loaded.migratedFromV1
  };
}
