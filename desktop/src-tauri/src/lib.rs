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

/// Bumped on every alert so a stale auto-hide timer cannot close a newer card.
static OVERLAY_SEQ: AtomicU64 = AtomicU64::new(0);
/// Last alert pushed at the overlay; the page pulls it on first load.
static OVERLAY_LAST: std::sync::Mutex<Option<(String, String)>> = std::sync::Mutex::new(None);

/// Dynamic Island shared state (live timer payload + dock position + visibility flag).
static ISLAND_LAST: std::sync::Mutex<Option<serde_json::Value>> = std::sync::Mutex::new(None);
static ISLAND_POS: std::sync::Mutex<Option<String>> = std::sync::Mutex::new(None);
static ISLAND_VISIBLE: AtomicBool = AtomicBool::new(false);

const OVERLAY_W: f64 = 388.0;
const OVERLAY_H: f64 = 112.0;
const OVERLAY_VISIBLE_SECS: u64 = 12;

const ISLAND_COMPACT_W: f64 = 276.0;
const ISLAND_COMPACT_H: f64 = 64.0;
const ISLAND_EXPANDED_W: f64 = 408.0;
const ISLAND_EXPANDED_H: f64 = 142.0;

fn current_island_pos() -> String {
    ISLAND_POS
        .lock()
        .ok()
        .and_then(|s| s.clone())
        .unwrap_or_else(|| "top-center".to_string())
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

fn place_overlay(win: &WebviewWindow) {
    if let Ok(Some(mon)) = win.current_monitor() {
        let scale = mon.scale_factor();
        let screen = mon.size();
        let pos = mon.position();
        let w = (OVERLAY_W * scale) as i32;
        let h = (OVERLAY_H * scale) as i32;
        let margin_x = (18.0 * scale) as i32;
        let margin_y = (72.0 * scale) as i32;
        let x = pos.x + (screen.width as i32 - w - margin_x).max(0);
        let y = pos.y + (screen.height as i32 - h - margin_y).max(0);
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
        .inner_size(ISLAND_COMPACT_W, ISLAND_COMPACT_H)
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

fn place_island(win: &WebviewWindow, position_mode: &str, logical_w: f64, logical_h: f64) {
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
            // Default: top-center
            let my = (12.0 * scale) as i32;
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
    payload: serde_json::Value,
) -> Result<(), String> {
    let pos_mode = position.unwrap_or_else(current_island_pos);
    if let Ok(mut slot) = ISLAND_POS.lock() {
        *slot = Some(pos_mode.clone());
    }
    if let Ok(mut slot) = ISLAND_LAST.lock() {
        *slot = Some(payload.clone());
    }
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.hide();
    }
    let win = ensure_island(&app)?;
    let _ = win.set_size(Size::Logical(LogicalSize::new(
        ISLAND_COMPACT_W,
        ISLAND_COMPACT_H,
    )));
    place_island(&win, &pos_mode, ISLAND_COMPACT_W, ISLAND_COMPACT_H);
    ISLAND_VISIBLE.store(true, Ordering::SeqCst);

    let msg = serde_json::json!({ "payload": payload, "position": pos_mode });
    let js = format!("window.__islandRender && window.__islandRender({});", msg);
    let _ = win.eval(&js);
    win.show().map_err(|e| e.to_string())?;
    let _ = win.set_always_on_top(true);
    Ok(())
}

/// Push 1Hz live timer ticks to the Dynamic Island while it is visible.
#[tauri::command]
fn update_island(app: AppHandle, payload: serde_json::Value) {
    if let Ok(mut slot) = ISLAND_LAST.lock() {
        *slot = Some(payload.clone());
    }
    if !ISLAND_VISIBLE.load(Ordering::SeqCst) {
        return;
    }
    if let Some(win) = app.get_webview_window("island") {
        let msg = serde_json::json!({ "payload": payload, "position": current_island_pos() });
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
        "position": current_island_pos()
    })
}

/// Expand/collapse Dynamic Island and re-anchor when docked.
#[tauri::command]
fn resize_island(app: AppHandle, expanded: bool, position: Option<String>) {
    let pos_mode = position.unwrap_or_else(current_island_pos);
    if let Ok(mut slot) = ISLAND_POS.lock() {
        *slot = Some(pos_mode.clone());
    }
    if let Some(win) = app.get_webview_window("island") {
        let (w, h) = if expanded {
            (ISLAND_EXPANDED_W, ISLAND_EXPANDED_H)
        } else {
            (ISLAND_COMPACT_W, ISLAND_COMPACT_H)
        };
        let _ = win.set_size(Size::Logical(LogicalSize::new(w, h)));
        place_island(&win, &pos_mode, w, h);
    }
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

/// Show a notification card over whatever the user is doing, even from the tray.
#[tauri::command]
async fn notify_overlay(app: AppHandle, title: String, body: String) -> Result<(), String> {
    if let Ok(mut slot) = OVERLAY_LAST.lock() {
        *slot = Some((title.clone(), body.clone()));
    }
    let win = ensure_overlay(&app)?;
    place_overlay(&win);
    let payload = serde_json::json!({ "title": title, "body": body });
    let js = format!(
        "window.__overlayRender && window.__overlayRender({});",
        payload
    );
    let _ = win.eval(&js);
    win.show().map_err(|e| e.to_string())?;
    let _ = win.set_always_on_top(true);

    let seq = OVERLAY_SEQ.fetch_add(1, Ordering::SeqCst) + 1;
    let handle = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_secs(OVERLAY_VISIBLE_SECS)).await;
        if OVERLAY_SEQ.load(Ordering::SeqCst) == seq {
            if let Some(w) = handle.get_webview_window("overlay") {
                let _ = w.hide();
            }
        }
    });
    Ok(())
}

/// The overlay page pulls the latest alert once its document is ready.
#[tauri::command]
fn overlay_payload() -> Option<serde_json::Value> {
    OVERLAY_LAST.lock().ok().and_then(|slot| {
        slot.as_ref()
            .map(|(t, b)| serde_json::json!({ "title": t, "body": b }))
    })
}

/// Clicking the overlay card brings Chronos back to the front.
#[tauri::command]
fn focus_main(app: AppHandle) {
    show_main(&app);
    if let Some(w) = app.get_webview_window("overlay") {
        let _ = w.hide();
    }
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
                    // Close (X) stays silent hide-to-tray so background alarms survive.
                    api.prevent_close();
                    let _ = window.hide();
                }
                WindowEvent::Resized(_) => {
                    // Locked Rule: Minimize (-) triggers native Dynamic Island.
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
