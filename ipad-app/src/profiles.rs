//! Who is playing: the iPad's owner signs in with Touch ID, Face ID or the passcode each time the app
//! opens, and makes any number of profiles. Each profile has a name, a color, an emblem and its own progress.
//!
//! Everything stays on this iPad. The list is a small file here; a profile's progress is in the web
//! view's storage, where `shell.js` keeps it apart by the profile's `slot`. The empty slot is the
//! progress from before there were profiles, and the first profile made here takes it over.
use crate::owner::{self, Entry, Problem};
use dioxus::prelude::*;
use serde::{Deserialize, Serialize};
use std::{fs, io, path::PathBuf, time::Duration};

const CSS: &str = include_str!("../assets/profiles.css");
const COLORS: [(&str, &str); 6] = [
    ("Blue", "#3d8fe8"),
    ("Orange", "#ff8a3a"),
    ("Green", "#3fbf7f"),
    ("Pink", "#e8609a"),
    ("Violet", "#9a78f0"),
    ("Gold", "#e8bb3d"),
];
const EMBLEMS: [(&str, &str); 8] = [
    ("Rocket", "🚀"),
    ("Ringed planet", "🪐"),
    ("Satellite", "🛰️"),
    ("Star", "⭐"),
    ("Comet", "☄️"),
    ("Moon", "🌙"),
    ("Alien", "👽"),
    ("Robot", "🤖"),
];
const LONGEST_NAME: usize = 16; // the game's own limit

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
struct Profile {
    slot: String,
    name: String,
    color: usize,
    emblem: usize,
}

/// The profiles on this iPad. They belong to whoever can unlock it, so they stay when the keychain
/// starts afresh, as on a new iPad set up from a backup.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
struct Book {
    profiles: Vec<Profile>,
    /// How many slots were given out. A number is never used twice.
    slots: u32,
}

impl Book {
    /// Changes the profile with this slot, or makes a new one. Returns it.
    fn keep(&mut self, slot: Option<String>, name: String, color: usize, emblem: usize) -> Profile {
        let slot = slot.unwrap_or_else(|| {
            self.slots += 1;
            if self.slots == 1 { String::new() } else { format!("p{}", self.slots) }
        });
        let profile = Profile { slot, name, color, emblem };
        match self.profiles.iter_mut().find(|p| p.slot == profile.slot) {
            Some(old) => *old = profile.clone(),
            None => self.profiles.push(profile.clone()),
        }
        profile
    }

    fn drop_profile(&mut self, slot: &str) {
        self.profiles.retain(|p| p.slot != slot);
    }

    /// Forgets every profile. Returns the slots whose progress goes with them.
    fn drop_all(&mut self) -> Vec<String> {
        std::mem::take(&mut self.profiles).into_iter().map(|p| p.slot).collect()
    }

    /// Playing without signing in goes on with the earlier progress until a profile takes it over.
    fn guest(&self) -> Player {
        let slot = if self.slots == 0 { "" } else { "guest" };
        Player { slot: slot.to_string(), name: None }
    }
}

fn file() -> Option<PathBuf> {
    Some(PathBuf::from(std::env::var_os("HOME")?).join("Library/Application Support/orbital-outpost/profiles.json"))
}

fn load() -> Book {
    let Some(file) = file() else { return Book::default() };
    match fs::read(&file) {
        Ok(text) => serde_json::from_slice(&text).unwrap_or_else(|why| {
            // Keep the unreadable list, and don't hand the earlier progress to a new profile.
            println!("GAME profiles unreadable: {why}");
            let _ = fs::rename(&file, file.with_extension("unreadable"));
            Book { slots: 1000, ..Book::default() }
        }),
        Err(_) => Book::default(),
    }
}

fn save(book: &Book) {
    let write = || -> io::Result<()> {
        let file = file().ok_or(io::ErrorKind::NotFound)?;
        fs::create_dir_all(file.parent().ok_or(io::ErrorKind::NotFound)?)?;
        let next = file.with_extension("new");
        fs::write(&next, serde_json::to_vec_pretty(book)?)?;
        fs::rename(next, file)
    };
    if let Err(why) = write() {
        println!("GAME profiles not saved: {why}");
    }
}

/// Whose progress the game loads.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Player {
    pub slot: String,
    /// What the crew calls the player. None leaves the game's own list of names alone.
    pub name: Option<String>,
}

impl From<&Profile> for Player {
    fn from(p: &Profile) -> Self {
        Self { slot: p.slot.clone(), name: Some(p.name.clone()) }
    }
}

impl Player {
    /// The script that tells `shell.js`. `<` is escaped so that a name can't end the script.
    pub fn script(&self) -> String {
        let json = serde_json::to_string(self).unwrap_or_else(|_| "null".into());
        format!("window.__player = {};", json.replace('<', "\\u003c"))
    }
}

/// Who plays when the app opens: nobody yet if there is a sign-in, so that the screen shows first.
pub fn at_start() -> Option<Player> {
    (!owner::available()).then(|| Player { slot: String::new(), name: None })
}

#[derive(Clone, PartialEq)]
enum Screen {
    Closed,
    /// The sign-in, or the list of profiles once signed in.
    Home,
    Edit(Option<Profile>),
    Account,
}

/// Deletes a slot's progress. The game must be closed first, or it would save again.
async fn erase(slots: Vec<String>) {
    tokio::time::sleep(Duration::from_millis(300)).await;
    let list = serde_json::to_string(&slots).unwrap_or_else(|_| "[]".into());
    let script = format!("{}\neraseSlots({list}); return true;", include_str!("../assets/slots.js"));
    let _ = document::eval(&script).join::<bool>().await;
}

#[component]
pub fn Profiles(player: Signal<Option<Player>>) -> Element {
    let mut book = use_signal(load);
    let mut screen = use_signal(|| if player.peek().is_some() { Screen::Closed } else { Screen::Home });
    let mut signed_in = use_signal(|| false); // each start of the app asks again
    let mut note = use_signal(String::new);
    let mut busy = use_signal(|| false);

    if !owner::available() {
        return rsx! {};
    }

    let mut play = move |next: Player| {
        if player.peek().as_ref() != Some(&next) {
            player.set(Some(next));
        }
        screen.set(Screen::Closed);
    };
    let sign_in = move |_| async move {
        if busy() {
            return;
        }
        busy.set(true);
        note.set(String::new());
        match owner::sign_in().await {
            Ok(entry) => {
                if entry == Entry::NoPasscode {
                    note.set("This iPad has no passcode, so anyone can open these profiles. To lock them with Touch ID or Face ID, set a passcode in Settings.".into());
                }
                signed_in.set(true);
                // Someone who played without signing in chooses a profile first.
                player.set(None);
                let new = book.peek().profiles.is_empty();
                screen.set(if new { Screen::Edit(None) } else { Screen::Home });
            }
            Err(Problem::Cancelled) => note.set("You aren't signed in yet.".into()),
            Err(Problem::Failed(why)) => {
                println!("GAME sign-in failed: {why}");
                note.set(format!("The sign-in didn't work ({why}). Please try again."));
            }
        }
        busy.set(false);
    };

    let profiles = book.read().profiles.clone();
    let playing = player.read().clone();
    let body = match (screen(), signed_in()) {
        // Never shown: `shell.js` clicks it from the game's menu.
        (Screen::Closed, _) => {
            return rsx! {
                button { id: "open-profiles", hidden: true, onclick: move |_| { note.set(String::new()); screen.set(Screen::Home) } }
            }
        }
        (_, false) => rsx! {
            h1 { id: "who-title", "Orbital Outpost" }
            p { "Sign in with Touch ID, Face ID or the iPad's passcode to choose your profile. Each profile keeps its own progress on this iPad." }
            div { class: "ways",
                button { class: "go", disabled: busy(), onclick: sign_in, "Sign in" }
                button { class: "quiet", disabled: busy(), onclick: move |_| { let guest = book.peek().guest(); play(guest) }, "Play without signing in" }
            }
        },
        (Screen::Home, true) => rsx! {
            h1 { id: "who-title", "Who's playing?" }
            ul { class: "crew",
                for p in profiles {
                    li { key: "{p.slot}",
                        button {
                            class: "card",
                            style: "--c:{COLORS[p.color % COLORS.len()].1}",
                            aria_current: playing.as_ref().is_some_and(|now| now.slot == p.slot && now.name.is_some()).then_some("true"),
                            onclick: { let next = Player::from(&p); move |_| play(next.clone()) },
                            span { class: "emblem", aria_hidden: "true", {EMBLEMS[p.emblem % EMBLEMS.len()].1} }
                            "{p.name}"
                        }
                        button { class: "quiet", aria_label: "Edit {p.name}", onclick: { let p = p.clone(); move |_| screen.set(Screen::Edit(Some(p.clone()))) }, "Edit" }
                    }
                }
                li {
                    button { class: "card new", onclick: move |_| screen.set(Screen::Edit(None)),
                        span { class: "emblem", aria_hidden: "true", "+" }
                        "New profile"
                    }
                }
            }
            div { class: "row",
                button { class: "quiet", onclick: move |_| screen.set(Screen::Account), "Sign out" }
                if playing.is_some() {
                    button { onclick: move |_| screen.set(Screen::Closed), "Back to the game" }
                }
            }
        },
        (Screen::Edit(old), true) => rsx! {
            Editor {
                key: "{old.as_ref().map_or(\"new\", |p| &p.slot)}",
                old: old.clone(),
                first: book.read().slots == 0,
                taken: profiles.iter().filter(|p| old.as_ref().is_none_or(|o| o.slot != p.slot)).map(|p| p.name.to_lowercase()).collect::<Vec<_>>(),
                on_keep: move |(slot, name, color, emblem)| {
                    let kept = book.write().keep(slot, name, color, emblem);
                    save(&book.peek());
                    play(Player::from(&kept));
                },
                on_delete: move |slot: String| async move {
                    if player.peek().as_ref().is_some_and(|p| p.slot == slot) { player.set(None); }
                    book.write().drop_profile(&slot);
                    save(&book.peek());
                    screen.set(Screen::Home);
                    erase(vec![slot]).await;
                },
                on_cancel: move |_| screen.set(Screen::Home),
            }
        },
        (Screen::Account, true) => rsx! {
            AccountPage {
                on_sign_out: move |_| {
                    player.set(None);
                    signed_in.set(false);
                    screen.set(Screen::Home);
                },
                on_delete: move |_| async move {
                    player.set(None);
                    let slots = book.write().drop_all();
                    save(&book.peek());
                    screen.set(Screen::Home);
                    erase(slots).await;
                },
                on_back: move |_| screen.set(Screen::Home),
            }
        },
    };
    rsx! {
        style { {CSS} }
        div { id: "who-back",
            div { id: "who-box", role: "dialog", aria_modal: "true", aria_labelledby: "who-title",
                {body}
                if !note().is_empty() { p { class: "note", role: "alert", "{note}" } }
            }
        }
    }
}

/// The name that the game used before there were profiles, if any.
async fn known_name() -> Option<String> {
    let script = "try { return JSON.parse(localStorage.getItem('orbit-player')) || '' } catch { return '' }";
    document::eval(script).join::<String>().await.ok().filter(|name| !name.is_empty())
}

/// The name as it is kept, or None if it has no letters.
fn tidy(name: &str) -> Option<String> {
    let name = name.split_whitespace().collect::<Vec<_>>().join(" ");
    name.chars().any(char::is_alphabetic).then_some(name)
}

type Kept = (Option<String>, String, usize, usize);

#[component]
fn Editor(
    old: Option<Profile>,
    first: bool,
    taken: Vec<String>,
    on_keep: EventHandler<Kept>,
    on_delete: EventHandler<String>,
    on_cancel: EventHandler<()>,
) -> Element {
    let start = old.clone();
    let mut name = use_signal(|| match &start {
        Some(p) => p.name.clone(),
        None => String::new(),
    });
    let mut color = use_signal(|| start.as_ref().map_or(taken.len() % COLORS.len(), |p| p.color));
    let mut emblem = use_signal(|| start.as_ref().map_or(taken.len() % EMBLEMS.len(), |p| p.emblem));
    let mut problem = use_signal(|| "");
    let mut sure = use_signal(|| false);
    // The first profile goes on with the earlier progress, so it starts with the name that was used there.
    use_future(move || async move {
        if !first {
            return;
        }
        let known = known_name().await;
        if let Some(known) = known.filter(|_| name.peek().is_empty()) {
            name.set(known);
        }
    });

    let slot = old.as_ref().map(|p| p.slot.clone());
    let keep = {
        let slot = slot.clone();
        move |event: FormEvent| {
            event.prevent_default();
            let Some(text) = tidy(&name()) else {
                return problem.set("Please use letters in the name.");
            };
            if taken.contains(&text.to_lowercase()) {
                problem.set("There is already a profile with this name.");
            } else {
                on_keep.call((slot.clone(), text, color(), emblem()));
            }
        }
    };
    if let (true, Some(p)) = (sure(), old.clone()) {
        return rsx! {
            h1 { id: "who-title", "Delete {p.name}?" }
            p { "The profile and all of its progress are deleted from this iPad. This can't be undone." }
            div { class: "row",
                button { onclick: move |_| sure.set(false), "Keep it" }
                button { class: "danger", onclick: move |_| on_delete.call(p.slot.clone()), "Delete {p.name}" }
            }
        };
    }
    rsx! {
        h1 { id: "who-title", if old.is_some() { "Edit profile" } else { "New profile" } }
        if first { p { "This profile goes on with the progress already on this iPad." } }
        form { onsubmit: keep,
            label { r#for: "who-name", "Name" }
            input {
                id: "who-name", value: "{name}", maxlength: "{LONGEST_NAME}", autocomplete: "off", placeholder: "First name or nickname",
                oninput: move |e| { name.set(e.value()); problem.set(""); },
            }
            if !problem().is_empty() { p { class: "note", role: "alert", "{problem}" } }
            fieldset {
                legend { "Color" }
                for (i, (label, value)) in COLORS.into_iter().enumerate() {
                    button { r#type: "button", class: "pick", style: "background:{value}", aria_label: label, aria_pressed: color() == i, onclick: move |_| color.set(i) }
                }
            }
            fieldset {
                legend { "Emblem" }
                for (i, (label, sign)) in EMBLEMS.into_iter().enumerate() {
                    button { r#type: "button", class: "pick", aria_label: label, aria_pressed: emblem() == i, onclick: move |_| emblem.set(i), {sign} }
                }
            }
            div { class: "row",
                if old.is_some() { button { r#type: "button", class: "quiet", onclick: move |_| sure.set(true), "Delete profile" } }
                button { r#type: "button", onclick: move |_| on_cancel.call(()), "Cancel" }
                button { class: "go", r#type: "submit", if old.is_some() { "Save" } else { "Create and play" } }
            }
        }
    }
}

#[component]
fn AccountPage(on_sign_out: EventHandler<()>, on_delete: EventHandler<()>, on_back: EventHandler<()>) -> Element {
    let mut sure = use_signal(|| false);
    if sure() {
        return rsx! {
            h1 { id: "who-title", "Delete all your profiles?" }
            p { "All of your profiles and their progress are deleted from this iPad. This can't be undone." }
            div { class: "row",
                button { onclick: move |_| sure.set(false), "Keep it" }
                button { class: "danger", onclick: move |_| on_delete.call(()), "Delete all profiles" }
            }
        };
    }
    rsx! {
        h1 { id: "who-title", "Sign out?" }
        p { "Your profiles and their progress stay on this iPad until you sign in again." }
        div { class: "row",
            button { class: "quiet", onclick: move |_| sure.set(true), "Delete my profiles" }
            button { onclick: move |_| on_back.call(()), "Back" }
            button { class: "go", onclick: move |_| on_sign_out.call(()), "Sign out" }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn first_profile_takes_over_the_earlier_progress_and_no_other_does() {
        let mut book = Book::default();
        assert_eq!(book.guest().slot, "");
        assert_eq!(book.keep(None, "Ann".into(), 0, 0).slot, "");
        assert_eq!(book.guest().slot, "guest");
        assert_eq!(book.keep(None, "Bo".into(), 0, 0).slot, "p2");
        book.drop_profile("p2");
        assert_eq!(book.keep(None, "Cy".into(), 0, 0).slot, "p3");
        assert_eq!(book.drop_all(), ["", "p3"]);
        assert_eq!(book.keep(None, "Di".into(), 0, 0).slot, "p4");
    }

    #[test]
    fn editing_keeps_the_slot() {
        let mut book = Book::default();
        book.keep(None, "Ann".into(), 0, 0);
        book.keep(Some(String::new()), "Anna".into(), 2, 3);
        assert_eq!((book.profiles.len(), book.profiles[0].name.as_str(), book.profiles[0].color), (1, "Anna", 2));
    }

    #[test]
    fn a_name_cannot_end_the_script() {
        let player = Player { slot: "p2".into(), name: Some("</script>".into()) };
        assert!(!player.script().contains("</"));
    }
}
