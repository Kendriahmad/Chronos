import { describe, expect, it } from "vitest";
import {
  ALADHAN_METHOD_KEMENAG,
  buildAladhanUrl,
  cleanPrayerTime,
  detectLocationByIP,
  fetchPrayerTimes,
  getCachedPrayer,
  getNextPrayer,
  isPrayerVisible
} from "../prayer/prayerService.js";

describe("prayer/prayerService (online-only Aladhan Method 11)", () => {
  it("strictly hides prayer times when offline OR when Islamic Mode is OFF", () => {
    expect(isPrayerVisible({ islamicMode: false }, true)).toBe(false);
    expect(isPrayerVisible({ islamicMode: true }, false)).toBe(false);
    expect(isPrayerVisible({ islamicMode: true }, true)).toBe(true);
  });

  it("builds Kemenag Method 11 URLs for both manual city and auto coordinates", () => {
    const cityUrl = buildAladhanUrl({
      location: { mode: "manual", city: "Bandung", country: "Indonesia", method: ALADHAN_METHOD_KEMENAG },
      dateISO: "2026-11-27"
    });
    expect(cityUrl).toContain("timingsByCity/27-11-2026");
    expect(cityUrl).toContain("city=Bandung");
    expect(cityUrl).toContain("method=11");

    const geoUrl = buildAladhanUrl({
      location: { mode: "auto", lat: -6.2, lon: 106.8, method: 11 },
      dateISO: "2026-11-27"
    });
    expect(geoUrl).toContain("timings/27-11-2026");
    expect(geoUrl).toContain("latitude=-6.2");
    expect(geoUrl).toContain("method=11");
  });

  it("cleans Aladhan timezone suffixes and caches daily schedule cleanly", async () => {
    expect(cleanPrayerTime("04:10 (WIB)")).toBe("04:10");

    const mockFetch = async () => ({
      ok: true,
      json: async () => ({
        data: {
          timings: {
            Fajr: "04:08 (WIB)",
            Dhuhr: "11:44 (WIB)",
            Asr: "15:08 (WIB)",
            Maghrib: "17:56 (WIB)",
            Isha: "19:10 (WIB)"
          }
        }
      })
    });

    const loc = { mode: "manual", city: "Jakarta", country: "Indonesia", method: 11 };
    const res = await fetchPrayerTimes({ location: loc, dateISO: "2026-11-27", fetchImpl: mockFetch });
    expect(res.ok).toBe(true);
    expect(res.data.timings.Maghrib).toBe("17:56");

    expect(getCachedPrayer(res.data, "2026-11-27", loc)).not.toBeNull();
    expect(getCachedPrayer(res.data, "2026-11-28", loc)).toBeNull();
  });

  it("detects location via public IP and fails softly when offline", async () => {
    const okLoc = await detectLocationByIP({
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({ city: "Yogyakarta", country_name: "Indonesia", latitude: -7.79, longitude: 110.36 })
      })
    });
    expect(okLoc).toEqual({ city: "Yogyakarta", country: "Indonesia", lat: -7.79, lon: 110.36 });

    const offlineLoc = await detectLocationByIP({
      fetchImpl: async () => {
        throw new Error("Network down");
      }
    });
    expect(offlineLoc).toBeNull();
  });

  it("computes next prayer and rolls over to tomorrow's Fajr after Isha", () => {
    const timings = { Fajr: "04:10", Dhuhr: "11:44", Asr: "15:06", Maghrib: "17:52", Isha: "19:05" };

    const afternoon = getNextPrayer(timings, new Date(2026, 10, 27, 16, 0));
    expect(afternoon.name).toBe("Maghrib");
    expect(afternoon.minsUntil).toBe(112);
    expect(afternoon.tomorrow).toBe(false);

    const lateNight = getNextPrayer(timings, new Date(2026, 10, 27, 22, 10));
    expect(lateNight.name).toBe("Fajr");
    expect(lateNight.tomorrow).toBe(true);
    expect(lateNight.minsUntil).toBe(360);
  });
});
