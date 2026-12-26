"""Makes smaller copies of the story films and the crew clips for the live page, which may hold 256 MiB in all. The files in the game folder stay as they are.
Usage: python3 small-films.py <game folder> <folder that keeps the copies>    A copy is made once and again only when it changed. Give the folder to release.js as its third argument.
The pack crew-talk-app is skipped, because only the iPad app has it."""
import hashlib
import os
import re
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

game, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)


def shrink(a):                             # films keep a little less detail than faces
    b = f'{out}/{hashlib.sha256(open(a, "rb").read()).hexdigest()[:20]}.mp4'
    if not os.path.exists(b):
        film = os.path.basename(a).startswith('film-'); tiny = ['-vf', 'scale=256:256:flags=lanczos'] if re.search(r'clip-idle-\w+-([6-9]|\d\d)\.mp4$', a) else []      # listening loops from number 6 on play only in the small faces of the call
        part = b + '.part.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a, *tiny, '-c:v', 'libx264', '-preset', 'slow' if film else 'slower', '-crf', '29' if film else '28', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', part], check=True, stdin=subprocess.DEVNULL)
        if os.path.getsize(part) > .9 * os.path.getsize(a): os.remove(part); shutil.copyfile(a, b)
        else: os.rename(part, b)
    if os.path.basename(a).startswith('clip-'): voice(b)
    return os.path.getsize(a), os.path.getsize(b)


def voice(b):                              # voices from the first days were stored at 64 kbit/s, the later ones at 48; all of them get 48, films keep their sound
    rate = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=bit_rate', '-of', 'csv=p=0', b], capture_output=True, text=True).stdout.strip().strip(',')
    if not rate.isdigit() or int(rate) < 56000: return
    part = b + '.part.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', b, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '48k', '-ac', '1', '-movflags', '+faststart', part], check=True, stdin=subprocess.DEVNULL); os.replace(part, b)


files = sorted(os.path.join(d, f) for d in [game] + [f'{game}/packs/{p}' for p in os.listdir(f'{game}/packs') if p != 'crew-talk-app'] if os.path.isdir(d) for f in os.listdir(d) if f.startswith(('film-', 'clip-')) and f.endswith('.mp4'))
with ThreadPoolExecutor(3) as pool: sizes = list(pool.map(shrink, files))
print(f'{len(files)} videos: {sum(a for a, _ in sizes) / 1e6:.0f} MB, {sum(b for _, b in sizes) / 1e6:.0f} MB in the small copies')
