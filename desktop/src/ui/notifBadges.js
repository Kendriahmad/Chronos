/**
 * Locked Chronos v3.1 Notification Badge Kit:
 * - alarm  : AL-1 (Crimson Bell Strike)
 * - timer  : TM-1 (Crimson Blade)
 * - task   : TK-2 (Tactical Dossier Clip)
 * - prayer : PR-2 (Mihrab Lantern Dome)
 * - date   : DT-1 (Chamfered Calendar Crest)
 */

export const NOTIF_SWATCHES = {
  alarm: ["#ff2846", "#e11d48", "#ff4d4d"],
  timer: ["#ff6b35", "#f97316", "#ff2846"],
  task: ["#f0e8dc", "#cbd5e1", "#38bdf8"],
  prayer: ["#f2c94c", "#34d399", "#eab308"],
  date: ["#94b8d7", "#d9a441", "#e5c3a6"]
};

export const NOTIF_CATEGORIES = {
  alarm: {
    key: "alarm",
    code: "AL-1",
    label: "ALARM",
    eyebrow: "CHRONOS // ALARM",
    defaultColor: "#ff2846",
    persistent: true,
    durationMs: 0,
    idle: "idle-alarm"
  },
  timer: {
    key: "timer",
    code: "TM-1",
    label: "TIMER",
    eyebrow: "CHRONOS // TIMER",
    defaultColor: "#ff6b35",
    persistent: false,
    durationMs: 7000,
    idle: "idle-timer"
  },
  task: {
    key: "task",
    code: "TK-2",
    label: "TASK DUE",
    eyebrow: "CHRONOS // TASK",
    defaultColor: "#f0e8dc",
    persistent: false,
    durationMs: 8000,
    idle: "idle-float"
  },
  prayer: {
    key: "prayer",
    code: "PR-2",
    label: "PRAYER / ADZAN",
    eyebrow: "CHRONOS // PRAYER",
    defaultColor: "#f2c94c",
    persistent: false,
    durationMs: 10000,
    idle: "idle-float"
  },
  date: {
    key: "date",
    code: "DT-1",
    label: "IMPORTANT DATE",
    eyebrow: "CHRONOS // DATE",
    defaultColor: "#94b8d7",
    persistent: false,
    durationMs: 8000,
    idle: "idle-float"
  }
};

export function getNotifBadgeSVG(catKey, accentColor, size = 32) {
  const c = accentColor || NOTIF_CATEGORIES[catKey]?.defaultColor || "#ff2846";
  switch (catKey) {
    case "alarm": // AL-1 · Crimson Bell Strike
      return `<svg width="${size}" height="${size}" viewBox="0 0 128 128" aria-hidden="true">
        <polygon points="10,48 24,34 29,40 19,50 29,60 24,66" fill="#f0e8dc" stroke="#09080a" stroke-width="3"/>
        <polygon points="118,48 104,34 99,40 109,50 99,60 104,66" fill="#f0e8dc" stroke="#09080a" stroke-width="3"/>
        <polygon points="56,12 72,12 76,24 52,24" fill="#f0e8dc" stroke="#09080a" stroke-width="3"/>
        <polygon points="64,20 96,42 98,84 110,98 18,98 30,84 32,42" fill="${c}" stroke="#09080a" stroke-width="4" stroke-linejoin="miter"/>
        <polygon points="64,23 35,44 33,85 23,95 64,95" fill="${c}" opacity="0.88"/>
        <polygon points="27,76 96,40 100,48 31,84" fill="#09080a"/>
        <polygon points="30,77 95,43 97,47 32,81" fill="#f0e8dc"/>
        <polygon points="50,101 78,101 71,116 57,116" fill="#f0e8dc" stroke="#09080a" stroke-width="3.5"/>
      </svg>`;
    case "timer": // TM-1 · Crimson Blade
      return `<svg width="${size}" height="${size}" viewBox="0 0 128 128" aria-hidden="true">
        <polygon points="20,10 108,10 100,24 28,24" fill="#f0e8dc" stroke="#09080a" stroke-width="3.5"/>
        <polygon points="28,104 100,104 108,118 20,118" fill="#f0e8dc" stroke="#09080a" stroke-width="3.5"/>
        <polygon points="30,27 98,27 64,61" fill="#09080a"/>
        <polygon points="39,32 89,32 64,56" fill="#f0e8dc"/>
        <polygon points="64,67 98,101 30,101" fill="${c}" stroke="#09080a" stroke-width="3.5"/>
        <polygon points="64,73 86,96 42,96" fill="${c}" opacity="0.88"/>
        <polygon points="24,27 36,27 104,101 92,101" fill="${c}" stroke="#09080a" stroke-width="3"/>
        <polygon points="64,56 71,64 64,72 57,64" fill="#09080a"/>
        <polygon points="64,60 67.5,64 64,68 60.5,64" fill="#f0e8dc"/>
      </svg>`;
    case "task": // TK-2 · Tactical Dossier Clip
      return `<svg width="${size}" height="${size}" viewBox="0 0 128 128" aria-hidden="true">
        <polygon points="22,20 106,20 106,102 90,118 22,118" fill="#09080a" stroke="${c}" stroke-width="4"/>
        <polygon points="44,10 84,10 90,28 38,28" fill="#ff2846" stroke="#09080a" stroke-width="3.5"/>
        <rect x="56" y="16" width="16" height="5" fill="#f0e8dc"/>
        <rect x="34" y="42" width="46" height="6" fill="${c}" opacity="0.48"/>
        <rect x="34" y="56" width="32" height="6" fill="${c}" opacity="0.3"/>
        <polygon points="62,60 112,60 112,110 62,110" fill="${c}" stroke="#09080a" stroke-width="4"/>
        <polyline points="73,85 84,96 102,73" fill="none" stroke="#09080a" stroke-width="9" stroke-linecap="square"/>
      </svg>`;
    case "prayer": // PR-2 · Mihrab Lantern Dome
      return `<svg width="${size}" height="${size}" viewBox="0 0 128 128" aria-hidden="true">
        <path d="M66,8 A9,9 0 1,0 73,21 A6.8,6.8 0 1,1 66,8 Z" fill="${c}" stroke="#09080a" stroke-width="2"/>
        <path d="M64,22 Q104,48 102,94 L102,114 L26,114 L26,94 Q24,48 64,22 Z" fill="#09080a" stroke="${c}" stroke-width="4.5"/>
        <path d="M64,34 Q90,54 88,92 L88,104 L40,104 L40,92 Q38,54 64,34 Z" fill="#1b1610" stroke="#f0e8dc" stroke-width="2.5"/>
        <line x1="64" y1="36" x2="64" y2="56" stroke="${c}" stroke-width="3"/>
        <polygon points="64,54 80,74 64,96 48,74" fill="${c}" stroke="#09080a" stroke-width="3"/>
        <polygon points="64,62 72,74 64,86 56,74" fill="#fff5cc"/>
        <rect x="18" y="108" width="92" height="10" fill="#f0e8dc" stroke="#09080a" stroke-width="3.5"/>
      </svg>`;
    case "date": // DT-1 · Chamfered Calendar Crest
    default:
      return `<svg width="${size}" height="${size}" viewBox="0 0 128 128" aria-hidden="true">
        <rect x="34" y="10" width="12" height="22" fill="#f0e8dc" stroke="#09080a" stroke-width="3.5"/>
        <rect x="82" y="10" width="12" height="22" fill="#f0e8dc" stroke="#09080a" stroke-width="3.5"/>
        <polygon points="16,22 112,22 112,96 92,116 16,116" fill="#09080a" stroke="${c}" stroke-width="4.5"/>
        <rect x="18" y="24" width="92" height="22" fill="${c}"/>
        <polygon points="64,58 82,78 64,98 46,78" fill="#f0e8dc"/>
        <polygon points="64,58 82,78 64,98" fill="${c}"/>
        <polygon points="64,69 72,78 64,87 56,78" fill="#09080a"/>
      </svg>`;
  }
}

export function getInkForHex(hex) {
  const h = String(hex || "#ff2846").replace("#", "");
  if (h.length !== 6) return "#f0e8dc";
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? "#09080a" : "#f0e8dc";
}
