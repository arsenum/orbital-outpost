"""Copies new crew clips into the game and writes the MORE and IDLES tables in clips.js from variants.json.
Usage: python3 versions.py <crew-call folder> <game folder>   (prints the files that are new or changed)"""
import filecmp
import json
import os
import re
import shutil
import sys

src, game = sys.argv[1], sys.argv[2]
table = json.load(open(f'{src}/variants.json'))
idle = table.pop('idle', {})
RENAMED = {'idle-marsh': 'idle2-marsh', 'idle-tam': 'idle2-tam'}   # remade once, renamed so old cached copies are not used
changed = []


def bring(clip):
    a, b = f'{src}/clips/{clip}.mp4', f'{game}/clip-{RENAMED.get(clip, clip)}.mp4'
    if os.path.exists(b) and filecmp.cmp(a, b, shallow=False): return
    shutil.copyfile(a, b); changed.append(os.path.basename(b))


for versions in table.values():
    for v in versions: bring(v['clip'])
for loops in idle.values():
    for clip in loops: bring(clip)
rows = ',\n'.join(f'  {json.dumps(cue)}: [' + ', '.join('{ clip: %s, who: %s, words: %s }' % tuple(json.dumps(v[k], ensure_ascii=False) for k in ('clip', 'who', 'words')) for v in versions) + ']' for cue, versions in table.items())
loops = ', '.join(f"{who}: [{', '.join(repr(RENAMED.get(c, c)) for c in clips)}]" for who, clips in idle.items())
path = f'{game}/clips.js'; s = open(path).read()
s, n = re.subn(r'const MORE = \{.*?\n?\};', lambda _: 'const MORE = {\n' + rows + ',\n};', s, count=1, flags=re.S)
s, m = re.subn(r'const IDLES = \{[^}]*\};', lambda _: f'const IDLES = {{ {loops} }};', s, count=1)
assert n == m == 1; open(path, 'w').write(s)
print(json.dumps(changed))
