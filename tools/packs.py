"""Checks every pack and rebuilds packs/index.json, the list of installed packs with their sizes. Run it after adding, changing or removing a pack.
Usage: python3 packs.py <game folder>      A new pack goes at the end of the list; the order in the list is the order in the menu."""
import json
import os
import subprocess
import sys

game = sys.argv[1]; root = f'{game}/packs'; path = f'{root}/index.json'
old = [p['id'] for p in json.load(open(path))['packs']] if os.path.exists(path) else ['far-line']
have = [d for d in sorted(os.listdir(root)) if os.path.exists(f'{root}/{d}/pack.json')]
check = subprocess.run(['node', f'{os.path.dirname(os.path.abspath(__file__))}/check-pack.js', *[f'{root}/{d}' for d in have]], capture_output=True, text=True)
print(check.stdout, check.stderr, sep='', end='')
if check.returncode: sys.exit('index.json was not changed')
rows = []
for d in [p for p in old if p in have] + [p for p in have if p not in old]:
    p = json.load(open(f'{root}/{d}/pack.json')); size = sum(os.path.getsize(f'{root}/{d}/{f}') for f in os.listdir(f'{root}/{d}'))
    rows.append(json.dumps(dict(id=d, version=p.get('version', 1), format=p['format'], title=p['title'], bytes=size), ensure_ascii=False))
open(path, 'w').write('{"packs": [\n ' + ',\n '.join(rows) + '\n]}\n')
