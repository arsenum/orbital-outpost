"""Takes the personal name packs, two lines about drinks (for the age rating) and the version line out of the game files inside a built .app.
Usage: python3 store-files.py path/to/App.app"""
import json, pathlib, re, shutil, sys

game = next((p.parent for p in pathlib.Path(sys.argv[1]).rglob("sim.js")), None)
if not game:
    sys.exit("No game files found in " + sys.argv[1])
index = game / "packs" / "index.json"
data = json.loads(index.read_text())
data["packs"] = [p for p in data["packs"] if not p["id"].startswith("name-")]
index.write_text(json.dumps(data, indent=1) + "\n")
for folder in (game / "packs").glob("name-*"):
    shutil.rmtree(folder)
clips = game / "clips.js"
text = clips.read_text()
for name in ("clear-6", "win-2"):
    text = re.sub(r'\{ clip: "%s"[^}]*\}(, )?' % name, "", text)
    (game / f"clip-{name}.mp4").unlink(missing_ok=True)
clips.write_text(text)
policy = pathlib.Path(__file__).with_name("privacy.html")      # the game shows its Privacy button only when this file is there
if policy.exists():
    shutil.copy(policy, game / "privacy.html")
else:
    print("WARNING: privacy.html is not next to this script, so the app has no privacy policy", file=sys.stderr)
first = game / "sim.js"      # the first game script: the store build has no voice questions, so the game must find no speech recognition
mute = "window.SpeechRecognition = window.webkitSpeechRecognition = undefined;\n"
if not first.read_text().startswith(mute):
    first.write_text(mute + first.read_text())
sounds = game / "soundlist.js"      # the "Sounds" button is for trying the game out; emptied, not deleted, because the app holds its own copy of index.html, which loads this file
if sounds.exists():
    sounds.write_text("// Left out of the store version.\n")
style = game / "style.css"
hide = "\n#ver{display:none}\n"
if hide not in style.read_text():
    style.write_text(style.read_text() + hide)
print("Packs in the store build:", ", ".join(p["id"] for p in data["packs"]))
