"""Makes the tiling surface maps for hulls, rock and ice: skin-<name>-a.jpg and -b.jpg.
a: slope of the surface in u and v (128 = flat), and how open it is to light (dark in gaps).
b: paint tone (128 = unchanged), roughness, and wear (bare metal; full value = a lit window) or, for ice, frost.
Usage: python3 skins.py <output folder> [hull|rock|ice]"""
import sys
import numpy as np
from PIL import Image

out, only = sys.argv[1], sys.argv[2:]


def noise(rng, n, power, low=1, high=None):
    """Noise that tiles, with the strength of each wavelength falling as frequency ** -power. Mean 0, deviation 1."""
    fy, fx = np.fft.fftfreq(n)[:, None] * n, np.fft.rfftfreq(n)[None] * n
    f = np.hypot(fx, fy); f[0, 0] = 1
    amp = f ** -power * (f >= low)
    if high: amp = amp * np.exp(-(f / high) ** 2)
    amp[0, 0] = 0
    q = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((n, n))) * amp, s=(n, n))
    return ((q - q.mean()) / q.std()).astype(np.float32)


def blur(a, r):
    n = a.shape[0]
    fy, fx = np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * r) ** 2 * (fx ** 2 + fy ** 2)), s=a.shape).astype(np.float32)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cells(rng, n, k):
    """Distances to the nearest and second nearest of k * k jittered points, tiling. In units of a cell."""
    jit = rng.random((k, k, 2)).astype(np.float32)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) * k / n
    cy, cx = y.astype(int), x.astype(int)
    d1 = np.full((n, n), 9, np.float32); d2 = d1.copy()
    for j in (-1, 0, 1):
        for i in (-1, 0, 1):
            p = jit[(cy + j) % k, (cx + i) % k]
            d = np.hypot(cx + i + p[..., 0] - x, cy + j + p[..., 1] - y)
            d2 = np.where(d < d1, d1, np.minimum(d2, d)); d1 = np.minimum(d1, d)
    return d1, d2


def warp(a, dx, dy):
    n = a.shape[0]; y, x = np.mgrid[0:n, 0:n]
    return a[(y + dy.astype(int)) % n, (x + dx.astype(int)) % n]


def save(name, h, tone, rough, wear, limit):
    """h is a height in pixels."""
    gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    n = h.shape[0]
    cavity = np.clip(1 + ((h - blur(h, n / 340)) * .16 + (h - blur(h, n / 90)) * .05), .15, 1)
    pack = lambda *c: Image.fromarray(np.stack([np.clip(q * 255 + .5, 0, 255).astype(np.uint8) for q in c], -1))
    soft = lambda g: np.tanh(g / limit) * .5 + .5
    pack(soft(gx), soft(gy), cavity).save(f'{out}/skin-{name}-a.jpg', quality=80 if name == 'rock' else 88, subsampling=0)
    pack(tone * .5, rough, wear).save(f'{out}/skin-{name}-b.jpg', quality=86, subsampling=0)


def hull():
    n, rng = 2048, np.random.default_rng(11)
    h, tone, rough, wear, edge = (np.zeros((n, n), np.float32) for _ in range(5))
    tone += 1; rough += .5; window = np.zeros((n, n), np.float32)
    plates = []

    def split(x, y, w, d, deep):
        big = max(w, d)
        if big > 420 or (big > 110 and rng.random() < .8 - deep * .045):
            cut = rng.choice([.25, .33, .5, .5, .67, .75])
            if w * rng.uniform(.75, 1.33) > d:
                c = int(w * cut) // 8 * 8
                if c > 24 and w - c > 24: split(x, y, c, d, deep + 1); split(x + c, y, w - c, d, deep + 1); return
            else:
                c = int(d * cut) // 8 * 8
                if c > 24 and d - c > 24: split(x, y, w, c, deep + 1); split(x, y + c, w, d - c, deep + 1); return
        plates.append((x, y, w, d))
    split(0, 0, n, n, 0)

    def box(x, y, w, d, up, bevel=3.):
        """Raises a box with sloped sides."""
        yy, xx = np.ogrid[y:y + d, x:x + w]
        inside = np.minimum(np.minimum(xx - x, x + w - 1 - xx), np.minimum(yy - y, y + d - 1 - yy))
        h[y:y + d, x:x + w] += up * np.clip((inside + .5) / bevel, 0, 1)

    def disc(cx, cy, r, up, bevel=2.):
        x0, y0 = int(cx - r - 1), int(cy - r - 1); s = int(2 * r + 3)
        if x0 < 0 or y0 < 0 or x0 + s > n or y0 + s > n: return
        yy, xx = np.ogrid[y0:y0 + s, x0:x0 + s]
        h[y0:y0 + s, x0:x0 + s] += up * np.clip((r - np.hypot(xx - cx, yy - cy)) / bevel, 0, 1)

    for x, y, w, d in plates:
        small, s = min(w, d), np.s_[y:y + d, x:x + w]
        yy, xx = np.ogrid[y:y + d, x:x + w]
        inside = np.minimum(np.minimum(xx - x, x + w - 1 - xx), np.minimum(yy - y, y + d - 1 - yy)).astype(np.float32)
        h[s] += rng.choice([0, 0, 1.2, 2.4, 5]) + 5 * np.clip((inside - 2) / 3.5, 0, 1)     # a gap around every plate
        edge[s] = np.exp(-np.maximum(inside - 3, 0) / 5) * (inside > 3)
        tone[s] *= rng.choice([1, 1, 1, .93, 1.07, .84, .66], p=[.3, .15, .15, .15, .1, .1, .05]) + rng.normal(0, .02)
        rough[s] += rng.normal(0, .07)
        kind = rng.random()
        if small > 60:                                                                     # rivets, then something on the plate
            gap = rng.choice([22, 28, 36])
            for q in range(x + 12, x + w - 8, gap): disc(q, y + 11, 2.6, 1.8); disc(q, y + d - 12, 2.6, 1.8)
            for q in range(y + 12, y + d - 8, gap): disc(x + 11, q, 2.6, 1.8); disc(x + w - 12, q, 2.6, 1.8)
        if small > 72 and kind < .2:                                                       # vent with slats
            a, b, c, e = x + 24, y + 24, w - 48, d - 48
            box(a, b, c, e, -9, 4); tone[b:b + e, a:a + c] *= .5
            for q in range(b + 7, b + e - 7, 12): box(a + 6, q, c - 12, 6, 7, 2.5)
        elif small > 72 and kind < .36:                                                    # raised hatch with a handle
            m = int(small * .22); box(x + m, y + m, w - 2 * m, d - 2 * m, 5, 4)
            box(x + w // 2 - 12, y + d // 2 - 4, 24, 8, 4, 2); tone[y + m:y + d - m, x + m:x + w - m] *= .9
        elif small > 90 and kind < .46:                                                    # round port
            r = small * .26; disc(x + w / 2, y + d / 2, r, 5, 4); disc(x + w / 2, y + d / 2, r * .7, -8, 4); disc(x + w / 2, y + d / 2, r * .3, 6, 3)
        elif small > 50 and kind < .66:                                                    # machinery: many small boxes
            for _ in range(int(w * d / 900)):
                c, e = rng.integers(8, 34, 2)
                if w > c + 30 and d > e + 30:
                    a, b = x + rng.integers(14, w - c - 14), y + rng.integers(14, d - e - 14); box(a, b, c, e, rng.uniform(2, 7), 2.5)
                    tone[b:b + e, a:a + c] *= rng.uniform(.75, 1.1)
        elif small > 50 and kind < .74:                                                    # pipes along the plate
            for q in range(20, small - 26, 15):
                prof = np.sqrt(np.clip(1 - ((np.arange(12) - 5.5) / 6) ** 2, 0, 1)) * 6
                if w > d: h[y + q:y + q + 12, x + 14:x + w - 14] += prof[:, None]
                else: h[y + 14:y + d - 14, x + q:x + q + 12] += prof[None]
        elif small > 60 and max(w, d) > 120 and kind < .81:                                # a row of lit windows
            for q in range(26, max(w, d) - 34, 17):
                if rng.random() < .3: continue
                a, b = (x + q, y + d // 2 - 5) if w > d else (x + w // 2 - 5, y + q)
                box(a - 2, b - 2, 11, 14, -4, 2); window[b:b + 10, a:a + 7] = 1
        elif small > 60 and kind < .87:                                                    # painted warning stripes along one side
            band = (((xx + yy) // 14) % 2).astype(np.float32) * (yy - y > 18) * (yy - y < 42) * (xx - x > 16) * (xx - x < w - 16)
            tone[s] *= 1 - .6 * band

    edge = blur(edge, 1)
    broad, mid, fine = noise(rng, n, 1.6, 2, 60), noise(rng, n, 1.1, 8, 400), noise(rng, n, .3, 100)
    h += blur(noise(rng, n, 1.4, 6, 30), 3) * 1.1                                           # slightly buckled plates
    scr = np.zeros((n, n), np.float32)                                                     # scratches
    for _ in range(620):
        L = int(rng.exponential(75) + 12); a = rng.normal(.5, .5) if rng.random() < .7 else rng.uniform(0, 3.14); t = np.arange(L * 2) / 2
        bend = rng.normal(0, .0012); px = rng.uniform(0, n) + t * np.cos(a + bend * t); py = rng.uniform(0, n) + t * np.sin(a + bend * t)
        fade = np.clip(np.sin(np.pi * t / t[-1]), 0, 1) ** .5 * rng.uniform(.25, 1)
        np.maximum.at(scr, (py.astype(int) % n, px.astype(int) % n), fade.astype(np.float32))
    scr = np.clip(blur(scr, .75) * 1.7, 0, 1)
    chip = step(.95, 1.35, edge * 1.15 + mid * .42 + broad * .22) + step(2.1, 2.45, mid + broad * .5) * .9    # paint chipped at edges, and in patches
    wear = np.clip(chip * .85 + scr * .55, 0, .8)
    streak = np.zeros_like(h); src = np.maximum(edge * step(.2, 1.4, mid), 0)              # grime running down from plate edges
    for i in range(1, 64, 3): streak = np.maximum(streak, np.roll(src, i, 0) * (1 - i / 64))
    dirt = np.clip(blur(streak, 1.5) * .75 + step(.4, 2.4, broad + mid * .5) * .5, 0, 1)
    burn = step(1.7, 2.6, noise(rng, n, 1.9, 3, 90) + mid * .25)                           # soot
    tone *= (1 - .4 * dirt) * (1 - .6 * burn) * (1 + fine * .018)
    rough += dirt * .28 + burn * .3 + mid * .05 + fine * .02 - scr * .1
    h -= chip * .35 + scr * .7
    save('hull', h, tone, np.clip(rough, .12, 1), np.where(window > 0, 1, wear * (blur(window, 1) < .02)), 1.2)


def rock():
    n, rng = 2048, np.random.default_rng(5)
    a, b = noise(rng, n, 1.7, 2, 40) * 22, noise(rng, n, 1.7, 2, 40) * 22
    base = noise(rng, n, 1.9, 2) * 17
    ridge = -np.abs(noise(rng, n, 1.6, 4, 400)) * 6
    d1, d2 = cells(rng, n, 9); crack = warp(d2 - d1, a, b); d1, d2 = cells(rng, n, 26); crack2 = warp(d2 - d1, b, a)
    split = np.exp(-crack / .035) * step(-.3, .9, noise(rng, n, 1.5, 2, 14)) + np.exp(-crack2 / .05) * .4 * step(.2, 1.2, noise(rng, n, 1.5, 3, 20))
    split = blur(split, .8)
    h = base + ridge + noise(rng, n, 1.1, 30, 500) * 1.4 - split * 15
    bright = np.zeros((n, n), np.float32); yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); wob = 1 + noise(rng, n, 1.6, 4, 60) * .05
    for _ in range(420):                                                                   # impact pits, many small and few large
        r = min(150, 5.5 * rng.random() ** -.72); cx, cy = rng.uniform(0, n, 2); m = int(r * 2.2) + 2
        iy, ix = np.arange(int(cy) - m, int(cy) + m) % n, np.arange(int(cx) - m, int(cx) + m) % n; s = np.ix_(iy, ix)
        g = np.arange(-m, m); q = np.hypot(g[None], g[:, None]) / r * wob[s]; k = rng.uniform(.4, 1)
        h[s] += r * k * np.where(q < 1, -.4 * (1 - q ** 2.4) , 0) + r * k * .13 * np.exp(-((q - 1.04) / .22) ** 2)
        bright[s] = np.maximum(bright[s], k * np.exp(-((q - 1) / .3) ** 2) * .8)
    peb = np.zeros((n, n), np.float32)                                                     # loose stones lying in the dust
    for k, size in ((42, .3), (90, .32)):
        d, _ = cells(rng, n, k); keep = step(.1, .9, noise(rng, n, 1.5, 3, 24)); up = np.sqrt(np.clip(1 - (d / size) ** 2, 0, 1)) * keep; h += up * size * n / k * .7; peb = np.maximum(peb, up)
    mid, broad, fine = noise(rng, n, 1.2, 6), noise(rng, n, 1.8, 2, 30), noise(rng, n, .2, 150)
    low = np.clip((blur(h, 14) - h) / 9, -1, 1)
    tone = 1 + low * .1 + mid * .11 + broad * .1 + bright * .16 + fine * .05 - split * .45 + peb * .1 + step(1.3, 2.2, noise(rng, n, 1.5, 6)) * .28
    save('rock', h, np.clip(tone, .25, 1.9), np.clip(.9 + mid * .04 - step(1.2, 2.4, noise(rng, n, 1.3, 5)) * .35, .4, 1), np.clip(broad * .25 + .5, 0, 1), 1.6)


def ice():
    n, rng = 1024, np.random.default_rng(23)
    a, b = noise(rng, n, 1.7, 2, 30) * 16, noise(rng, n, 1.7, 2, 30) * 16
    vein = 0
    for k, w, g in ((5, .02, 1), (11, .03, .7), (24, .045, .35)):
        d1, d2 = cells(rng, n, k); vein = np.maximum(vein, np.exp(-warp(d2 - d1, a, b) / w) * g * step(-.8, .8, noise(rng, n, 1.4, 2, 12)))
    vein = blur(vein, .6); d1, d2 = cells(rng, n, 7); facet = warp(d1, a / 2, b / 2)
    snow = step(.1, 1.3, noise(rng, n, 1.5, 3) + noise(rng, n, .9, 20) * .25)
    h = noise(rng, n, 1.8, 2, 60) * 6 - facet * 24 - vein * 4 + snow * (3 + noise(rng, n, .6, 60) * .9) + noise(rng, n, 1., 30) * .25
    tone = 1 + vein * .55 + noise(rng, n, 1.7, 2, 60) * .17 - facet * .3 + snow * .22
    save('ice', h, np.clip(tone, .3, 1.95), np.clip(.1 + snow * .6 + vein * .2 + noise(rng, n, 1.2, 8) * .04, .04, 1), np.clip(snow, 0, 1), 1.2)


for make in (hull, rock, ice):
    if not only or make.__name__ in only: make()
