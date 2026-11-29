const SYNODIC_MONTH = 29.530588853;
// Known astronomical New Moon epoch: 2000-01-06 18:14 UTC (JD 2451550.2597)
const NEW_MOON_EPOCH_MS = Date.UTC(2000, 0, 6, 18, 14, 0);
const MS_PER_DAY = 86400000;

/**
 * Pure astronomical synodic lunar phase calculation for the C06 Eclipse Lunar Astrolabe.
 * Returns normalized phase (0 = New Moon, 0.5 = Full Moon), illumination fraction (0..1),
 * age in days, phase name, and waxing flag.
 */
export function getLunarPhase(date = new Date()) {
  const dt = date instanceof Date ? date : new Date(date);
  const diffDays = (dt.getTime() - NEW_MOON_EPOCH_MS) / MS_PER_DAY;
  let phase01 = (diffDays % SYNODIC_MONTH) / SYNODIC_MONTH;
  if (phase01 < 0) phase01 += 1;

  const ageDays = phase01 * SYNODIC_MONTH;
  const illumination = (1 - Math.cos(phase01 * 2 * Math.PI)) / 2;
  const waxing = phase01 < 0.5;

  let name = "New Moon";
  if (phase01 >= 0.03 && phase01 < 0.22) name = "Waxing Crescent";
  else if (phase01 >= 0.22 && phase01 < 0.28) name = "First Quarter";
  else if (phase01 >= 0.28 && phase01 < 0.47) name = "Waxing Gibbous";
  else if (phase01 >= 0.47 && phase01 < 0.53) name = "Full Moon";
  else if (phase01 >= 0.53 && phase01 < 0.72) name = "Waning Gibbous";
  else if (phase01 >= 0.72 && phase01 < 0.78) name = "Last Quarter";
  else if (phase01 >= 0.78 && phase01 < 0.97) name = "Waning Crescent";

  return {
    phase01,
    illumination,
    illuminationPct: Math.round(illumination * 100),
    ageDays: Number(ageDays.toFixed(1)),
    waxing,
    name
  };
}
