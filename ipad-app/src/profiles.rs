//! Who is playing: a person signs in with a passkey and makes any number of profiles. Each
//! profile has a name, a color, an emblem and its own progress.
//!
//! Everything stays on this iPad. The list is a small file here; a profile's progress is in the web
//! view's storage, where `shell.js` keeps it apart by the profile's `slot`. The empty slot is the
//! progress from before there were profiles, and the first profile made here takes it over.
use crate::passkey::{self, Problem};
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

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
struct Account {
    /// The number in the person's passkey.
    id: String,
    /// Empty when the passkey was made on another device: a passkey doesn't tell its name.
    name: String,
    profiles: Vec<Profile>,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
struct Book {
    accounts: Vec<Account>,
    signed_in: Option<String>,
    /// How many slots were given out. A number is never used twice.
    slots: u32,
}

impl Book {
    fn account(&self) -> Option<&Account> {
        let id = self.signed_in.as_ref()?;
        self.accounts.iter().find(|a| a.id == *id)
    }

    fn account_mut(&mut self) -> Option<&mut Account> {
        let id = self.signed_in.clone()?;
        self.accounts.iter_mut().find(|a| a.id == id)
    }

    fn enter(&mut self, id: String, name: String) {
        if !self.accounts.iter().any(|a| a.id == id) {
            self.accounts.push(Account { id: id.clone(), name, profiles: vec![] });
        }
        self.signed_in = Some(id);
    }

    /// Changes the profile with this slot, or makes a new one. Returns it.
    fn keep(&mut self, slot: Option<String>, name: String, color: usize, emblem: usize) -> Option<Profile> {
        self.account()?;
        let slot = slot.unwrap_or_else(|| {
            self.slots += 1;
            if self.slots == 1 { String::new() } else { format!("p{}", self.slots) }
        });
        let profile = Profile { slot, name, color, emblem };
        let profiles = &mut self.account_mut()?.profiles;
        match profiles.iter_mut().find(|p| p.slot == profile.slot) {
            Some(old) => *old = profile.clone(),
            None => profiles.push(profile.clone()),
        }
        Some(profile)
    }

    fn drop_profile(&mut self, slot: &str) {
        if let Some(account) = self.account_mut() {
            account.profiles.retain(|p| p.slot != slot);
        }
    }

    /// Forgets the account. Returns the slots whose progress goes with it.
    fn drop_account(&mut self) -> Vec<String> {
        let Some(id) = self.signed_in.take() else { return vec![] };
        let (gone, kept) = std::mem::take(&mut self.accounts).into_iter().partition(|a| a.id == id);
        self.accounts = kept;
        let gone: Vec<Account> = gone;
        gone.into_iter().flat_map(|a| a.profiles).map(|p| p.slot).collect()
    }

    /// Playing without an account goes on with the earlier progress until a profile takes it over.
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
    (!passkey::available()).then(|| Player { slot: String::new(), name: None })
}

#[derive(Clone, PartialEq)]
enum Screen {
    Closed,
    /// The sign-in, or the list of profiles once signed in.
    Home,
    /// Asks for the name of a new passkey.
    NewPasskey,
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
    let mut note = use_signal(String::new);
    let mut busy = use_signal(|| false);

    if !passkey::available() {
        return rsx! {};
    }

    let mut play = move |next: Player| {
        if player.peek().as_ref() != Some(&next) {
            player.set(Some(next));
        }
        screen.set(Screen::Closed);
    };
    // With a name it makes a new passkey, without one it uses one that exists.
    let mut enter = move |name: Option<String>| {
        if busy() {
            return;
        }
        busy.set(true);
        note.set(String::new());
        spawn(async move {
            let answer = match &name {
                Some(name) => passkey::create(name).await,
                None => passkey::sign_in().await,
            };
            match answer {
                Ok(id) => {
                    book.write().enter(id, name.unwrap_or_default());
                    save(&book.peek());
                    // Someone who played without signing in chooses a profile first.
                    player.set(None);
                    let new = book.peek().account().is_some_and(|a| a.profiles.is_empty());
                    screen.set(if new { Screen::Edit(None) } else { Screen::Home });
                }
                Err(Problem::Cancelled) if name.is_none() => note.set("You aren't signed in yet. If you have no passkey for the game, make a new one.".into()),
                Err(Problem::Cancelled) => note.set("No passkey was made.".into()),
                Err(Problem::Failed(why)) => {
                    println!("GAME passkey failed: {why}");
                    note.set("That didn't work. Please try again.".into());
                }
            }
            busy.set(false);
        });
    };

    let account = book.read().account().cloned();
    let playing = player.read().clone();
    let body = match (screen(), account) {
        // Never shown: `shell.js` clicks it from the game's menu.
        (Screen::Closed, _) => {
            return rsx! {
                button { id: "open-profiles", hidden: true, onclick: move |_| { note.set(String::new()); screen.set(Screen::Home) } }
            }
        }
        (Screen::NewPasskey, None) => rsx! {
            NewPasskey { busy: busy(), on_make: move |name| enter(Some(name)), on_back: move |_| { note.set(String::new()); screen.set(Screen::Home) } }
        },
        (_, None) => rsx! {
            h1 { id: "who-title", "Orbital Outpost" }
            p { "Sign in to choose your profile. Each profile keeps its own progress on this iPad." }
            div { class: "ways",
                button { class: "go", disabled: busy(), onclick: move |_| enter(None), "Sign in with a passkey" }
                button { disabled: busy(), onclick: move |_| { note.set(String::new()); screen.set(Screen::NewPasskey) }, "Make a new passkey" }
                button { class: "quiet", disabled: busy(), onclick: move |_| { let guest = book.peek().guest(); play(guest) }, "Play without signing in" }
            }
        },
        (Screen::Home | Screen::NewPasskey, Some(account)) => rsx! {
            h1 { id: "who-title", "Who's playing?" }
            ul { class: "crew",
                for p in account.profiles.clone() {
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
                button { class: "quiet", onclick: move |_| screen.set(Screen::Account), if account.name.is_empty() { "Signed in" } else { "Signed in as {account.name}" } }
                if playing.is_some() {
                    button { onclick: move |_| screen.set(Screen::Closed), "Back to the game" }
                }
            }
        },
        (Screen::Edit(old), Some(account)) => rsx! {
            Editor {
                key: "{old.as_ref().map_or(\"new\", |p| &p.slot)}",
                old: old.clone(),
                first: book.read().slots == 0,
                suggestion: account.name.clone(),
                taken: account.profiles.iter().filter(|p| old.as_ref().is_none_or(|o| o.slot != p.slot)).map(|p| p.name.to_lowercase()).collect::<Vec<_>>(),
                on_keep: move |(slot, name, color, emblem)| {
                    let kept = book.write().keep(slot, name, color, emblem);
                    save(&book.peek());
                    if let Some(kept) = kept { play(Player::from(&kept)); }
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
        (Screen::Account, Some(account)) => rsx! {
            AccountPage {
                name: account.name.clone(),
                on_sign_out: move |_| {
                    player.set(None);
                    book.write().signed_in = None;
                    save(&book.peek());
                    screen.set(Screen::Home);
                },
                on_delete: move |_| async move {
                    player.set(None);
                    let slots = book.write().drop_account();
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

#[component]
fn NewPasskey(busy: bool, on_make: EventHandler<String>, on_back: EventHandler<()>) -> Element {
    let mut name = use_signal(String::new);
    let mut problem = use_signal(|| "");
    use_future(move || async move {
        if let Some(known) = known_name().await {
            name.set(known);
        }
    });
    let make = move |event: FormEvent| {
        event.prevent_default();
        match tidy(&name()) {
            Some(name) => on_make.call(name),
            None => problem.set("Please use letters in the name."),
        }
    };
    rsx! {
        h1 { id: "who-title", "Make a new passkey" }
        p { "The iPad saves the passkey with your passwords, under this name. Next time you sign in with Face ID, Touch ID or the passcode." }
        form { onsubmit: make,
            label { r#for: "key-name", "Your name" }
            input {
                id: "key-name", value: "{name}", maxlength: "{LONGEST_NAME}", autocomplete: "off", placeholder: "First name or nickname",
                oninput: move |e| { name.set(e.value()); problem.set(""); },
            }
            if !problem().is_empty() { p { class: "note", role: "alert", "{problem}" } }
            div { class: "row",
                button { r#type: "button", disabled: busy, onclick: move |_| on_back.call(()), "Back" }
                button { class: "go", r#type: "submit", disabled: busy, "Make passkey" }
            }
        }
    }
}

type Kept = (Option<String>, String, usize, usize);

#[component]
fn Editor(
    old: Option<Profile>,
    first: bool,
    suggestion: String,
    taken: Vec<String>,
    on_keep: EventHandler<Kept>,
    on_delete: EventHandler<String>,
    on_cancel: EventHandler<()>,
) -> Element {
    let start = old.clone();
    let mut name = use_signal(|| match &start {
        Some(p) => p.name.clone(),
        None if taken.is_empty() => suggestion.chars().take(LONGEST_NAME).collect(),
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
        if let Some(known) = known_name().await {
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
fn AccountPage(name: String, on_sign_out: EventHandler<()>, on_delete: EventHandler<()>, on_back: EventHandler<()>) -> Element {
    let mut sure = use_signal(|| false);
    if sure() {
        return rsx! {
            h1 { id: "who-title", "Delete all your profiles?" }
            p { "All of your profiles and their progress are deleted from this iPad. This can't be undone. The passkey stays with your passwords, where you can delete it yourself." }
            div { class: "row",
                button { onclick: move |_| sure.set(false), "Keep it" }
                button { class: "danger", onclick: move |_| on_delete.call(()), "Delete all profiles" }
            }
        };
    }
    rsx! {
        h1 { id: "who-title", if name.is_empty() { "Your account" } else { "Signed in as {name}" } }
        p { "You sign in with a passkey, which is kept with your passwords. Your profiles and their progress stay on this iPad." }
        p { "After you sign out, your profiles wait here until you sign in again." }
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
        book.enter("a".into(), "a".into());
        assert_eq!(book.keep(None, "Ann".into(), 0, 0).unwrap().slot, "");
        assert_eq!(book.keep(None, "Bo".into(), 0, 0).unwrap().slot, "p2");
        assert_eq!(book.guest().slot, "guest");
        book.enter("b".into(), "b".into());
        assert_eq!(book.keep(None, "Cy".into(), 0, 0).unwrap().slot, "p3");
        book.drop_profile("p3");
        assert_eq!(book.keep(None, "Di".into(), 0, 0).unwrap().slot, "p4");
        assert_eq!(book.accounts[0].profiles.len(), 2);
    }

    #[test]
    fn editing_keeps_the_slot_and_signing_in_again_keeps_the_profiles() {
        let mut book = Book::default();
        book.enter("a".into(), "a".into());
        book.keep(None, "Ann".into(), 0, 0);
        book.keep(Some(String::new()), "Anna".into(), 2, 3);
        book.signed_in = None;
        book.enter("a".into(), "a".into());
        let profiles = &book.account().unwrap().profiles;
        assert_eq!((profiles.len(), profiles[0].name.as_str(), profiles[0].color), (1, "Anna", 2));
    }

    #[test]
    fn deleting_an_account_leaves_the_others() {
        let mut book = Book::default();
        book.enter("a".into(), "a".into());
        book.keep(None, "Ann".into(), 0, 0);
        book.enter("b".into(), "b".into());
        book.keep(None, "Bo".into(), 0, 0);
        assert_eq!(book.drop_account(), ["p2"]);
        assert_eq!((book.accounts.len(), book.accounts[0].id.as_str(), book.account()), (1, "a", None));
    }

    #[test]
    fn a_name_cannot_end_the_script() {
        let player = Player { slot: "p2".into(), name: Some("</script>".into()) };
        assert!(!player.script().contains("</"));
    }
}
