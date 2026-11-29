import { G_MON, H_SHORT } from "../core/constants.js";
import { dnOfDate, pad } from "../core/date.js";
import { hijriOfShown } from "../hijri/khgt.js";

const DRAIN_END_SEC = 5.2;
const FLIP_END_SEC = 6.6;
const DH_STRIKE_SEC = 4.25;
const DH_TOTAL_SEC = 11.96;
const DH_TOTAL_MS = Math.round(DH_TOTAL_SEC * 1000);
const DH_HG_SPAN = DH_TOTAL_SEC - DH_STRIKE_SEC;

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5]
];

const PAL = {
  spec: [242, 234, 222],
  glass: [132, 122, 128],
  obsidian: [10, 9, 12],
  sandHi: [240, 48, 72],
  sandMid: [198, 22, 48],
  sandDark: [94, 8, 22]
};

const DH_SHARDS = Array.from({ length: 34 }, (_, i) => {
  const tokens = ["11:59", "23:59", "XII", "IX", "VI", "III", "1159", "//", "CORVUS", "CHRONOS"];
  const postTokens = ["00:00", "0000", "XII", "IX", "VI", "III", "00:00", "//", "CORVUS", "CHRONOS"];
  return {
    ang: (i / 34) * Math.PI * 2 + (i % 3) * 0.17,
    rad: 0.24 + ((i * 37) % 100) / 115,
    z0: ((i * 29) % 100) / 100,
    speed: 0.18 + ((i * 17) % 10) * 0.025,
    rot: ((i % 7) - 3) * 0.22,
    kind: i % 3 === 0 ? "slash" : i % 3 === 1 ? "glyph" : "diamond",
    labelPre: tokens[i % tokens.length],
    labelPost: postTokens[i % postTokens.length],
    size: 14 + (i % 5) * 9
  };
});

const DH_EMBERS = Array.from({ length: 46 }, (_, i) => ({
  x: ((i * 53) % 100) / 100,
  y0: ((i * 71) % 100) / 100,
  spd: 0.08 + ((i * 19) % 10) * 0.022,
  sway: 14 + (i % 5) * 8,
  phase: i * 0.9,
  sz: 2.5 + (i % 4) * 1.8
}));

const SAND_DROPS = Array.from({ length: 42 }, (_, i) => ({
  phase: i / 42,
  jx: (Math.random() - 0.5) * 0.03
}));

export function createDarkHourBoot({ getState, transitionSFX, shatterFX, onComplete }) {
  const BUF_W = 148;
  const BUF_H = 172;
  const offCanvas = document.createElement("canvas");
  offCanvas.width = BUF_W;
  offCanvas.height = BUF_H;
  const offCtx = offCanvas.getContext("2d");
  const imgData = offCtx.createImageData(BUF_W, BUF_H);

  let bootStartTime = performance.now();
  let active = false;
  let transitioning = false;
  let rafId = null;
  let strikeFired = false;
  let lastTickBucket = "";

  function formatLiveDate() {
    const now = new Date();
    const base = `${pad(now.getDate())} ${G_MON[now.getMonth()].toUpperCase()} ${now.getFullYear()}`;
    const s = getState();
    if (!s.islamicMode) return base;
    const h = hijriOfShown(dnOfDate(now), s.offset);
    return `${base} · ${h.hd} ${H_SHORT[h.mi].toUpperCase()} ${h.hy}`;
  }

  function renderHourglass(sec, { poisedOnly = false, poisedSpin = 0 } = {}) {
    const canvas = document.getElementById("hourglass-canvas-dh");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const data = imgData.data;
    data.fill(0);

    const baseTilt = 0.3;
    const pitchX = 0.16;
    let spinY = 0.24 * Math.PI;
    let tiltZ = baseTilt;
    let bulbA = 1.0;
    let bulbB = 0.0;
    const holdRays = document.getElementById("boot-hold-rays-dh");

    if (poisedOnly) {
      spinY = 0.24 * Math.PI + poisedSpin;
      tiltZ = baseTilt + Math.sin(poisedSpin * 0.8) * 0.03;
      if (holdRays) holdRays.style.opacity = "0";
    } else if (sec < DRAIN_END_SEC) {
      const p1 = sec / DRAIN_END_SEC;
      spinY = (1 - Math.pow(1 - p1, 2)) * (2 * Math.PI + 0.24 * Math.PI);
      bulbA = 1 - p1;
      bulbB = p1;
      if (holdRays) holdRays.style.opacity = "0";
    } else if (sec < FLIP_END_SEC) {
      const tf = (sec - DRAIN_END_SEC) / (FLIP_END_SEC - DRAIN_END_SEC);
      const ease = tf < 0.5 ? 4 * tf * tf * tf : 1 - Math.pow(-2 * tf + 2, 3) / 2;
      tiltZ = baseTilt + ease * Math.PI;
      bulbA = 0.0;
      bulbB = 1.0;
      if (holdRays) holdRays.style.opacity = "0.28";
    } else {
      tiltZ = baseTilt + Math.PI;
      const trickle = (Math.min(1.4, sec - FLIP_END_SEC) / 1.4) * 0.12;
      bulbB = 1.0 - trickle;
      bulbA = trickle;
      if (holdRays) holdRays.style.opacity = "0.92";
    }

    const cz = Math.cos(tiltZ), sz = Math.sin(tiltZ);
    const cx = Math.cos(pitchX), sx = Math.sin(pitchX);
    const cy = Math.cos(spinY), sy = Math.sin(spinY);

    const localToWorld = (xL, yL, zL) => {
      const x1 = xL * cy - zL * sy;
      const z1 = xL * sy + zL * cy;
      const x2 = x1 * cz - yL * sz;
      const y2 = x1 * sz + yL * cz;
      return [x2, y2 * cx - z1 * sx, y2 * sx + z1 * cx];
    };
    const worldToLocalAxis = (xW, yW, zW) => {
      const y2 = yW * cx + zW * sx;
      const z2 = -yW * sx + zW * cx;
      return [xW * cz + y2 * sz, -xW * sz + y2 * cz, z2];
    };
    const putPixel = (px, py, lum, specHit, kind) => {
      if (px < 0 || px >= BUF_W || py < 0 || py >= BUF_H) return;
      const idx = (py * BUF_W + px) * 4;
      const bayer = BAYER_4X4[py & 3][px & 3] / 16.0;
      let rgb;
      if (kind === "sand") {
        rgb = lum > bayer * 0.65 + 0.18 ? (lum > 0.72 ? PAL.sandHi : PAL.sandMid) : PAL.sandDark;
      } else if (kind === "frame") {
        rgb = specHit > 0.74 || lum > 0.84 ? PAL.spec : lum > bayer * 0.7 + 0.15 ? PAL.glass : PAL.obsidian;
      } else {
        rgb = specHit > 0.68 ? PAL.spec : lum > bayer * 0.8 + 0.18 ? PAL.glass : PAL.obsidian;
      }
      data[idx] = rgb[0];
      data[idx + 1] = rgb[1];
      data[idx + 2] = rgb[2];
      data[idx + 3] = 255;
    };
    const bulbOuterRadius = (ay) => 0.08 + 0.53 * Math.pow(Math.sin(Math.min(1, ay / 1.06) * Math.PI * 0.82), 1.15);

    const lx = -0.52, ly = 0.58, lz = 0.63;
    const scaleXY = 1.5;

    for (let py = 0; py < BUF_H; py++) {
      const yW = ((BUF_H * 0.5 - py) / (BUF_H * 0.5)) * scaleXY;
      for (let px = 0; px < BUF_W; px++) {
        const xW = ((px - BUF_W * 0.5) / (BUF_H * 0.5)) * scaleXY;
        const [x0, y0] = worldToLocalAxis(xW, yW, 0);
        if (Math.abs(y0) > 1.38 || Math.abs(x0) > 0.94) continue;

        let hit = false, bestZ = -99, bestLum = 0, bestSpec = 0, bestKind = "glass";

        for (const capSign of [1, -1]) {
          const yCapMin = capSign > 0 ? 1.04 : -1.24;
          const yCapMax = capSign > 0 ? 1.24 : -1.04;
          for (let step = -5; step <= 5; step++) {
            const zW = step * 0.13;
            const [xL, yL, zL] = worldToLocalAxis(xW, yW, zW);
            if (yL >= yCapMin && yL <= yCapMax) {
              const r2 = xL * xL + zL * zL;
              const capMid = (yCapMin + yCapMax) * 0.5;
              const rimR = 0.74 + 0.04 * Math.cos(((yL - capMid) / 0.1) * Math.PI);
              if (r2 <= rimR * rimR && zW > bestZ) {
                bestZ = zW; hit = true; bestKind = "frame";
                const r = Math.sqrt(r2) + 0.001;
                const [nxW, nyW, nzW] = localToWorld(xL / r, (yL - capMid) * 2.4, zL / r);
                const diff = Math.max(0, nxW * lx + nyW * ly + nzW * lz);
                bestLum = 0.14 + diff * 0.75;
                bestSpec = Math.pow(Math.max(0, nxW * lx + nyW * ly + (nzW + 1) * 0.5 * lz), 5);
              }
            }
          }
        }

        const pillarDist = 0.65;
        for (let k = 0; k < 3; k++) {
          const ang = spinY + k * ((Math.PI * 2) / 3);
          const pxL = pillarDist * Math.cos(ang), pzL = pillarDist * Math.sin(ang);
          const yL_est = -xW * sz + yW * cx * cz;
          if (Math.abs(yL_est) <= 1.06) {
            const [pXW, , pZW] = localToWorld(pxL, yL_est, pzL);
            const dx = xW - pXW;
            const pr = 0.048 + 0.022 * Math.exp(-Math.pow(yL_est * 4, 2));
            if (dx * dx < pr * pr) {
              const dzCyl = Math.sqrt(Math.max(0, pr * pr - dx * dx));
              const zHit = pZW + dzCyl;
              if (zHit > bestZ) {
                bestZ = zHit; hit = true; bestKind = "frame";
                const diff = Math.max(0, (dx / pr) * lx + (dzCyl / pr) * lz);
                bestLum = 0.16 + diff * 0.8;
                bestSpec = Math.pow(diff, 4);
              }
            }
          }
        }

        if (Math.abs(y0) <= 1.05) {
          const R = bulbOuterRadius(Math.abs(y0));
          if (Math.abs(x0) <= R) {
            const zBulb = Math.sqrt(Math.max(0, R * R - x0 * x0));
            const zW_front = zBulb * cx - y0 * sx;
            if (zW_front > bestZ) {
              bestZ = zW_front; hit = true;
              const nyL = (y0 > 0 ? -0.35 : 0.35) * Math.cos((Math.abs(y0) / 1.05) * Math.PI);
              const [nxW, nyW, nzW] = localToWorld(x0 / R, nyL, zBulb / R);
              const diff = Math.max(0, nxW * lx + nyW * ly + nzW * lz);
              const rim = 1.0 - nzW;
              const spec = Math.pow(diff, 6) + (rim > 0.72 ? 0.78 : 0);

              const [, ptYW] = localToWorld(x0, y0, zBulb * 0.4);
              const sandAmt = y0 > 0 ? bulbA : bulbB;
              const isUpperInWorld = ptYW > 0;
              let hasSand = false, isSurf = false;

              if (sandAmt > 0.005 && Math.abs(y0) > 0.04) {
                if (isUpperInWorld) {
                  const maxY = 0.04 + sandAmt * 0.8;
                  const funnel = 0.07 * Math.exp(-(xW * xW) / 0.025) * Math.sin((1 - sandAmt) * Math.PI);
                  const surfY = maxY - funnel;
                  if (ptYW <= surfY && ptYW >= 0.0) { hasSand = true; if (Math.abs(ptYW - surfY) < 0.06) isSurf = true; }
                } else {
                  const fillY = -0.96 + sandAmt * 0.76;
                  const moundY = fillY - Math.abs(xW) * 0.38;
                  if (ptYW <= moundY) { hasSand = true; if (Math.abs(ptYW - moundY) < 0.06) isSurf = true; }
                }
              }
              if (hasSand) { bestKind = "sand"; bestLum = isSurf ? 0.88 : 0.3 + diff * 0.65; bestSpec = 0; }
              else { bestKind = "glass"; bestLum = diff * 0.5 + rim * 0.55; bestSpec = spec; }
            }
          }
        }
        if (hit) putPixel(px, py, Math.max(0, Math.min(1, bestLum)), bestSpec, bestKind);
      }
    }

    const isFlipping = !poisedOnly && sec >= DRAIN_END_SEC && sec < FLIP_END_SEC;
    if (!poisedOnly && !isFlipping) {
      const activeFill = sec < DRAIN_END_SEC ? bulbB : bulbA;
      if (activeFill < 0.99) {
        const moundTop = -0.96 + activeFill * 0.76;
        for (const sd of SAND_DROPS) {
          const tFall = (sd.phase + sec * 1.9) % 1.0;
          const yFall = -0.04 - tFall * tFall * Math.abs(moundTop - 0.04);
          const xFall = sd.jx * (0.3 + tFall * 0.9);
          const px = Math.round(BUF_W * 0.5 + (xFall / scaleXY) * (BUF_H * 0.5));
          const py = Math.round(BUF_H * 0.5 - (yFall / scaleXY) * (BUF_H * 0.5));
          putPixel(px, py, 0.95, 0, "sand");
        }
      }
    }

    offCtx.putImageData(imgData, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(offCanvas, 0, 0, canvas.width, canvas.height);
  }

  function renderFxCanvas(sec) {
    const cvs = document.getElementById("dh-fx-canvas");
    if (!cvs) return;
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    if (cvs.width !== w || cvs.height !== h) {
      cvs.width = w;
      cvs.height = h;
    }
    const ctx = cvs.getContext("2d");
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5, cy = h * 0.5, diag = Math.hypot(w, h);
    const isCrimson = sec >= DH_STRIKE_SEC;
    const fadeMaster = Math.min(1, sec / 0.85);

    ctx.save();
    ctx.translate(cx, cy);
    const arcColor = isCrimson ? "rgba(255, 40, 70, 0.28)" : "rgba(240, 232, 220, 0.14)";
    const arcSub = isCrimson ? "rgba(201, 24, 50, 0.20)" : "rgba(240, 232, 220, 0.08)";
    [diag * 0.27, diag * 0.38, diag * 0.49].forEach((r, idx) => {
      ctx.save();
      ctx.rotate((idx % 2 === 0 ? 1 : -1) * sec * (isCrimson ? 0.06 : 0.14 + sec * 0.03) + idx * 0.7);
      ctx.strokeStyle = idx === 1 ? arcColor : arcSub;
      ctx.lineWidth = idx === 1 ? 1.8 : 1;
      ctx.setLineDash(idx === 0 ? [38, 16, 6, 16] : idx === 1 ? [80, 28] : [6, 18]);
      ctx.globalAlpha = fadeMaster;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
    ctx.setLineDash([]);
    ctx.restore();

    const rush = !isCrimson ? Math.max(0, Math.min(1, (sec - 1.2) / 2.2)) : Math.max(0, 1 - (sec - DH_STRIKE_SEC) / 0.85);
    if (rush > 0.01) {
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2 + (isCrimson ? 0.04 : sec * 0.09);
        const phase = (sec * (isCrimson ? 2.4 : 1.45) + i * 0.37) % 1;
        const rIn = diag * (0.14 + phase * 0.34);
        const rOut = rIn + diag * (0.08 + rush * 0.16);
        ctx.strokeStyle = isCrimson
          ? `rgba(255, 40, 70, ${(rush * (1 - phase) * 0.55).toFixed(3)})`
          : `rgba(240, 232, 220, ${(rush * (1 - phase) * 0.28).toFixed(3)})`;
        ctx.lineWidth = i % 4 === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
        ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const zRate = isCrimson ? 0.14 : 0.35 + Math.min(0.85, sec * 0.22);
    for (const sh of DH_SHARDS) {
      const zProg = (sh.z0 + sec * sh.speed * zRate) % 1;
      const persp = 0.25 / (1.0 - zProg + 0.14);
      const sx = cx + Math.cos(sh.ang + sec * 0.06) * (w * 0.42 * sh.rad) * persp;
      const sy = cy + Math.sin(sh.ang + sec * 0.06) * (h * 0.42 * sh.rad) * persp;
      const alpha = Math.min(1, zProg * 3.2) * Math.min(1, (1 - zProg) * 3.8) * fadeMaster * (isCrimson ? 0.52 : 0.36);
      if (alpha <= 0.015) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sh.rot + sec * 0.12);
      ctx.globalAlpha = alpha;
      if (sh.kind === "glyph") {
        ctx.font = `900 ${Math.round(sh.size * (0.7 + zProg * 1.15))}px "Chakra Petch", sans-serif`;
        ctx.fillStyle = isCrimson ? "#ff2846" : "#f0e8dc";
        ctx.fillText(isCrimson ? sh.labelPost : sh.labelPre, 0, 0);
      } else if (sh.kind === "slash") {
        const len = (24 + sh.size * 1.4) * (0.6 + zProg);
        ctx.fillStyle = isCrimson ? "#ff2846" : "rgba(201, 24, 50, 0.75)";
        ctx.fillRect(-len * 0.5, -3, len, 6);
      } else {
        const sz = 5 + zProg * 9;
        ctx.strokeStyle = isCrimson ? "#ff2846" : "#f0e8dc";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-sz * 0.5, -sz * 0.5, sz, sz);
      }
      ctx.restore();
    }
    ctx.restore();

    if (isCrimson) {
      const dt = sec - DH_STRIKE_SEC;
      ctx.save();
      for (const em of DH_EMBERS) {
        const y = (((em.y0 - dt * em.spd) % 1) + 1) % 1 * h;
        const x = em.x * w + Math.sin(dt * 1.8 + em.phase) * em.sway;
        const fade = Math.min(1, dt * 1.8) * (0.35 + 0.55 * Math.sin(dt * 3 + em.phase) * 0.5 + 0.3);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(dt * 1.4 + em.phase);
        ctx.fillStyle = em.sz > 4.2 ? `rgba(255, 40, 70, ${(fade * 0.88).toFixed(2)})` : `rgba(240, 232, 220, ${(fade * 0.45).toFixed(2)})`;
        ctx.fillRect(-em.sz * 0.5, -em.sz * 0.5, em.sz, em.sz);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  function updateCounters(sec) {
    let hms, hm, compact;
    if (sec < 1.15) { hms = "11:59:56"; hm = "23:59"; compact = "1159"; }
    else if (sec < 2.2) { hms = "11:59:57"; hm = "23:59"; compact = "1159"; }
    else if (sec < 3.25) { hms = "11:59:58"; hm = "23:59"; compact = "1159"; }
    else if (sec < 4.08) { hms = "11:59:59"; hm = "23:59"; compact = "1159"; }
    else if (sec < DH_STRIKE_SEC) {
      const flip = Math.floor(sec * 28) % 2 === 0;
      hms = flip ? "11:59:59" : "00:00:00";
      hm = flip ? "23:59" : "00:00";
      compact = flip ? "9900" : "0000";
    } else {
      hms = "00:00:00"; hm = "00:00"; compact = "0000";
    }
    const bucket = `${hms}|${compact}|${sec >= DH_STRIKE_SEC ? 1 : 0}`;
    if (bucket === lastTickBucket) return;
    lastTickBucket = bucket;
    const ribbon = sec >= DH_STRIKE_SEC
      ? "00:00:00 // DARK HOUR // CHRONOS // CORVUS // XII // 00:00:00 // DARK HOUR // CHRONOS // CORVUS // XII //"
      : `${hms} // CORVUS // ${hm} // XII // CHRONOS // ${hms} // CORVUS // ${hm} // XII // CHRONOS //`;
    document.querySelectorAll("[data-dh-hms]").forEach((el) => { el.textContent = hms; });
    document.querySelectorAll("[data-dh-hm]").forEach((el) => { el.textContent = hm; });
    document.querySelectorAll("[data-dh-compact]").forEach((el) => { el.textContent = compact; });
    document.querySelectorAll("[data-dh-ribbon]").forEach((el) => { el.textContent = ribbon; });
  }

  function resetDOM() {
    strikeFired = false;
    lastTickBucket = "";
    document.getElementById("boot-darkhour")?.classList.remove("dh-crimson");
    document.getElementById("dh-stage")?.classList.remove("dh-stage-punch");
    document.getElementById("dh-impact-flash")?.classList.remove("fire");
    const bgSlash = document.getElementById("dh-crimson-slash-bg");
    if (bgSlash) bgSlash.style.opacity = "0";
    ["dh-shock-1", "dh-shock-2", "dh-shock-3"].forEach((id) => document.getElementById(id)?.classList.remove("fire"));
    [
      "dh-cl-dial", "dh-cl-tr", "dh-cl-ml", "dh-cl-mr", "dh-cl-bl", "dh-cl-br",
      "dh-center-stage", "dh-title-overlay", "dh-ribbon-top", "dh-ribbon-bot"
    ].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.opacity = "0";
    });
    const cardFace = document.getElementById("dh-card-face");
    if (cardFace) cardFace.style.borderColor = "var(--bone)";
    const bar = document.getElementById("dh-card-bar");
    if (bar) bar.style.width = "0%";
    const dateEl = document.getElementById("boot-date-dh");
    if (dateEl) dateEl.textContent = formatLiveDate();
    updateCounters(0);
  }

  function renderFrame(sec) {
    const isCrimson = sec >= DH_STRIKE_SEC;
    const dtPost = Math.max(0, sec - DH_STRIKE_SEC);
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const easeOutQuart = (t) => 1 - Math.pow(1 - clamp01(t), 4);
    const easeOutBack = (t) => {
      const u = clamp01(t), c1 = 1.55, c3 = c1 + 1;
      return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
    };

    updateCounters(sec);
    renderFxCanvas(sec);

    if (isCrimson && !strikeFired) {
      strikeFired = true;
      document.getElementById("boot-darkhour")?.classList.add("dh-crimson");
      const bgSlash = document.getElementById("dh-crimson-slash-bg");
      if (bgSlash) bgSlash.style.opacity = "1";
      ["dh-impact-flash", "dh-shock-1", "dh-shock-2", "dh-shock-3"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) { el.classList.remove("fire"); void el.offsetWidth; el.classList.add("fire"); }
      });
      const stg = document.getElementById("dh-stage");
      if (stg) { stg.classList.remove("dh-stage-punch"); void stg.offsetWidth; stg.classList.add("dh-stage-punch"); }
      const cardFace = document.getElementById("dh-card-face");
      if (cardFace) cardFace.style.borderColor = "#ff2846";
    }

    const ribOp = easeOutQuart((sec - 0.15) / 1.4);
    ["dh-ribbon-top", "dh-ribbon-bot"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.opacity = (ribOp * (isCrimson ? 0.92 : 0.65)).toFixed(3);
    });

    const punch = isCrimson ? Math.exp(-dtPost * 4.2) * Math.sin(dtPost * 14) * 14 : 0;
    const tremor = !isCrimson && sec > 4.02 ? Math.sin(sec * 180) * ((sec - 4.02) / 0.23) * 4.5 : 0;
    const driftX = Math.sin(sec * 0.85) * 6;
    const driftY = Math.cos(sec * 0.72) * 5;

    const setCluster = (id, delay, dur, fx, fy, frot, fsc, dm) => {
      const el = document.getElementById(id);
      if (!el) return;
      const p = easeOutQuart((sec - delay) / dur);
      const op = clamp01((sec - delay) / (dur * 0.6));
      const tx = (1 - p) * fx + driftX * dm + (fx >= 0 ? punch : -punch) + tremor * 0.5;
      const ty = (1 - p) * fy + driftY * dm + (fy >= 0 ? punch * 0.6 : -punch * 0.6);
      const rot = (1 - p) * frot + Math.sin(sec * 0.5 + delay) * 1.4;
      const sc = fsc + p * (1 - fsc) + (isCrimson ? Math.exp(-dtPost * 5) * 0.06 : 0);
      el.style.opacity = (op * (isCrimson ? 0.96 : 0.86)).toFixed(3);
      el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
    };

    setCluster("dh-cl-dial", 0.15, 2.2, -135, -95, -24, 0.72, 0.8);
    setCluster("dh-cl-tr", 0.35, 2.1, 150, -85, 18, 0.78, -0.9);
    setCluster("dh-cl-ml", 0.55, 2.0, -145, 18, -14, 0.82, 1.1);
    setCluster("dh-cl-mr", 0.65, 2.0, 145, -18, 14, 0.82, -1.0);
    setCluster("dh-cl-bl", 0.45, 2.2, -165, 95, -12, 0.84, 0.9);
    setCluster("dh-cl-br", 0.25, 2.3, 155, 115, 9, 1.24, -0.8);

    const dialHand = document.getElementById("dh-dial-hand");
    if (dialHand) {
      const ang = isCrimson ? 0 : -34 + easeOutQuart(sec / DH_STRIKE_SEC) * 34;
      dialHand.setAttribute("transform", `rotate(${ang.toFixed(1)} 170 162)`);
    }

    const center = document.getElementById("dh-center-stage");
    if (center) {
      const cScale = sec < 3.1 ? 0.64 + easeOutBack(sec / 3.1) * 0.36
        : !isCrimson ? 1.0 + ((sec - 3.1) / (DH_STRIKE_SEC - 3.1)) * 0.045
        : 1.0 + Math.exp(-dtPost * 5.2) * 0.075;
      center.style.opacity = clamp01(sec / 0.9).toFixed(3);
      center.style.transform = `translate3d(${tremor.toFixed(1)}px, ${(isCrimson ? Math.sin(dtPost * 1.4) * 3.5 : 0).toFixed(1)}px, 0) scale(${cScale.toFixed(4)})`;
    }

    const spiked = document.getElementById("dh-spiked-ring");
    if (spiked) {
      const rotCW = !isCrimson ? -18 + sec * 8 + Math.pow(sec / DH_STRIKE_SEC, 2.5) * 26 : 42 + dtPost * 3.2;
      spiked.style.transform = `rotate(${rotCW.toFixed(2)}deg)`;
    }
    const outerHalo = document.getElementById("dh-outer-halo");
    if (outerHalo) {
      const rotCCW = !isCrimson ? 24 - sec * 10 - Math.pow(sec / DH_STRIKE_SEC, 2.2) * 22 : -38 - dtPost * 2.4;
      outerHalo.style.transform = `rotate(${rotCCW.toFixed(2)}deg)`;
    }

    const titleWrap = document.getElementById("dh-title-overlay");
    const cardBack = document.getElementById("dh-card-back");
    const cardFace = document.getElementById("dh-card-face");
    const cardBar = document.getElementById("dh-card-bar");
    if (titleWrap) {
      if (!isCrimson) {
        const pPre = easeOutQuart((sec - 1.35) / 1.9);
        titleWrap.style.opacity = (pPre * 0.78).toFixed(3);
        titleWrap.style.transform = `translate3d(${((1 - pPre) * -95 + tremor * 0.7).toFixed(1)}px, ${(Math.sin(sec * 2.1) * 3).toFixed(1)}px, 0)`;
      } else {
        const slam = easeOutBack(dtPost / 0.42);
        const fx = Math.sin(dtPost * 1.15) * 4.5;
        const fy = Math.sin(dtPost * 1.95) * 6.5;
        const entryX = (1 - clamp01(dtPost / 0.35)) * -48;
        titleWrap.style.opacity = "1";
        titleWrap.style.transform = `translate3d(${(entryX + fx).toFixed(1)}px, ${fy.toFixed(1)}px, 0) scale(${(0.94 + slam * 0.06).toFixed(4)})`;
        if (cardBack) cardBack.style.transform = `translate3d(${(11 - fx * 0.85).toFixed(1)}px, ${(11 - fy * 0.75).toFixed(1)}px, 0) skewX(-6deg)`;
        if (cardFace) cardFace.style.transform = `translate3d(${(fx * 0.35).toFixed(1)}px, ${(fy * 0.25).toFixed(1)}px, 0) skewX(-6deg)`;
      }
      if (cardBar) cardBar.style.width = `${Math.min(100, (sec / DH_TOTAL_SEC) * 100).toFixed(1)}%`;
    }

    if (!isCrimson) {
      renderHourglass(0, { poisedOnly: true, poisedSpin: sec * 0.55 });
    } else {
      renderHourglass(Math.min(8.0, (dtPost / DH_HG_SPAN) * 8.0), { poisedOnly: false });
    }
  }

  function exit() {
    if (!active || transitioning) return;
    transitioning = true;
    active = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    transitionSFX.stopDarkHourIntro();
    const bootScreen = document.getElementById("boot-screen");
    shatterFX.start(() => {
      if (bootScreen) bootScreen.style.display = "none";
      transitioning = false;
      onComplete?.();
    });
  }

  function loop(now) {
    if (!active || transitioning) return;
    const elapsed = Math.max(0, now - bootStartTime);
    const isReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (isReduced && elapsed > 900) {
      exit();
      return;
    }
    const sec = Math.min(DH_TOTAL_SEC, elapsed / 1000);
    renderFrame(sec);
    if (elapsed >= DH_TOTAL_MS) {
      exit();
      return;
    }
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    const bootScreen = document.getElementById("boot-screen");
    if (!bootScreen) {
      onComplete?.();
      return;
    }
    if (rafId) cancelAnimationFrame(rafId);
    bootScreen.style.display = "flex";
    active = true;
    transitioning = false;
    bootStartTime = performance.now();
    resetDOM();
    transitionSFX.preload();
    transitionSFX.playDarkHourIntro(0);
    rafId = requestAnimationFrame(loop);
  }

  return {
    start,
    exit,
    isActive: () => active
  };
}
