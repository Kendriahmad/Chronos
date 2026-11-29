import { DARK_HOUR_SFX_B64, SHATTER_SFX_B64 } from "../assets/sfxData.js";

const SHATTER_DURATION_MS = 800;
const SHATTER_SWAP_MS = 240;
const GUILLOTINE_DURATION_MS = 480;

export function createTransitionSFX({ getVolume = () => 80, isEnabled = () => true } = {}) {
  let ctx = null;
  let dhBuffer = null;
  let dhDecoding = false;
  let dhSource = null;
  let dhAudioEl = null;
  let shatterBuffer = null;
  let shatterDecoding = false;
  let shatterAudioEl = null;

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function decodeB64(b64, onDecoded) {
    const c = ensureCtx();
    if (!c || !b64) return;
    try {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      c.decodeAudioData(bytes.buffer.slice(0), onDecoded, () => {});
    } catch {}
  }

  function preload() {
    if (!dhBuffer && !dhDecoding) {
      dhDecoding = true;
      decodeB64(DARK_HOUR_SFX_B64, (buf) => {
        dhBuffer = buf;
        dhDecoding = false;
      });
    }
    if (!shatterBuffer && !shatterDecoding) {
      shatterDecoding = true;
      decodeB64(SHATTER_SFX_B64, (buf) => {
        shatterBuffer = buf;
        shatterDecoding = false;
      });
    }
  }

  function stopDarkHourIntro() {
    try {
      if (dhSource) {
        dhSource.stop();
        dhSource.disconnect();
      }
    } catch {}
    dhSource = null;
    try {
      if (dhAudioEl) {
        dhAudioEl.pause();
        dhAudioEl.currentTime = 0;
      }
    } catch {}
  }

  function playDarkHourIntro(offsetSec = 0) {
    if (!isEnabled()) return;
    stopDarkHourIntro();
    const vol = Math.max(0, Math.min(1, Number(getVolume()) / 100));
    if (vol <= 0) return;

    const c = ensureCtx();
    if (c && dhBuffer && c.state === "running") {
      try {
        const src = c.createBufferSource();
        const gain = c.createGain();
        src.buffer = dhBuffer;
        gain.gain.value = vol * 0.9;
        src.connect(gain);
        gain.connect(c.destination);
        src.start(0, Math.max(0, offsetSec));
        dhSource = src;
        return;
      } catch {}
    }

    try {
      if (!dhAudioEl) dhAudioEl = new Audio(`data:audio/mpeg;base64,${DARK_HOUR_SFX_B64}`);
      dhAudioEl.volume = vol * 0.9;
      dhAudioEl.currentTime = Math.max(0, offsetSec);
      dhAudioEl.play().catch(() => {});
    } catch {}
  }

  function playGlassShatter() {
    if (!isEnabled()) return;
    const vol = Math.max(0, Math.min(1, Number(getVolume()) / 100));
    if (vol <= 0) return;

    const c = ensureCtx();
    if (c && shatterBuffer && c.state === "running") {
      try {
        const src = c.createBufferSource();
        const gain = c.createGain();
        src.buffer = shatterBuffer;
        gain.gain.value = vol * 0.85;
        src.connect(gain);
        gain.connect(c.destination);
        src.start(0);
        return;
      } catch {}
    }

    try {
      if (!shatterAudioEl) shatterAudioEl = new Audio(`data:audio/mpeg;base64,${SHATTER_SFX_B64}`);
      shatterAudioEl.volume = vol * 0.85;
      shatterAudioEl.currentTime = 0;
      shatterAudioEl.play().catch(() => {});
    } catch {}
  }

  function playGuillotineFlutter() {
    if (!isEnabled()) return;
    const c = ensureCtx();
    if (!c) return;
    const vol = Math.max(0, Math.min(1, Number(getVolume()) / 100)) * 0.14;
    if (vol <= 0) return;
    const t0 = c.currentTime;
    for (let i = 0; i < 6; i++) {
      const t = t0 + i * 0.032;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(920 + i * 110, t);
      osc.frequency.exponentialRampToValueAtTime(340, t + 0.028);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.034);
    }
  }

  return {
    preload,
    playDarkHourIntro,
    stopDarkHourIntro,
    playGlassShatter,
    playGuillotineFlutter
  };
}

export function createShatterFX(transitionSFX) {
  const fx = {
    rafId: null,
    safetyTimer: null,
    active: false,
    swapped: false,
    startTime: null,
    onSwap: null,
    shards: [],
    splinters: [],
    spokes: [],
    cx: 0,
    cy: 0,
    diag: 1400,

    finish() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.safetyTimer) {
        clearTimeout(this.safetyTimer);
        this.safetyTimer = null;
      }
      if (!this.swapped && this.onSwap) {
        this.swapped = true;
        try { this.onSwap(); } catch {}
      }
      this.active = false;
      this.onSwap = null;
      this.startTime = null;
      const cvs = document.getElementById("shatter-canvas");
      if (cvs) {
        const ctx = cvs.getContext("2d");
        if (ctx) ctx.clearRect(0, 0, cvs.width, cvs.height);
        cvs.style.display = "none";
      }
    },

    buildMesh(w, h) {
      const cx = w * (0.45 + Math.random() * 0.1);
      const cy = h * (0.42 + Math.random() * 0.1);
      const diag = Math.hypot(w, h);
      this.cx = cx;
      this.cy = cy;
      this.diag = diag;

      const spokeCount = 12;
      const angles = Array.from({ length: spokeCount }, (_, i) =>
        (i / spokeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.26
      );
      const ringScales = [0, 0.095, 0.3, 1.25];
      const grid = angles.map((ang) =>
        ringScales.map((rs, r) => {
          if (r === 0) return [cx, cy];
          const jitter = r === 3 ? 1.0 : 0.76 + Math.random() * 0.48;
          const aJit = r === 3 ? 0 : (Math.random() - 0.5) * 0.14;
          const dist = rs * diag * jitter;
          return [cx + Math.cos(ang + aJit) * dist, cy + Math.sin(ang + aJit) * dist];
        })
      );
      this.spokes = grid;

      const facetShades = [
        [226, 20, 44], [205, 16, 38], [240, 32, 54],
        [184, 14, 34], [218, 22, 46], [162, 11, 28]
      ];
      const shards = [];
      for (let i = 0; i < spokeCount; i++) {
        const ni = (i + 1) % spokeCount;
        for (let r = 0; r < 3; r++) {
          const poly = r === 0
            ? [grid[i][0], grid[i][1], grid[ni][1]]
            : [grid[i][r], grid[i][r + 1], grid[ni][r + 1], grid[ni][r]];
          let gx = 0;
          let gy = 0;
          for (const p of poly) { gx += p[0]; gy += p[1]; }
          gx /= poly.length;
          gy /= poly.length;
          const dx = gx - cx;
          const dy = gy - cy;
          const dist = Math.hypot(dx, dy) || 1;
          shards.push({
            gx, gy,
            pts: poly.map((p) => [p[0] - gx, p[1] - gy]),
            ring: r,
            dirX: dx / dist,
            dirY: dy / dist,
            speed: (r === 0 ? 1.55 : r === 1 ? 1.25 : 1.05) * (0.85 + Math.random() * 0.35),
            rotVel: (Math.random() > 0.5 ? 1 : -1) * (1.4 + Math.random() * 2.8),
            tiltVel: (Math.random() > 0.5 ? 1 : -1) * (2.6 + Math.random() * 3.4),
            tiltPhase: Math.random() * Math.PI,
            delay: r * 0.035 + Math.random() * 0.025,
            rgb: facetShades[(i * 3 + r) % facetShades.length],
            gravity: 160 + Math.random() * 260
          });
        }
      }
      this.shards = shards;
      this.splinters = Array.from({ length: 36 }, (_, k) => ({
        ang: (k / 36) * Math.PI * 2 + (Math.random() - 0.5) * 0.2,
        spd: 0.55 + Math.random() * 1.15,
        len: 10 + Math.random() * 24,
        wid: 3 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        rotV: (Math.random() - 0.5) * 14,
        color: k % 4 === 0 ? "#f0e8dc" : k % 3 === 0 ? "#09080a" : "#ff2846"
      }));
    },

    start(onSwap) {
      const cvs = document.getElementById("shatter-canvas");
      const isReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (!cvs || isReduced) {
        try { onSwap?.(); } catch {}
        return;
      }
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
      if (this.safetyTimer) { clearTimeout(this.safetyTimer); this.safetyTimer = null; }
      if (this.active && !this.swapped && this.onSwap) {
        this.swapped = true;
        try { this.onSwap(); } catch {}
      }

      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 720;
      cvs.width = w;
      cvs.height = h;
      cvs.style.display = "block";

      this.buildMesh(w, h);
      this.onSwap = onSwap || null;
      this.swapped = false;
      this.active = true;
      this.startTime = null;

      this.safetyTimer = setTimeout(() => {
        if (this.active) this.finish();
      }, SHATTER_DURATION_MS + 350);

      try { transitionSFX.playGlassShatter(); } catch {}
      this.rafId = requestAnimationFrame((now) => this.tick(now));
    },

    tick(now) {
      const cvs = document.getElementById("shatter-canvas");
      if (!cvs || !this.active) return;
      if (this.startTime === null) this.startTime = now;
      const elapsed = Math.max(0, now - this.startTime);

      if (!this.swapped && elapsed >= SHATTER_SWAP_MS) {
        this.swapped = true;
        try { this.onSwap?.(); } catch {}
      }
      if (elapsed >= SHATTER_DURATION_MS) {
        this.finish();
        return;
      }

      const ctx = cvs.getContext("2d");
      const { width: w, height: h } = cvs;
      try {
        ctx.clearRect(0, 0, w, h);
        const { cx, cy, diag, shards, splinters, spokes } = this;

        if (elapsed < 140) {
          const p1 = Math.max(0, Math.min(1, elapsed / 140));
          const crackR = Math.max(0.5, diag * 1.15 * (1 - Math.pow(1 - p1, 3)));
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, p1 * 4.5));
          const g = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(40, diag * 0.72));
          g.addColorStop(0, "#eb1c34");
          g.addColorStop(0.7, "#c9142a");
          g.addColorStop(1, "#7d0919");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);

          ctx.beginPath();
          ctx.arc(cx, cy, crackR, 0, Math.PI * 2);
          ctx.clip();

          ctx.strokeStyle = "#09080a";
          ctx.lineJoin = "miter";
          ctx.lineCap = "square";
          for (const sp of spokes) {
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.moveTo(sp[0][0], sp[0][1]);
            ctx.lineTo(sp[1][0], sp[1][1]);
            ctx.lineTo(sp[2][0], sp[2][1]);
            ctx.lineTo(sp[3][0], sp[3][1]);
            ctx.stroke();
          }
          for (let r = 1; r <= 2; r++) {
            ctx.lineWidth = r === 1 ? 3.8 : 2.6;
            ctx.beginPath();
            spokes.forEach((sp, i) => {
              const p = sp[r];
              if (i === 0) ctx.moveTo(p[0], p[1]);
              else ctx.lineTo(p[0], p[1]);
            });
            ctx.closePath();
            ctx.stroke();
          }
          ctx.restore();
        } else {
          const isExploding = elapsed >= 260;
          const pSplit = Math.max(0, Math.min(1, (elapsed - 140) / 120));
          const uRaw = isExploding ? Math.max(0, Math.min(1, (elapsed - 260) / (SHATTER_DURATION_MS - 260))) : 0;

          if (uRaw < 0.35) {
            ctx.fillStyle = `rgba(9, 8, 10, ${(isExploding ? (1 - uRaw / 0.35) * 0.88 : 0.92).toFixed(3)})`;
            ctx.fillRect(0, 0, w, h);
          }

          for (const sh of shards) {
            const u = Math.max(0, Math.min(1, (uRaw - sh.delay) / (1 - sh.delay)));
            const uAcc = u * u * (0.45 + 0.55 * u);
            const preSep = pSplit * (sh.ring === 0 ? 10 : sh.ring === 1 ? 6 : 3);
            const blast = uAcc * diag * 0.92 * sh.speed;
            const x = sh.gx + sh.dirX * (preSep + blast);
            const y = sh.gy + sh.dirY * (preSep + blast) + uAcc * sh.gravity;
            const scale = 1 + pSplit * 0.02 + uAcc * (sh.ring === 0 ? 0.85 : 0.55);
            const rot = uAcc * sh.rotVel;
            const tilt = Math.cos(sh.tiltPhase + u * sh.tiltVel);
            const squashY = 0.28 + 0.72 * Math.abs(tilt);
            const alpha = u > 0.72 ? Math.max(0, 1 - (u - 0.72) / 0.28) : 1;
            if (alpha <= 0.01) continue;

            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(x, y);
            ctx.rotate(rot);
            ctx.scale(scale, scale * squashY);
            const specBoost = Math.max(0, Math.abs(tilt) - 0.72) * 3.0;
            const rC = Math.min(255, Math.round(sh.rgb[0] + specBoost * 55));
            const gC = Math.min(245, Math.round(sh.rgb[1] + specBoost * 75));
            const bC = Math.min(240, Math.round(sh.rgb[2] + specBoost * 80));
            ctx.fillStyle = `rgb(${rC},${gC},${bC})`;
            ctx.beginPath();
            sh.pts.forEach((p, idx) => {
              if (idx === 0) ctx.moveTo(p[0], p[1]);
              else ctx.lineTo(p[0], p[1]);
            });
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = "#09080a";
            ctx.lineWidth = isExploding ? 3.2 : 4.0;
            ctx.stroke();
            ctx.restore();
          }

          if (elapsed >= 135 && elapsed <= 310) {
            const gp = (elapsed - 135) / 175;
            const gx = -w * 0.25 + gp * w * 1.55;
            ctx.save();
            ctx.translate(gx, h * 0.5);
            ctx.rotate(-0.42);
            const beam = ctx.createLinearGradient(-95, 0, 95, 0);
            beam.addColorStop(0, "rgba(240, 232, 220, 0)");
            beam.addColorStop(0.5, `rgba(240, 232, 220, ${((1 - Math.abs(gp - 0.5) * 2) * 0.72).toFixed(2)})`);
            beam.addColorStop(1, "rgba(240, 232, 220, 0)");
            ctx.fillStyle = beam;
            ctx.fillRect(-95, -diag, 190, diag * 2);
            ctx.restore();
          }

          if (isExploding) {
            for (const sp of splinters) {
              const dist = Math.pow(uRaw, 0.75) * diag * 0.85 * sp.spd;
              const sx = cx + Math.cos(sp.ang) * dist;
              const sy = cy + Math.sin(sp.ang) * dist + uRaw * uRaw * 120;
              const sAlpha = Math.max(0, 1 - uRaw * 1.15);
              if (sAlpha <= 0.01) continue;
              ctx.save();
              ctx.globalAlpha = sAlpha;
              ctx.translate(sx, sy);
              ctx.rotate(sp.rot + uRaw * sp.rotV);
              ctx.fillStyle = sp.color;
              ctx.beginPath();
              ctx.moveTo(0, -sp.len * 0.5);
              ctx.lineTo(sp.wid * 0.5, sp.len * 0.5);
              ctx.lineTo(-sp.wid * 0.5, sp.len * 0.3);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          }
        }
      } catch {
        this.finish();
        return;
      }

      this.rafId = requestAnimationFrame((ts) => this.tick(ts));
    }
  };
  return fx;
}

export function createGuillotineFX(transitionSFX) {
  return {
    rafId: null,
    active: false,
    swapped: false,
    startTime: null,
    onSwap: null,

    start(onSwap) {
      const cvs = document.getElementById("guillotine-canvas");
      const isReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (!cvs || isReduced) {
        try { onSwap?.(); } catch {}
        return;
      }
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this.active && !this.swapped && this.onSwap) {
        try { this.onSwap(); } catch {}
      }

      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 720;
      cvs.width = w;
      cvs.height = h;
      cvs.style.display = "block";

      this.onSwap = onSwap || null;
      this.swapped = false;
      this.active = true;
      this.startTime = null;

      try { transitionSFX.playGuillotineFlutter(); } catch {}
      this.rafId = requestAnimationFrame((ts) => this.tick(ts));
    },

    tick(now) {
      const cvs = document.getElementById("guillotine-canvas");
      if (!cvs || !this.active) return;
      if (this.startTime === null) this.startTime = now;
      const ctx = cvs.getContext("2d");
      const { width: w, height: h } = cvs;
      const diag = Math.hypot(w, h);
      const t = Math.max(0, Math.min(1, (now - this.startTime) / GUILLOTINE_DURATION_MS));

      if (!this.swapped && t >= 0.48) {
        this.swapped = true;
        try { this.onSwap?.(); } catch {}
      }

      ctx.clearRect(0, 0, w, h);
      const N = 9;
      const tilt = -0.18;
      const spanW = w * 1.32;
      const slatW = spanW / N;

      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.rotate(tilt);

      for (let i = 0; i < N; i++) {
        const stagger = (i / (N - 1)) * 0.22;
        let fillFrac = 0;
        let alignRight = false;

        if (t < 0.5) {
          const localP = Math.max(0, Math.min(1, (t - stagger * 0.65) / (0.48 - stagger * 0.5)));
          fillFrac = 1 - Math.pow(1 - localP, 3);
          alignRight = false;
        } else {
          const localP = Math.max(0, Math.min(1, (t - 0.5 - stagger * 0.65) / (0.48 - stagger * 0.5)));
          fillFrac = 1 - localP * localP * (3 - 2 * localP);
          alignRight = true;
        }
        if (fillFrac <= 0.005) continue;

        const x0 = -spanW * 0.5 + i * slatW;
        const curW = (slatW + 2) * fillFrac;
        const drawX = alignRight ? x0 + slatW - curW : x0;

        ctx.save();
        ctx.beginPath();
        ctx.rect(drawX, -diag, curW, diag * 2);
        ctx.clip();

        ctx.fillStyle = i % 2 === 0 ? "#09080a" : "#14070b";
        ctx.fillRect(drawX, -diag, curW, diag * 2);

        ctx.rotate(-tilt);
        ctx.font = `700 ${Math.round(Math.min(w * 0.145, 160))}px "Chakra Petch", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = i % 3 === 1 ? "#ff2846" : "#f0e8dc";
        ctx.fillText("CHRONOS", 0, 0);

        ctx.font = `700 13px "JetBrains Mono", monospace`;
        ctx.fillStyle = "rgba(240, 232, 220, 0.65)";
        ctx.fillText("CORVUS // III", 0, -Math.min(w * 0.09, 95));
        ctx.rotate(tilt);

        ctx.fillStyle = "#ff2846";
        if (!alignRight && fillFrac < 0.99) ctx.fillRect(drawX + curW - 3, -diag, 3, diag * 2);
        else if (alignRight && fillFrac < 0.99) ctx.fillRect(drawX, -diag, 3, diag * 2);
        ctx.restore();
      }
      ctx.restore();

      if (t >= 1) {
        this.active = false;
        this.rafId = null;
        ctx.clearRect(0, 0, w, h);
        cvs.style.display = "none";
        return;
      }
      this.rafId = requestAnimationFrame((ts) => this.tick(ts));
    }
  };
}
