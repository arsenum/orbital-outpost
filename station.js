// The outpost, built after the station in the films: a wheel of patched armour with twelve spokes, twenty lanterns (one for each core cell) and a reactor under an amber glass dome.
// There are two of it: a light one for battles, and a close one with every plate, pipe and window, which is only built and drawn when the camera comes near.
const OUTPOST = (() => {
  const { loft, turn, rise, bit, tube, spin, both, mast, slab, at, put, lampBall, grit, PAINT, STEEL, IRON, DARK, PIPE, BRASS } = SHAPES, BIG = 3;      // built three times too large and shrunk again, so that the hull's pattern is fine enough for a close look
  const PALE = '#b3ad9f', SAND = '#9c9484', GREY = '#85827a', RUST = '#7a5a45', OCHRE = '#9a7a4e', COAT = [PALE, PAINT, PALE, SAND, PAINT, GREY, PALE, SAND, PAINT, GREY, SAND, STEEL, PALE, PAINT, SAND, GREY, RUST, OCHRE], X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3();
  const random = s => () => (s = s * 16807 % 2147483647) / 2147483647;
  // Plates of many sizes on a turned shape. The profile [radius, height] runs so that its right side is the outside.
  function clad(seed, prof, n, { lift = .012, gap = .05, split = .4, coat = COAT } = {}) {
    const rnd = random(seed * 7919 + 3), out = [];
    for (let k = 1; k < prof.length; k++) {
      const [r0, y0] = prof[k - 1], [r1, y1] = prof[k], dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy), shift = rnd();
      for (let i = 0; i < n; i++) {
        const cuts = rnd() < split ? [[0, .3 + rnd() * .4], [0, 1]] : [[0, 1]], half = cuts.length > 1 ? cuts[0][1] : 1; if (rnd() < gap) continue;
        for (const [u0, u1] of cuts.length > 1 ? [[0, half], [half, 1]] : [[0, 1]]) for (const [v0, v1] of rnd() < split * .6 ? [[0, .5], [.5, 1]] : [[0, 1]]) {
          const u = (u0 + u1) / 2, v = (v0 + v1) / 2, a = (i + shift + v) / n * TAU, r = r0 + dr * u, y = y0 + dy * u, t = lift * (.35 + rnd() ** 2 * 1.3), c = Math.cos(a), s = Math.sin(a), nr = dy / l, ny = -dr / l;
          X.set(-s, 0, c); Y.set(c * nr, ny, s * nr); Z.crossVectors(X, Y); const m = new T.Matrix4().makeBasis(X, Y, Z).scale(new T.Vector3(r * TAU / n * (v1 - v0) * .95, t, l * (u1 - u0) * .95)).setPosition(c * (r + nr * t / 2), y + ny * t / 2, s * (r + nr * t / 2)); out.push({ geo: BOX, col: coat[rnd() * coat.length | 0], m });
        }
      }
    }
    return out;
  }
  const BOX = new T.BoxGeometry(1, 1, 1), around = (n, r, y, f) => [...Array(n)].flatMap((_, i) => { const m = at(0, 0, 0, 0, -i / n * TAU, 0).multiply(at(r, y, 0)); return put(f(i), m); });
  const RIM = [[1.1, -.15], [1.29, -.105], [1.385, -.03], [1.385, .03], [1.29, .09], [1.17, .145], [1.09, .145], [1.06, .115], [1.06, -.12], [1.1, -.15]], HULL = [[.02, -.43], [.17, -.41], [.35, -.31], [.5, -.15], [.55, -.03], [.55, .05], [.48, .14], [.37, .215], [.335, .235]], LIFT = .118, OUT = 1.235, LEAN = -.42;
  const lantern = close => [slab(IRON, 0, .012, 0, .13, .024, .13, .012), slab(SAND, 0, .03, 0, .105, .016, .105, .01), ...(close ? [...both(x => both(z => [stick(BRASS, [x * .042, .03, z * .042], [x * .036, .128, z * .036], .007, .006)])), slab(BRASS, 0, .131, 0, .092, .012, .092, .01), slab(IRON, 0, .142, 0, .055, .014, .055, .008), ...both(x => [bit(IRON, x * .044, .08, 0, .004, .006, .08), bit(IRON, 0, .08, x * .044, .08, .006, .004)]), tube(PIPE, [[-.06, .03, .04], [-.085, .02, .05], [-.1, -.01, .05]], .007)] : [slab(BRASS, 0, .131, 0, .09, .014, .09, .01)])];
  const spoke = (i, close) => {
    const rnd = random(i * 613 + 17), out = [loft(IRON, [[.5, .05, .055], [.58, .04, .04], [1.0, .034, .034], [1.08, .05, .055]], .2)]; if (!close) return [...out, ...[0, 1, 2, 3].map(k => bit(COAT[(i * 3 + k * 2) % 9], .62 + k * .12, 0, 0, .1, .092, .092))];
    for (let k = 0; k < 11; k++) { const x = .565 + k * .046; for (const [y, z, h, d] of [[1, 0, .008, .062], [-1, 0, .008, .062], [0, 1, .066, .008], [0, -1, .066, .008]]) if (rnd() > .14) { const q = .7 + rnd() * .28, t = .036 + rnd() * .008; out.push(bit(COAT[rnd() * COAT.length | 0], x + (rnd() - .5) * .006, y * t, z * t, .043, h * (y ? 1 + rnd() : q), d * (z ? 1 + rnd() : q))); } }
    return [...out, ...both(z => [tube(PIPE, [[.54, .05, z * .03], [.62, .052, z * .026], [.95, .052, z * .026], [1.05, .06, z * .04]], .006), stick(STEEL, [.56, -.046, z * .036], [1.04, -.046, z * .036], .005)]), ...[0, 1, 2, 3, 4, 5].flatMap(k => rnd() < .55 ? [bit('#ffd089', .62 + k * .07, .008, (rnd() < .5 ? -1 : 1) * .0485, .016, .008, .003)] : []), ...grit(i + 500, 7, .6, .98, -.03, .03, .042, .025, [STEEL, GREY, DARK, RUST])];
  };
  function build(close) {
    const n = close ? 76 : 30, rnd = random(99), base = k => k.map(([r, y]) => [r, y]);
    const wheel = [turn(DARK, base(RIM), close ? 96 : 60), ...clad(1, RIM, n, { split: close ? .42 : 0 }), turn(IRON, base(HULL), close ? 64 : 36), ...clad(2, HULL, close ? 42 : 18, { split: close ? .4 : 0, lift: .01 }), ...spin(12, i => spoke(i, close)), ...[...Array(20)].flatMap((_, i) => put(lantern(close), place20(i)))];
    // the reactor's collar, and what hangs below
    wheel.push(turn(BRASS, [[.3, .225], [.35, .225], [.355, .25], [.335, .265], [.3, .265]], 48), turn(STEEL, [[.02, -.8], [.05, -.79], [.06, -.72], [.045, -.7], [.045, -.6], [.085, -.58], [.085, -.5], [.13, -.47], [.13, -.42]], 24), turn(DARK, [[0, -.86], [.02, -.855], [.024, -.8]], 12));
    if (close) {
      wheel.push(...clad(3, [[.05, -.7], [.05, -.6], [.09, -.58], [.09, -.5], [.135, -.47], [.135, -.42]], 14, { lift: .006 }), ...spin(24, i => [bit(IRON, .352, .24, 0, .014, .03, .014)]), ...spin(3, () => [tube(PIPE, [[.1, -.5, .03], [.2, -.47, .03], [.3, -.36, .03]], .012), stick(STEEL, [.09, -.55, -.03], [.4, -.27, -.03], .008)]));
      const pane = (r, y, count, share, nr = 1, w = .012, h = .009) => around(count, r, y, () => rnd() < share ? [bit(rnd() < .8 ? '#ffd089' : '#fff0c8', nr * .014, 0, 0, .004, h, w)] : []);      // lit windows, in rows with gaps
      wheel.push(...pane(1.385, .008, 150, .5), ...pane(1.385, -.012, 150, .35), ...pane(1.06, .05, 120, .4, -1), ...pane(1.06, -.03, 120, .5, -1), ...pane(1.06, -.05, 120, .3, -1), ...pane(.55, .022, 72, .6), ...pane(.55, -.004, 72, .45));
      wheel.push(...spin(40, i => { const a = random(i * 97 + 5), top = at(1.23, .117, 0, 0, 0, -.43); return [...put(grit(i + 400, 6, -.055, .055, -.075, .075, .008, .032, [STEEL, GREY, DARK, SAND, RUST, PIPE]), a() < .5 ? top : at(1.13, .147, 0)), ...(i % 2 ? put(grit(i + 450, 7, -.05, .05, -.09, .09, .008, .035, [STEEL, GREY, DARK, SAND]), at(1.2, -.13, 0, Math.PI, 0, .23)) : []), ...(i % 5 === 2 ? [tube(PIPE, [[1.12, .155, -.09], [1.2, .15, -.05], [1.3, .105, 0], [1.39, .02, .03]], .008), tube(BRASS, [[1.12, .155, -.07], [1.2, .15, -.03], [1.3, .105, .02], [1.39, .02, .05]], .006)] : [])]; }));
      wheel.push(...spin(16, i => put(grit(i + 600, 7, -.05, .05, -.07, .07, .006, .028, [STEEL, GREY, DARK, RUST]), at(.43, .185, 0, 0, 0, -.62))), ...spin(24, i => [slab(i % 3 ? GREY : OCHRE, .552, .01, 0, .03, .07, .02, .006)]));
      // tall lattice masts, and small aerials on the rim
      const tower = (x, y, z, h, w) => [...[0, 1, 2].map(k => stick(STEEL, [x + Math.cos(k * TAU / 3) * w, y, z + Math.sin(k * TAU / 3) * w], [x, y + h, z], .005, .003)), ...[...Array(6)].flatMap((_, j) => { const f = 1 - j / 6, yy = y + h * j / 6, f2 = 1 - (j + 1) / 6; return [0, 1, 2].map(k => stick(IRON, [x + Math.cos(k * TAU / 3) * w * f, yy, z + Math.sin(k * TAU / 3) * w * f], [x + Math.cos((k + 1) * TAU / 3) * w * f2, yy + h / 6, z + Math.sin((k + 1) * TAU / 3) * w * f2], .0025)); }), bit(STEEL, x, y + h * .62, z, .008, .006, w * 4.4), bit(STEEL, x, y + h * .78, z, w * 3, .005, .006), lampBall('#ff5a3c', x, y + h, z, .009)];
      wheel.push(...spin(4, i => [...tower(1.13, .15, 0, [.42, .3, .36, .26][i], .035), rise(GREY, [[.13, .06, .06, 1.13], [.18, .045, .045, 1.13], [.2, .05, .05, 1.13]], .3)], TAU / 24), ...spin(8, i => [...mast(1.33, .06, .09, .1 + (i % 3) * .04), stick(STEEL, [1.385, 0, -.06], [1.5 + (i % 2) * .05, -.015, -.06], .005, .002)], .2), ...tower(0, .47, 0, .5, .03));
    } else wheel.push(stick(STEEL, [0, .47, 0], [0, .97, 0], .012, .004), lampBall('#ff5a3c', 0, .97, 0, .012), ...spin(4, i => [stick(STEEL, [1.13, .14, 0], [1.13, .5, 0], .01, .004)], TAU / 24));
    // the dome's frame, and the reactor inside
    const arc = (h, r) => [...Array(6)].map((_, k) => { const a = k / 5 * TAU / 4 * .97; return [Math.cos(a) * r, .25 + Math.sin(a) * h, 0]; });
    wheel.push(...spin(close ? 20 : 10, i => [tube(i % 5 ? BRASS : IRON, arc(.225, .328), i % 5 ? .0045 : .008)]), ...[.3, .6, .86].map(k => { const a = Math.asin(k); return ringG(BRASS, 0, .25 + k * .225, 0, Math.cos(a) * .328, .005); }), turn(IRON, [[0, .45], [.05, .46], [.05, .475], [.03, .49], [0, .5]].reverse().reverse(), 16));
    wheel.push(turn(DARK, [[.3, .235], [.12, .25], [.09, .27], [.06, .28], [.06, .4], [.09, .42], [.05, .44], [0, .44]], 24), ...(close ? [...spin(8, i => [bit('#ffb04a', .075, .335, 0, .008, .1, .012), stick(STEEL, [.115, .25, 0], [.1, .42, 0], .007), bit(IRON, .2, .252, 0, .1, .02, .03), bit('#ff8a3c', .2, .264, 0, .07, .004, .008)]), ...[.295, .335, .375].map(y => ringG(BRASS, 0, y, 0, .092, .009))] : []));
    const m = mesh(bake(put(wheel, new T.Matrix4().makeScale(BIG, BIG, BIG)))); m.scale.setScalar(1 / BIG); return m;
  }
  const place20 = i => at(0, 0, 0, 0, -(i + .5) / 20 * TAU, 0).multiply(at(OUT, LIFT, 0, 0, 0, LEAN, .86));
  const station = new T.Group(), hub = new T.Group(), cells = [], far = build(false); let near = null;
  // A lantern's light: a dim amber glass with a bright square burning on each side.
  const fire = bake([slab('#7a3d0c', 0, .08, 0, .074, .09, .074, .012), ...[0, 1, 2, 3].flatMap(k => put([...both(s => [bit('#ffcf7a', .0385, .08 + s * .017, 0, .003, .007, .041), bit('#ffcf7a', .0385, .08, s * .017, .003, .027, .007)]), bit('#d27a1e', .0378, .08, 0, .002, .066, .058)], at(0, 0, 0, 0, k * TAU / 4, 0))), bit('#ffcf7a', 0, .126, 0, .04, .003, .04)]), glow = new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(1.9, 1.75, 1.6) });
  for (let i = 0; i < 20; i++) { const m = new T.Mesh(fire, glow); m.applyMatrix4(place20(i)); cells.push(m); hub.add(m); }
  const glass = new T.Mesh(new T.SphereGeometry(.32, 40, 14, 0, TAU, 0, TAU / 4), new T.MeshStandardMaterial({ color: '#c8691a', transparent: true, opacity: .42, roughness: .12, metalness: .1, emissive: '#c25a0c', emissiveIntensity: .42, depthWrite: false })); glass.scale.y = .7; glass.position.y = .25;
  const warm = new T.PointLight('#ffb066', 1.1, 3, 1.8); warm.position.y = .62; hub.add(far, glass); station.add(hub, warm); station.scale.setScalar(.72); scene.add(station);
  function draw(lives, d) {              // d is the camera's distance
    for (let i = 0; i < 20; i++) cells[i].visible = i < lives; hub.rotation.y = clock * .05; const close = d < (near?.visible ? 8.5 : 8); if (close && !near) hub.add(near = build(true)); if (near) near.visible = close; far.visible = !close;
  }
  return { station, draw };
})(), station = OUTPOST.station;
