import { G_DAYS_SHORT } from "../core/constants.js";
import { dnOfDate, dnToISO, minutesSince } from "../core/date.js";

export const ALARM_MISSED_WINDOW_MINS = 120;

export function alarmDaysLabel(alarm) {
  if (alarm?.daily !== false) return "Daily";
  const d = [...(alarm?.days || [])].sort((a, b) => a - b);
  if (!d.length) return "No days";
  if (d.length === 7) return "Daily";
  if (d.join(",") === "1,2,3,4,5") return "Weekdays";
  if (d.join(",") === "0,6") return "Weekends";
  return d.map((n) => G_DAYS_SHORT[n]).join(", ");
}

/**
 * Pure alarm evaluator matching v2.2.0 semantics:
 * - Fires once per day (`alarm:<id>@YYYY-MM-DD`).
 * - Alarms late by > 120 minutes are reported as missed (`alarmmiss:<id>@YYYY-MM-DD`) instead of ringing late.
 */
export function evaluateAlarms(alarms, firedMap = {}, now = new Date()) {
  const todayISO = dnToISO(dnOfDate(now));
  const toRing = [];
  const toMiss = [];

  for (const a of alarms || []) {
    if (!a.enabled) continue;
    if (a.daily === false && !(a.days || []).includes(now.getDay())) continue;

    const late = minutesSince(a.time, now);
    if (late === null || late < 0) continue;

    if (late > ALARM_MISSED_WINDOW_MINS) {
      const missKey = `alarmmiss:${a.id}@${todayISO}`;
      if (!firedMap[missKey]) {
        toMiss.push({ alarm: a, firedKey: missKey, lateMins: late });
      }
      continue;
    }

    const ringKey = `alarm:${a.id}@${todayISO}`;
    if (!firedMap[ringKey]) {
      toRing.push({ alarm: a, firedKey: ringKey, lateMins: late });
    }
  }

  return { toRing, toMiss };
}

export function getNextAlarm(alarms, now = new Date()) {
  let best = null;
  for (const a of alarms || []) {
    if (a.enabled === false) continue;
    const parts = String(a.time || "").split(":");
    if (parts.length !== 2) continue;
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (!Number.isInteger(h) || !Number.isInteger(m)) continue;

    for (let d = 0; d < 8; d++) {
      const cand = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + d,
        h,
        m,
        0,
        0
      );
      if (a.daily === false && !(a.days || []).includes(cand.getDay())) continue;
      if (cand.getTime() <= now.getTime()) continue;
      if (!best || cand < best.when) best = { when: cand, alarm: a };
      break;
    }
  }

  if (!best) return null;
  const minsUntil = Math.max(1, Math.round((best.when.getTime() - now.getTime()) / 60000));
  const rel =
    minsUntil < 60
      ? `in ${minsUntil}m`
      : minsUntil < 1440
        ? `in ${Math.floor(minsUntil / 60)}h ${minsUntil % 60}m`
        : `in ${Math.round(minsUntil / 1440)}d`;

  return {
    alarm: best.alarm,
    when: best.when,
    minsUntil,
    countdownText: rel,
    label: `Next alarm · ${best.alarm.time} ${best.alarm.name} (${rel})`
  };
}
