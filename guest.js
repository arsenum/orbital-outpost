// Guests: someone who hides near the station and does not like noise. A mission may carry `guest` and `asks` (plain data in its pack, see packs/README.md).
// The rule is in sim.js (NOISE and listen): towers that fire make noise, a wave without too much noise brings the guest closer, and too much sends it back. It is never hurt and it never leaves.
// This file draws the guest and its panel, asks the crew's questions between waves, and remembers the answers for later missions.
const guest = (() => {
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
#guest{left:10px;bottom:124px;width:252px;padding:9px 12px 10px;z-index:4;pointer-events:none}#guest[hidden]{display:none}
#guest b{font:600 16px/1.2 "Barlow Semi Condensed",sans-serif}#guest div{display:flex;justify-content:space-between;align-items:center;gap:10px}#guest span{display:flex;gap:4px;align-items:center;color:var(--dim);font-size:13px}
#guest i{width:9px;height:9px;border-radius:50%;background:#ffffff2e}#guest i.on{background:#7fd4ff}#guest.loud i.on{background:#ff8436}
#gtrack{height:8px;border-radius:4px;background:#ffffff1f;margin:7px 0 6px;overflow:hidden}#guest #gfill{display:block;border-radius:4px;height:100%;width:100%;background:#7fd4ff;transform-origin:0 50%}#guest.loud #gfill{background:#ff8436}#guest p{margin:0;font-size:14px;line-height:1.25}
.card{position:relative}.card em{position:absolute;right:4px;top:3px;font:600 11px/1 "Barlow Semi Condensed",sans-serif;color:#8dffb0}.card em svg{display:block;height:13px;width:auto;stroke:#ffb04a}.film #guest,.learning #guest{display:none}
.phone #guest{left:6px;bottom:calc(var(--dock,130px) + 54px);width:176px;padding:5px 8px 6px}.phone #guest b{font-size:14px}.phone #gtrack{height:6px;margin:4px 0}.phone #guest p{font-size:12px}.phone #guest span{font-size:0;gap:3px}.phone .card em{right:2px;top:2px;font-size:9px}.phone .card em svg{height:10px}` }));
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const name = el('b'), dots = el('span'), fillBar = el('i', { id: 'gfill' }), words = el('p'), box = el('div', { id: 'guest', className: 'panel', hidden: true }, el('div', {}, name, dots), el('div', { id: 'gtrack' }, fillBar), words); document.body.append(box);
  const text = (e, s) => { if (e.textContent !== s) e.textContent = s; }, here = () => mode === 'play' && g.guest && STORY[g.q].guest;

  // ---------- The little whale, after the ones in the films: streaked blue skin, long fins, grooves under the chin, stars that shine along its sides ----------
  let whale = null;
  function make() {
    const mixed = new T.Color(), other = new T.Color(), soft3 = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); }, ease3 = (P, k, x) => { let i = 1; while (i < P.length - 1 && P[i][0] > x) i++; const m = q => P[Math.max(0, Math.min(P.length - 1, q))], a = m(i - 1), b = m(i), t = (a[0] - x) / (a[0] - b[0]), p0 = m(i - 2), p3 = m(i + 1), h = (u, v) => (v[k] - u[k]) / Math.max(1e-6, u[0] - v[0]) * (a[0] - b[0]), d0 = h(p0, b), d1 = h(a, p3); return Math.max(.004, (2 * t ** 3 - 3 * t * t + 1) * a[k] + (t ** 3 - 2 * t * t + t) * d0 + (3 * t * t - 2 * t ** 3) * b[k] + (t ** 3 - t * t) * d1); };
    // [x, height above the middle, depth below it, half width], from the nose to the tail
    const SHAPE = [[1.02, .012, .02, .015], [.97, .065, .085, .09], [.84, .12, .17, .165], [.64, .175, .255, .225], [.4, .235, .325, .28], [.1, .285, .335, .31], [-.2, .275, .28, .285], [-.5, .215, .195, .215], [-.8, .14, .115, .13], [-1.05, .082, .068, .066], [-1.26, .045, .038, .032]];
    const flow = (x, y, z) => { const a = noise3(x * 1.3 + 7, y * 3.1 + 3, z * 3.1 + 5) * 5, n = noise3(x * 2.2 + a * .5, y * 17 + a, z * 17 + 9), m = noise3(x * 9 + a, y * 48 + a * 2, z * 48); return n * .65 + m * .35; };      // streaks that run along the body and swirl
    const jaw = x => -.045 - soft3(.98, .5, x) * .075, mouth = (x, y) => x > .5 ? Math.exp(-(((y - jaw(x)) / .011) ** 2)) * soft3(.5, .6, x) : 0;
    // the skin is painted once: colour, and height for the grooves, wrinkles and the mouth
    const along = u => 1.02 - 2.28 * (u < .12 ? u * u / .12 * .5 + u * .5 : u), W3 = lite ? 640 : 1024, H3 = W3 / 2, paintSkin = side3 => {
      const make3 = () => { const c = document.createElement('canvas'); c.width = W3; c.height = H3; return c; }, A = make3(), B = make3(), a2 = A.getContext('2d'), b2 = B.getContext('2d'), I = a2.createImageData(W3, H3), J = b2.createImageData(W3, H3), C = ['#a9bfd8', '#4d7cb4', '#173a6c', '#9cc4ea', '#0d2347', '#d9ecff'].map(q => { const k = new T.Color(q).convertLinearToSRGB(); return [k.r, k.g, k.b]; }), mix3 = (c, d, k) => { c[0] += (d[0] - c[0]) * k; c[1] += (d[1] - c[1]) * k; c[2] += (d[2] - c[2]) * k; };
      for (let i = 0; i < W3; i++) { const x = along(i / (W3 - 1)); for (let j = 0; j < H3; j++) {
        const an = (1 - j / (H3 - 1)) * TAU, [, y, z] = side3(x, an), sn = Math.sin(an), wob = noise3(x * 2 + 7, y * 4 + 3, z * 4 + 5), wide3 = noise3(x * 2.4 + wob * 1.5, y * 13 + wob * 6, z * 13), fine3 = noise3(x * 7 + wob * 5, y * 60 + wob * 26, z * 60), spot3 = noise3(x * 48, y * 48, z * 48), st = wide3 * .6 + fine3 * .4;
        const low = soft3(-.3, -.6, sn) * soft3(-.3, .05, x) * soft3(.99, .85, x), gr = low * Math.pow(.5 + .5 * Math.cos(an * 54 + wob * 1.2), 3), mo = mouth(x, y), b = -.1 - x * .05 + (wide3 - .5) * .14, c = C[0].slice();
        mix3(c, C[1], soft3(b - .04, b + .08, y)); mix3(c, C[2], soft3(-.02, .22, y + (wide3 - .5) * .22)); mix3(c, C[3], soft3(.52, .72, st) * .55); mix3(c, C[2], soft3(.46, .28, st) * .55); mix3(c, C[5], soft3(.8, .92, spot3) * .5 * soft3(-.12, .05, y)); mix3(c, C[4], Math.min(.9, mo * .9 + gr * .6));
        const o = (j * W3 + i) * 4; I.data[o] = c[0] * 255; I.data[o + 1] = c[1] * 255; I.data[o + 2] = c[2] * 255; I.data[o + 3] = 255; J.data[o] = J.data[o + 1] = J.data[o + 2] = 255 * Math.max(0, Math.min(1, .55 + (fine3 - .5) * .28 + (wide3 - .5) * .2 + soft3(.8, .92, spot3) * .12 - gr * .45 - mo * .5)); J.data[o + 3] = 255;
      } }
      a2.putImageData(I, 0, 0); b2.putImageData(J, 0, 0); const t = [A, B].map(c => new T.CanvasTexture(c)); t[0].colorSpace = T.SRGBColorSpace; for (const q of t) { q.wrapT = T.RepeatWrapping; q.anisotropy = 8; } return t;
    };
    const skinned = (nx, na, at3, col) => { const c = [], P = [], id = [], uv = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) { const q = at3(i / nx, j / na); P.push(...q); uv.push(i / nx, j / na); mixed.copy(col ? col(...q) : mixed.set('#fff')); c.push(mixed.r, mixed.g, mixed.b); } for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; id.push(a, a + 1, b, b, a + 1, b + 1); } const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(c, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(id); geo.computeVertexNormals(); return geo; };
    const hide = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: 0, emissive: '#1b3d68', emissiveIntensity: .22, side: T.DoubleSide }), wet = new T.MeshStandardMaterial({ color: '#07101d', roughness: .04, metalness: 0 }), lidM = new T.MeshStandardMaterial({ color: '#45699b', roughness: .5 }), white = new T.MeshBasicMaterial({ color: '#dff1ff' });
    const side3 = (x, a) => { const s = Math.sin(a), c = Math.cos(a), up = s > 0 ? ease3(SHAPE, 1, x) : ease3(SHAPE, 2, x), w = ease3(SHAPE, 3, x), e = .86; return [x, Math.sign(s) * Math.abs(s) ** e * up, Math.sign(c) * Math.abs(c) ** e * w]; };
    const [colour, relief] = paintSkin(side3), coat3 = new T.MeshStandardMaterial({ map: colour, bumpMap: relief, bumpScale: 2.2, roughness: .46, metalness: 0, emissive: '#ffffff', emissiveMap: colour, emissiveIntensity: .1, side: T.DoubleSide });
    const fine = lite ? .6 : 1, body = mesh(skinned(Math.round(170 * fine), Math.round(110 * fine), (u, v) => { const x = along(u), a = v * TAU, q = side3(x, a), s = Math.sin(a), low = soft3(-.35, -.7, s) * soft3(-.25, .1, x) * soft3(.99, .85, x), k = 1 - low * (.5 + .5 * Math.cos(a * 46)) * .035 - mouth(q[0], q[1]) * .05; return [q[0], q[1] * k, q[2] * k]; }), coat3);
    // a fin: a thin wing whose edges, bend and width run along its length
    const wing3 = (long, wide, tip, back3, bend, bump = 0) => skinned(Math.round(34 * fine), 26, (u, v) => { const e = Math.sqrt(Math.max(0, 1 - u ** 6)), w = (wide + (tip - wide) * u + Math.sin(u * Math.PI) * wide * .22) * e, a = v * TAU, x = Math.cos(a) * w * .5 - back3 * u ** 1.5 + bump * Math.sin(u * 40) * (Math.cos(a) > .5 ? 1 : 0) * (1 - u), t = .032 * (1 - u * .85) * e; return [x, Math.sin(a) * t - bend * u * u, u * long]; }, (x, y, z) => { const st = flow(x * 1.5, z * .4, y + 3); mixed.set('#254d85').lerp(other.set('#7fb0e0'), soft3(.45, .72, st) * .8); return mixed.lerp(other.set('#a9cdf0'), soft3(.6, 1, z / long) * .4); });
    const pair = (geo, s) => { const m = mesh(geo, hide); m.scale.z = s; return m; }, flukeG = wing3(.46, .24, .03, .26, -.05), finG = wing3(.8, .2, .05, .3, .16, .008);
    const tail = new T.Group(); tail.position.x = -1.2; for (const s of [-1, 1]) { const f = pair(flukeG, s); f.position.x = -.06; tail.add(f); } { const root3 = mesh(unit, lidM); root3.scale.set(.13, .034, .05); root3.position.x = -.04; tail.add(root3); }
    const fins = [-1, 1].map(s => { const p = new T.Group(), f = pair(finG, s); f.rotation.y = s * .25; p.position.set(.36, -.17, s * .22); p.add(f); return p; }), crest = mesh(wing3(.13, .17, .02, .13, 0), hide); crest.rotation.x = -Math.PI / 2; crest.position.set(-.38, .22, 0); body.add(crest);
    const eyes = [-1, 1].map(s => { const e = new T.Group(), q = side3(.6, 0), put4 = (m, geo, x, y, z, a, b, c) => { const o = new T.Mesh(geo, m); o.scale.set(a, b, c); o.position.set(x, y, z * s); e.add(o); return o; }; e.position.set(.6, -.055, s * (q[2] - .02)); put4(wet, unit, 0, 0, 0, .052, .046, .04); put4(white, unit, .018, .018, .036, .009, .009, .005); put4(white, unit, -.014, -.012, .038, .0045, .0045, .003); return e; });
    for (const s of [-1, 1]) for (const [r, k, y] of [[.057, .016, 0], [.074, .012, .006]]) { const o = new T.Mesh(new T.TorusGeometry(r, k, 10, 40), lidM); o.scale.set(1.12, .86, .9); o.position.set(.6, -.055 + y, s * (side3(.6, 0)[2] - .012)); o.rotation.y = s * .28; body.add(o); }      // the folds around the eye
    { let sd = 77; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, dots = []; for (let i = 0; i < 230; i++) { const far3 = rnd() < .6, x = far3 ? .1 + (rnd() + rnd() - 1) * .42 : .5 - rnd() * 1.5, a = (rnd() < .5 ? 0 : Math.PI) + (rnd() - .42) * (far3 ? .9 : 1.5) * (rnd() < .5 ? 1 : -1), q = side3(x, a), r = .0025 + rnd() ** 5 * .011; dots.push(part(new T.OctahedronGeometry(1, 1), ['#7cc4ff', '#bfe6ff', '#8f9dff', '#ffffff'][rnd() * 4 | 0], [q[0], q[1] * 1.003, q[2] * 1.003], [r, r, r])); } const o = new T.Mesh(bake(dots), new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(2.2, 2.4, 2.8) })); body.add(o); } body.receiveShadow = false;
    whale = new T.Group(); whale.add(body, tail, ...fins, ...eyes); Object.assign(whale, { tail, fins, eyes, near: 0, fear: 0, blink: 3 }); scene.add(whale);
  }
  // Near the station there is a line that stays clear of the asteroids, the planets and the flight path, and that the usual camera can see. The guest moves along it.
  const NEAR = 1.75, FAR = 4.4, lines = new WeakMap();
  function line(rt) {
    const old = lines.get(rt); if (old?.tall === tall) return old.d;
    const s = at(g, g.len), hard = [...g.rt.rocks.map(r => [r.x, r.y, r.z, r.r]), ...g.bodies.map(b => [b.x, b.y, b.z, b.r])], way3 = g.rt.pts.filter((_, i) => i % 6 === 0), az = baseAz(), p = basePitch(), c = [fit.look.x + Math.sin(az) * Math.cos(p) * fit.d, fit.look.y + Math.sin(p) * fit.d, fit.look.z + Math.cos(az) * Math.cos(p) * fit.d]; let best3 = null, room = -99;
    for (let a = 0; a < 48; a++) for (const up of [-.35, -.15, 0, .2, .4]) {
      const d = [Math.cos(a / 48 * TAU) * Math.cos(up), Math.sin(up), Math.sin(a / 48 * TAU) * Math.cos(up)]; let m = 9, seen = 9;
      for (let r = NEAR; r <= FAR; r += .3) {
        const q = [0, 1, 2].map(i => [s.x, s.y, s.z][i] + d[i] * r), e = c.map((v, i) => v - q[i]), l2 = e[0] ** 2 + e[1] ** 2 + e[2] ** 2;
        for (const h of hard) { m = Math.min(m, Math.hypot(q[0] - h[0], q[1] - h[1], q[2] - h[2]) - h[3]); const k = Math.max(0, Math.min(1, (e[0] * (h[0] - q[0]) + e[1] * (h[1] - q[1]) + e[2] * (h[2] - q[2])) / l2)); seen = Math.min(seen, Math.hypot(q[0] + e[0] * k - h[0], q[1] + e[1] * k - h[1], q[2] + e[2] * k - h[2]) - h[3]); }
        for (const w of way3) m = Math.min(m, Math.hypot(q[0] - w[0], q[1] - w[1], q[2] - w[2]));
      }
      m = Math.min(m, 1.3) + Math.min(seen, .9) - Math.abs(up) * .2; if (m > room) { room = m; best3 = d; }
    }
    lines.set(rt, { d: best3, tall }); return best3;
  }
  const spot = near => { const d = line(g.rt), r = FAR + (NEAR - FAR) * near, s = station.position; return { x: s.x + d[0] * r, y: s.y + d[1] * r, z: s.z + d[2] * r }; };

  function draw3(dt) {                     // dt is 0 while the game is paused
    const on = !!here(); if (whale) whale.visible = on; if (!on) return; if (!whale) make(); const w = whale, q = g.guest; if (w.of !== g) { w.of = g; w.near = q.near; w.fear = 0; }
    const k = 1 - Math.exp(-dt * 1.6); w.near += (q.near - w.near) * k; w.fear += ((q.loud > q.limit ? 1 : 0) - w.fear) * (1 - Math.exp(-dt * 4)); const p = spot(w.near), d = line(g.rt), t = calm ? 0 : clock, j = calm ? 0 : w.fear * .018;
    const cx = cam.position.x - p.x, cz = cam.position.z - p.z, cl = Math.hypot(cx, cz) || 1, want3 = Math.atan2(-(cz / cl - d[2] * .7), cx / cl - d[0] * .7), cutTo = w.scene !== tale.on || w.look3 === undefined, look3 = w.look3 = cutTo ? want3 : turn(w.look3, want3, Math.min(1, dt * 1.5)); w.scene = tale.on;
    w.position.set(p.x + Math.sin(t * 39) * j, p.y + Math.sin(t * .8) * .07 + Math.sin(t * 47) * j, p.z + Math.cos(t * 43) * j); w.rotation.set(Math.sin(t * .6) * .05, look3 + Math.sin(t * .35) * .12, .08 + Math.sin(t * .8 + 1) * .04, 'YZX');      // between the station and the player, so that its eyes show
    w.tail.rotation.z = Math.sin(t * (1.5 + w.fear * 3)) * .3; w.fins.forEach((f, i) => { f.rotation.x = (i ? 1 : -1) * (.35 + Math.sin(t * 1.3) * .22); });
    if ((w.blink -= dt) < -.16) w.blink = 2 + R() * 4; const lid = w.blink < 0 && !calm ? .12 : 1 + w.fear * .18; for (const e of w.eyes) e.scale.set(1, lid, 1);
    if (dt && !calm && R() < .5) { const a = R() * TAU, s = R() * 2 - 1; emit(p.x - Math.cos(a) * .5, p.y + s * .45, p.z + Math.sin(a) * .5, d[0] * .15, .05, d[2] * .15, .04, .09, .14, 2.2, .16); }
  }

  // ---------- The panel, the marks on the build cards, and what the crew says about it ----------
  const waves = n => { const t = el('template', { innerHTML: `<svg viewBox="0 0 ${3 + n * 5} 14" fill="none" stroke-width="2" stroke-linecap="round" aria-hidden="true">${[...Array(n)].map((_, i) => `<path d="M${2 + i * 5} ${4.6 - i * 1.4}q${2.4 + i * .8} ${2.4 + i * 1.4} 0 ${4.8 + i * 2.8}"/>`).join('')}</svg>` }); return t.content.firstElementChild; };
  function cards() { const on = !!here(); for (const k of KINDS) { const c = $('c-' + k); c.querySelector('em')?.remove(); c.title = c.title.replace(/ (Silent|Noise \d)\.$/, '') + (on ? ` ${NOISE[k] ? 'Noise ' + NOISE[k] : 'Silent'}.` : ''); if (on) c.append(el('em', {}, NOISE[k] ? waves(NOISE[k]) : 'silent')); } }
  function hud() {
    const d = here(), off = !d || tale.on || g.over || !$('end').hidden || (onPhone() && !!sel); if (box.hidden !== off) box.hidden = off; if (off) return; const q = g.guest, loud3 = busy(g) && q.loud > q.limit;
    text(name, d.name); box.classList.toggle('loud', loud3); fillBar.style.transform = `scaleX(${q.near.toFixed(3)})`; const n = Math.max(q.limit, Math.min(8, q.loud)); if (dots.n !== n + '/' + q.loud) { dots.n = n + '/' + q.loud; dots.replaceChildren('Noise', ...Array.from({ length: n }, (_, i) => el('i', { className: i < q.loud ? 'on' : '' }))); }
    text(words, loud3 ? 'Too loud. It is backing away.' : q.near >= 1 ? 'It is right beside us.' : busy(g) ? 'Quiet. It is coming closer.' : q.near > .6 ? 'It is close, and listening.' : 'It is watching from a distance.');
  }
  const close3 = () => g.guest.near >= .8;

  // ---------- Questions between waves: asked once in a battle, and the answer is kept for the story ----------
  const asks = () => g.q === undefined ? [] : STORY[g.q].asks || [], due = () => asks().find(a => a.after <= g.wave && g.wave < g.total && !(a.set in g.asked));
  const memory = () => store.get(mine('memory'), {});
  function ask(a) {
    playScene([...(a.before || []), [...a.line, 'guest', null, a.options.map(o => [o.label, o.then])].slice(0, 5)], () => keep(), { end: 'Carry on', pick: n => { g.asked[a.set] = a.options[n].value; store.set(mine('memory'), { ...memory(), [a.set]: a.options[n].value }); keep(); } });
  }
  const soon = (m, tries = 0) => setTimeout(() => { if (g !== m || mode !== 'play' || g.over || tries > 60 || !due()) return; if (tale.on || filmOn || paused || busy(g) || holding || laying || learn.open) return soon(m, tries + 1); ask(due()); }, tries ? 500 : 1600);
  return {
    draw: draw3, cards, hud, memory, at: () => whale?.of === g ? whale.position : spot(g.guest?.near || 0),
    hold(e) { const a = mode === 'play' && !g.over && due(); if (!a) return false; if (busy(g)) { if (e?.isTrusted) say('Finish this wave first. The crew has a question for you.'); } else if (!tale.on) ask(a); return true; },
    see(e) { if (mode !== 'play') return; if (e.e === 'clear' && due()) soon(g); if (e.e === 'scared' && !g.warned) { g.warned = true; const l = STORY[g.q].guest.scared; if (l) radio(l); } },
    radio(wave) { for (const a of asks()) { const o = a.options.find(o => o.value === g.asked[a.set]), l = o?.radio?.[wave]; if (l) radio(l); } },
    outro: lines => { const d = here(); return d ? [...(close3() ? d.close || [] : d.away || []), ...lines] : lines; },
    result: () => { const d = here(); return !d ? '' : close3() ? ` ${d.name} came all the way to the station.` : ` ${d.name} stayed, but farther away. Quieter towers let it come closer.`; },
    lines: q => { const d = STORY[q].guest, all = STORY[q].asks || []; return [d ? [d.scared, ...(d.close || []), ...(d.away || [])].filter(Boolean) : [], ...all.flatMap(a => [[...(a.before || []), a.line], ...a.options.flatMap(o => [o.then, Object.values(o.radio || {})])])]; },
  };
})();
