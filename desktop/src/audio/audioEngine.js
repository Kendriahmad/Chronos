export const BUILTIN_PRESETS = {
  chime: [
    [660, 0],
    [880, 0.2],
    [1100, 0.4]
  ],
  bell: [
    [880, 0],
    [660, 0.26]
  ],
  digital: [
    [523, 0],
    [659, 0.12],
    [784, 0.24],
    [1047, 0.36]
  ]
};

export const RINGTONE_DB_NAME = "chronos-ringtones";
export const RINGTONE_STORE_NAME = "files";
export const RINGTONE_MAX_BYTES = 10 * 1024 * 1024;

export function getRingtoneLabel(sel, ringtones = []) {
  if (sel === "chime") return "Chime";
  if (sel === "bell") return "Bell";
  if (sel === "digital") return "Digital";
  if (String(sel).startsWith("rt:")) {
    const id = String(sel).slice(3);
    const meta = (ringtones || []).find((x) => x.id === id);
    return meta ? meta.name : "Custom ringtone";
  }
  return sel === "preset" ? "Default" : String(sel || "Chime");
}

/**
 * Single-instance Web Audio + IndexedDB ringtone & SFX controller.
 * Preserves full compatibility with v2.2.0 `chronos-ringtones` IndexedDB blobs.
 */
export function createAudioEngine({
  getVolume = () => 80,
  getCustomAudio = () => null,
  AudioContextCtor = globalThis.AudioContext || globalThis.webkitAudioContext,
  AudioCtor = globalThis.Audio,
  idb = globalThis.indexedDB
} = {}) {
  let ctx = null;
  let tickCtx = null;
  let tickToggle = 0;
  let curAudio = null;
  let curNodes = [];
  let presetEndTimer = null;
  let rtDb = null;
  const rtUrls = {};

  function ensureContext() {
    if (!AudioContextCtor) return null;
    if (!ctx) {
      try {
        ctx = new AudioContextCtor();
      } catch {
        return null;
      }
    }
    if (ctx.state === "suspended") {
      try {
        ctx.resume();
      } catch {}
    }
    return ctx;
  }

  function trackNode(osc) {
    curNodes.push(osc);
    osc.onended = () => {
      const idx = curNodes.indexOf(osc);
      if (idx >= 0) curNodes.splice(idx, 1);
    };
  }

  function stopAllSound() {
    if (presetEndTimer) {
      clearTimeout(presetEndTimer);
      presetEndTimer = null;
    }
    try {
      if (curAudio) {
        curAudio.onended = null;
        curAudio.onloadedmetadata = null;
        curAudio.pause();
        curAudio.currentTime = 0;
      }
    } catch {}
    curAudio = null;
    curNodes.slice().forEach((o) => {
      try {
        o.stop(0);
      } catch {}
      try {
        o.disconnect();
      } catch {}
    });
    curNodes = [];
  }

  function isSoundPlaying() {
    return !!curAudio || curNodes.length > 0;
  }

  function playPreset(name = "chime", opts = {}) {
    stopAllSound();
    const notes = BUILTIN_PRESETS[name] || BUILTIN_PRESETS.chime;
    const maxDelay = notes.reduce((m, [, d]) => Math.max(m, d), 0);
    const durMs = Math.round((maxDelay + 0.55) * 1000);
    opts?.onDuration?.(durMs);

    const c = ensureContext();
    if (!c) {
      if (opts?.onEnded) {
        presetEndTimer = setTimeout(() => {
          presetEndTimer = null;
          opts.onEnded();
        }, durMs);
      }
      return false;
    }
    const t0 = c.currentTime;
    const vol = Math.max(0, Math.min(1, Number(getVolume()) / 100));
    notes.forEach(([freq, delay]) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0 + delay);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.28 * vol), t0 + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + 0.5);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t0 + delay);
      osc.stop(t0 + delay + 0.55);
      trackNode(osc);
    });
    if (opts?.onEnded) {
      presetEndTimer = setTimeout(() => {
        presetEndTimer = null;
        opts.onEnded();
      }, durMs);
    }
    return true;
  }

  // Procedural mechanical watch escapement tick for final 30 seconds of countdowns
  function playEscapementTick() {
    if (!AudioContextCtor) return false;
    try {
      if (!tickCtx) tickCtx = new AudioContextCtor();
      if (tickCtx.state === "suspended") {
        tickCtx.resume?.().catch?.(() => {});
        return false;
      }
      const now = tickCtx.currentTime;
      const vol = Math.max(0, Math.min(1, Number(getVolume()) / 100)) * 0.38;
      if (vol <= 0) return false;
      tickToggle = 1 - tickToggle;
      const freq = tickToggle ? 1900 : 1350;

      const osc = tickCtx.createOscillator();
      const gain = tickCtx.createGain();
      const filter = tickCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(7, now);

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.25, now + 0.022);

      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(tickCtx.destination);
      osc.start(now);
      osc.stop(now + 0.032);
      return true;
    } catch {
      return false;
    }
  }

  // Crisp UI click / guillotine mechanical tick SFX (Nocturne Arcana)
  function playUiTick(freq = 1520, duration = 0.028) {
    const c = ensureContext();
    if (!c) return false;
    try {
      const now = c.currentTime;
      const vol = Math.max(0, Math.min(1, Number(getVolume()) / 100)) * 0.14;
      if (vol <= 0) return false;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + duration);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + duration + 0.005);
      return true;
    } catch {
      return false;
    }
  }

  function rtOpen() {
    return new Promise((resolve, reject) => {
      if (rtDb) return resolve(rtDb);
      if (!idb) return reject(new Error("IndexedDB unavailable"));
      let req;
      try {
        req = idb.open(RINGTONE_DB_NAME, 1);
      } catch (e) {
        return reject(e);
      }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(RINGTONE_STORE_NAME)) {
          db.createObjectStore(RINGTONE_STORE_NAME);
        }
      };
      req.onsuccess = () => {
        rtDb = req.result;
        resolve(rtDb);
      };
      req.onerror = () => reject(req.error || new Error("IndexedDB blocked"));
    });
  }

  function rtPut(id, blob) {
    return rtOpen().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(RINGTONE_STORE_NAME, "readwrite");
          tx.objectStore(RINGTONE_STORE_NAME).put(blob, id);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        })
    );
  }

  function rtGet(id) {
    return rtOpen().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(RINGTONE_STORE_NAME, "readonly");
          const rq = tx.objectStore(RINGTONE_STORE_NAME).get(id);
          rq.onsuccess = () => resolve(rq.result || null);
          rq.onerror = () => reject(rq.error);
        })
    );
  }

  function rtDel(id) {
    if (rtUrls[id]) {
      try {
        URL.revokeObjectURL(rtUrls[id]);
      } catch {}
      delete rtUrls[id];
    }
    return rtOpen().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(RINGTONE_STORE_NAME, "readwrite");
          tx.objectStore(RINGTONE_STORE_NAME).delete(id);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        })
    );
  }

  function playAudioUrl(url, onFail, opts = {}) {
    stopAllSound();
    if (!AudioCtor) {
      onFail?.();
      return null;
    }
    const el = new AudioCtor(url);
    el.volume = Math.max(0, Math.min(1, Number(getVolume()) / 100));
    curAudio = el;
    el.onloadedmetadata = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        opts?.onDuration?.(Math.round(el.duration * 1000));
      }
    };
    el.onended = () => {
      if (curAudio === el) curAudio = null;
      opts?.onEnded?.();
    };
    const p = el.play?.();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        if (curAudio === el) curAudio = null;
        onFail?.();
      });
    }
    return el;
  }

  function playRing(name, opts = {}) {
    if (String(name).startsWith("rt:")) {
      const id = String(name).slice(3);
      rtGet(id)
        .then((blob) => {
          if (!blob) {
            playPreset("bell", opts);
            return;
          }
          if (!rtUrls[id]) rtUrls[id] = URL.createObjectURL(blob);
          playAudioUrl(rtUrls[id], () => playPreset("bell", opts), opts);
        })
        .catch(() => playPreset("bell", opts));
      return;
    }
    if (name === "custom") {
      const legacyUrl = getCustomAudio();
      if (legacyUrl) {
        playAudioUrl(legacyUrl, () => playPreset("bell", opts), opts);
        return;
      }
    }
    playPreset(BUILTIN_PRESETS[name] ? name : "bell", opts);
  }

  function unlock() {
    try {
      if (ctx && ctx.state === "suspended") ctx.resume?.().catch?.(() => {});
      if (tickCtx && tickCtx.state === "suspended") tickCtx.resume?.().catch?.(() => {});
    } catch {}
  }

  return {
    playPreset,
    playRing,
    playEscapementTick,
    playUiTick,
    stopAllSound,
    isSoundPlaying,
    unlock,
    rtOpen,
    rtPut,
    rtGet,
    rtDel
  };
}
