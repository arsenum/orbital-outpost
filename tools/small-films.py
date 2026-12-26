"""Makes smaller copies of the story films for the live page, which may hold 256 MiB in all. The films in the packs stay as they are.
Usage: python3 small-films.py <game folder> <folder that keeps the copies>    A film is made once and again only when it changed. Give the folder to release.js as its third argument."""
import hashlib
import os
import shutil
import subprocess
import sys

game, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True); before = after = 0
for pack in sorted(os.listdir(f'{game}/packs')):
    folder = f'{game}/packs/{pack}'
    for f in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        if not f.startswith('film-') or not f.endswith('.mp4'): continue
        a = f'{folder}/{f}'; b = f'{out}/{hashlib.sha256(open(a, "rb").read()).hexdigest()[:20]}.mp4'
        if not os.path.exists(b):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a, '-c:v', 'libx264', '-preset', 'slow', '-crf', '29', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', b + '.part.mp4'], check=True, stdin=subprocess.DEVNULL)
            if os.path.getsize(b + '.part.mp4') > .9 * os.path.getsize(a): os.remove(b + '.part.mp4'); shutil.copyfile(a, b)
            else: os.rename(b + '.part.mp4', b)
        before += os.path.getsize(a); after += os.path.getsize(b)
print(f'{before / 1e6:.0f} MB of films, {after / 1e6:.0f} MB in the small copies')
