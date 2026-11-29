import { describe, expect, it } from "vitest";
import { getQuoteDurationMs, QUOTES } from "../data/quotes.js";
import { alarmDaysLabel, evaluateAlarms, getNextAlarm } from "../timer/alarmEngine.js";
import {
  fmtSecs,
  parseDur,
  pauseTimer,
  restoreTimersRuntime,
  startTimer,
  tickTimer
} from "../timer/timerEngine.js";

describe("timer/timerEngine (timestamp-accurate sequence & sleep catch-up)", () => {
  it("formats and parses durations across English, colon, and Indonesian inputs", () => {
    expect(fmtSecs(90)).toBe("01:30");
    expect(fmtSecs(3665)).toBe("1:01:05");
    expect(parseDur("90s")).toBe(90);
    expect(parseDur("1h30m")).toBe(5400);
    expect(parseDur("1:30:00")).toBe(5400);
    expect(parseDur("15 menit")).toBe(900);
    expect(parseDur("nonsense")).toBeNull();
  });

  it("triggers 30s tick only when visible second decrements inside final 30s", () => {
    const group = { id: "g1", name: "Focus", type: "single", tick30: true, steps: [{ id: "s1", name: "Work", secs: 35 }] };
    const t0 = 1_700_000_000_000;
    let rt = startTimer(group, null, t0);

    // At +5s -> 30s left (decremented from 35 -> 30): should tick
    let res = tickTimer(group, rt, t0 + 5000);
    expect(res.runtime.remaining).toBe(30);
    expect(res.shouldTick30).toBe(true);

    // Same second repeat (350ms worker beat): should NOT double-tick
    res = tickTimer(group, res.runtime, t0 + 5350);
    expect(res.runtime.remaining).toBe(30);
    expect(res.shouldTick30).toBe(false);
  });

  it("catches up across multi-step sequences after long background sleep", () => {
    const seq = {
      id: "seq1",
      name: "Pomodoro",
      type: "sequence",
      steps: [
        { id: "s1", name: "Focus", secs: 60 },
        { id: "s2", name: "Break", secs: 30 },
        { id: "s3", name: "Review", secs: 60 }
      ]
    };
    const t0 = 1_700_000_000_000;
    const rt = startTimer(seq, null, t0);

    // Wake up 100s later -> Focus (60s) and Break (30s) both finished; Review has 50s left!
    const wake = tickTimer(seq, rt, t0 + 100_000);
    expect(wake.finishedSteps.map((s) => s.name)).toEqual(["Focus", "Break"]);
    expect(wake.runtime.step).toBe(2);
    expect(wake.runtime.remaining).toBe(50);
    expect(wake.runtime.running).toBe(true);

    const paused = pauseTimer(wake.runtime, t0 + 110_000);
    expect(paused.running).toBe(false);
    expect(paused.remaining).toBe(40);
  });

  it("detects overdue restored timers cleanly", () => {
    const groups = [{ id: "g1", type: "single", steps: [{ id: "s1", name: "Focus", secs: 300 }] }];
    const now = 2_000_000;
    const { lateIds } = restoreTimersRuntime(
      groups,
      { g1: { step: 0, remaining: 50, targetEnd: now - 5000, running: true, done: false } },
      now
    );
    expect(lateIds).toEqual(["g1"]);
  });
});

describe("timer/alarmEngine & quotes cadence", () => {
  it("rings matching alarms, suppresses duplicates, and marks >120m late alarms as missed", () => {
    const alarms = [
      { id: "a1", name: "Subuh", time: "04:30", daily: true, days: [], enabled: true },
      { id: "a2", name: "Standup", time: "09:00", daily: false, days: [5], enabled: true }, // Friday
      { id: "a3", name: "Disabled", time: "09:00", daily: true, days: [], enabled: false }
    ];
    // 2026-11-27 is a Friday at 09:05
    const friday0905 = new Date(2026, 10, 27, 9, 5, 0);
    const { toRing, toMiss } = evaluateAlarms(alarms, {}, friday0905);

    expect(toRing.map((x) => x.alarm.id)).toEqual(["a2"]);
    expect(toMiss.map((x) => x.alarm.id)).toEqual(["a1"]);

    // Firing again with keys recorded produces nothing
    const fired = { [toRing[0].firedKey]: 1, [toMiss[0].firedKey]: 1 };
    const second = evaluateAlarms(alarms, fired, friday0905);
    expect(second.toRing).toEqual([]);
    expect(second.toMiss).toEqual([]);
  });

  it("formats weekday labels and finds next upcoming alarm", () => {
    expect(alarmDaysLabel({ daily: false, days: [1, 2, 3, 4, 5] })).toBe("Weekdays");
    expect(alarmDaysLabel({ daily: false, days: [0, 6] })).toBe("Weekends");

    const now = new Date(2026, 10, 27, 20, 0, 0);
    const next = getNextAlarm(
      [{ id: "a1", name: "Morning", time: "06:00", daily: true, days: [], enabled: true }],
      now
    );
    expect(next.alarm.id).toBe("a1");
    expect(next.minsUntil).toBe(600);
  });

  it("maintains >=5s adaptive quote cadence across all 50 quotes", () => {
    expect(QUOTES.length).toBeGreaterThanOrEqual(50);
    for (const q of QUOTES) {
      expect(getQuoteDurationMs(q.t)).toBeGreaterThanOrEqual(5000);
    }
  });
});
