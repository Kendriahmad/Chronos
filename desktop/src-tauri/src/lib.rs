use serde::Serialize;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, LogicalSize, Manager, PhysicalPosition, Size, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_autostart::ManagerExt as _;
use tauri_plugin_updater::UpdaterExt;

/// Sequential FIFO queue for notification overlays (1 card visible at a time).
static OVERLAY_QUEUE: std::sync::Mutex<std::collections::VecDeque<serde_json::Value>> =
    std::sync::Mutex::new(std::collections::VecDeque::new());
static OVERLAY_ACTIVE: AtomicBool = AtomicBool::new(false);
/// Last alert pushed at the overlay; the page pulls it on first load.
static OVERLAY_LAST: std::sync::Mutex<Option<serde_json::Value>> = std::sync::Mutex::new(None);
/// Fallback sequence token to ensure a stalled overlay can never hang forever.
static OVERLAY_SEQ: AtomicU64 = AtomicU64::new(0);

/// Dynamic Island shared state (live timer payload + dock position + style + expand mode + visibility flag).
static ISLAND_LAST: std::sync::Mutex<Option<serde_json::Value>> = std::sync::Mutex::new(None);
static ISLAND_POS: std::sync::Mutex<Option<String>> = std::sync::Mutex::new(None);
static ISLAND_STYLE: std::sync::Mutex<Option<String>> = std::sync::Mutex::new(None);
static ISLAND_EXPAND: std::sync::Mutex<Option<String>> = std::sync::Mutex::new(None);
static ISLAND_VISIBLE: AtomicBool = AtomicBool::new(false);

const OVERLAY_W: f64 = 416.0;
const OVERLAY_H: f64 = 144.0;

const ISLAND_NOTCH_W: f64 = 310.0;
const ISLAND_SPLIT_W: f64 = 354.0;
const ISLAND_COMPACT_H: f64 = 66.0;
const ISLAND_EXPANDED_W: f64 = 436.0;
const ISLAND_EXPANDED_H: f64 = 158.0;
const ISLAND_EXPANDED_SEQ_H: f64 = 196.0;

fn current_island_pos() -> String {
    ISLAND_POS
        .lock()
        .ok()
        .and_then(|s| s.clone())
        .unwrap_or_else(|| "top-center".to_string())
}

fn current_island_style() -> String {
    ISLAND_STYLE
        .lock()
        .ok()
        .and_then(|s| s.clone())
        .unwrap_or_else(|| "notch".to_string())
}

fn current_island_expand() -> String {
    ISLAND_EXPAND
        .lock()
        .ok()
        .and_then(|s| s.clone())
        .unwrap_or_else(|| "hover".to_string())
}

fn compact_island_width(style: &str) -> f64 {
    if style == "split" {
        ISLAND_SPLIT_W
    } else {
        ISLAND_NOTCH_W
    }
}

fn hide_island_internal(app: &AppHandle) {
    ISLAND_VISIBLE.store(false, Ordering::SeqCst);
    if let Some(w) = app.get_webview_window("island") {
        let _ = w.hide();
    }
}

/// Bring the main window back from tray or Dynamic Island.
fn show_main(app: &AppHandle) {
    hide_island_internal(app);
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

/// Create the notification overlay window lazily (transparent, always on top,
/// no taskbar entry, never steals focus).
fn ensure_overlay(app: &AppHandle) -> Result<WebviewWindow, String> {
    if let Some(w) = app.get_webview_window("overlay") {
        return Ok(w);
    }
    WebviewWindowBuilder::new(app, "overlay", WebviewUrl::App("overlay.html".into()))
        .title("Chronos alert")
        .inner_size(OVERLAY_W, OVERLAY_H)
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .focused(false)
        .shadow(false)
        .visible(true)
        .build()
        .map_err(|e| e.to_string())
}

fn place_overlay(win: &WebviewWindow, position: &str) {
    let mon_opt = win
        .primary_monitor()
        .ok()
        .flatten()
        .or_else(|| win.current_monitor().ok().flatten());
    if let Some(mon) = mon_opt {
        let scale = mon.scale_factor();
        let wa = mon.work_area();
        let w = (OVERLAY_W * scale) as i32;
        let h = (OVERLAY_H * scale) as i32;
        let margin = (10.0 * scale) as i32;
        let (x, y) = match position {
            "top-right" => (
                wa.position.x + (wa.size.width as i32 - w - margin).max(0),
                wa.position.y + margin,
            ),
            "top-center" => (
                wa.position.x + ((wa.size.width as i32 - w) / 2).max(0),
                wa.position.y + margin,
            ),
            _ => (
                wa.position.x + (wa.size.width as i32 - w - margin).max(0),
                wa.position.y + (wa.size.height as i32 - h - margin).max(0),
            ),
        };
        let _ = win.set_position(PhysicalPosition::new(x, y));
    }
}

/// Create the borderless always-on-top Minimized Dynamic Island window lazily.
fn ensure_island(app: &AppHandle) -> Result<WebviewWindow, String> {
    if let Some(w) = app.get_webview_window("island") {
        return Ok(w);
    }
    WebviewWindowBuilder::new(app, "island", WebviewUrl::App("island.html".into()))
        .title("Chronos Island")
        .inner_size(ISLAND_NOTCH_W, ISLAND_COMPACT_H)
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .focused(false)
        .shadow(false)
        .visible(true)
        .build()
        .map_err(|e| e.to_string())
}

fn place_island(
    win: &WebviewWindow,
    position_mode: &str,
    style: &str,
    logical_w: f64,
    logical_h: f64,
) {
    if position_mode == "draggable" {
        return;
    }
    let mon_opt = win
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| win.primary_monitor().ok().flatten());
    if let Some(mon) = mon_opt {
        let scale = mon.scale_factor();
        let screen = mon.size();
        let origin = mon.position();
        let w = (logical_w * scale) as i32;
        let h = (logical_h * scale) as i32;
        let (x, y) = if position_mode == "bottom-right" {
            let mx = (18.0 * scale) as i32;
            let my = (62.0 * scale) as i32;
            (
                origin.x + (screen.width as i32 - w - mx).max(0),
                origin.y + (screen.height as i32 - h - my).max(0),
            )
        } else {
            // Default: top-center (V3 Obsidian Notch hugs monitor top edge with 0px gap)
            let my = if style == "notch" { 0 } else { (12.0 * scale) as i32 };
            (
                origin.x + ((screen.width as i32 - w) / 2).max(0),
                origin.y + my,
            )
        };
        let _ = win.set_position(PhysicalPosition::new(x, y));
    }
}

/// Show native Dynamic Island and hide main window cleanly.
#[tauri::command]
async fn show_island(
    app: AppHandle,
    position: Option<String>,
    style: Option<String>,
    expand_mode: Option<String>,
    payload: serde_json::Value,
) -> Result<(), String> {
    let pos_mode = position.unwrap_or_else(current_island_pos);
    let style_mode = style.unwrap_or_else(current_island_style);
    let expand = expand_mode.unwrap_or_else(current_island_expand);
    if let Ok(mut slot) = ISLAND_POS.lock() {
        *slot = Some(pos_mode.clone());
    }
    if let Ok(mut slot) = ISLAND_STYLE.lock() {
        *slot = Some(style_mode.clone());
    }
    if let Ok(mut slot) = ISLAND_EXPAND.lock() {
        *slot = Some(expand.clone());
    }
    if let Ok(mut slot) = ISLAND_LAST.lock() {
        *slot = Some(payload.clone());
    }
    let msg = serde_json::json!({
        "payload": payload,
        "position": pos_mode,
        "style": style_mode,
        "expandMode": expand,
        "enter": true
    });
    let js = format!("window.__islandRender && window.__islandRender({});", msg);

    let handle = app.clone();
    let compact_w = compact_island_width(&style_mode);
    let _ = app.run_on_main_thread(move || {
        if let Some(main) = handle.get_webview_window("main") {
            let _ = main.hide();
        }
        if let Ok(win) = ensure_island(&handle) {
            let _ = win.set_size(Size::Logical(LogicalSize::new(compact_w, ISLAND_COMPACT_H)));
            place_island(&win, &pos_mode, &style_mode, compact_w, ISLAND_COMPACT_H);
            ISLAND_VISIBLE.store(true, Ordering::SeqCst);
            let _ = win.eval(&js);
            let _ = win.show();
            let _ = win.set_always_on_top(true);
        }
    });
    Ok(())
}

/// Push 1Hz live timer ticks to the Dynamic Island while it is visible.
#[tauri::command]
fn update_island(
    app: AppHandle,
    payload: serde_json::Value,
    style: Option<String>,
    expand_mode: Option<String>,
) {
    if let Some(s) = style {
        if let Ok(mut slot) = ISLAND_STYLE.lock() {
            *slot = Some(s);
        }
    }
    if let Some(ex) = expand_mode {
        if let Ok(mut slot) = ISLAND_EXPAND.lock() {
            *slot = Some(ex);
        }
    }
    if let Ok(mut slot) = ISLAND_LAST.lock() {
        *slot = Some(payload.clone());
    }
    if !ISLAND_VISIBLE.load(Ordering::SeqCst) {
        return;
    }
    if let Some(win) = app.get_webview_window("island") {
        let msg = serde_json::json!({
            "payload": payload,
            "position": current_island_pos(),
            "style": current_island_style(),
            "expandMode": current_island_expand()
        });
        let js = format!("window.__islandRender && window.__islandRender({});", msg);
        let _ = win.eval(&js);
    }
}

/// Pull latest island payload on document load to close creation race conditions.
#[tauri::command]
fn island_payload() -> serde_json::Value {
    let payload = ISLAND_LAST.lock().ok().and_then(|s| s.clone());
    serde_json::json!({
        "payload": payload,
        "position": current_island_pos(),
        "style": current_island_style(),
        "expandMode": current_island_expand(),
        "enter": true
    })
}

/// Expand/collapse Dynamic Island and re-anchor when docked.
#[tauri::command]
fn resize_island(
    app: AppHandle,
    expanded: bool,
    position: Option<String>,
    has_steps: Option<bool>,
) {
    let pos_mode = position.unwrap_or_else(current_island_pos);
    let style_mode = current_island_style();
    if let Ok(mut slot) = ISLAND_POS.lock() {
        *slot = Some(pos_mode.clone());
    }
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Some(win) = handle.get_webview_window("island") {
            let (w, h) = if expanded {
                let eh = if has_steps.unwrap_or(false) {
                    ISLAND_EXPANDED_SEQ_H
                } else {
                    ISLAND_EXPANDED_H
                };
                (ISLAND_EXPANDED_W, eh)
            } else {
                (compact_island_width(&style_mode), ISLAND_COMPACT_H)
            };
            let _ = win.set_size(Size::Logical(LogicalSize::new(w, h)));
            place_island(&win, &pos_mode, &style_mode, w, h);
        }
    });
}

/// Route Dynamic Island button clicks back to the hidden main app window.
#[tauri::command]
fn island_action(app: AppHandle, action: String) {
    if action == "restore" {
        show_main(&app);
        return;
    }
    if let Some(main) = app.get_webview_window("main") {
        let act_json = serde_json::to_string(&action).unwrap_or_else(|_| "\"\"".to_string());
        let js = format!(
            "window.__chronosIslandAction && window.__chronosIslandAction({});",
            act_json
        );
        let _ = main.eval(&js);
    }
}

fn hide_overlay_on_main(app: &AppHandle) {
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Some(w) = handle.get_webview_window("overlay") {
            let _ = w.hide();
        }
    });
}

fn current_overlay_queue_len() -> usize {
    OVERLAY_QUEUE.lock().ok().map(|q| q.len()).unwrap_or(0)
}

fn present_overlay_item(app: &AppHandle, mut item: serde_json::Value) {
    let q_len = current_overlay_queue_len();
    if let Some(obj) = item.as_object_mut() {
        obj.insert("queueCount".to_string(), serde_json::json!(q_len));
    }
    if let Ok(mut slot) = OVERLAY_LAST.lock() {
        *slot = Some(item.clone());
    }
    let position = item
        .get("position")
        .and_then(|v| v.as_str())
        .unwrap_or("bottom-right")
        .to_string();
    let persistent = item
        .get("persistent")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let audio_synced = item
        .get("audioSynced")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let dwell_ms = item.get("dwellMs").and_then(|v| v.as_u64()).unwrap_or(1500);
    let dur_ms = item
        .get("durationMs")
        .and_then(|v| v.as_u64())
        .unwrap_or(8000);
    let item_id = item
        .get("id")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    let js = format!("window.__overlayRender && window.__overlayRender({});", item);
    let show_handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Ok(win) = ensure_overlay(&show_handle) {
            place_overlay(&win, &position);
            let _ = win.eval(&js);
            let _ = win.show();
            let _ = win.set_always_on_top(true);
        }
        if let Some(id_str) = item_id {
            if let Some(main) = show_handle.get_webview_window("main") {
                let id_json = serde_json::to_string(&id_str).unwrap_or_else(|_| "\"\"".to_string());
                let mjs = format!(
                    "window.__chronosOverlayPresented && window.__chronosOverlayPresented({});",
                    id_json
                );
                let _ = main.eval(&mjs);
            }
        }
    });

    // Safety fallback timer only for non-persistent, non-audio-synced alerts
    let seq = OVERLAY_SEQ.fetch_add(1, Ordering::SeqCst) + 1;
    if !persistent && !audio_synced {
        let handle = app.clone();
        let fallback_ms = dwell_ms + dur_ms + 3500;
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(std::time::Duration::from_millis(fallback_ms)).await;
            if OVERLAY_SEQ.load(Ordering::SeqCst) == seq && OVERLAY_ACTIVE.load(Ordering::SeqCst) {
                advance_overlay_queue(&handle);
            }
        });
    }
}

/// Update the currently active overlay card in-place (e.g., Alarm RINGING -> SNOOZED or audio duration).
#[tauri::command]
fn update_overlay_card(app: AppHandle, patch: serde_json::Value) {
    if !OVERLAY_ACTIVE.load(Ordering::SeqCst) {
        return;
    }
    if let Ok(mut slot) = OVERLAY_LAST.lock() {
        if let Some(serde_json::Value::Object(map)) = slot.as_mut() {
            if let Some(p_obj) = patch.as_object() {
                for (k, v) in p_obj {
                    map.insert(k.clone(), v.clone());
                }
            }
        }
    }
    let js = format!("window.__overlayUpdate && window.__overlayUpdate({});", patch);
    let h = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Some(win) = h.get_webview_window("overlay") {
            let _ = win.eval(&js);
        }
    });
}

/// Trigger Stage 3 fold & pop-out on the currently active overlay from the main window.
#[tauri::command]
fn close_active_overlay(app: AppHandle) {
    if !OVERLAY_ACTIVE.load(Ordering::SeqCst) {
        return;
    }
    let h = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Some(win) = h.get_webview_window("overlay") {
            let _ = win.eval("window.__overlayClose && window.__overlayClose();");
        }
    });
}

fn advance_overlay_queue(app: &AppHandle) {
    let next = OVERLAY_QUEUE.lock().ok().and_then(|mut q| q.pop_front());
    if let Some(item) = next {
        OVERLAY_ACTIVE.store(true, Ordering::SeqCst);
        present_overlay_item(app, item);
    } else {
        OVERLAY_ACTIVE.store(false, Ordering::SeqCst);
        if let Ok(mut slot) = OVERLAY_LAST.lock() {
            *slot = None;
        }
        hide_overlay_on_main(app);
    }
}

/// Show a 3-stage notification card over whatever the user is doing (FIFO queued).
#[tauri::command]
async fn notify_overlay(
    app: AppHandle,
    title: Option<String>,
    body: Option<String>,
    payload: Option<serde_json::Value>,
) -> Result<(), String> {
    let item = payload.unwrap_or_else(|| {
        serde_json::json!({
            "cat": "timer",
            "title": title.unwrap_or_else(|| "Chronos".to_string()),
            "body": body.unwrap_or_default(),
            "position": "bottom-right",
            "shell": "n1",
            "dwellMs": 1500,
            "durationMs": 8000,
            "persistent": false
        })
    });

    if OVERLAY_ACTIVE.load(Ordering::SeqCst) {
        if let Ok(mut q) = OVERLAY_QUEUE.lock() {
            q.push_back(item);
        }
        // Update live queue badge on currently visible overlay card
        let q_len = current_overlay_queue_len();
        let js = format!(
            "window.__overlayQueueUpdate && window.__overlayQueueUpdate({});",
            q_len
        );
        let h = app.clone();
        let _ = app.run_on_main_thread(move || {
            if let Some(win) = h.get_webview_window("overlay") {
                let _ = win.eval(&js);
            }
        });
        return Ok(());
    }

    OVERLAY_ACTIVE.store(true, Ordering::SeqCst);
    present_overlay_item(&app, item);
    Ok(())
}

/// Overlay JS calls this when Stage 3 pop-out finishes so the next queued alert can play.
#[tauri::command]
fn overlay_done(app: AppHandle) {
    OVERLAY_SEQ.fetch_add(1, Ordering::SeqCst);
    advance_overlay_queue(&app);
}

/// Route quick actions (stop-alarm, snooze, mark-done, open-calendar, open-app) to main window.
#[tauri::command]
fn overlay_action(app: AppHandle, action: String, payload: Option<serde_json::Value>) {
    if action == "open-calendar" || action == "open-app" {
        show_main(&app);
    }
    if let Some(main) = app.get_webview_window("main") {
        let act_json = serde_json::to_string(&action).unwrap_or_else(|_| "\"\"".to_string());
        let pay_json = payload
            .map(|p| p.to_string())
            .unwrap_or_else(|| "null".to_string());
        let js = format!(
            "window.__chronosNotifAction && window.__chronosNotifAction({}, {});",
            act_json, pay_json
        );
        let _ = main.eval(&js);
    }
}

/// Dismiss the notification overlay immediately without bringing main to front.
#[tauri::command]
fn dismiss_overlay(app: AppHandle) {
    OVERLAY_SEQ.fetch_add(1, Ordering::SeqCst);
    advance_overlay_queue(&app);
}

/// The overlay page pulls the latest alert once its document is ready.
#[tauri::command]
fn overlay_payload() -> Option<serde_json::Value> {
    OVERLAY_LAST.lock().ok().and_then(|slot| slot.clone())
}

/// Clicking the overlay card brings Chronos back to the front.
#[tauri::command]
fn focus_main(app: AppHandle) {
    OVERLAY_SEQ.fetch_add(1, Ordering::SeqCst);
    advance_overlay_queue(&app);
    show_main(&app);
}

/// Is Chronos registered to start at sign-in?
#[tauri::command]
fn autostart_status(app: AppHandle) -> Result<bool, String> {
    app.autolaunch().is_enabled().map_err(|e| e.to_string())
}

/// Register / unregister the sign-in entry and report the resulting state.
#[tauri::command]
fn set_autostart(app: AppHandle, enabled: bool) -> Result<bool, String> {
    let launcher = app.autolaunch();
    if enabled {
        launcher.enable().map_err(|e| e.to_string())?;
    } else {
        launcher.disable().map_err(|e| e.to_string())?;
    }
    launcher.is_enabled().map_err(|e| e.to_string())
}

fn apply_autostart_default(app: &AppHandle) {
    if cfg!(debug_assertions) {
        return;
    }
    let Ok(dir) = app.path().app_config_dir() else {
        return;
    };
    let marker = dir.join("autostart-initialised");
    if marker.exists() {
        return;
    }
    let _ = std::fs::create_dir_all(&dir);
    let launcher = app.autolaunch();
    if let Ok(false) = launcher.is_enabled() {
        let _ = launcher.enable();
    }
    let _ = std::fs::write(marker, "1");
}

#[derive(Serialize)]
struct UpdateInfo {
    available: bool,
    version: String,
    current: String,
    notes: Option<String>,
}

#[tauri::command]
async fn check_update(app: AppHandle) -> Result<UpdateInfo, String> {
    let current = app.package_info().version.to_string();
    let updater = app.updater().map_err(|e| e.to_string())?;
    match updater.check().await {
        Ok(Some(update)) => Ok(UpdateInfo {
            available: true,
            version: update.version.clone(),
            current,
            notes: update.body.clone(),
        }),
        Ok(None) => Ok(UpdateInfo {
            available: false,
            version: current.clone(),
            current,
            notes: None,
        }),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
async fn install_update(app: AppHandle) -> Result<(), String> {
    let updater = app.updater().map_err(|e| e.to_string())?;
    let update = updater
        .check()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "no update available".to_string())?;
    update
        .download_and_install(|_chunk, _total| {}, || {})
        .await
        .map_err(|e| e.to_string())?;
    app.restart();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--autostart"]),
        ))
        .invoke_handler(tauri::generate_handler![
            check_update,
            install_update,
            notify_overlay,
            update_overlay_card,
            close_active_overlay,
            overlay_done,
            overlay_action,
            dismiss_overlay,
            overlay_payload,
            focus_main,
            autostart_status,
            set_autostart,
            show_island,
            update_island,
            island_payload,
            resize_island,
            island_action
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            let open_item = MenuItem::with_id(app, "open", "Open Chronos", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &quit_item])?;

            TrayIconBuilder::with_id("chronos-tray")
                .icon(
                    app.default_window_icon()
                        .expect("bundled window icon")
                        .clone(),
                )
                .tooltip("Chronos")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_main(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main(tray.app_handle());
                    }
                })
                .build(app)?;

            if std::env::args().any(|a| a == "--autostart") {
                if let Some(main) = app.get_webview_window("main") {
                    let _ = main.hide();
                }
            }
            apply_autostart_default(app.handle());

            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            match event {
                WindowEvent::CloseRequested { api, .. } => {
                    // Close (X) hides to tray so background alarms survive; if a timer is actively running,
                    // the frontend hook promotes it into Dynamic Island.
                    api.prevent_close();
                    let _ = window.hide();
                    if !ISLAND_VISIBLE.load(Ordering::SeqCst) {
                        if let Some(main_w) = window.app_handle().get_webview_window("main") {
                            let _ = main_w.eval(
                                "window.__chronosOnClose && window.__chronosOnClose();",
                            );
                        }
                    }
                }
                WindowEvent::Resized(_) => {
                    // Minimize (-) triggers Dynamic Island only when a timer is actively running.
                    if window.is_minimized().unwrap_or(false)
                        && !ISLAND_VISIBLE.load(Ordering::SeqCst)
                    {
                        if let Some(main_w) = window.app_handle().get_webview_window("main") {
                            let _ = main_w.eval(
                                "window.__chronosOnMinimize && window.__chronosOnMinimize();",
                            );
                        }
                    }
                }
                _ => {}
            }
        })
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
