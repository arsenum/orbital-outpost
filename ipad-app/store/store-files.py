"""Takes the personal name packs and the version line out of the game files inside a built .app.
Usage: python3 store-files.py path/to/App.app"""
import json, pathlib, shutil, sys

game = next((p.parent for p in pathlib.Path(sys.argv[1]).rglob("sim.js")), None)
if not game:
    sys.exit("No game files found in " + sys.argv[1])
index = game / "packs" / "index.json"
data = json.loads(index.read_text())
data["packs"] = [p for p in data["packs"] if not p["id"].startswith("name-")]
index.write_text(json.dumps(data, indent=1) + "\n")
for folder in (game / "packs").glob("name-*"):
    shutil.rmtree(folder)
style = game / "style.css"
hide = "\n#ver{display:none}\n"
if hide not in style.read_text():
    style.write_text(style.read_text() + hide)
print("Packs in the store build:", ", ".join(p["id"] for p in data["packs"]))
