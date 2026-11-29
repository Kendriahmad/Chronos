import { G_DAYS, G_MON, G_MONTHS, MS } from "./constants.js";

export function pad(n) {
  return String(n).padStart(2, "0");
}

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

// Pure UTC day-number math (immune to DST shifts)
export function dn(y, m, d) {
  return Math.floor(Date.UTC(y, m - 1, d) / MS);
}

export function dnOfDate(dt) {
  return dn(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

export function dnToISO(n) {
  const dt = new Date(n * MS);
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function isoToDn(s) {
  const parts = String(s || "").split("-").map(Number);
  if (parts.length !== 3 || parts.some((p) => !Number.isFinite(p))) return null;
  return dn(parts[0], parts[1], parts[2]);
}

export function ymdOf(n) {
  const dt = new Date(n * MS);
  return {
    y: dt.getUTCFullYear(),
    m: dt.getUTCMonth() + 1,
    d: dt.getUTCDate(),
    wd: dt.getUTCDay()
  };
}

export function daysInG(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function relDay(n, todayDn) {
  const diff = n - todayDn;
  if (diff < 0) return Math.abs(diff) === 1 ? "yesterday" : `${Math.abs(diff)} days ago`;
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff < 7) return `in ${diff} days`;
  const g = ymdOf(n);
  return `${G_MON[g.m - 1]} ${g.d}`;
}

export function dueLabel(iso, todayDn = dnOfDate(new Date())) {
  const n = isoToDn(iso);
  if (n === null) return "";
  if (n < todayDn && todayDn - n < 365) {
    const g = ymdOf(n);
    return `${G_MON[g.m - 1]} ${g.d} (late)`;
  }
  const rel = relDay(n, todayDn);
  if (rel === "today" || rel === "tomorrow") return rel;
  const g = ymdOf(n);
  return `${G_MON[g.m - 1]} ${g.d}, ${g.y}`;
}

export function fmtFull(n) {
  const g = ymdOf(n);
  return `${G_DAYS[g.wd]}, ${G_MONTHS[g.m - 1]} ${g.d}, ${g.y}`;
}

export function minutesSince(hm, now) {
  if (!/^\d{2}:\d{2}$/.test(String(hm || ""))) return null;
  const [h, m] = hm.split(":").map((x) => parseInt(x, 10));
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return now.getHours() * 60 + now.getMinutes() - (h * 60 + m);
}
