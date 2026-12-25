"""Copies the story films and tales into the pack of a story and writes the "films" part of its pack.json from films.json.
Usage: python3 films.py <cinematics folder> <pack folder>   (prints the films that are new or changed; run packs.py afterwards)"""
import filecmp
import json
import os
import shutil
import sys

ORDER = [f'{when}-{n}' for n in range(1, 99) for when in ('before', 'after')] + ['ending-0', 'ending-1', 'tale']


def layout(v, pad=''):                                   # readable JSON: anything short stays on one line
    flat = json.dumps(v, ensure_ascii=False)
    if not isinstance(v, (dict, list)) or len(flat) < 160: return flat
    items = [json.dumps(k, ensure_ascii=False) + ': ' + layout(x, pad + ' ') for k, x in v.items()] if isinstance(v, dict) else [layout(x, pad + ' ') for x in v]
    a, b = '{}' if isinstance(v, dict) else '[]'
    return a + '\n' + ',\n'.join(pad + ' ' + i for i in items) + '\n' + pad + b


if __name__ == '__main__':
    src, pack = sys.argv[1], sys.argv[2]; path = f'{pack}/pack.json'; p = json.load(open(path)); films, changed = {}, []
    for name, f in sorted(json.load(open(f'{src}/films.json')).items(), key=lambda kv: (ORDER.index(kv[1]['slot']), kv[1].get('from', 0))):
        a, b = f'{src}/{name}.mp4', f'{pack}/film-{name}.mp4'
        if not os.path.exists(a): print('no video yet:', name, file=sys.stderr); continue
        if not (os.path.exists(b) and filecmp.cmp(a, b, shallow=False)): shutil.copyfile(a, b); changed.append(os.path.basename(b))
        films[name] = {k: f[k] for k in ('slot', 'from', 'title', 'record', 'captions') if k in f}
    if films != p.get('films') or changed: p['films'] = films; p['version'] = p.get('version', 1) + 1; open(path, 'w').write(layout(p) + '\n')
    print(json.dumps(changed))
