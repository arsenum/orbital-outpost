//! Videos that Apple hosts, for the App Store build only (Cargo feature `hosted`).
//!
//! Story packs and films are left out of that build, and `hosted.json` in the game folder lists
//! them. When the game asks for one of their videos, `hosted.js` asks this module for the file. If
//! it isn't on the iPad yet, the player sees the size and a Download button. Without the videos the
//! game shows the words, so "Later" is always possible.
//!
//! Apple's pack manager may only be used by an app that has the downloader extension. So the two
//! iPads that get their updates from the Mac are built without this feature.
use dioxus::prelude::*;
use serde::Deserialize;
use std::{collections::HashSet, path::PathBuf, sync::Mutex, time::Duration};
use tokio::time::sleep;

/// Runs in the game's page, before its own scripts.
pub const SCRIPT: &str = include_str!("../assets/hosted.js");

#[derive(Clone, PartialEq, Deserialize)]
struct Pack {
    id: String,
    title: String,
    bytes: f64,
}

#[derive(Clone, Debug, PartialEq)]
enum Stage {
    Loading(f64),
    #[cfg_attr(not(target_os = "ios"), allow(dead_code))]
    Paused,
    Done,
    #[cfg_attr(not(target_os = "ios"), allow(dead_code))]
    Failed(String),
    Cancelled,
}

/// Apple reports from its own threads, and the notice reads this a few times a second.
static STAGE: Mutex<Option<Stage>> = Mutex::new(None);

fn set_stage(stage: Stage) {
    *STAGE.lock().unwrap() = Some(stage);
}

/// A path such as `packs/dark-star/film-ds1.mp4`, and nothing that leaves the packs.
fn is_pack_video(path: &str) -> bool {
    path.starts_with("packs/") && path.ends_with(".mp4") && !path.split('/').any(|part| part == ".." || part.is_empty())
}

#[cfg(target_os = "ios")]
mod store {
    use super::{set_stage, Stage};
    use block2::RcBlock;
    use objc2::{
        define_class, msg_send, rc::Retained, runtime::ProtocolObject, AllocAnyThread,
    };
    use objc2_background_assets::{
        BAAssetPack, BAAssetPackManager, BAManagedAssetPackDownloadDelegate,
    };
    use objc2_foundation::{NSError, NSObject, NSObjectProtocol, NSProgress, NSString};
    use std::{
        path::PathBuf,
        sync::{
            atomic::{AtomicBool, Ordering},
            Once,
        },
    };

    static CANCEL: AtomicBool = AtomicBool::new(false);
    static LISTEN: Once = Once::new();

    define_class!(
        // SAFETY: NSObject has no rules for subclasses, and the class has no fields or Drop.
        #[unsafe(super(NSObject))]
        #[name = "OrbitalPackListener"]
        struct Listener;

        unsafe impl NSObjectProtocol for Listener {}

        unsafe impl BAManagedAssetPackDownloadDelegate for Listener {
            #[unsafe(method(downloadOfAssetPack:hasProgress:))]
            unsafe fn progress(&self, _pack: &BAAssetPack, progress: &NSProgress) {
                if CANCEL.load(Ordering::Relaxed) {
                    progress.cancel();
                } else {
                    set_stage(Stage::Loading(progress.fractionCompleted()));
                }
            }

            #[unsafe(method(downloadOfAssetPackPaused:))]
            unsafe fn paused(&self, _pack: &BAAssetPack) {
                set_stage(Stage::Paused);
            }
        }
    );

    // SAFETY: the class has no fields.
    unsafe impl Send for Listener {}
    unsafe impl Sync for Listener {}

    /// The downloaded file, if its pack is on this iPad.
    pub fn file(path: &str) -> Option<PathBuf> {
        // SAFETY: plain calls with valid arguments.
        let url = unsafe {
            BAAssetPackManager::sharedManager().URLForPath_error(&NSString::from_str(path))
        };
        let file = PathBuf::from(url.ok()?.path()?.to_string());
        file.is_file().then_some(file)
    }

    fn failed(error: *mut NSError) -> Stage {
        if CANCEL.load(Ordering::Relaxed) {
            return Stage::Cancelled;
        }
        // SAFETY: Apple passes nil or a valid error.
        let error = unsafe { error.as_ref() };
        Stage::Failed(error.map_or_else(String::new, |e| e.localizedDescription().to_string()))
    }

    pub fn download(id: &str) {
        CANCEL.store(false, Ordering::Relaxed);
        // SAFETY: the manager keeps the listener weakly, so it is leaked on purpose. The blocks own
        // what they use, and Apple calls each once.
        unsafe {
            let manager = BAAssetPackManager::sharedManager();
            LISTEN.call_once(|| {
                let listener: Retained<Listener> = msg_send![Listener::alloc(), init];
                manager.setDelegate(Some(ProtocolObject::from_ref(&*listener)));
                std::mem::forget(listener);
            });
            let found = RcBlock::new(|pack: *mut BAAssetPack, error: *mut NSError| {
                let Some(pack) = pack.as_ref() else {
                    return set_stage(failed(error));
                };
                let done = RcBlock::new(|error: *mut NSError| {
                    set_stage(if error.is_null() { Stage::Done } else { failed(error) });
                });
                BAAssetPackManager::sharedManager()
                    .ensureLocalAvailabilityOfAssetPack_completionHandler(pack, &done);
            });
            manager.getAssetPackWithIdentifier_completionHandler(&NSString::from_str(id), &found);
        }
    }

    pub fn cancel() {
        CANCEL.store(true, Ordering::Relaxed);
    }
}

/// A stand-in for tests on other systems: `ORBITAL_HOSTED` names the folder with the packs, and a
/// "download" takes three seconds.
#[cfg(not(target_os = "ios"))]
mod store {
    use super::{set_stage, Stage};
    use std::{
        path::PathBuf,
        sync::{
            atomic::{AtomicBool, Ordering},
            Mutex,
        },
        time::Duration,
    };

    static CANCEL: AtomicBool = AtomicBool::new(false);
    static HERE: Mutex<bool> = Mutex::new(false);

    pub fn file(path: &str) -> Option<PathBuf> {
        let file = PathBuf::from(std::env::var_os("ORBITAL_HOSTED")?).join(path);
        (*HERE.lock().unwrap() && file.is_file()).then_some(file)
    }

    pub fn download(_id: &str) {
        CANCEL.store(false, Ordering::Relaxed);
        std::thread::spawn(|| {
            for step in 0..30 {
                if CANCEL.load(Ordering::Relaxed) {
                    return set_stage(Stage::Cancelled);
                }
                set_stage(Stage::Loading(f64::from(step) / 30.0));
                std::thread::sleep(Duration::from_millis(100));
            }
            *HERE.lock().unwrap() = true;
            set_stage(Stage::Done);
        });
    }

    pub fn cancel() {
        CANCEL.store(true, Ordering::Relaxed);
    }
}

fn read(path: &str) -> Option<Vec<u8>> {
    let file: PathBuf = is_pack_video(path).then(|| store::file(path))??;
    std::fs::read(file).ok()
}

fn megabytes(bytes: f64) -> String {
    format!("{:.0} MB", (bytes / 1e6).max(1.0))
}

#[component]
pub fn HostedPacks() -> Element {
    #[cfg(feature = "desktop")]
    use dioxus::desktop::{use_asset_handler, wry::http::Response};
    #[cfg(all(feature = "mobile", not(feature = "desktop")))]
    use dioxus::mobile::{use_asset_handler, wry::http::Response};

    let mut offer = use_signal(|| None::<Pack>);
    let mut stage = use_signal(|| None::<Stage>);
    let mut asked = use_signal(HashSet::<String>::new);

    use_asset_handler("hosted", |request, responder| {
        let path = request.uri().path().trim_start_matches("/hosted/").to_string();
        std::thread::spawn(move || {
            let answer = match read(&path) {
                Some(video) => Response::builder().header("Content-Type", "video/mp4").body(video),
                None => Response::builder().status(404).body(Vec::new()),
            };
            if let Ok(answer) = answer {
                responder.respond(answer);
            }
        });
    });

    // The game missed a video. Ask once for each pack until the app is opened again.
    use_future(move || async move {
        let mut missing = document::eval(
            "window.__missing ||= []; for (;;) { while (window.__missing.length) dioxus.send(window.__missing.shift()); await new Promise(r => setTimeout(r, 300)); }",
        );
        while let Ok(pack) = missing.recv::<Pack>().await {
            if offer.peek().is_none() && asked.write().insert(pack.id.clone()) {
                stage.set(None);
                offer.set(Some(pack));
            }
        }
    });

    use_future(move || async move {
        loop {
            sleep(Duration::from_millis(250)).await;
            let news = STAGE.lock().unwrap().take();
            match news {
                Some(Stage::Done | Stage::Cancelled) => offer.set(None),
                Some(news) => stage.set(Some(news)),
                None => {}
            }
        }
    });

    let Some(pack) = offer() else {
        return rsx! {};
    };
    let size = megabytes(pack.bytes);
    let id = pack.id.clone();
    let start = move |_| {
        stage.set(Some(Stage::Loading(0.0)));
        store::download(&id);
    };
    rsx! {
        style { {crate::update::CSS} }
        div { id: "update-back",
            div { id: "update-box", role: "dialog", aria_modal: "true", aria_labelledby: "pack-title",
                h2 { id: "pack-title", "{pack.title}" }
                match stage() {
                    None => rsx! {
                        p { "The videos for this are not on your iPad yet. They take {size}. You can also play without them and read the words." }
                        div {
                            button { onclick: move |_| offer.set(None), "Later" }
                            button { class: "go", onclick: start, "Download {size}" }
                        }
                    },
                    Some(Stage::Failed(why)) => rsx! {
                        p { "The download did not work. {why}" }
                        div {
                            button { onclick: move |_| offer.set(None), "Later" }
                            button { class: "go", onclick: start, "Try again" }
                        }
                    },
                    Some(now) => rsx! {
                        if let Stage::Loading(part) = now {
                            p { "Downloading {size}" }
                            progress { max: "1", value: "{part}", aria_label: "Download" }
                        } else {
                            p { "The download is paused. It goes on when the iPad is online again." }
                        }
                        div {
                            button { onclick: move |_| { store::cancel(); offer.set(None); }, "Cancel" }
                        }
                    },
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::is_pack_video;

    #[test]
    fn only_videos_inside_the_packs() {
        assert!(is_pack_video("packs/dark-star/film-ds1.mp4"));
        assert!(!is_pack_video("packs/../../secret.mp4"));
        assert!(!is_pack_video("packs//x.mp4"));
        assert!(!is_pack_video("packs/dark-star/pack.json"));
        assert!(!is_pack_video("index.html"));
    }
}
