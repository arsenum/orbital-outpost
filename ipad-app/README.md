# Orbital Outpost for iPad

A Dioxus 0.7 shell around the game in `../orbit-defense`. The game's page runs unchanged in a full-screen frame. `assets/shell.js` holds the app-only changes.

1. Install Xcode, Rust and `dx` 0.7.12, then run `rustup target add aarch64-apple-ios aarch64-apple-ios-sim`.
2. Set your own `identifier` in `Dioxus.toml`.
3. Run `./sync-game.sh` to copy the game in.
4. Build with `dx build --ios --release --target aarch64-apple-ios`.
5. Run `./finish-app.sh <path to the built .app>` for the icon, the name, the launch screen and the oldest iPadOS (26, for WebGPU).
6. Sign the .app with a development profile that includes the iPad, then install it with `xcrun devicectl device install app`. The signing in `dx` picks the wrong certificate when two share a name.

Runs on an iPad Air 13-inch (M4) with iPadOS 27.2.

For TestFlight or the App Store, copy the finished .app and run `store/prepare-store.sh <copy> VERSION BUILD` before signing.

## Update notice

An install closes the game, so it waits until the game isn't running. Meanwhile the iMac Pro puts the
waiting version's text ("Version from ...") into the app's `Documents/update.txt`, and the app shows
"Update ready". "Update now" leaves `Documents/update-now` and closes the app; the iMac Pro then
installs and opens it again. See `src/update.rs`. Store builds never get the file, so nothing shows.

On such an iPad the app also writes `Documents/health.txt` once a minute: graphics, frames a second, longest pause, video method and warnings. It holds nothing about the player and stays on the iPad until the Mac reads it.

## Sign-in and profiles

`dx build ... --features passkeys` adds a sign-in with a passkey, and profiles that each keep their own
progress (`src/passkey.rs`, `src/profiles.rs`, `assets/slots.js`). Without the feature the app works as before.
The first profile takes over the progress that is already on the iPad. Nothing leaves the iPad.

A passkey belongs to a web address, here arsenum.com. Before the feature works on an iPad:
- the .app's signature needs `com.apple.developer.associated-domains` with `webcredentials:arsenum.com`, so its
  profile must be for this one app identifier, with Associated Domains switched on;
- `https://arsenum.com/.well-known/apple-app-site-association` must list the app:
  `{"webcredentials":{"apps":["<identifier prefix>.com.arsenum.orbitaloutpost"]}}`, as JSON and without a redirect.

The identifier's prefix must stay the one of the installed app, or iPadOS refuses the update and the saved
games would be lost with the old app.

Try the screens on a computer: build with `--features desktop` and start with `ORBITAL_PASSKEY=<any word>`,
which stands in for the iPad's passkey sheet.

## Videos hosted by Apple (App Store build only)

`dx build ... --features hosted` adds `src/hosted.rs` and `assets/hosted.js`. The game folder then needs
the `hosted.json` that `make-packs.py` writes, and the .app needs the downloader extension: Apple forbids
using its pack manager without it. When the game asks for a video that isn't on the iPad, the app shows
its size and a Download button, once per pack until the app is opened again. The iPads that get their
updates from the Mac are built without the feature and hold everything.

Test without Apple: build for Linux with `--features desktop,hosted` and start the app with
`ORBITAL_HOSTED=<folder that make-packs.py filled>/root`. A download then takes three seconds.
