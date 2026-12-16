//! Lets Windows recognise the maximise button that the page draws.
//!
//! Windows 11 offers its snap layouts only where a window answers
//! `HTMAXBUTTON`. The webview covers our client area and answers for itself, so
//! an invisible child window sits on top of the drawn button, gives that answer
//! and reports the mouse back. Windows Terminal handles its tabs the same way.
use std::{
    io, ptr,
    sync::{
        OnceLock,
        atomic::{AtomicBool, Ordering},
    },
};
use windows_sys::Win32::{
    Foundation::{HWND, LPARAM, LRESULT, WPARAM},
    System::LibraryLoader::GetModuleHandleW,
    UI::{
        Input::KeyboardAndMouse::{TME_LEAVE, TME_NONCLIENT, TRACKMOUSEEVENT, TrackMouseEvent},
        WindowsAndMessaging::{
            CREATESTRUCTW, CreateWindowExW, DefWindowProcW, FindWindowExW, GWLP_USERDATA, GetWindowLongPtrW,
            HTMAXBUTTON, HWND_TOP, LWA_ALPHA, RegisterClassW, SW_HIDE, SWP_NOACTIVATE, SWP_SHOWWINDOW,
            SetLayeredWindowAttributes, SetWindowLongPtrW, SetWindowPos, ShowWindow, WM_NCCREATE, WM_NCDESTROY,
            WM_NCHITTEST, WM_NCLBUTTONDBLCLK, WM_NCLBUTTONDOWN, WM_NCLBUTTONUP, WM_NCMOUSELEAVE, WM_NCMOUSEMOVE,
            WM_NCRBUTTONDOWN, WM_NCRBUTTONUP, WNDCLASSW, WS_CHILD, WS_EX_LAYERED, WS_EX_NOREDIRECTIONBITMAP,
        },
    },
};

const CLASS_NAME: &str = "CLASH_CAPTION_MAXIMIZE";

/// Set once creation failed, so resizing does not keep trying. The drawn
/// button still works then, only without the snap layouts.
static UNAVAILABLE: AtomicBool = AtomicBool::new(false);

/// What the pointer does on the button, in the words the page listens for.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Pointer {
    Enter,
    Leave,
    Down,
    Up,
}

impl Pointer {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Enter => "enter",
            Self::Leave => "leave",
            Self::Down => "down",
            Self::Up => "up",
        }
    }
}

/// Physical pixels, from the top left of the client area.
#[derive(Clone, Copy, Debug)]
pub struct Region {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

struct Button {
    inside: bool,
    report: Box<dyn Fn(Pointer)>,
}

/// Places the button, creating it on first use. `None` hides it, for when the
/// system draws its own title bar.
///
/// # Safety
/// `parent` must be a live window owned by the calling UI thread.
pub unsafe fn place(parent: HWND, region: Option<Region>, report: impl Fn(Pointer) + 'static) -> io::Result<()> {
    let class = class_name();
    // SAFETY: parent is live, the class name is null terminated and static.
    let existing = unsafe { FindWindowExW(parent, ptr::null_mut(), class.as_ptr(), ptr::null()) };
    let Some(region) = region.filter(|region| region.width > 0 && region.height > 0) else {
        if !existing.is_null() {
            // SAFETY: existing is our own child window on this thread.
            unsafe { ShowWindow(existing, SW_HIDE) };
        }
        return Ok(());
    };
    let button = if existing.is_null() {
        if UNAVAILABLE.load(Ordering::Relaxed) {
            return Ok(());
        }
        // SAFETY: forwarded from this function's contract.
        unsafe { create(parent, class, Box::new(report)) }?
    } else {
        existing
    };
    // SAFETY: button is our own child window on this thread. It goes on top
    // because the webview is a sibling that fills the client area.
    let placed = unsafe {
        SetWindowPos(
            button,
            HWND_TOP,
            region.x,
            region.y,
            region.width,
            region.height,
            SWP_NOACTIVATE | SWP_SHOWWINDOW,
        )
    };
    if placed == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

fn class_name() -> &'static [u16] {
    static NAME: OnceLock<Vec<u16>> = OnceLock::new();
    NAME.get_or_init(|| CLASS_NAME.encode_utf16().chain(std::iter::once(0)).collect())
}

unsafe fn create(parent: HWND, class: &'static [u16], report: Box<dyn Fn(Pointer)>) -> io::Result<HWND> {
    // SAFETY: a null name asks for the module of the current process.
    let instance = unsafe { GetModuleHandleW(ptr::null()) };
    let definition = WNDCLASSW {
        style: 0,
        lpfnWndProc: Some(window_proc),
        cbClsExtra: 0,
        cbWndExtra: 0,
        hInstance: instance,
        hIcon: ptr::null_mut(),
        hCursor: ptr::null_mut(),
        hbrBackground: ptr::null_mut(),
        lpszMenuName: ptr::null(),
        lpszClassName: class.as_ptr(),
    };
    // SAFETY: the definition only refers to static data. Registering the class
    // again after a window was rebuilt fails harmlessly: the first one stays.
    unsafe { RegisterClassW(&raw const definition) };

    let state = Box::into_raw(Box::new(Button { inside: false, report }));
    // SAFETY: the class is registered and `state` is released in WM_NCDESTROY.
    // Without a redirection surface the window has nothing to draw, so the
    // page's own button stays visible underneath.
    let button = unsafe {
        CreateWindowExW(
            WS_EX_LAYERED | WS_EX_NOREDIRECTIONBITMAP,
            class.as_ptr(),
            ptr::null(),
            WS_CHILD,
            0,
            0,
            0,
            0,
            parent,
            ptr::null_mut(),
            instance,
            state.cast(),
        )
    };
    if button.is_null() {
        let error = io::Error::last_os_error();
        // The state is left alone: a window that failed late may have freed it.
        UNAVAILABLE.store(true, Ordering::Relaxed);
        return Err(error);
    }
    // SAFETY: button is the layered window created above. Full alpha makes it
    // take the mouse.
    unsafe { SetLayeredWindowAttributes(button, 0, 255, LWA_ALPHA) };
    Ok(button)
}

unsafe extern "system" fn window_proc(hwnd: HWND, message: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if message == WM_NCCREATE {
        // SAFETY: for this message lparam points at the creation parameters.
        let state = unsafe { (*(lparam as *const CREATESTRUCTW)).lpCreateParams };
        // SAFETY: hwnd is the window being created.
        unsafe { SetWindowLongPtrW(hwnd, GWLP_USERDATA, state as isize) };
        return 1;
    }
    // SAFETY: hwnd is live while it receives messages.
    let state = unsafe { GetWindowLongPtrW(hwnd, GWLP_USERDATA) } as *mut Button;
    if state.is_null() {
        // SAFETY: plain forwarding of the received message.
        return unsafe { DefWindowProcW(hwnd, message, wparam, lparam) };
    }
    if message == WM_NCDESTROY {
        // SAFETY: the pointer came from Box::into_raw and is cleared first, so
        // it is released exactly once.
        unsafe {
            SetWindowLongPtrW(hwnd, GWLP_USERDATA, 0);
            drop(Box::from_raw(state));
            return DefWindowProcW(hwnd, message, wparam, lparam);
        }
    }
    match message {
        WM_NCHITTEST => HTMAXBUTTON as LRESULT,
        WM_NCMOUSEMOVE => {
            // SAFETY: only this thread reads or writes the state, and the
            // borrow ends before anything else can run.
            let entered = unsafe { !std::mem::replace(&mut (*state).inside, true) };
            if entered {
                let mut track = TRACKMOUSEEVENT {
                    cbSize: size_of::<TRACKMOUSEEVENT>() as u32,
                    dwFlags: TME_LEAVE | TME_NONCLIENT,
                    hwndTrack: hwnd,
                    dwHoverTime: 0,
                };
                // SAFETY: track is a valid request for this window.
                unsafe { TrackMouseEvent(&raw mut track) };
                // SAFETY: the state lives until WM_NCDESTROY.
                unsafe { ((*state).report)(Pointer::Enter) };
            }
            0
        }
        WM_NCMOUSELEAVE => {
            // SAFETY: as above.
            unsafe {
                (*state).inside = false;
                ((*state).report)(Pointer::Leave);
            }
            0
        }
        // Answered here because the default handling would draw an old system
        // button and start its own press loop.
        WM_NCLBUTTONDOWN | WM_NCLBUTTONDBLCLK => {
            // SAFETY: as above.
            unsafe { ((*state).report)(Pointer::Down) };
            0
        }
        WM_NCLBUTTONUP => {
            // SAFETY: as above.
            unsafe { ((*state).report)(Pointer::Up) };
            0
        }
        WM_NCRBUTTONDOWN | WM_NCRBUTTONUP => 0,
        // SAFETY: plain forwarding of the received message.
        _ => unsafe { DefWindowProcW(hwnd, message, wparam, lparam) },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{cell::RefCell, rc::Rc};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        DestroyWindow, GetWindowRect, IsWindowVisible, SendMessageW, WS_OVERLAPPEDWINDOW,
    };

    #[test]
    fn answers_as_the_maximize_button_and_reports_the_pointer() {
        // A hidden test window; no real app window is touched.
        unsafe {
            let class: Vec<u16> = "STATIC\0".encode_utf16().collect();
            let parent = CreateWindowExW(
                0,
                class.as_ptr(),
                ptr::null(),
                WS_OVERLAPPEDWINDOW,
                0,
                0,
                800,
                600,
                ptr::null_mut(),
                ptr::null_mut(),
                ptr::null_mut(),
                ptr::null(),
            );
            assert!(!parent.is_null());
            let seen = Rc::new(RefCell::new(Vec::new()));
            let log = Rc::clone(&seen);
            let region = Region {
                x: 600,
                y: 0,
                width: 46,
                height: 40,
            };
            assert!(place(parent, Some(region), move |pointer| log.borrow_mut().push(pointer)).is_ok());
            let button = FindWindowExW(parent, ptr::null_mut(), class_name().as_ptr(), ptr::null());
            assert!(!button.is_null());
            let mut rect = std::mem::zeroed();
            GetWindowRect(button, &raw mut rect);
            assert_eq!((rect.right - rect.left, rect.bottom - rect.top), (46, 40));

            assert_eq!(SendMessageW(button, WM_NCHITTEST, 0, 0), HTMAXBUTTON as LRESULT);
            for message in [
                WM_NCMOUSEMOVE,
                WM_NCMOUSEMOVE,
                WM_NCLBUTTONDOWN,
                WM_NCLBUTTONUP,
                WM_NCMOUSELEAVE,
            ] {
                SendMessageW(button, message, 0, 0);
            }
            assert_eq!(
                *seen.borrow(),
                [Pointer::Enter, Pointer::Down, Pointer::Up, Pointer::Leave]
            );

            // A second call moves the same window; None hides it.
            assert!(place(parent, Some(Region { x: 500, ..region }), |_| ()).is_ok());
            assert_eq!(
                FindWindowExW(parent, button, class_name().as_ptr(), ptr::null()),
                ptr::null_mut()
            );
            assert!(place(parent, None, |_| ()).is_ok());
            assert_eq!(IsWindowVisible(button), 0);
            DestroyWindow(parent);
            assert_eq!(Rc::strong_count(&seen), 1);
        }
    }
}
