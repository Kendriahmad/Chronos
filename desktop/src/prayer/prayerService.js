export const PRAYER_NAMES = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
export const ALADHAN_METHOD_KEMENAG = 11;

/**
 * Online-only gating rule (Ticket 03 + MAP.md):
 * Prayer times MUST ONLY appear when Islamic Mode is ON AND network is online.
 */
export function isPrayerVisible(state, isOnline = navigator?.onLine ?? false) {
  return !!(state?.islamicMode && isOnline);
}

/**
 * Strip timezone suffixes like "04:10 (WIB)" -> "04:10".
 */
export function cleanPrayerTime(raw) {
  const m = String(raw || "").match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return `${m[1].padStart(2, "0")}:${m[2]}`;
}

export function extractFivePrayers(timingsObj) {
  if (!timingsObj || typeof timingsObj !== "object") return null;
  const out = {};
  for (const name of PRAYER_NAMES) {
    const cleaned = cleanPrayerTime(timingsObj[name]);
    if (!cleaned) return null;
    out[name] = cleaned;
  }
  return out;
}

export function makeLocationKey(loc) {
  if (!loc) return "manual:Jakarta:Indonesia:11";
  const method = loc.method || ALADHAN_METHOD_KEMENAG;
  if (loc.mode === "auto" && typeof loc.lat === "number" && typeof loc.lon === "number") {
    return `geo:${loc.lat.toFixed(2)},${loc.lon.toFixed(2)}:${method}`;
  }
  return `city:${String(loc.city || "Jakarta").trim().toLowerCase()}:${String(loc.country || "Indonesia").trim().toLowerCase()}:${method}`;
}

export function getCachedPrayer(prayerCache, dateISO, location) {
  if (!prayerCache || prayerCache.dateISO !== dateISO) return null;
  if (prayerCache.locationKey !== makeLocationKey(location)) return null;
  if (!extractFivePrayers(prayerCache.timings)) return null;
  return prayerCache;
}

function formatAladhanDate(dateISO) {
  const [y, m, d] = String(dateISO).split("-");
  return `${d}-${m}-${y}`;
}

export function buildAladhanUrl({ location, dateISO }) {
  const method = location?.method || ALADHAN_METHOD_KEMENAG;
  const ddMMyyyy = formatAladhanDate(dateISO);
  if (
    location?.mode === "auto" &&
    typeof location.lat === "number" &&
    typeof location.lon === "number"
  ) {
    const params = new URLSearchParams({
      latitude: String(location.lat),
      longitude: String(location.lon),
      method: String(method)
    });
    return `https://api.aladhan.com/v1/timings/${ddMMyyyy}?${params.toString()}`;
  }
  const params = new URLSearchParams({
    city: location?.city || "Jakarta",
    country: location?.country || "Indonesia",
    method: String(method)
  });
  return `https://api.aladhan.com/v1/timingsByCity/${ddMMyyyy}?${params.toString()}`;
}

/**
 * Auto-detect city & coordinates via public IP geolocation (online-only).
 * Fails softly without throwing so caller can fall back to manual city.
 */
export async function detectLocationByIP({ fetchImpl = globalThis.fetch } = {}) {
  if (typeof fetchImpl !== "function") return null;
  try {
    const res = await fetchImpl("https://ipapi.co/json/");
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || typeof data.latitude !== "number" || typeof data.longitude !== "number") {
      return null;
    }
    return {
      city: data.city || "Jakarta",
      country: data.country_name || "Indonesia",
      lat: data.latitude,
      lon: data.longitude
    };
  } catch {
    return null;
  }
}

export async function fetchPrayerTimes({
  location,
  dateISO,
  fetchImpl = globalThis.fetch
}) {
  if (typeof fetchImpl !== "function") {
    return { ok: false, error: "Fetch unavailable", data: null };
  }
  try {
    const url = buildAladhanUrl({ location, dateISO });
    const res = await fetchImpl(url);
    if (!res.ok) {
      return { ok: false, error: `Aladhan HTTP ${res.status}`, data: null };
    }
    const json = await res.json();
    const timings = extractFivePrayers(json?.data?.timings);
    if (!timings) {
      return { ok: false, error: "Malformed Aladhan timings payload", data: null };
    }
    return {
      ok: true,
      error: null,
      data: {
        dateISO,
        locationKey: makeLocationKey(location),
        city: location?.city || "Jakarta",
        country: location?.country || "Indonesia",
        method: location?.method || ALADHAN_METHOD_KEMENAG,
        timings,
        fetchedAt: Date.now()
      }
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Network error", data: null };
  }
}

export function getNextPrayer(timings, now = new Date()) {
  const clean = extractFivePrayers(timings);
  if (!clean) return null;
  const nowMins = now.getHours() * 60 + now.getMinutes();

  for (const name of PRAYER_NAMES) {
    const [h, m] = clean[name].split(":").map(Number);
    const pMins = h * 60 + m;
    if (pMins > nowMins) {
      const diff = pMins - nowMins;
      return {
        name,
        time: clean[name],
        minsUntil: diff,
        countdownText: formatCountdown(diff),
        tomorrow: false
      };
    }
  }

  // Past Isha -> next prayer is tomorrow's Fajr
  const [fh, fm] = clean.Fajr.split(":").map(Number);
  const diff = 24 * 60 - nowMins + (fh * 60 + fm);
  return {
    name: "Fajr",
    time: clean.Fajr,
    minsUntil: diff,
    countdownText: formatCountdown(diff),
    tomorrow: true
  };
}

function formatCountdown(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `in ${h}h ${m}m` : `in ${m}m`;
}
