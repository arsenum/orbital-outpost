"""Copies the story films and tales into the game and writes the FILMS table in films.js from films.json.
Usage: python3 films.py <cinematics folder> <game folder>   (prints the films that are new or changed)"""
import filecmp
import json
import os
import re
import shutil
import sys

src, game = sys.argv[1], sys.argv[2]
table = json.load(open(f'{src}/films.json'))
ORDER = [f'{when}-{n}' for n in range(1, 9) for when in ('before', 'after')] + ['ending-0', 'ending-1', 'tale']
q = lambda x: json.dumps(x, ensure_ascii=False)
rows, changed = [], []
for name, f in sorted(table.items(), key=lambda kv: (ORDER.index(kv[1]['slot']), kv[1].get('from', 0))):
    a, b = f'{src}/{name}.mp4', f'{game}/film-{name}.mp4'
    if not os.path.exists(a): print('no video yet:', name, file=sys.stderr); continue
    if not (os.path.exists(b) and filecmp.cmp(a, b, shallow=False)): shutil.copyfile(a, b); changed.append(os.path.basename(b))
    fields = [f"slot: {q(f['slot'])}"] + ([f"from: {f.get('from', 0)}"] if f['slot'] == 'tale' else []) + [f"title: {q(f['title'])}"] + ([f"record: {q(f['record'])}"] if f.get('record') else []) + [f"captions: {q(f['captions'])}"]
    rows.append(f"  {q(name)}: {{ {', '.join(fields)} }},")
path = f'{game}/films.js'; s = open(path).read()
s, n = re.subn(r'(const FILMS = \{[^\n]*\n).*?\n\};', lambda m: m[1] + '\n'.join(rows) + '\n};', s, count=1, flags=re.S)
assert n == 1; open(path, 'w').write(s); print(json.dumps(changed))
