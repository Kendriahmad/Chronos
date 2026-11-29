import { describe, expect, it } from "vitest";
import { LS_BACKUP_KEY, LS_KEY, SCHEMA_VERSION } from "../core/constants.js";
import { dn, dnToISO, dueLabel, isoToDn, minutesSince, relDay } from "../core/date.js";
import {
  createStore,
  exportBackupJSON,
  importBackupJSON,
  loadState,
  normalizeState
} from "../core/state.js";

function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

describe("core/state & chronos.v1 safe migration", () => {
  it("preserves all legacy chronos.v1 data and snapshots pre-v3 backup once", () => {
    const legacyV1 = {
      theme: "dark",
      offset: 1,
      alertImportant: true,
      ringPreset: "bell",
      volume: 65,
      tick30: false,
      categories: [
        {
          id: "cat-1",
          name: "Study",
          deadline: true,
          color: "#3b82f6",
          tasks: [
            {
              id: "t-1",
              title: "Read chapter 4",
              done: false,
              due: "2026-11-30",
              dueTime: "09:00",
              alert: true,
              color: "#ef4444"
            }
          ]
        }
      ],
      customDates: [
        { id: "cd-1", date: "2026-12-01", time: "14:00", name: "Exam", alert: true, ring: "chime", color: "#22c55e" }
      ],
      timerGroups: [
        {
          id: "tg-1",
          name: "Pomodoro",
          type: "sequence",
          ring: "preset",
          tick30: true,
          steps: [
            { id: "s1", name: "Focus", secs: 1500 },
            { id: "s2", name: "Break", secs: 300 }
          ]
        }
      ],
      alarms: [
        { id: "al-1", name: "Wake", time: "05:00", daily: false, days: [1, 3, 5], enabled: true, ring: "bell", color: "" }
      ],
      ringtones: [{ id: "rt1", name: "Adzan", size: 204800, type: "audio/mpeg" }]
    };

    const raw = JSON.stringify(legacyV1);
    const storage = makeMemoryStorage({ [LS_KEY]: raw });
    const { state, migratedFromV1, storageBroken } = loadState(storage);

    expect(storageBroken).toBe(false);
    expect(migratedFromV1).toBe(true);
    expect(storage.getItem(LS_BACKUP_KEY)).toBe(raw);

    expect(state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(state.islamicMode).toBe(false); // neutral by default
    expect(state.layout).toBe("arcana");
    expect(state.clockMode).toBe("analog");
    expect(state.offset).toBe(1);
    expect(state.volume).toBe(65);
    expect(state.tick30).toBe(false);

    // Categories -> T06 decks with preserved task fields + new defaults
    expect(state.categories).toHaveLength(1);
    expect(state.categories[0].name).toBe("Study");
    expect(state.categories[0].span).toBe(1);
    expect(state.categories[0].tasks[0]).toMatchObject({
      id: "t-1",
      title: "Read chapter 4",
      due: "2026-11-30",
      dueTime: "09:00",
      priority: "MED",
      subtasks: []
    });

    expect(state.customDates).toHaveLength(1);
    expect(state.timerGroups[0].steps).toHaveLength(2);
    expect(state.pinnedTimerId).toBe("tg-1");
    expect(state.alarms[0].days).toEqual([1, 3, 5]);
    expect(state.ringtones[0].name).toBe("Adzan");
  });

  it("handles corrupted JSON gracefully without throwing", () => {
    const storage = makeMemoryStorage({ [LS_KEY]: "{bad-json" });
    const { state, storageBroken } = loadState(storage);
    expect(storageBroken).toBe(false);
    expect(state.categories).toEqual([]);
    expect(state.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it("round-trips backup export/import and rejects invalid payloads", () => {
    const s = normalizeState({
      islamicMode: true,
      categories: [{ id: "c1", name: "Core", tasks: [{ id: "t1", title: "Ship v3", priority: "HIGH" }] }]
    });
    const json = exportBackupJSON(s);
    const okRes = importBackupJSON(json);
    expect(okRes.ok).toBe(true);
    expect(okRes.state.islamicMode).toBe(true);
    expect(okRes.state.categories[0].tasks[0].priority).toBe("HIGH");

    expect(importBackupJSON("not-json").ok).toBe(false);
    expect(importBackupJSON(JSON.stringify({ hello: "world" })).ok).toBe(false);
  });

  it("store notifies subscribers and persists to storage", () => {
    const storage = makeMemoryStorage();
    const store = createStore(storage);
    let seen = null;
    const unsub = store.subscribe((next) => {
      seen = next.islamicMode;
    });
    store.setState((prev) => ({ ...prev, islamicMode: true }));
    expect(seen).toBe(true);
    expect(JSON.parse(storage.getItem(LS_KEY)).islamicMode).toBe(true);
    unsub();
  });
});

describe("core/date math", () => {
  it("converts between day-number and ISO reliably", () => {
    const n = dn(2026, 11, 27);
    expect(dnToISO(n)).toBe("2026-11-27");
    expect(isoToDn("2026-11-27")).toBe(n);
    expect(relDay(n, n)).toBe("today");
    expect(relDay(n + 1, n)).toBe("tomorrow");
    expect(dueLabel("2026-11-25", n)).toContain("(late)");
    expect(minutesSince("07:30", new Date(2026, 10, 27, 8, 15))).toBe(45);
  });
});
