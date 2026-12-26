"""Turns the crew's listening loops into picture strips the game can show without any video decoder.
Usage: python3 tools/faces.py <game folder>        Run it after a new idle loop was added. Finished strips are kept.
Each faces/<loop>.webp is an ordinary animated WebP in which every picture is complete. faces.js lists them; a loop that is not listed is played as a video."""
import glob, io, json, os, struct, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
game = sys.argv[1]; os.makedirs(f'{game}/faces', exist_ok=True); FPS = 12
chunk = lambda n, b: n + struct.pack('<I', len(b)) + b + b'\0' * (len(b) & 1)
u24 = lambda v: struct.pack('<I', v)[:3]


def strip(src):
    name = os.path.basename(src)[5:-4]; out = f'{game}/faces/{name}.webp'
    if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(src): return name
    n = name.rsplit('-', 1)[-1]; big = not (n.isdigit() and int(n) > 5); size = 256 if big else 192      # loops from number 6 on are only shown small
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vf', f'fps={FPS},scale={size}:{size}:flags=lanczos', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    n = size * size * 3; body = chunk(b'VP8X', bytes([2, 0, 0, 0]) + u24(size - 1) * 2) + chunk(b'ANIM', b'\0\0\0\0\0\0')
    for i in range(len(raw) // n):
        b = io.BytesIO(); Image.frombytes('RGB', (size, size), raw[i * n:i * n + n]).save(b, 'webp', quality=62, method=6)
        body += chunk(b'ANMF', u24(0) * 2 + u24(size - 1) * 2 + u24(round(1000 / FPS)) + b'\2' + b.getvalue()[12:])
    open(out, 'wb').write(chunk(b'RIFF', b'WEBP' + body)); return name


if __name__ == '__main__':
    with ThreadPoolExecutor(4) as pool: names = sorted(pool.map(strip, glob.glob(f'{game}/clip-idle-*.mp4') + glob.glob(f'{game}/packs/*/clip-idle-*.mp4')))
    open(f'{game}/faces.js', 'w').write('// Made by tools/faces.py: the listening loops that are stored as pictures.\nconst FACES = new Set(' + json.dumps(names) + ');\n')
    print(len(names), 'loops,', round(sum(os.path.getsize(f'{game}/faces/{n}.webp') for n in names) / 1e6, 1), 'MB')
