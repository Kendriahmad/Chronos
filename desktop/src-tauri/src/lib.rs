use serde::Serialize;
use std::sync::atomic::{AtomicU64, Ordering};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
    WindowEvent,
};
use tauri_plugin_autostart::ManagerExt as _;
use tauri_plugin_updater::UpdaterExt;

/// Bumped on every alert so a stale auto-hide timer cannot close a newer card.
static OVERLAY_SEQ: AtomicU64 = AtomicU64::new(0);
/// Last alert pushed at the overlay; the page asks for it on first load, which
/// closes the race where the window is created before its document is ready.
static OVERLAY_LAST: std::sync::Mutex<Option<(String, String)>> = std::sync::Mutex::new(None);

const OVERLAY_W: f64 = 380.0;
const OVERLAY_H: f64 = 112.0;
const OVERLAY_VISIBLE_SECS: u64 = 12;

/// Bring the main window back from the tray.
fn show_main(app: &AppHandle) {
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
        // Created visible: a transparent WebView2 window created hidden is not
        // guaranteed to paint on its first `show()`, which leaves it blank.
        .visible(true)
        .build()
        .map_err(|e| e.to_string())
}

/// Park the overlay in the bottom-right corner of the monitor the app is on.
fn place_overlay(win: &WebviewWindow) {
    if let Ok(Some(mon)) = win.current_monitor() {
        let scale = mon.scale_factor();
        let screen = mon.size();
        let w = (OVERLAY_W * scale) as i32;
        let h = (OVERLAY_H * scale) as i32;
        let margin_x = (18.0 * scale) as i32;
        let margin_y = (72.0 * scale) as i32;
        let x = (screen.width as i32 - w - margin_x).max(0);
        let y = (screen.height as i32 - h - margin_y).max(0);
        let _ = win.set_position(PhysicalPosition::new(x, y));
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
    // Safe even if the document is still loading: the page pulls the stored
    // payload on DOMContentLoaded via `overlay_payload`.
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

/// A fresh install starts resident: the tray process is what keeps reminders
/// alive, so the first launch of a bundled build turns autostart on. The marker
/// file makes that a one-time default — a user who switches it off stays off.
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

/// Ask the configured endpoint whether a newer build exists.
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

/// Download, verify and install the pending update, then restart into it.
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
            // Launched by Windows at sign-in: start resident in the tray, no window.
            Some(vec!["--autostart"]),
        ))
        .invoke_handler(tauri::generate_handler![
            check_update,
            install_update,
            notify_overlay,
            overlay_payload,
            focus_main,
            autostart_status,
            set_autostart
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            // Tray: close hides to tray, alarms keep running.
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

            // Started by the sign-in entry: stay in the tray, don't flash a window.
            if std::env::args().any(|a| a == "--autostart") {
                if let Some(main) = app.get_webview_window("main") {
                    let _ = main.hide();
                }
            }
            apply_autostart_default(app.handle());

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    // Hide instead of exit so background alarms survive.
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
