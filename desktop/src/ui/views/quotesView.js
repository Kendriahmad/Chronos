import { esc } from "../../core/date.js";
import { getQuoteDurationMs, QUOTES } from "../../data/quotes.js";

function toRoman(num) {
  const pairs = [
    [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]
  ];
  let n = num;
  let out = "";
  for (const [val, sym] of pairs) {
    while (n >= val) { out += sym; n -= val; }
  }
  return out || "I";
}

export function renderQuotesView(_state, ui) {
  const idx = ui.quoteIdx % QUOTES.length;
  const q = QUOTES[idx];
  const dwellMs = getQuoteDurationMs(q.t);
  const idxPad = String(idx + 1).padStart(2, "0");
  const totalPad = String(QUOTES.length).padStart(2, "0");

  return `
    <section id="quote-sanctum-stage"
             data-action="quote-toggle-pause"
             class="tab-enter relative flex-1 min-h-[72vh] w-full flex flex-col items-center justify-center overflow-hidden border border-[var(--line)] bg-[var(--surface)] select-none ${ui.quotePaused ? "quote-sanctum-paused" : ""}"
             style="--q-dur: ${dwellMs}ms; cursor: pointer;"
             title="Click anywhere to pause or resume cycle">

      <div class="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div class="absolute inset-0" style="background: radial-gradient(circle at 50% 48%, rgba(201, 24, 50, 0.13) 0%, rgba(18, 16, 20, 0.4) 48%, rgba(9, 8, 10, 0.96) 100%);"></div>
        <div class="absolute -top-10 -left-10 w-64 h-64 halftone-red opacity-25 -rotate-12"></div>
        <div class="absolute -bottom-12 -right-12 w-72 h-56 halftone-bone opacity-20 rotate-6"></div>

        <div class="absolute inset-0 flex items-center justify-center">
          <span class="font-bold uppercase tracking-[0.18em] leading-none"
                style="font-family: var(--font-display); font-size: clamp(180px, 28vw, 340px); color: transparent; -webkit-text-stroke: 1.5px rgba(240, 232, 220, 0.055);">
            ${toRoman(idx + 1)}
          </span>
        </div>

        <svg class="absolute inset-0 w-full h-full" viewBox="0 0 1200 640" preserveAspectRatio="xMidYMid slice">
          <line x1="0" y1="320" x2="1200" y2="320" stroke="rgba(240,232,220,0.06)" stroke-width="1" />
          <line x1="600" y1="0" x2="600" y2="640" stroke="rgba(240,232,220,0.06)" stroke-width="1" />
          <line x1="120" y1="620" x2="1080" y2="20" stroke="rgba(255,40,70,0.22)" stroke-width="1.2" />
          <g transform="translate(600, 320)">
            <circle r="248" fill="none" stroke="rgba(240,232,220,0.09)" stroke-width="1" stroke-dasharray="28 14 4 14" />
            <circle r="196" fill="none" stroke="rgba(255,40,70,0.26)" stroke-width="1.2" stroke-dasharray="6 10" />
            <circle r="142" fill="none" stroke="rgba(240,232,220,0.07)" stroke-width="1" />
            <rect x="-152" y="-152" width="304" height="304" fill="none" stroke="rgba(240,232,220,0.06)" stroke-width="1" transform="rotate(45)" />
            <rect x="-112" y="-112" width="224" height="224" fill="none" stroke="rgba(255,40,70,0.14)" stroke-width="1" />
            <polygon points="0,-266 -4,-250 4,-250" fill="#ff2846" opacity="0.65" />
            <polygon points="0,266 -4,250 4,250" fill="#ff2846" opacity="0.65" />
            <polygon points="-266,0 -250,-4 -250,4" fill="#f0e8dc" opacity="0.35" />
            <polygon points="266,0 250,-4 250,4" fill="#f0e8dc" opacity="0.35" />
          </g>
        </svg>

        <div class="absolute top-5 left-6 text-[11px] font-mono-num tracking-[0.28em] text-[var(--ash)] opacity-55">
          CORVUS // SANCTUM · ${idxPad}/${totalPad}
        </div>
        <div class="absolute top-5 right-6 text-[11px] font-mono-num tracking-[0.24em] text-[var(--ash)] opacity-55">
          ${ui.quotePaused ? "PAUSED" : `${(dwellMs / 1000).toFixed(1)}S CADENCE`}
        </div>
      </div>

      <div class="relative z-10 max-w-3xl mx-auto px-8 sm:px-14 text-center flex flex-col items-center gap-6 quote-reveal">
        <div class="w-10 h-0.5 bg-[var(--crimson-vivid)]"></div>
        <blockquote class="text-2xl sm:text-4xl md:text-[2.5rem] font-bold leading-snug tracking-wide text-[var(--bone)]"
                    style="font-family: var(--font-display);">
          "${esc(q.t)}"
        </blockquote>
        <div class="flex items-center gap-3 text-xs font-mono-num tracking-[0.32em] uppercase font-bold" style="color: var(--crimson-vivid);">
          <span>//</span>
          <span>${esc(q.a)}</span>
        </div>
      </div>

      <div class="absolute bottom-0 left-0 right-0 h-[2px] bg-white/10 pointer-events-none" aria-hidden="true">
        <div class="h-full quote-cadence-bar" style="background: var(--crimson-vivid);"></div>
      </div>
    </section>
  `;
}
