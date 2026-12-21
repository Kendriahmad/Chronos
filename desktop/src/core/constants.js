export const MS = 86400000;
export const LS_KEY = "chronos.v1";
export const LS_BACKUP_KEY = "chronos.v1.pre-v3-backup";
export const APP_VERSION = "3.2.0";
export const SCHEMA_VERSION = 3;

export const H_MONTHS = [
  "Muharam",
  "Safar",
  "Rabiulawal",
  "Rabiulakhir",
  "Jumadilawal",
  "Jumadilakhir",
  "Rajab",
  "Syakban",
  "Ramadan",
  "Syawal",
  "Zulkaidah",
  "Zulhijah"
];

export const H_SHORT = [
  "Muh",
  "Saf",
  "Rb I",
  "Rb II",
  "Jm I",
  "Jm II",
  "Raj",
  "Syk",
  "Ram",
  "Syaw",
  "ZulQ",
  "ZulH"
];

export const G_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];

export const G_MON = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec"
];

export const G_DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday"
];

export const G_DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const COLOR_PALETTE = [
  { val: "", name: "Default" },
  { val: "#ff2846", name: "Crimson" },
  { val: "#f2c94c", name: "Lunar Gold" },
  { val: "#38bdf8", name: "Sky" },
  { val: "#22c55e", name: "Emerald" },
  { val: "#a855f7", name: "Violet" },
  { val: "#f97316", name: "Amber" }
];

export const DEFAULT_PRAYER_LOCATION = {
  mode: "auto", // "auto" | "manual"
  city: "Jakarta",
  country: "Indonesia",
  lat: null,
  lon: null,
  method: 11 // Kemenag RI (Aladhan Method 11)
};

export const DEFAULT_NOTIF_COLORS = {
  alarm: "#ff2846",
  timer: "#ff6b35",
  task: "#f0e8dc",
  prayer: "#f2c94c",
  date: "#94b8d7"
};

export const DEFAULT_PRAYER_ALERTS = {
  Fajr: true,
  Dhuhr: true,
  Asr: true,
  Maghrib: true,
  Isha: true
};

export const DEFAULT_STATE = {
  schemaVersion: SCHEMA_VERSION,
  theme: "dark",
  layout: "arcana", // "arcana" | "eclipse"
  clockMode: "analog", // "analog" | "digital"
  islamicMode: false, // Neutral by default; opt-in via Settings
  offset: 0, // Hijri adjustment (-2..+2)
  alertImportant: true,
  ringPreset: "chime",
  customAudio: null,
  customAudioName: null,
  fired: {},
  categories: [],
  customDates: [],
  notifAsked: false,
  timerGroups: [],
  pinnedTimerId: null,
  boundTaskId: null,
  ringtones: [],
  volume: 80,
  tick30: true,
  tmrRun: {},
  alarms: [],
  prayerLocation: { ...DEFAULT_PRAYER_LOCATION },
  prayerCache: null,
  islandPosition: "top-center", // "top-center" | "bottom-right" | "draggable"
  islandStyle: "notch", // "notch" | "split"
  islandExpand: "hover", // "hover" | "click"
  islandCoords: null,
  notifShell: "n1", // "n1" | "n2" | "n3" | "n4"
  notifPosition: "bottom-right", // "bottom-right" | "top-right" | "top-center"
  notifDnd: false,
  notifDwellMs: 1500,
  notifColors: { ...DEFAULT_NOTIF_COLORS },
  prayerAlerts: { ...DEFAULT_PRAYER_ALERTS },
  taskDeckColumns: 2,
  taskShelfOpen: true
};

export function uid() {
  return (
    Math.random().toString(36).slice(2, 8) +
    Date.now().toString(36).slice(-4)
  );
}
