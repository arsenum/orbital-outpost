//! Tells the player that a newer version is waiting.
//!
//! The Mac that installs the app can't replace it while the game is open. So it puts the waiting
//! version's name into `Documents/update.txt`, and the app shows a small button. When the player
//! agrees, the app leaves `Documents/update-now` for the Mac and closes. The Mac then installs the
//! new version and opens it again. Without that file, as in a store build, nothing here shows.
use dioxus::prelude::*;
use std::{fs, path::PathBuf, time::Duration};
use tokio::time::sleep;

pub const CSS: &str = include_str!("../assets/update.css");

fn documents() -> Option<PathBuf> {
    Some(PathBuf::from(std::env::var_os("HOME")?).join("Documents"))
}

/// The version text that the game shows, such as "Version from Dec 25, 6:04 PM".
fn installed() -> &'static str {
    include_str!("../assets/game/index.html")
        .split_once("id=\"ver\">")
        .and_then(|(_, rest)| rest.split_once('<'))
        .map_or("", |(version, _)| version)
}

/// The waiting version, if it differs from this one.
fn waiting() -> Option<String> {
    let text = fs::read_to_string(documents()?.join("update.txt")).ok()?;
    let version = text.lines().next()?.trim();
    (!version.is_empty() && version != installed()).then(|| version.to_string())
}

fn close_app() {
    std::process::exit(0)
}

#[component]
pub fn UpdateNotice() -> Element {
    let mut version = use_signal(|| None::<String>);
    let mut open = use_signal(|| false);
    let mut closing = use_signal(|| false);

    use_future(move || async move {
        if let Some(folder) = documents() {
            let _ = fs::remove_file(folder.join("update-now")); // from the update that just finished
        }
        loop {
            let found = waiting();
            if *version.peek() != found {
                version.set(found);
            }
            sleep(Duration::from_secs(5)).await;
        }
    });

    // Facts about the last minute, so that a problem can be looked into without interrupting the game.
    // Only on a device that gets its updates from the Mac.
    use_future(|| async {
        let mut last = String::new();
        loop {
            sleep(Duration::from_secs(2)).await;
            let Some(folder) = documents().filter(|f| f.join("update.txt").exists()) else {
                continue;
            };
            let health = document::eval("return window.__health || ''").join::<String>().await;
            // Empty right after the start: keep the note from the run before.
            if let Some(text) = health.ok().filter(|text| !text.is_empty() && *text != last) {
                let note = folder.join("health.txt");
                if last.is_empty() {
                    let _ = fs::rename(&note, folder.join("health-before.txt")); // the whole run before this one
                }
                let _ = fs::write(note, &text);
                last = text;
            }
        }
    });

    let update = move |_| async move {
        closing.set(true);
        if let Some(folder) = documents() {
            let _ = fs::write(folder.join("update-now"), "");
        }
        // Long enough to read the message, and for the web view to finish saving the game.
        sleep(Duration::from_millis(2500)).await;
        close_app();
    };

    let Some(name) = version() else {
        return rsx! {};
    };
    rsx! {
        style { {CSS} }
        if !open() {
            button { id: "update", onclick: move |_| open.set(true), "Update ready" }
        } else {
            div { id: "update-back",
                div { id: "update-box", role: "dialog", aria_modal: "true", aria_labelledby: "update-title",
                    if closing() {
                        h2 { id: "update-title", "Updating" }
                        p { "The game closes now and opens again by itself in about a minute. If it doesn't, open it from the Home Screen." }
                    } else {
                        h2 { id: "update-title", "A new version is ready" }
                        p { "{name}" }
                        p { "The game closes, updates and opens again in about a minute. If a wave is running, you start that wave again." }
                        div {
                            button { onclick: move |_| open.set(false), "Later" }
                            button { class: "go", onclick: update, "Update now" }
                        }
                    }
                }
            }
        }
    }
}
