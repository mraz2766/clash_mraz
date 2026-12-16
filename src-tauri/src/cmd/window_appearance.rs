use super::CmdResult;

/// Presentation only: keep the native caption in sync with the frontend Logo preference.
#[tauri::command]
pub async fn set_window_logo_visible(window: tauri::WebviewWindow, visible: bool) -> CmdResult {
    #[cfg(target_os = "windows")]
    {
        use crate::{cmd::StringifyErr as _, utils::window_branding};
        let (send, receive) = tokio::sync::oneshot::channel();
        let target = window.clone();
        window
            .run_on_main_thread(move || {
                let result = (|| -> CmdResult {
                    let hwnd = target.hwnd().stringify_err()?.0;
                    // SAFETY: hwnd belongs to target and this closure runs on its UI thread.
                    if unsafe { window_branding::set_visible(hwnd, visible) }.stringify_err()? {
                        let key = hwnd as usize;
                        target.on_window_event(move |event| {
                            if matches!(event, tauri::WindowEvent::Destroyed) {
                                window_branding::forget_window(key);
                            }
                        });
                    }
                    Ok(())
                })();
                let _ = send.send(result);
            })
            .stringify_err()?;
        receive.await.stringify_err()?
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (window, visible);
        Ok(())
    }
}

/// Where the page drew its maximise button, in physical pixels of the client area.
#[derive(Debug, Clone, Copy, serde::Deserialize)]
#[cfg_attr(
    not(target_os = "windows"),
    expect(dead_code, reason = "only Windows has snap layouts")
)]
pub struct CaptionRegion {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

/// Put the Windows 11 snap layouts behind the maximise button the page draws.
/// The pointer is reported back as `caption://maximize` events, because the
/// button itself no longer sees it. `None` hands the corner back to the page.
#[tauri::command]
pub async fn set_caption_region(window: tauri::WebviewWindow, region: Option<CaptionRegion>) -> CmdResult {
    #[cfg(target_os = "windows")]
    {
        use crate::{
            cmd::StringifyErr as _,
            utils::caption_button::{self, Region},
        };
        use tauri::Emitter as _;

        let (send, receive) = tokio::sync::oneshot::channel();
        let target = window.clone();
        window
            .run_on_main_thread(move || {
                let result = (|| -> CmdResult {
                    let hwnd = target.hwnd().stringify_err()?.0;
                    let region = region.map(|CaptionRegion { x, y, width, height }| Region { x, y, width, height });
                    let page = target.clone();
                    let report = move |pointer: caption_button::Pointer| {
                        let _ = page.emit("caption://maximize", pointer.as_str());
                    };
                    // SAFETY: hwnd belongs to target and this closure runs on its UI thread.
                    unsafe { caption_button::place(hwnd, region, report) }.stringify_err()
                })();
                let _ = send.send(result);
            })
            .stringify_err()?;
        receive.await.stringify_err()?
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (window, region);
        Ok(())
    }
}
