# Orbital Outpost for iPad

A Dioxus 0.7 shell around the game in `../orbit-defense`. The game's page runs unchanged in a full-screen frame. `assets/shell.js` holds the app-only changes.

1. Install Xcode, Rust and `dx` 0.7.12, then run `rustup target add aarch64-apple-ios aarch64-apple-ios-sim`.
2. Set your own `identifier` in `Dioxus.toml`.
3. Run `./sync-game.sh` to copy the game in.
4. Simulator: `dx serve --ios`. iPad: `dx serve --ios --device "<iPad name>" --codesign true`.

5. The icon: run `./add-icon.sh <path to the built .app>` after the build and before signing.

Runs on an iPad Air 13-inch (M4) with iPadOS 27.2.
