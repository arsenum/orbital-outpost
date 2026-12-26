#!/bin/sh
# Copies the current game into the app. Run it before each build.
# Usage: ./sync-game.sh [game folder]
# Without a folder it takes the game from the parent folder, or from ../orbit-defense.
set -e
cd "$(dirname "$0")"
from="$1"
if [ -z "$from" ]; then
  if [ -f ../index.html ] && [ -f ../sim.js ]; then from=..; else from=../orbit-defense; fi
fi
[ -f "$from/index.html" ] || { echo "No game found in $from" >&2; exit 1; }
rm -rf assets/game
mkdir -p assets/game
# Only the game's own files, its packs and the crew's faces: no other folders, so the app and its tools stay out. The game no longer uses the voice files.
find "$from" -maxdepth 1 -type f ! -name '.*' ! -name '*.md' ! -name 'voice-*' -exec cp {} assets/game/ \;
if [ -d "$from/packs" ]; then cp -R "$from/packs" assets/game/; rm -f assets/game/packs/README.md; fi
if [ -d "$from/faces" ]; then cp -R "$from/faces" assets/game/; fi
