// What the Cosmic Forge sends up the path (SENDS in sim.js): the rogue moon, the rogue planet, the giants and the black hole. Asteroids, meteors and comets share the enemies' models.
// The surfaces are painted here when the first one is needed, so there is nothing to download.
const worlds = (() => {
  const W = 512, H = 256, fbm = (x, y, z, n = 4) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += noise3(x, y, z) * a; a *= .5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 5.3; } return s / (1 - a * 2); };
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function surface(f, second) {            // f(x, y, z) gives the colour (0 to 255) and, if there is a second picture, one more colour for it: height or glow
    const make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d'); return { c, q, d: q.createImageData(W, H) }; }, a = make(), b = second && make();
    for (let j = 0; j < H; j++) { const p = (j + .5) / H * Math.PI, y = Math.cos(p), r = Math.sin(p); for (let i = 0; i < W; i++) { const u = i / W * TAU, [col, more] = f(-Math.cos(u) * r, y, Math.sin(u) * r), o = (j * W + i) * 4; for (let k = 0; k < 3; k++) { a.d.data[o + k] = col[k]; if (b) b.d.data[o + k] = more[k]; } a.d.data[o + 3] = 255; if (b) b.d.data[o + 3] = 255; } }
    return [a, b].filter(Boolean).map((e, i) => { e.q.putImageData(e.d, 0, 0); const t = new T.CanvasTexture(e.c); t.wrapS = T.RepeatWrapping; t.anisotropy = 4; if (!i || second === 'glow') t.colorSpace = T.SRGBColorSpace; return t; });
  }
  const craters = (n, seed, big) => { const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, a = []; for (let i = 0; i < n; i++) { const y = rnd() * 2 - 1, w = rnd() * TAU, r = Math.sqrt(1 - y * y); a.push([Math.cos(w) * r, y, Math.sin(w) * r, .035 + rnd() ** 3 * big]); } return a; };
  const pit = (list, x, y, z) => { let h = 0, ray = 0; for (const [a, b, c, r] of list) { const d = Math.sqrt((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) / r; if (d > 2.4) continue; if (d < 1) h -= (1 - d * d) * .8; h += Math.exp(-(((d - 1) * 5) ** 2)) * .55; if (r > .14) ray = Math.max(ray, 1 - d / 2.4); } return [h, ray]; };
  const LOOK = {
    moon() { const list = craters(110, 4711, .3), [map, bump] = surface((x, y, z) => { const sea = ease(.5, .6, fbm(x * 1.7 + 4, y * 1.7, z * 1.7)), f = fbm(x * 9, y * 9, z * 9), [h, ray] = pit(list, x, y, z), k = .5 + f * .62 + h * .3 + ray * .12; return [mix([196, 188, 176], [104, 100, 100], sea).map(v => Math.max(12, Math.min(255, v * k))), Array(3).fill(Math.max(0, Math.min(255, 128 + h * 80 + (f - .5) * 70)))]; }, 'height'); return { map, bumpMap: bump, bumpScale: 3, roughness: .95 }; },
    // a planet without a star: a frozen, dark crust, and heat from inside glowing through the cracks
    world() { const list = craters(40, 913, .2), [map, glow] = surface((x, y, z) => { const w = fbm(x * 2.2, y * 2.2, z * 2.2) * 1.8, r = 1 - Math.abs(2 * fbm(x * 2.6 + w, y * 2.6, z * 2.6 + w) - 1), warm = ease(.42, .62, fbm(x * 1.5 + 9, y * 1.5, z * 1.5)), f = fbm(x * 11, y * 11, z * 11), ice = ease(.52, .66, fbm(x * 3 + 20, y * 3, z * 3) + Math.abs(y) * .2), [h] = pit(list, x, y, z), k = .5 + f * .7 + h * .35, hot = r ** 14 * warm; return [mix([62, 58, 70], [134, 158, 182], ice).map(v => Math.max(6, Math.min(255, v * k))), [255 * hot, 92 * hot, 150 * hot ** 1.4]]; }, 'glow'); return { map, emissiveMap: glow, emissive: new T.Color(3.4, 3.4, 3.4), roughness: .8 }; },
    ice() { const [map] = surface((x, y, z) => { const w = fbm(x * 2.4, y * 2.4, z * 2.4) - .5, l = y + w * .12, b = fbm(1.7, l * 6.5, 4.2), s = fbm(x * 3 + w * 2, y * 26, z * 3 + w * 2), e = Math.hypot((Math.atan2(z, x) - .7) * 1.6, (y + .32) * 5.4), wisp = ease(.6, .78, s) * ease(.3, .7, fbm(x * 2 + 8, y * 3, z * 2)); let c = mix([38, 92, 176], [122, 200, 232], b); c = mix(c, [18, 48, 120], ease(1, .4, e) * .75); c = mix(c, [236, 250, 255], wisp * .85); return [mix(c, [150, 214, 236], ease(.62, .98, Math.abs(y)) * .5)]; }); return { map, roughness: .5 }; },
    gas() { const [map] = surface((x, y, z) => { const w = fbm(x * 3.2, y * 3.2, z * 3.2) - .5, l = y + w * .1, b = fbm(2.3, l * 8.5, 7.7, 3), s = fbm(x * 4 + w * 3, l * 34, z * 4 + w * 3), a = Math.atan2(z, x), e = Math.hypot((a - 1.1) * 2, (y + .34) * 6.5) + w * .8; let c = mix([150, 66, 26], [244, 196, 128], ease(.3, .68, b)); c = mix(c, [255, 232, 188], ease(.55, .8, s) * .5); c = mix(c, [96, 44, 26], ease(.5, .2, s) * .5); c = mix(c, mix([176, 52, 30], [232, 134, 84], .5 + .5 * Math.sin(e * 14)), ease(1, .7, e)); return [mix(c, [120, 84, 66], ease(.7, 1, Math.abs(y)) * .7)]; }); return { map, roughness: .75 }; },
  };
  const AIR = { moon: null, world: [.5, .16, .34], ice: [.3, .75, 1.5], gas: [1.1, .62, .32] };
  let kit = null, warm = 0; const jobs = [], HEAT = { rock: [2.6, .9, .25], comet: [.5, 1.3, 2.4], moon: [2.8, 1, .3], world: [2.8, .5, .5], ice: [.5, 1.5, 2.8], gas: [2.6, 1.3, .5], hole: [3.4, 2.6, 1.7] };
  const painted = {}, look = k => painted[k] ||= k === 'lava' ? { map: surface((x, y, z) => { const n = 1 - Math.abs(2 * fbm(x * 3, y * 3, z * 3) - 1), k = ease(.55, .95, n); return [mix([70, 26, 16], [255, 236, 190], k)]; })[0] } : LOOK[k]();
  // Painting them all takes long enough to freeze the picture, so the frame loop asks for one at a time soon after the start. The last step shows everything once, too small to see, which builds the shaders.
  let shown3 = null; function prepare() { const k = [...Object.keys(LOOK), 'lava'].find(k => !painted[k]); if (k) { look(k); return; } if (!kit) { open(); shown3 = 3; } }
  function open() {
    const ball3 = new T.SphereGeometry(1, 64, 40), pools = {}; for (const k in LOOK) { const m = new T.MeshStandardMaterial({ metalness: 0, ...look(k) }); pools[k] = pool(() => mesh(ball3, m)); }
    const limb = spot2([[0, 'rgba(255,255,255,0)'], [.7, 'rgba(255,255,255,.3)'], [.76, 'rgba(255,255,255,.55)'], [.8, 'rgba(255,255,255,.2)'], [.88, 'rgba(255,255,255,.05)'], [1, 'rgba(255,255,255,0)']]), edge = spot2([[0, 'rgba(255,255,255,0)'], [.36, 'rgba(255,255,255,0)'], [.4, '#fff'], [.43, 'rgba(255,255,255,.35)'], [.6, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]);
    const band = (n, draw3) => { const c = document.createElement('canvas'); c.width = n; c.height = n; draw3(c.getContext('2d'), n / 2); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
    const rings = band(256, (q, c) => { for (let r = .62; r < 1; r += .008) { q.strokeStyle = `rgba(205,232,246,${(.12 + R() * .5) * (r > .78 && r < .82 ? .05 : 1)})`; q.lineWidth = c * .009; q.beginPath(); q.arc(c, c, c * r * .99, 0, TAU); q.stroke(); } });
    const disc = band(512, (q, c) => { for (let i = 0; i < 900; i++) { const r = .3 + R() ** 1.7 * .68, a = R() * TAU, l = .4 + R() * 1.6, h = 1 - (r - .3) / .7; q.strokeStyle = `rgba(255,${100 + 150 * h ** 1.3 | 0},${30 + 200 * h ** 2.6 | 0},${.05 + .32 * h * R()})`; q.lineWidth = 1 + R() * 3; q.beginPath(); q.arc(c, c, c * r, a, a + l); q.stroke(); } });
    const flat3 = new T.PlaneGeometry(2, 2), add = { transparent: true, depthWrite: false, side: T.DoubleSide };
    kit = { pools, air: glow(limb), edge: glow(edge), rings: pool(() => new T.Mesh(flat3, new T.MeshBasicMaterial({ map: rings, ...add }))), disc: pool(() => new T.Mesh(flat3, new T.MeshBasicMaterial({ map: disc, color: new T.Color(1.25, 1.05, .95), blending: T.AdditiveBlending, ...add }))), dark: pool(() => new T.Mesh(ball3, new T.MeshBasicMaterial({ color: '#000' }))) };
    kit.slag = pool(() => new T.Mesh(swarm.rock[0].geometry, new T.MeshBasicMaterial({ color: new T.Color(2.4, .62, .12), vertexColors: true, transparent: true, depthWrite: false })));
    kit.swirl = pool(() => new T.Mesh(flat3, new T.MeshBasicMaterial({ map: disc, blending: T.AdditiveBlending, ...add })));
    const { map: lava } = look('lava');
    kit.melt = pool(() => new T.Mesh(ball3, new T.MeshBasicMaterial({ map: lava, transparent: true, depthWrite: false }))); kit.crumb = pool(() => mesh(swarm.shard[0].geometry, stone)); kit.flake = pool(() => mesh(swarm.chunk[0].geometry, frost)); kit.core = pool(() => mesh(swarm.rock[0].geometry, stone)); kit.berg = pool(() => mesh(swarm.comet[0].geometry, frost));
  }
  // How each thing is made in the cradle. c is its middle, R its size when it is done, k runs from 0 to 1, id keeps two forges from moving alike.
  function forging({ c, R: full, k, kind, id, run }) {
    const hot = HEAT[kind], solid3 = kind === 'rock' || kind === 'moon' || kind === 'world', cold = kind === 'comet', n = 16, at3 = { x: 0, y: 0, z: 0 }, spark = (p, m = 1) => { if (run && !calm) burst(p, 5, 1.1, hot, .35, .045); if (run) lum.add('muzzle', p, .14 * m, .18, hot, .5); };
    const body = (pool3, r, spin3) => { const m = pool3.next(); m.position.copy(c); m.scale.setScalar(r); m.rotation.set(.3, clock * spin3 + id, .2); return m; }, melt = (r, o) => { if (o < .02 || r < .004) return; const m = body(kit.melt, r, .9); m.material.opacity = o; m.material.color.setRGB(...hot); }, halo = (r, a) => { const e = kit.air.next(); e.position.copy(c); e.scale.setScalar(r * 2.64); e.material.color.setRGB(hot[0] * a, hot[1] * a, hot[2] * a); };
    if (solid3 || cold) {                    // pieces fly in on a spiral, hit, and melt together
      const lump = full * (.16 + .84 * ease(0, .86, k)), pieces = cold ? kit.flake : kit.crumb;
      for (let i = 0; i < n; i++) { const hit = .1 + .74 * (i + .5) / n, q = (hit - k) / .2; if (q > 1 || q <= 0) { if (q <= 0 && q > -.03 && run) { const w = i * 2.4 + id; spark({ x: c.x + Math.cos(w) * lump * .8, y: c.y + Math.sin(i * 1.7) * lump * .6, z: c.z + Math.sin(w) * lump * .8 }); } continue; }
        const w = i * 2.4 + id - q * 3.2, l = lump * .8 + q * q * full * 4.2, m = pieces.next(); at3.x = c.x + Math.cos(w) * l; at3.z = c.z + Math.sin(w) * l; at3.y = c.y + Math.sin(i * 1.7) * l * .6; m.position.copy(at3); m.scale.setScalar(full * (.7 + i % 3 * .3) * Math.min(1, (1 - q) * 4)); m.rotation.set(clock * 2 + i, i, clock); }
      if (kind === 'rock') { body(kit.core, lump / .42, .5); const a = 1 - ease(.55, 1, k); if (a > .02) { const m = body(kit.slag, lump / .42 * 1.015, .5); m.material.opacity = a * (.58 + Math.sin(clock * 6) * .08); } }
      else if (cold) { body(kit.berg, lump / .3, .5); halo(lump, .3 + .2 * Math.sin(clock * 4)); if (run && !calm && R() < .6) emit(c.x + (R() - .5) * full * 3, c.y + full * (R() * 2), c.z + (R() - .5) * full * 3, 0, -.18, 0, .4, .8, 1.3, .7, .05); }
      else { body(kit.pools[kind], lump * .98, .35); melt(lump, 1 - ease(.62, .97, k)); if (kind === 'world') halo(lump, .12 + .1 * k); }      // a glowing ball of melt cools down to its crust
    } else if (kind === 'hole') {            // a star swells, falls in on itself, and leaves the dark behind
      if (k < .8) { const r = full * (.15 + 1.05 * ease(0, .66, k)) * (1 - ease(.68, .8, k) * .92) * (1 + Math.sin(clock * 21) * .02), hot3 = 1 + ease(.6, .8, k) * 1.6; const m = body(kit.melt, r, 1.4); m.material.opacity = 1; m.material.color.setRGB(hot[0] * hot3, hot[1] * hot3, hot[2] * hot3 * (.6 + k)); lum.spot('muzzle', c, r * 2.6, [1.6, 1, .5], id, .3, .5); }
      else { const q = ease(.8, .96, k), b = full * .5 * q; body(kit.dark, b, 0); const e = kit.edge.next(); e.position.copy(c); e.scale.setScalar(b * 5.2); e.material.color.setRGB(1.7, 1, .5); for (const v of [1.9, 3.4]) { const d = kit.disc.next(); d.position.copy(c); d.scale.setScalar(b * 3.6 + (1 - q) * full * 2); d.rotation.set(-Math.PI / 2 + .34, .2, 0); d.rotateZ(clock * v + id); } if (k < .87) lum.spot('impact', c, full * 5 * (1 - (k - .8) / .07), [3, 2.2, 1.6], id, (k - .8) / .07, .8); }
    } else {                                 // a wide, turning cloud draws together into a ball
      const r = full * (.1 + .9 * ease(.1, .9, k)), wide = full * (3.6 - 2.5 * ease(.05, .9, k)), a = Math.min(1, k * 5) * (1 - ease(.8, .96, k)); if (r > full * .14) body(kit.pools[kind], r, .8); melt(r * 1.02, .75 * (1 - ease(.45, .85, k))); halo(r, .25 + .2 * k);
      for (const v of [2.6, 4.1]) if (a > .02) { const d = kit.swirl.next(); d.position.copy(c); d.scale.setScalar(wide * (v > 3 ? .7 : 1)); d.rotation.set(-Math.PI / 2 + .3, .15, 0); d.rotateZ(clock * v + id); d.material.color.setRGB(hot[0] * .32 * a, hot[1] * .32 * a, hot[2] * .32 * a); }
      if (kind === 'ice' && k > .78) { const q = kit.rings.next(); q.position.copy(c); q.scale.setScalar(r * (1 + ease(.78, 1, k))); q.rotation.set(1.25, .5, 0); }
      if (run && !calm && k < .85) for (let i = 0; i < 2; i++) { const w = R() * TAU, l = wide * (.7 + R() * .4), x = Math.cos(w), z = Math.sin(w); emit(c.x + x * l, c.y + (R() - .5) * .04, c.z + z * l, -x * l * 1.4 - z * l * 2, 0, -z * l * 1.4 + x * l * 2, hot[0] * .4, hot[1] * .4, hot[2] * .4, .6, .045); }
    }
  }
  function draw(run) {
    if (!kit) { if (!g.sent.length && !jobs.length) return; open(); }
    if (shown3 && shown3-- > 0) for (const p of [...Object.values(kit.pools), ...Object.entries(kit).filter(q => q[0] !== 'pools').map(q => q[1])]) { const m = p.next(); m.position.set(0, 0, 0); m.scale.setScalar(1e-4); }
    for (const j of jobs) forging(j); jobs.length = 0;
    for (const u of g.sent) {
      const b = SENDS[u.k]; if (FOES[u.k] && u.k !== 'ice') continue; const grow = u.from ? start(b) + (1 - start(b)) * ease(.12, 1, u.t / 1.2) : 1, r = b.r * grow, turn3 = clock * .35 + u.w;
      if (u.k === 'hole') {
        const d = kit.dark.next(), e = kit.edge.next(), q = kit.disc.next(), s = kit.disc.next(), k = 1 + Math.sin(clock * 5 + u.w) * .04; d.position.copy(u); d.scale.setScalar(r); e.position.copy(u); e.scale.setScalar(r * 5.2 * k); e.material.color.setRGB(1.7, 1, .5);
        q.position.copy(u); q.scale.setScalar(r * 3.7); q.rotation.set(-Math.PI / 2 + .34, .2, 0); q.rotateZ(clock * 1.9 + u.w); s.position.copy(u); s.scale.setScalar(r * 3.6); s.rotation.set(-Math.PI / 2 + .34, .2, 0); s.rotateZ(clock * 3.4);
        lum.spot('gate', u, b.pull * (1 - (clock * .7 + u.w) % 1) * 1.1, [1, .6, .35], u.w, .4, .28);
        if (run && !calm) for (let i = 0; i < 7; i++) { const a = R() * TAU, l = .9 + R() * b.pull * .5, x = Math.cos(a) * l, z = Math.sin(a) * l; emit(u.x + x, u.y + (R() - .5) * .25 - z * .3, u.z + z, -x * 1.3 - z * 1.5, 0, -z * 1.3 + x * 1.5, ...(R() < .5 ? [1.8, .8, .3] : [.5, .6, 1]), .55, .06); }
      } else {
        const m = kit.pools[u.k].next(); m.position.copy(u); m.scale.set(r, r * (u.k === 'gas' ? .94 : 1), r); m.rotation.set(.25, turn3, u.k === 'ice' ? 1.1 : .2);
        const c = AIR[u.k]; if (c) { const a = kit.air.next(); a.position.copy(u); a.scale.setScalar(r * 2.64); a.material.color.setRGB(...c); }
        if (u.k === 'ice') { const q = kit.rings.next(); q.position.copy(u); q.scale.setScalar(r * 2); q.rotation.set(1.25, .5, 0); }
        if (run && !calm) { const w = () => (R() - .5) * 2; if (u.k === 'ice') for (let i = 0; i < 6; i++) { const x = w(), y = w(), z = w(), l = Math.hypot(x, y, z) || 1, q = b.frost * (u.s.wide || 1) * (.4 + R() * .6); emit(u.x + x / l * q, u.y + y / l * q * .6, u.z + z / l * q, -z * .5, w() * .1, x * .5, .5, 1.2, 2, 1, .06); }
          else if (R() < .8) { const q = r * 1.05; emit(u.x + w() * q * .7, u.y + w() * q * .7, u.z + w() * q * .7, -u.dx * .5, -u.dy * .5, -u.dz * .5, ...(u.k === 'gas' ? [.7, .4, .2] : [.36, .32, .3]), 1.3, .12); } }
      }
      if (u.from) lum.spot('gate', u, r * 2.4, [.3, .8, 1.7], u.w, u.t / 1.2, .6);
      if (u.hp < u.max) { const [a, c, ok] = tag(u.x, u.y + b.r * 1.3, u.z); if (ok) { tx.fillStyle = 'rgba(4,8,14,.75)'; tx.fillRect(a - 19, c - 5, 38, 5); tx.fillStyle = '#6fb8ff'; tx.fillRect(a - 18, c - 4, 36 * u.hp / u.max, 3); } }
    }
    for (const k in kit.pools) kit.pools[k].done(); for (const k of ['air', 'edge', 'rings', 'disc', 'dark', 'swirl', 'melt', 'crumb', 'flake', 'core', 'berg', 'slag']) kit[k].done();
  }
  const start = b => b ? Math.min(1, .2 / b.r) : .3;      // it leaves the cradle in the size it was made
  function see(e) {                        // events of the forge
    if (e.e === 'send') { const hot = HEAT[e.k]; lum.add('gate', e, .75, .45, [.25, .7, 1.6], .6); lum.add('streak', e, 1.5, .3, hot, .7, .18); ring3(e, .9, .45, '#7fd0ff'); burst(e, 26, 1.8, hot, .55, .07); for (let i = 0; i < (calm ? 0 : 14); i++) { const a = R() * TAU, v = .5 + R() * .7; emit(e.x + Math.cos(a) * .1, e.y - .32, e.z + Math.sin(a) * .1, Math.cos(a) * v, .15 + R() * .5, Math.sin(a) * v, .2, .5, 1, .5, .05); } fx('launch', e, .8, .8, 'send'); }
    if (e.e === 'storm') { lum.add('impact', e, .7, .25, [1, 1.6, 4], .6); bolts.push({ u: e.u, x: e.x, y: e.y, z: e.z, t: .16 }); flash(e, .7, .1); fx('zap', e, 1, .6, 'storm'); }
    if (e.e === 'gulp') { lum.add('streak', e, 1.6, .3, [3, 1.8, 1], .5, .25); for (let i = 0; i < (calm ? 0 : 16); i++) emit(e.x + (R() - .5) * .3, e.y + (R() - .5) * .3, e.z + (R() - .5) * .3, (e.u.x - e.x) * 3, (e.u.y - e.y) * 3, (e.u.z - e.z) * 3, 2.4, 1.3, .6, .32, .08); warp(e.u, 1.6, .35, .012); }
    if (e.e === 'break') {
      if (e.k === 'hole') { flash(e, 2.6, .3); lum.add('gate', e, 4, .8, [3, 1.8, 1], .6); lum.add('streak', e, 5, .6, [3, 2, 1.2], .6, .2); warp(e, 5, .8, .02); burst(e, 60, 4, [2.4, 1.4, .8], .7, .08); fx('boomM', e, .8, .7, 'hole-end'); return; }
      const n = e.r / .4; boom(e, e.r * 3.4, .8 + n * .3, e.k === 'world' || e.k === 'moon' || e.k === 'rock' || e.k === 'shard' ? 2 : 0); shatter(e, 12 * n | 0, 1.7, e.r * .3, { moon: '#a8a098', world: '#5a5666', gas: '#c89468' }[e.k] || '#8d7b6b'); burst(e, 26 * n | 0, 2.6, e.k === 'gas' ? rgb.fire : rgb.ember, .7, .1); burst(e, 8 * n | 0, .8, rgb.smoke, 1.6, .4); if (n > 1) { ringOut(e, e.r * 5, .8); warp(e, e.r * 6, .6, .014); shove(e, 3, 1.4); } fx(n > 1 ? 'boomM' : 'boomS', e, .8, .9, n > 1 ? 'world-end' : 'stone-end');
    }
  }
  const bolts = []; function lightning(dt) { for (const b of bolts) { b.t -= dt; if (b.u.hp > 0) lum.strip('arc', b.u, b, .3, [1, 1.7, 4], b.x * 9 + b.t * 40 | 0, 1.2, 1.2); } while (bolts.length && bolts[0].t <= 0) bolts.shift(); }
  function fly(run) { if (run && !calm) for (const u of g.sent) if (u.from) { const c = HEAT[u.k]; for (let i = 0; i < 3; i++) emit(u.x + (R() - .5) * .16, u.y + (R() - .5) * .16, u.z + (R() - .5) * .16, (R() - .5) * .3, (R() - .5) * .3 - .1, (R() - .5) * .3, c[0] * .5, c[1] * .5, c[2] * .5, .7, .09); } }      // the trail of a launch
  return { prepare, draw(run) { lightning(run); fly(run); draw(run); }, see, open, start, forge(j) { jobs.push(j); } };
})();
