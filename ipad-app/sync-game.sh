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
# Packs that only the iPad app has, because they are too big for the web page.
for pack in packs/*/; do
  [ -f "$pack/pack.json" ] || continue
  cp -R "${pack%/}" assets/game/packs/
  python3 -I - "${pack%/}" assets/game/packs/index.json <<'PY'
import json, os, sys
folder, index = sys.argv[1:]
pack = json.load(open(folder + '/pack.json', encoding='utf8'))
installed = json.load(open(index, encoding='utf8'))
entry = {k: pack.get(k, 1) for k in ('id', 'version', 'format', 'title')}
entry['bytes'] = sum(os.path.getsize(os.path.join(at, f)) for at, _, files in os.walk(folder) for f in files)
installed['packs'] = [p for p in installed['packs'] if p['id'] != pack['id']] + [entry]
json.dump(installed, open(index, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
PY
done
# Files that are newer than the game's last release. Delete the folder when a release has them.
if [ -f ahead/version ]; then
  for file in ahead/*.*; do [ -f "$file" ] && cp "$file" assets/game/ || true; done
  version=$(cat ahead/version)
  sed "s/\(id=\"ver\">\)[^<]*/\1$version/" "$from/index.html" > assets/game/index.html
fi
