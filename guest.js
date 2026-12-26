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

  // ---------- The little whale: one body, a tail and two fins that move, and eyes that blink ----------
  const mixed = new T.Color(), other = new T.Color(), skin = (x, y, z) => {      // a pale belly that blends into a blue back with light spots
    const soft3 = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
    mixed.set('#e6f1f8').lerp(other.set('#6ba3cc'), soft3(-.2, -.06, y - x * .06)).lerp(other.set('#4f86b4'), soft3(.12, .36, y)); return mixed.lerp(other.set('#b4d9ee'), soft3(.6, .85, Math.sin(x * 23 + z * 9) * Math.sin(z * 31 - x * 7)) * soft3(0, .1, y));
  };
  let whale = null;
  function make() {
    const hide = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: 0, emissive: '#35566e', emissiveIntensity: .35 }), dark = new T.MeshStandardMaterial({ color: '#0a1420', roughness: .1, metalness: 0 }), white = new T.MeshBasicMaterial({ color: '#ffffff' });
    const shape = [[0, .86], [.13, .85], [.25, .8], [.36, .7], [.44, .54], [.48, .34], [.485, .12], [.46, -.12], [.4, -.38], [.31, -.62], [.22, -.84], [.14, -1.02], [.1, -1.14]], round = through(shape.map(p => [...p, 0])), curve = Array.from({ length: 97 }, (_, i) => new T.Vector2(...round(i / 96))).map(v => (v.x = Math.max(0, v.x), v));
    const body = mesh(bake([part(new T.LatheGeometry(curve.reverse(), 64).rotateZ(-Math.PI / 2), skin, [0, 0, 0], [1, .88, 1])]), hide);
    const tail = new T.Group(), fluke = mesh(bake([...[-1, 1].map(s => part(unit, '#5b93be', [-.2, 0, s * .27], [.16, .035, .32], [0, s * .5, 0])), ball('#5b93be', -.06, 0, 0, .14, .07, .1)]), hide); tail.position.x = -1.1; tail.add(fluke);
    const fins = [-1, 1].map(s => { const p = new T.Group(), f = mesh(bake([part(unit, '#5b93be', [-.12, 0, s * .26], [.15, .035, .32], [0, s * .45, 0])]), hide); p.position.set(.22, -.2, s * .4); p.add(f); return p; });
    const eyes = [-1, 1].map(s => { const e = new T.Group(); e.position.set(.6, .1, s * .345); const ballAt = (m, r, x, y, z) => { const b = new T.Mesh(unit, m); b.scale.setScalar(r); b.position.set(x, y, z); e.add(b); }; ballAt(dark, .1, 0, 0, 0); ballAt(white, .026, .062, .05, s * .062); ballAt(white, .013, .085, -.012, s * .05); return e; });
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
