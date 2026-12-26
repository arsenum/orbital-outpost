//! Opens the game's own page in the iPad's Settings app, where the player can switch the microphone
//! and speech recognition back on. Apple shows its question only once, so the game can't ask again.
use dioxus::prelude::*;

#[cfg(target_os = "ios")]
fn open_settings() {
    use objc2::{class, msg_send, rc::Retained, runtime::AnyObject, MainThreadMarker};
    use objc2_foundation::{NSDictionary, NSString, NSURL};

    if MainThreadMarker::new().is_none() {
        return;
    }
    // The value of UIApplicationOpenSettingsURLString.
    let Some(url) = NSURL::URLWithString(&NSString::from_str("app-settings:")) else {
        return;
    };
    let options = NSDictionary::<AnyObject, AnyObject>::new();
    // SAFETY: we are on the main thread, and the types match UIKit's declarations.
    unsafe {
        let app: Option<Retained<AnyObject>> = msg_send![class!(UIApplication), sharedApplication];
        if let Some(app) = app {
            let done: Option<&block2::Block<dyn Fn(objc2::runtime::Bool)>> = None;
            let _: () = msg_send![&*app, openURL: &*url, options: &*options, completionHandler: done];
        }
    }
}

#[cfg(not(target_os = "ios"))]
fn open_settings() {
    println!("GAME open settings");
}

/// Never shown: `shell.js` clicks it when the game asks for the Settings page.
#[component]
pub fn SettingsLink() -> Element {
    rsx! {
        button { id: "open-settings", hidden: true, onclick: move |_| open_settings() }
    }
}
