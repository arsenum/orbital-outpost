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
for who in ('marsh', 'tam'):             # the first three loops start in another pose than the newer ones, so they would jump
    if len(idle.get(who, [])) > 5: idle[who] = [c for c in idle[who] if c not in (f'idle-{who}', f'idle-{who}-2', f'idle-{who}-3')]
RENAMED = {'idle-marsh': 'idle2-marsh', 'idle-tam': 'idle2-tam'}   # remade once, renamed so old cached copies are not used
changed = []


def bring(clip):
    a, b = f'{src}/clips/{clip}.mp4', f'{game}/clip-{RENAMED.get(clip, clip)}.mp4'
    if os.path.exists(b) and filecmp.cmp(a, b, shallow=False): return
    shutil.copyfile(a, b); changed.append(os.path.basename(b))


# Everything Claudia says in battle, and her listening loops, make a pack of their own (packs/claudia), so it can grow, be left out or be swapped.
ONCE = 'claudia'; hers = {cue: mine for cue, all in table.items() if (mine := [v for v in all if v['who'] == ONCE])}
table = {cue: rest for cue, all in table.items() if (rest := [v for v in all if v['who'] != ONCE])}; loops = idle.pop(ONCE, [])
if loops:
    pack = f'{game}/packs/{ONCE}'; os.makedirs(pack, exist_ok=True); path = f'{pack}/pack.json'; was = open(path).read() if os.path.exists(path) else ''
    data = dict(format=1, id=ONCE, version=json.loads(was)['version'] if was else 1, title='Claudia', cast={ONCE: dict(name='Claudia', role='Station computer', hue='#b9a8ff', idles=loops)}, comments={c: [{k: v[k] for k in ('clip', 'who', 'words', 'with', 'after', 'mission', 'needs') if k in v} for v in a] for c, a in hers.items()})
    clips = {f'clip-{c}.mp4': f'{src}/clips/{c}.mp4' for c in loops + [v['clip'] for a in hers.values() for v in a]}
    for name, a in clips.items():
        b = f'{pack}/{name}'
        if not os.path.exists(b) or not filecmp.cmp(a, b, shallow=False): shutil.copyfile(a, b); changed.append(f'packs/{ONCE}/{name}')
    for f in os.listdir(pack):
        if f.endswith('.mp4') and f not in clips: os.remove(f'{pack}/{f}')
    if was and (changed or json.loads(was) != data): data['version'] += 1
    open(path, 'w').write(json.dumps(data, ensure_ascii=False, indent=1) + '\n')
# Exchanges, where the crew answer each other, are packs too: a version of a comment whose `then` holds the answers.
# The web page is full, so later exchanges go only into the iPad app (Arsen, 2026-12-26: "iPad app only"). release.js leaves their pack out.
seen = set()
for TALKS, listed, folder, about in (('crew-talk', 'scenes.json', 'clips', 'The crew answer each other.'), ('crew-talk-app', 'scenes-app.json', 'clips-app', 'More of the crew answering each other, only in the iPad app.')):
    path = f'{src}/{listed}'; scenes = [s for s in json.load(open(path)) if s.get('ready')] if os.path.exists(path) else []
    if not scenes: continue
    twice = seen & (names := {c['clip'] for s in scenes for c in s['clips']}); seen |= names
    if twice: sys.exit(f'{listed} uses clip names that are taken: {sorted(twice)[:5]}')
    pack = f'{game}/packs/{TALKS}'; os.makedirs(pack, exist_ok=True); path = f'{pack}/pack.json'; was = open(path).read() if os.path.exists(path) else ''; comments = {}; new = False
    for s in scenes:
        first, *rest = [{k: c[k] for k in ('clip', 'who', 'words')} for c in s['clips']]; comments.setdefault(s['cue'], []).append({**first, 'with': s['crew'], **{k: s[k] for k in ('after', 'mission', 'needs') if k in s}, 'then': rest})
        for c in s['clips']:
            a, b = f"{src}/{folder}/{c['clip']}.mp4", f"{pack}/clip-{c['clip']}.mp4"
            if not os.path.exists(b) or not filecmp.cmp(a, b, shallow=False): shutil.copyfile(a, b); changed.append(b[len(game) + 1:]); new = True
    data = dict(format=1, id=TALKS, version=json.loads(was)['version'] if was else 1, title='Crew talk' if TALKS == 'crew-talk' else 'More crew talk', about=about, comments=comments)
    if was and (new or json.loads(was) != data): data['version'] += 1
    open(path, 'w').write(json.dumps(data, ensure_ascii=False, indent=1) + '\n')
for versions in table.values():
    for v in versions: bring(v['clip'])
for loops in idle.values():
    for clip in loops: bring(clip)
rows = ',\n'.join(f'  {json.dumps(cue)}: [' + ', '.join('{ ' + ', '.join(f'{k}: {json.dumps(v[k], ensure_ascii=False)}' for k in ('clip', 'who', 'words', 'with', 'after', 'mission', 'needs') if k in v) + ' }' for v in versions) + ']' for cue, versions in table.items())
loops = ', '.join(f"{who}: [{', '.join(repr(RENAMED.get(c, c)) for c in clips)}]" for who, clips in idle.items())
path = f'{game}/clips.js'; s = open(path).read()
s, n = re.subn(r'const MORE = \{.*?\n?\};', lambda _: 'const MORE = {\n' + rows + ',\n};', s, count=1, flags=re.S)
s, m = re.subn(r'const IDLES = \{[^}]*\};', lambda _: f'const IDLES = {{ {loops} }};', s, count=1)
assert n == m == 1; open(path, 'w').write(s)
for f in os.listdir(game):                # loops that are no longer used
    if re.match(r'clip-idle2?-', f) and f[5:-4] not in [RENAMED.get(c, c) for clips in idle.values() for c in clips]: os.remove(f'{game}/{f}')
print(json.dumps(changed))
