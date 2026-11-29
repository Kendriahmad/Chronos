function getTauriCore() {
  return typeof window !== "undefined" && window.__TAURI__?.core ? window.__TAURI__.core : null;
}

export function isTauriDesktop() {
  return !!(typeof window !== "undefined" && (window.__TAURI__ || window.__TAURI_INTERNALS__));
}

export function notifyDesktopOverlay(title, body) {
  const core = getTauriCore();
  if (!core) return;
  try {
    core.invoke("notify_overlay", { title: String(title || "Chronos"), body: String(body || "") }).catch(() => {});
  } catch {}
}

export async function getAutostartStatus() {
  const core = getTauriCore();
  if (!core) return null;
  try {
    return !!(await core.invoke("autostart_status"));
  } catch {
    return null;
  }
}

export async function setAutostartEnabled(enabled) {
  const core = getTauriCore();
  if (!core) return null;
  return !!(await core.invoke("set_autostart", { enabled: !!enabled }));
}

export async function checkDesktopUpdate() {
  const core = getTauriCore();
  if (!core) return null;
  return core.invoke("check_update");
}

export async function installDesktopUpdate() {
  const core = getTauriCore();
  if (!core) return null;
  return core.invoke("install_update");
}

export function invokeIslandCommand(cmd, payload = {}) {
  const core = getTauriCore();
  if (!core) return Promise.resolve(false);
  return core.invoke(cmd, payload).then(() => true).catch(() => false);
}
