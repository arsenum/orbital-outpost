//! Orbital Outpost in a Dioxus shell. The game's own page runs, unchanged, in a full-screen
//! frame, and Dioxus provides the app around it.
//!
//! The frame gets the page as text (`srcdoc`) because Dioxus lets its web view load only one
//! page. A frame also lets the game reload itself, which it does to switch graphics modes.
use dioxus::prelude::*;

#[cfg(feature = "hosted")]
mod hosted;
mod passkey;
mod profiles;
mod settings;
mod update;

// Fixed folder names, so that the game's relative links work.
static GAME: Asset = asset!(
    "/assets/game",
    AssetOptions::folder().with_hash_suffix(false)
);
static FONTS: Asset = asset!(
    "/assets/fonts",
    AssetOptions::folder().with_hash_suffix(false)
);

/// Dioxus's own index page, plus `viewport-fit=cover` so that the game also fills the strips
/// that iPadOS keeps for the status bar and the home indicator.
const INDEX: &str = r#"<!DOCTYPE html>
<html lang="en">
<head>
<title>Orbital Outpost</title>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
</head>
<body><div id="main"></div></body>
</html>"#;

const SHELL_CSS: &str = "html,body,#main{margin:0;height:100%;background:#03050c;overflow:hidden}\
iframe{position:fixed;inset:0;width:100%;height:100%;border:0}";

/// Launched with `ORBITAL_DIAG=1`, the app prints the game's messages, errors and speed.
fn diagnosing() -> bool {
    std::env::var_os("ORBITAL_DIAG").is_some()
}

/// The game's page for this player, with its links pointed at the app's own files.
fn game_page(player: &profiles::Player) -> String {
    let diag = if diagnosing() {
        include_str!("../assets/diag.js")
    } else {
        ""
    };
    #[cfg(feature = "hosted")]
    let hosted = hosted::SCRIPT;
    #[cfg(not(feature = "hosted"))]
    let hosted = "";
    let head = format!(
        "<head>\n<script>{diag}</script>\n<base href=\"{GAME}/\">\n<link rel=\"stylesheet\" href=\"{FONTS}/fonts.css\">\n<script>{hosted}</script>\n<script>{}\n{}\n{}</script>",
        player.script(),
        include_str!("../assets/slots.js"),
        include_str!("../assets/shell.js")
    );
    include_str!("../assets/game/index.html")
        .lines()
        .filter(|line| !line.contains("fonts.googleapis.com"))
        .collect::<Vec<_>>()
        .join("\n")
        .replacen("<head>", &head, 1)
}

fn main() {
    #[cfg(feature = "desktop")]
    use dioxus::desktop::Config;
    #[cfg(all(feature = "mobile", not(feature = "desktop")))]
    use dioxus::mobile::Config;

    dioxus::LaunchBuilder::new()
        .with_cfg(
            Config::new()
                .with_custom_index(INDEX.to_string())
                .with_background_color((3, 5, 12, 255)),
        )
        .launch(App);
}

#[component]
fn App() -> Element {
    let player = use_signal(profiles::at_start);
    let pages = use_memo(move || player().map(|p| (p.slot.clone(), game_page(&p))));
    use_future(|| async {
        if !diagnosing() {
            return;
        }
        let mut messages = document::eval(
            "for (;;) { while (window.__diag?.length) dioxus.send(window.__diag.shift()); await new Promise(r => setTimeout(r, 200)); }",
        );
        while let Ok(line) = messages.recv::<String>().await {
            println!("GAME {line}");
        }
    });
    #[cfg(feature = "hosted")]
    let packs = rsx! { hosted::HostedPacks {} };
    #[cfg(not(feature = "hosted"))]
    let packs = rsx! {};
    rsx! {
        style { {SHELL_CSS} }
        link { rel: "stylesheet", href: "{FONTS}/fonts.css" }
        // A list of none or one: with another player's key the frame is made anew, and that game starts.
        for (slot, page) in pages() {
            iframe {
                key: "{slot}",
                title: "Orbital Outpost",
                allow: "autoplay; fullscreen; microphone; clipboard-write",
                srcdoc: page,
            }
        }
        settings::SettingsLink {}
        {packs}
        profiles::Profiles { player }
        update::UpdateNotice {}
    }
}
