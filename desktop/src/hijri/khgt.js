import { H_MONTHS } from "../core/constants.js";
import { daysInG, dn } from "../core/date.js";

/**
 * KHGT (Muhammadiyah) Hijri month starts, 1447-1451 H (60 months).
 * Rows: [hijriYear, monthIndex(0-11), startYear, startMonth(1-12), startDay, monthLength]
 * Source: khgt.muhammadiyah.or.id official calendars.
 */
export const KHGT = [
  [1447, 0, 2025, 6, 26, 30],
  [1447, 1, 2025, 7, 26, 29],
  [1447, 2, 2025, 8, 24, 30],
  [1447, 3, 2025, 9, 23, 30],
  [1447, 4, 2025, 10, 23, 29],
  [1447, 5, 2025, 11, 21, 30],
  [1447, 6, 2025, 12, 21, 30],
  [1447, 7, 2026, 1, 20, 29],
  [1447, 8, 2026, 2, 18, 30],
  [1447, 9, 2026, 3, 20, 29],
  [1447, 10, 2026, 4, 18, 30],
  [1447, 11, 2026, 5, 18, 29],
  [1448, 0, 2026, 6, 16, 29],
  [1448, 1, 2026, 7, 15, 30],
  [1448, 2, 2026, 8, 14, 29],
  [1448, 3, 2026, 9, 12, 30],
  [1448, 4, 2026, 10, 12, 29],
  [1448, 5, 2026, 11, 10, 30],
  [1448, 6, 2026, 12, 10, 30],
  [1448, 7, 2027, 1, 9, 30],
  [1448, 8, 2027, 2, 8, 29],
  [1448, 9, 2027, 3, 9, 30],
  [1448, 10, 2027, 4, 8, 29],
  [1448, 11, 2027, 5, 7, 30],
  [1449, 0, 2027, 6, 6, 29],
  [1449, 1, 2027, 7, 5, 29],
  [1449, 2, 2027, 8, 3, 30],
  [1449, 3, 2027, 9, 2, 29],
  [1449, 4, 2027, 10, 1, 30],
  [1449, 5, 2027, 10, 31, 29],
  [1449, 6, 2027, 11, 29, 30],
  [1449, 7, 2027, 12, 29, 30],
  [1449, 8, 2028, 1, 28, 29],
  [1449, 9, 2028, 2, 26, 30],
  [1449, 10, 2028, 3, 27, 30],
  [1449, 11, 2028, 4, 26, 29],
  [1450, 0, 2028, 5, 25, 30],
  [1450, 1, 2028, 6, 24, 29],
  [1450, 2, 2028, 7, 23, 29],
  [1450, 3, 2028, 8, 21, 30],
  [1450, 4, 2028, 9, 20, 29],
  [1450, 5, 2028, 10, 19, 29],
  [1450, 6, 2028, 11, 17, 30],
  [1450, 7, 2028, 12, 17, 30],
  [1450, 8, 2029, 1, 16, 29],
  [1450, 9, 2029, 2, 14, 30],
  [1450, 10, 2029, 3, 16, 30],
  [1450, 11, 2029, 4, 15, 30],
  [1451, 0, 2029, 5, 15, 29],
  [1451, 1, 2029, 6, 13, 30],
  [1451, 2, 2029, 7, 13, 29],
  [1451, 3, 2029, 8, 11, 29],
  [1451, 4, 2029, 9, 9, 30],
  [1451, 5, 2029, 10, 9, 29],
  [1451, 6, 2029, 11, 7, 29],
  [1451, 7, 2029, 12, 6, 30],
  [1451, 8, 2030, 1, 5, 30],
  [1451, 9, 2030, 2, 4, 29],
  [1451, 10, 2030, 3, 5, 30],
  [1451, 11, 2030, 4, 4, 30]
];

export const KHGT_INDEX = KHGT.map((r) => ({
  hy: r[0],
  mi: r[1],
  start: dn(r[2], r[3], r[4]),
  len: r[5]
}));

export const T_HY_LO = KHGT_INDEX[0].hy;
export const T_HY_HI = KHGT_INDEX[KHGT_INDEX.length - 1].hy;

const LEAP = [
  0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
  1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
  0, 0, 1, 0, 0, 1, 0, 0, 1, 0
];
const ANCHOR = dn(2025, 6, 26); // 1 Muharam 1447 H

export function rowOf(hy, mi) {
  for (let i = 0; i < KHGT_INDEX.length; i++) {
    if (KHGT_INDEX[i].hy === hy && KHGT_INDEX[i].mi === mi) return KHGT_INDEX[i];
  }
  return null;
}

export function hijriToDn(hy, mi, hd) {
  const r = rowOf(hy, mi);
  return r ? r.start + (hd - 1) : null;
}

function mlen(hy, mi) {
  if (mi !== 11) return mi % 2 === 0 ? 30 : 29;
  return LEAP[((hy % 30) + 30) % 30] ? 30 : 29;
}

function tabular(n) {
  let hy = 1447;
  let mi = 0;
  let hd = 1;
  let delta = n - ANCHOR;
  if (delta >= 0) {
    while (delta > 0) {
      const rem = mlen(hy, mi) - hd;
      if (delta <= rem) {
        hd += delta;
        delta = 0;
      } else {
        delta -= rem + 1;
        hd = 1;
        mi++;
        if (mi === 12) {
          mi = 0;
          hy++;
        }
      }
    }
  } else {
    while (delta < 0) {
      if (hd > 1) {
        const back = Math.min(hd - 1, -delta);
        hd -= back;
        delta += back;
      } else {
        mi--;
        if (mi < 0) {
          mi = 11;
          hy--;
        }
        hd = mlen(hy, mi);
      }
    }
  }
  return { hy, mi, hd, approx: true };
}

export function hijriOf(n) {
  for (let i = 0; i < KHGT_INDEX.length; i++) {
    const off = n - KHGT_INDEX[i].start;
    if (off >= 0 && off < KHGT_INDEX[i].len) {
      return { hy: KHGT_INDEX[i].hy, mi: KHGT_INDEX[i].mi, hd: off + 1, approx: false };
    }
  }
  return tabular(n);
}

export function hijriOfShown(n, offset = 0) {
  return hijriOf(n + (Number(offset) || 0));
}

export function hijriText(n, offset = 0) {
  const h = hijriOfShown(n, offset);
  return `${h.hd} ${H_MONTHS[h.mi]} ${h.hy} H${h.approx ? " ≈" : ""}`;
}

export function hijriSpanOfMonth(y, m, offset = 0) {
  const first = hijriOfShown(dn(y, m, 1), offset);
  const last = hijriOfShown(dn(y, m, daysInG(y, m)), offset);
  if (first.hy === last.hy && first.mi === last.mi) {
    return `${H_MONTHS[first.mi]} ${first.hy} H`;
  }
  return `${H_MONTHS[first.mi]} – ${H_MONTHS[last.mi]} ${last.hy} H`;
}

/**
 * Locked C06 Rule: Ayyamul Bidh fasting days are Hijri 13, 14, and 15
 * (excluding Ramadhan and 13 Zulhijah Hari Tasyrik if desired, or marked clearly).
 * In Chronos C06, Ayyamul Bidh highlights Hijri days 13-15 outside Ramadhan/13 Zulhijah.
 */
export function isAyyamulBidh(n, offset = 0) {
  const h = hijriOfShown(n, offset);
  if (h.mi === 8) return false; // Ramadhan is full-month obligatory fasting
  if (h.mi === 11 && h.hd === 13) return false; // 13 Zulhijah is Hari Tasyrik
  return h.hd >= 13 && h.hd <= 15;
}

const builtinByDn = {};
let builtinsReady = false;

function addB(n, name, type) {
  if (n === null || n === undefined) return;
  if (!builtinByDn[n]) builtinByDn[n] = [];
  builtinByDn[n].push({ name, type });
}

export function buildBuiltins() {
  if (builtinsReady) return builtinByDn;
  builtinsReady = true;

  for (let hy = T_HY_LO; hy <= T_HY_HI; hy++) {
    addB(hijriToDn(hy, 0, 1), `Islamic New Year ${hy} H`, "holiday");
    addB(hijriToDn(hy, 0, 9), "Tasua", "fasting");
    addB(hijriToDn(hy, 0, 10), "Asyuro", "fasting");
    addB(hijriToDn(hy, 2, 12), "Maulid Nabi Muhammad SAW", "holiday");
    addB(hijriToDn(hy, 6, 27), "Isra Mi'raj", "holiday");
    addB(hijriToDn(hy, 8, 1), "Awal Ramadhan", "holiday");
    addB(hijriToDn(hy, 8, 17), "Nuzulul Quran", "holiday");
    addB(hijriToDn(hy, 9, 1), "Idul Fitri", "holiday");
    addB(hijriToDn(hy, 11, 9), "Arafah", "holiday");
    addB(hijriToDn(hy, 11, 10), "Idul Adha", "holiday");
    for (let d = 11; d <= 13; d++) addB(hijriToDn(hy, 11, d), "Hari Tasyrik", "holiday");

    for (let mi = 0; mi < 12; mi++) {
      const r = rowOf(hy, mi);
      if (!r) continue;
      for (let hd = 1; hd <= r.len; hd++) {
        const dnv = hijriToDn(hy, mi, hd);
        if (mi === 8) addB(dnv, "Ramadhan", "fasting");
        else if (hd >= 13 && hd <= 15 && !(mi === 11 && hd === 13)) {
          addB(dnv, "Ayyamul Bidh", "fasting");
        }
      }
    }
  }

  const fixedHolidays = [
    [1, 1, "New Year's Day"],
    [5, 1, "Labour Day"],
    [6, 1, "Pancasila Day"],
    [8, 17, "Independence Day"],
    [12, 25, "Christmas Day"]
  ];
  for (let y = 2025; y <= 2031; y++) {
    fixedHolidays.forEach((f) => addB(dn(y, f[0], f[1]), f[2], "holiday"));
  }

  const movableHolidays = [
    [2026, 2, 17, "Chinese New Year 2569"],
    [2027, 2, 6, "Chinese New Year 2570"],
    [2026, 3, 19, "Nyepi (Balinese New Year)"],
    [2026, 4, 3, "Good Friday"],
    [2026, 4, 5, "Easter Sunday"],
    [2027, 3, 26, "Good Friday"],
    [2027, 3, 28, "Easter Sunday"]
  ];
  movableHolidays.forEach((f) => addB(dn(f[0], f[1], f[2]), f[3], "holiday"));

  return builtinByDn;
}

export function eventsOf(n) {
  buildBuiltins();
  return builtinByDn[n] || [];
}

export function isFasting(n) {
  return eventsOf(n).some((e) => e.type === "fasting");
}

export function isHoliday(n) {
  return eventsOf(n).some((e) => e.type === "holiday");
}
