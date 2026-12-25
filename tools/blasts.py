"""Packs explosion footage shot on black into one sheet of frames, blasts.jpg, for the game.
Each clip becomes 4 rows of 8 frames, 320 px each, closer together in time near the start.
Usage: python3 blasts.py <output file> <clip.mp4[:start[:end]]> ..."""
import subprocess
import sys
import numpy as np
from PIL import Image

SIDE, COLS, ROWS = 320, 8, 4
out, clips = sys.argv[1], sys.argv[2:]
sheet = np.zeros((SIDE * ROWS * len(clips), SIDE * COLS, 3), np.uint8)
yy, xx = np.mgrid[0:SIDE, 0:SIDE]
r = np.hypot(xx - SIDE / 2 + .5, yy - SIDE / 2 + .5) / (SIDE / 2)
edge = np.clip((.985 - r) / .2, 0, 1)
edge = (edge * edge * (3 - 2 * edge))[..., None]          # nothing touches the border of a frame
for c, arg in enumerate(clips):
    name, *cut = arg.split(':')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', name, '-vf', f'scale={SIDE}:{SIDE}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    film = np.frombuffer(raw, np.uint8).reshape(-1, SIDE, SIDE, 3)
    a, b = int(float(cut[0]) * 24) if cut else 0, int(float(cut[1]) * 24) if len(cut) > 1 else len(film) - 1
    n = COLS * ROWS
    for i in range(n):
        t = a + (b - a) * (i / (n - 1)) ** 1.35
        k = min(int(t), len(film) - 2)
        q = (film[k] * (1 - (t - k)) + film[k + 1] * (t - k))
        q = np.clip((q - 7) * 255 / 248, 0, 255) * edge   # true black behind the fire
        q *= min(1, (n - 1 - i) / 5)                      # the last frames fade out
        y, x = (c * ROWS + i // COLS) * SIDE, i % COLS * SIDE
        sheet[y:y + SIDE, x:x + SIDE] = q
    print(name, len(film), 'frames, used', a, 'to', b)
Image.fromarray(sheet).save(out, quality=88, subsampling=0)
