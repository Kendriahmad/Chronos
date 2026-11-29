export function clampDur(n) {
  return Math.max(1, Math.min(86399, Math.round(Number(n) || 1)));
}

export function fmtSecs(s) {
  const sec = Math.max(0, Math.round(Number(s) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const x = sec % 60;
  const p = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`;
}

/**
 * Parses duration strings: "90s", "10m", "1h30m", "1:30", "1:30:00",
 * Indonesian units ("jam", "menit", "detik"), or bare numbers (minutes).
 */
export function parseDur(str) {
  const t = String(str || "").trim().toLowerCase().replace(/,/g, ".");
  if (!t) return null;
  if (/^\d{1,3}:\d{1,2}(:\d{1,2})?$/.test(t)) {
    const p = t.split(":").map(Number);
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
  }
  let total = 0;
  let matched = false;
  let rest = t;
  const re = /(\d+(?:\.\d+)?)\s*(hours|hour|hrs|hr|jam|h|minutes|minute|mins|min|menit|m|seconds|second|secs|sec|detik|s)?/g;
  let m;
  while ((m = re.exec(t)) !== null) {
    matched = true;
    const n = parseFloat(m[1]);
    const u = (m[2] || "").trim();
    const unit = u === "" ? "m" : u[0] === "h" || u[0] === "j" ? "h" : u[0] === "s" || u[0] === "d" ? "s" : "m";
    if (unit === "h") total += n * 3600;
    else if (unit === "m") total += n * 60;
    else total += n;
    rest = rest.replace(m[0], "");
  }
  if (!matched) return null;
  if (rest.replace(/[\s+]/g, "") !== "") return null;
  return Math.round(total);
}

export function totalSecs(group) {
  return (group?.steps || []).reduce((acc, s) => acc + (s.secs || 0), 0);
}

export function createTimerRuntime(group) {
  return {
    step: 0,
    remaining: group?.steps?.[0]?.secs || 0,
    targetEnd: 0,
    running: false,
    done: false
  };
}

export function remainingInGroup(group, runtime) {
  let left = runtime?.remaining || 0;
  const steps = group?.steps || [];
  for (let i = (runtime?.step || 0) + 1; i < steps.length; i++) {
    left += steps[i].secs || 0;
  }
  return left;
}

export function startTimer(group, runtime, nowMs = Date.now()) {
  const cur = runtime ? { ...runtime } : createTimerRuntime(group);
  if (cur.done) {
    cur.step = 0;
    cur.done = false;
    cur.remaining = group?.steps?.[0]?.secs || 0;
  }
  if (cur.remaining <= 0) {
    cur.remaining = group?.steps?.[cur.step]?.secs || 0;
  }
  cur.targetEnd = nowMs + cur.remaining * 1000;
  cur.running = true;
  return cur;
}

export function pauseTimer(runtime, nowMs = Date.now()) {
  if (!runtime || !runtime.running) return runtime;
  return {
    ...runtime,
    remaining: Math.max(0, Math.ceil((runtime.targetEnd - nowMs) / 1000)),
    running: false
  };
}

export function resetTimer(group) {
  return createTimerRuntime(group);
}

/**
 * Pure timestamp-accurate tick with multi-step catch-up across sleep/throttling.
 * Returns { runtime, finishedSteps, shouldTick30, completedAll }.
 */
export function tickTimer(group, runtime, nowMs = Date.now(), { globalTick30 = true } = {}) {
  if (!group || !runtime || !runtime.running) {
    return { runtime, finishedSteps: [], shouldTick30: false, completedAll: false };
  }

  const next = { ...runtime };
  const prev = next.remaining;
  next.remaining = Math.max(0, Math.ceil((next.targetEnd - nowMs) / 1000));

  if (next.remaining > 0) {
    const shouldTick30 =
      next.remaining <= 30 &&
      next.remaining < prev &&
      globalTick30 !== false &&
      group.tick30 !== false;
    return {
      runtime: next,
      finishedSteps: [],
      shouldTick30,
      completedAll: false
    };
  }

  // Step finished: advance through every step that elapsed during background/sleep.
  const finishedSteps = [];
  let guard = 0;
  while (guard++ < 500) {
    finishedSteps.push(group.steps[next.step] || { name: "Timer", secs: 0 });
    if (group.type === "sequence" && group.steps[next.step + 1]) {
      next.targetEnd += group.steps[next.step + 1].secs * 1000;
      next.step++;
    } else {
      next.running = false;
      next.done = true;
      next.remaining = 0;
      next.targetEnd = 0;
      break;
    }
    if (next.targetEnd > nowMs) break;
  }

  if (next.running) {
    next.remaining = Math.max(0, Math.ceil((next.targetEnd - nowMs) / 1000));
  }

  return {
    runtime: next,
    finishedSteps,
    shouldTick30: false,
    completedAll: !next.running && next.done
  };
}

export function restoreTimersRuntime(timerGroups, savedRun = {}, nowMs = Date.now()) {
  const runtimes = {};
  const lateIds = [];
  for (const g of timerGroups || []) {
    const s = savedRun?.[g.id];
    if (!s) {
      runtimes[g.id] = createTimerRuntime(g);
      continue;
    }
    const maxStep = Math.max(0, (g.steps?.length || 1) - 1);
    const step = Math.max(0, Math.min(s.step || 0, maxStep));
    runtimes[g.id] = {
      step,
      remaining: Number(s.remaining) || 0,
      targetEnd: Number(s.targetEnd) || 0,
      running: !!s.running,
      done: !!s.done
    };
    if (s.running && s.targetEnd && s.targetEnd <= nowMs) {
      lateIds.push(g.id);
    }
  }
  return { runtimes, lateIds };
}
