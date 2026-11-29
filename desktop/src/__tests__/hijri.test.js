import { describe, expect, it } from "vitest";
import { dn } from "../core/date.js";
import {
  eventsOf,
  hijriOf,
  hijriOfShown,
  hijriText,
  hijriToDn,
  isAyyamulBidh,
  isHoliday
} from "../hijri/khgt.js";
import { getLunarPhase } from "../hijri/lunar.js";

describe("hijri/khgt Muhammadiyah 60-month table", () => {
  it("matches exact KHGT anchor dates without approximation", () => {
    const muh1447 = hijriOf(dn(2025, 6, 26));
    expect(muh1447).toEqual({ hy: 1447, mi: 0, hd: 1, approx: false });

    // 1448 Jumadilakhir (mi=5) starts 2026-11-10 -> 2026-11-23 is 14 Jumadilakhir 1448 H
    const midJm2 = hijriOf(dn(2026, 11, 23));
    expect(midJm2).toEqual({ hy: 1448, mi: 5, hd: 14, approx: false });
    expect(hijriText(dn(2026, 11, 23), 0)).toBe("14 Jumadilakhir 1448 H");
  });

  it("applies Hijri offset (-1 / 0 / +1) accurately", () => {
    const n = dn(2026, 11, 23);
    expect(hijriOfShown(n, -1).hd).toBe(13);
    expect(hijriOfShown(n, 0).hd).toBe(14);
    expect(hijriOfShown(n, 1).hd).toBe(15);
  });

  it("falls back to tabular approximation outside baked 1447-1451 H window", () => {
    const farFuture = hijriOf(dn(2035, 1, 1));
    expect(farFuture.approx).toBe(true);
    expect(farFuture.hy).toBeGreaterThan(1451);
  });

  it("flags Ayyamul Bidh strictly on Hijri 13-15 outside Ramadhan and 13 Zulhijah", () => {
    // 13, 14, 15 Jumadilakhir 1448 H = 2026-11-22, 23, 24
    expect(isAyyamulBidh(dn(2026, 11, 21))).toBe(false); // 12
    expect(isAyyamulBidh(dn(2026, 11, 22))).toBe(true);  // 13
    expect(isAyyamulBidh(dn(2026, 11, 23))).toBe(true);  // 14
    expect(isAyyamulBidh(dn(2026, 11, 24))).toBe(true);  // 15
    expect(isAyyamulBidh(dn(2026, 11, 25))).toBe(false); // 16

    // Ramadhan 14 is NOT Ayyamul Bidh (full Ramadhan fasting)
    const ram14 = hijriToDn(1448, 8, 14);
    expect(isAyyamulBidh(ram14)).toBe(false);

    // 13 Zulhijah is Hari Tasyrik (fasting forbidden)
    const zulh13 = hijriToDn(1448, 11, 13);
    expect(isAyyamulBidh(zulh13)).toBe(false);
  });

  it("includes built-in Islamic and Indonesian holidays", () => {
    expect(isHoliday(dn(2026, 8, 17))).toBe(true);
    const idulFitri1448 = hijriToDn(1448, 9, 1);
    expect(eventsOf(idulFitri1448).some((e) => e.name === "Idul Fitri")).toBe(true);
  });
});

describe("hijri/lunar astronomical phase", () => {
  it("computes near-0% at new moon epoch and near-100% half a synodic month later", () => {
    const newMoon = getLunarPhase(new Date(Date.UTC(2000, 0, 6, 18, 14, 0)));
    expect(newMoon.illuminationPct).toBeLessThanOrEqual(2);
    expect(newMoon.name).toBe("New Moon");

    const fullMoon = getLunarPhase(new Date(Date.UTC(2000, 0, 6, 18, 14, 0) + 14.765 * 86400000));
    expect(fullMoon.illuminationPct).toBeGreaterThanOrEqual(98);
    expect(fullMoon.name).toBe("Full Moon");
  });
});
