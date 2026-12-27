// The game on screen: battlefield, effects, camera, controls and interface.
let g, mode = 'menu', mapId = store.get('map', 0), sel = null, holding = null, cur = -1, keyCursor = false, paused = false, speed = 1, mute = store.get('mute', false), auto = store.get('auto', false), rest = 0, autoUp = store.get('autoup', false), upRest = 0;
let bits = [], shake = 0, tall = false, following = false, saved = store.get('save', null), tab = store.get('tab', 'story'), quest = 0, best = store.get('best', {});
if (!MAPS[mapId]) mapId = 0;
if (saved && !MAPS[saved.m]) saved = null; if (!STORY.length && tab !== 'team') tab = 'free'; quest = Math.max(0, Math.min(progress.done, STORY.length - 1));
const V = (x, y, z) => new T.Vector3(x, y, z), up3 = V(0, 1, 0), fwd = V(1, 0, 0), dir = V(), from = V(), probe = V(), tint = new T.Color(), dummy = new T.Object3D(), base = new T.Matrix4(), limb = new T.Matrix4();
sun.position.copy(starlight).multiplyScalar(24);
const CAP = 160;
const inst = (geo, n, mat = solid, cast = true) => { const m = new T.InstancedMesh(geo, mat, n); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
const swarm = {}; for (const k in BUG) { swarm[k] = BUG[k].filter(p => p.length).map(p => inst(bake(p), CAP, FOES[k].icy ? frost : FOES[k].rock ? stone : solid)); for (const m of swarm[k]) m.setColorAt(0, tint.set('#fff')); }
// Gold enemies have the same shapes in gold: every painted part keeps its light and dark, only the colour changes. The material has the settings of `solid`, so it needs no shader of its own.
const goldMat = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .26, metalness: .8 }), 'hull'), gilded = {};
for (const k in swarm) gilded[k] = swarm[k].map(m => { const geo = m.geometry.clone(), c = geo.attributes.color; for (let i = 0; i < c.count; i++) { const l = Math.min(1, .45 + .9 * (c.getX(i) * .3 + c.getY(i) * .59 + c.getZ(i) * .11)); c.setXYZ(i, l, l * .55, l * .06); } const q = inst(geo, 24, goldMat); q.setColorAt(0, tint.set('#fff')); return q; });

// ---------- Particles: a ring buffer the graphics card moves by itself ----------
const DOTS = 26000, dots = { p: new Float32Array(DOTS * 4), v: new Float32Array(DOTS * 4), c: new Float32Array(DOTS * 4), n: 0, lo: 0, hi: 0 };
const dotMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: { value: 0 }, px: { value: 1 } },
  vertexShader: 'attribute vec4 p,v,c; uniform float time,px; varying vec4 k; void main(){ float s=time-p.w,a=s/v.w; if(a<0.||a>=1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;} vec4 q=viewMatrix*vec4(p.xyz+v.xyz*(1.-exp(-2.2*s))/2.2,1.); float f=1.-a; k=vec4(mix(c.rgb,vec3(1.,.9,.75)*max(c.r,max(c.g,c.b)),pow(f,6.)*.8),f*f); gl_Position=projectionMatrix*q; gl_PointSize=clamp(c.w*(.55+.45*f)*px/-q.z,1.2,90.); }',
  fragmentShader: 'varying vec4 k; void main(){ float d=length(gl_PointCoord-.5)*2.; float s=max(0.,1.-d); gl_FragColor=vec4(k.rgb*(s*s*.6+pow(s,6.)*2.)*k.a,1.); }' });
if (onGPU) scene.add(...GPU.objects); else { const geo = new T.BufferGeometry(); for (const k of 'pvc') geo.setAttribute(k, dots[k + 'A'] = new T.BufferAttribute(dots[k], 4).setUsage(T.DynamicDrawUsage)); geo.setAttribute('position', dots.pA); dots.v.fill(1); dots.p.fill(-99); const m = new T.Points(geo, dotMat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); }
function emit(x, y, z, vx, vy, vz, r, gn, b, life, size) {
  if (onGPU) return GPU.emit(x, y, z, vx, vy, vz, r, gn, b, life, size);
  const i = dots.n * 4; dots.p[i] = x; dots.p[i + 1] = y; dots.p[i + 2] = z; dots.p[i + 3] = clock; dots.v[i] = vx; dots.v[i + 1] = vy; dots.v[i + 2] = vz; dots.v[i + 3] = life; dots.c[i] = r; dots.c[i + 1] = gn; dots.c[i + 2] = b; dots.c[i + 3] = size;
  dots.hi = dots.n = dots.n + 1; if (dots.n >= DOTS) { dots.n = dots.lo = 0; dots.hi = DOTS; dots.all = true; }
}
function sendDots() {
  if (dots.all || dots.hi > dots.lo) for (const k of 'pvc') { const a = dots[k + 'A']; dots.all ? a.clearUpdateRanges() : a.addUpdateRange(dots.lo * 4, (dots.hi - dots.lo) * 4); a.needsUpdate = true; }
  dots.all = false; dots.lo = dots.hi = dots.n;
}
const R = Math.random, rgb = { fire: [5, 1.7, .35], ember: [2.6, .7, .12], ice: [.5, 1.7, 3.2], blue: [.5, 1.2, 3.4], smoke: [.1, .085, .08], gold: [4, 2.2, .7] };
function burst(o, n, v, col, life, size, dx = 0, dy = 0, dz = 0) {   // an uneven ball of sparks that keeps some of its parent's motion
  if (calm) n = Math.ceil(n / 6);
  for (let i = 0; i < n; i++) { const u = R() * 2 - 1, a = R() * TAU, q = Math.sqrt(1 - u * u), s = v * (.15 + R() * R() * 1.2), k = .5 + R() * .7; emit(o.x, o.y, o.z, q * Math.cos(a) * s + dx, u * s + dy, q * Math.sin(a) * s + dz, col[0] * k, col[1] * k, col[2] * k, life * (.4 + R() * .8), size * (.5 + R())); }
}

// ---------- The battlefield ----------
const field = new T.Group(); scene.add(field);
const rockGeo = [1, 2, 3].map(bigRock), rockMesh = rockGeo.map(q => inst(q, 24, stone)), belt = new T.Group(); scene.add(belt);
// Each ring goes round at its own speed (turns per second times 2 pi), the inner ones fastest: inner stones, outer stones, ice, and the far rocks.
const DRIFT = [.011, .0065, .009, .0018];
{ // a thin drifting belt of small rocks around the battle, and far larger ones in the distance
  const N = lite ? 220 : 420, geo = bake([rock(1, 77, undefined, undefined, undefined, lite ? 2 : tablet ? 3 : 5)]), rings = [0, 1, 3].map(k => Object.assign(new T.InstancedMesh(geo, stone, N), { count: 0, frustumCulled: false, userData: { v: DRIFT[k] } })); let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { const far = i > N * .714, w = rnd() * TAU, r = far ? 34 + rnd() * 50 : 10.5 + rnd() * 8, k = far ? .15 + rnd() ** 4 * 1.5 : .02 + rnd() ** 5 * .16; dummy.position.set(Math.cos(w) * r, (rnd() + rnd() - 1) * (far ? 9 : 1.6), Math.sin(w) * r); dummy.rotation.set(rnd() * 9, rnd() * 9, 0); dummy.scale.set(k, k * (.6 + rnd() * .4), k * (.7 + rnd() * .5)); dummy.updateMatrix(); const a = rings[far ? 2 : r < 13.8 ? 0 : 1]; a.setMatrixAt(a.count++, dummy.matrix); }
  belt.add(...rings);
  const c = new T.InstancedMesh(bake(iceRock(1, 41, 9, lite ? 2 : 5)), frost, lite ? 40 : 70); for (let i = 0; i < c.count; i++) { const w = rnd() * TAU, r = 10.5 + rnd() * 9, k = .03 + rnd() ** 4 * .16; dummy.position.set(Math.cos(w) * r, (rnd() + rnd() - 1) * 1.8, Math.sin(w) * r); dummy.rotation.set(rnd() * 9, rnd() * 9, 0); dummy.scale.setScalar(k); dummy.updateMatrix(); c.setMatrixAt(i, dummy.matrix); } c.frustumCulled = false; c.userData.v = DRIFT[2]; belt.add(c);
}
const lineMat = shader('line', { transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: { value: 0 }, col: { value: new T.Color() }, len: { value: 1 }, spot: { value: new T.Vector4() }, pw: { value: 1 } },
  vertexShader: 'varying vec2 vUv; varying vec3 w; void main(){vUv=uv;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform float time,len,pw; uniform vec3 col; uniform vec4 spot; varying vec2 vUv; varying vec3 w; void main(){ float d=vUv.x*len, b=fract(vUv.y), f=fract(d*.16-time*.13+b*37.), dash=smoothstep(0.,.8,f)*(1.-smoothstep(.86,1.,f))*step(1.,vUv.y); float hit=spot.w>0.?1.-smoothstep(spot.w-.06,spot.w+.06,distance(w,spot.xyz)):0.; vec3 k=col*(.5+dash*1.1)*pw; k=mix(k,(col*.4+vec3(.35,.6,.9))*(.7+dash*1.3)*(.25+.75*pw),hit*step(1.,vUv.y)); gl_FragColor=vec4(k*b*smoothstep(0.,.06,vUv.x)*(1.-smoothstep(.97,1.,vUv.x)),1.); }' });
// The flight path, drawn like the field of a magnet: many faint lines that run along the route, close together where gravity is strong and far apart where it is weak, and closed loops around each planet.
// uv.x is the way along a line. The whole part of uv.y is 1 for the route and 0 for the loops, the rest is how bright the line is.
function fieldLines(g) {
  const at = [], uv = [], pts = g.rt.pts, last = pts.length - 1, N = 420, put = (line, v) => { for (let i = 1; i < line.length; i++) for (const k of [i - 1, i]) { at.push(...line[k]); uv.push(k / (line.length - 1), v); } }, rnd = () => Math.random();
  const spine = Array.from({ length: N + 1 }, (_, i) => { const p = pts[Math.round(i / N * last)], a = pts[Math.max(0, Math.round(i / N * last) - 3)], b = pts[Math.min(last, Math.round(i / N * last) + 3)], x = b[0] - a[0], z = b[2] - a[2], l = Math.hypot(x, z) || 1, q = pull(g, { x: p[0], y: p[1], z: p[2] }), s = i / N; return { p, x: z / l, z: -x / l, w: Math.min(1.3, Math.max(.2, .17 / Math.sqrt(Math.hypot(q.x, q.y, q.z)))) * (1 + .7 * Math.max(0, 1 - s / .12)) * Math.min(1, .12 + (1 - s) / .07) }; });
  for (let i = 1; i < N; i++) spine[i].w = (spine[i - 1].w * 3 + spine[i].w) / 4;
  for (const [n, r] of [[1, 0], [5, .34], [7, .68], [9, 1]]) for (let j = 0; j < n; j++) { const t = (j + r) / n * TAU, c = Math.cos(t) * r, u = Math.sin(t) * r * .7; put(spine.map(o => [o.p[0] + o.x * c * o.w, o.p[1] + u * o.w, o.p[2] + o.z * c * o.w]), 1 + (r ? .62 - .42 * r : .8) + rnd() * .03); }
  const map = MAPS[g.m], field = (x, y, z) => { let a = 0, b = 0, c = 0; for (const o of g.bodies) { const X = x - o.x, Y = y - o.y, Z = z - o.z, l = Math.hypot(X, Y, Z) || 1, k = mass(map, o) / l ** 3, d = 3 * Y / (l * l); a += k * d * X; b += k * (d * Y - 1); c += k * d * Z; } const l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
  for (const o of g.bodies) for (const [tilt, n] of [[.72, 12], [.56, 12], [.43, 10]]) for (let j = 0; j < n; j++) {      // from pole to pole: each step follows the field of all bodies together
    const w = (j + tilt) / n * TAU, line = []; let p = [o.x + Math.cos(w) * Math.sin(tilt) * o.r * 1.03, o.y + Math.cos(tilt) * o.r * 1.03, o.z + Math.sin(w) * Math.sin(tilt) * o.r * 1.03];
    for (let i = 0; i < 260; i++) { line.push(p); const d = field(...p), h = .035 * o.r + .02 * i ** .5, m = field(p[0] + d[0] * h / 2, p[1] + d[1] * h / 2, p[2] + d[2] * h / 2); p = [p[0] + m[0] * h, p[1] + m[1] * h, p[2] + m[2] * h]; if (i > 4 && g.bodies.some(q => Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z) < q.r)) break; }
    put(line, .3 + tilt * .4);
  }
  return new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(at, 3)).setAttribute('uv', new T.Float32BufferAttribute(uv, 2)).setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(at.length), 3));
}
const grid = new T.Mesh(new T.CircleGeometry(16, 96).rotateX(-Math.PI / 2), shader('grid', { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
  vertexShader: 'varying vec3 w; void main(){w=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 w; float ln(float v,float k){float f=abs(fract(v-.5)-.5)/fwidth(v);return (1.-min(f,1.))*k;} void main(){ float r=length(w.xz), a=atan(w.z,w.x)/6.28318*24.; float k=max(ln(r*.5,.5),ln(a,.35)*step(2.,r)); gl_FragColor=vec4(vec3(.22,.42,.7)*k*.32*smoothstep(16.,5.,r),1.); }' })); scene.add(grid);
const stems = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#2c5488', transparent: true, opacity: .32, depthWrite: false, blending: T.AdditiveBlending })); stems.frustumCulled = false; scene.add(stems);
const pads = inst(new T.RingGeometry(.3, .345, 40).rotateX(-Math.PI / 2), 24 + PAD.most, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }), false); pads.receiveShadow = false; pads.setColorAt(0, tint);
let path = null, shades = new T.Group(); scene.add(shades);
const decks = inst(bake(DECK), PAD.most);
// The asteroids that towers stand on turn slowly where they are, each at its own pace, all against the way the planet turns. Nothing on them moves: towers stay upright and in place. Made platforms stay still.
let turning = [];
const lie = (r, i) => { const v = -(.07 + (i * .618 % 1) * .055); dummy.position.set(r.x, r.y, r.z); dummy.rotation.set(0, r.turn + (calm ? 0 : clock * v), 0); dummy.scale.setScalar(r.r); dummy.updateMatrix(); };
function turnRocks() { if (calm) return; for (const [q, k, r, i] of turning) { lie(r, i); q.setMatrixAt(k, dummy.matrix); } for (const q of rockMesh) q.instanceMatrix.needsUpdate = true; }
function setRocks() {                    // the asteroids and platforms that are there now
  const n = [0, 0, 0], drop = [], m = MAPS[g.m]; let c = 0; turning = [];
  g.rt.rocks.forEach((r, i) => { if (r.gone || r.off) return; if (r.made) { dummy.position.set(r.x, r.y, r.z); dummy.rotation.set(0, r.turn, 0); dummy.scale.setScalar(r.r); dummy.updateMatrix(); decks.setMatrixAt(c++, dummy.matrix); } else { lie(r, i); turning.push([rockMesh[r.look], n[r.look], r, i]); rockMesh[r.look].setMatrixAt(n[r.look]++, dummy.matrix); } if (!m.bodies.some(b => Math.hypot(b.x - r.x, b.z - r.z) < b.r)) drop.push(r.x, r.y, r.z, r.x, 0, r.z); });
  rockMesh.forEach((q, i) => { q.count = n[i]; q.instanceMatrix.needsUpdate = true; });
  stems.geometry.dispose(); stems.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(drop, 3));
  decks.count = c; decks.instanceMatrix.needsUpdate = true;
}
function setField() {                    // lays out the current system
  const m = MAPS[g.m]; showSky(m.sky); sun.color.set(m.sun); lineMat.uniforms.col.value.set(m.neon).lerp(new T.Color('#8fb0e6'), .4); lineMat.uniforms.len.value = g.len; if (onGPU) GPU.system(m);
  if (path) { scene.remove(path); path.geometry.dispose(); }
  path = new T.LineSegments(fieldLines(g), lineMat); path.frustumCulled = false; path.renderOrder = 2; scene.add(path);
  setRocks();
  shades.clear(); for (const b of m.bodies) { const s = new T.Mesh(new T.SphereGeometry(b.r * .97, 32, 20), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); s.position.set(b.x, b.y, b.z); s.castShadow = true; shades.add(s); }   // planets cast real shadows on the rocks
  const e = at(g, g.len); station.position.set(e.x, e.y, e.z); resize();
}

// ---------- Camera: frames the whole system between the panels, then drag, zoom or follow ----------
const view = { az: 0, tilt: 0, zoom: 1 }, fit = { d: 20, look: V() }, eye = { d: 34, look: V(), az: 0, p: .5 };
const basePitch = () => tall ? .85 : .52, baseAz = () => tall ? Math.PI / 2 : 0, pitch = () => Math.max(-1.35, Math.min(1.45, basePitch() + view.tilt));
function aim(d, l, az, p) { cam.position.set(l.x + Math.sin(az) * Math.cos(p) * d, l.y + Math.sin(p) * d, l.z + Math.cos(az) * Math.cos(p) * d); cam.lookAt(l); cam.updateMatrixWorld(); }
const onPhone = () => innerWidth <= 780 || innerHeight <= 500; let dockH = 116;
// On a phone the time controls and Start wave sit at the top, and the other buttons open from the last cell of the build panel.
function arrange() {
  const on = onPhone(); if (document.body.classList.contains('phone') === on) return; document.body.classList.toggle('phone', on); document.body.classList.remove('more');
  if (on) { $('bar').append($('go'), $('time')); document.body.append($('tools')); $('tools').append($('ver'), $('perf')); } else { $('dock').prepend($('time')); $('dock').append($('go')); $('bar').append($('tools')); document.body.append($('ver')); }
  $('tools').classList.toggle('panel', on);
}
function resize() {
  arrange();
  const w = innerWidth, h = innerHeight; if (!w || !h || !g) return;
  tall = h > w * .95; gl.setPixelRatio(Math.min(devicePixelRatio || 1, quality, Math.max(1, Math.sqrt((matchMedia('(pointer: coarse)').matches ? 3.2e6 : 9e6) / (w * h))))); gl.setSize(w, h, false);      // a tablet's whole screen in full detail takes 400 MB; this much looks the same and takes half
  const r = Math.min(devicePixelRatio || 1, 2); tags.width = w * r; tags.height = h * r; tx.setTransform(r, 0, 0, r, 0, 0);
  film.setSize(cv.width, cv.height); for (const l of chain) for (const q of [l.a, l.b]) q.setSize(Math.max(2, cv.width / l.div | 0), Math.max(2, cv.height / l.div | 0)); for (const q of soft) q.setSize(cv.width / 2 | 0, cv.height / 2 | 0); deepT.setSize(cv.width / 2 | 0, cv.height / 2 | 0); for (const q of streak) q.setSize(Math.max(2, cv.width / 8 | 0), Math.max(2, cv.height / 8 | 0));
  cam.aspect = w / h; cam.updateProjectionMatrix();
  const box = id => $(id).getBoundingClientRect(); let L = 24, Q = 24, A = box('bar').bottom + 14, B = h - 30;   // the part of the screen no panel covers
  if (mode === 'menu') { A = 30; if (w > 780) L = box('menu').right + 20; else B = box('menu').top - 6; } else { const q = $('dock').getBoundingClientRect(); if (q.height) dockH = h - q.top; document.body.style.setProperty('--dock', dockH + 'px'); B = h - dockH - 14; }
  const c = [], l = V(); for (let i = 0; i < g.rt.pts.length; i += 14) c.push(g.rt.pts[i]); for (const q of g.rt.rocks) c.push([q.x - .5, q.y + 1.1, q.z], [q.x + .5, q.y + 1.1, q.z], [q.x - .6, q.y - .5, q.z + .4], [q.x + .6, q.y - .5, q.z + .4]);
  let d = 24; const k = Math.tan(cam.fov * Math.PI / 360);
  for (let i = 0; i < 40; i++) {
    aim(d, l, baseAz(), basePitch()); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const q of c) { probe.set(...q).project(cam); x0 = Math.min(x0, probe.x); x1 = Math.max(x1, probe.x); y0 = Math.min(y0, probe.y); y1 = Math.max(y1, probe.y); }
    const sx = (Q - L) / w * -1, sy = (B + A) / h - 1, wide = (x1 - x0) / 2 / ((w - L - Q) / w), high = (y1 - y0) / 2 / ((B - A) / h);
    d *= 1 + (Math.max(wide, high) - 1) * .7; const mx = (x0 + x1) / 2 - sx, my = (y0 + y1) / 2 + sy;
    l.addScaledVector(dir.setFromMatrixColumn(cam.matrix, 0), mx * d * k * cam.aspect * .7).addScaledVector(dir.setFromMatrixColumn(cam.matrix, 1), my * d * k * .7);
  }
  fit.d = d; fit.look.copy(l);
}
const moved = () => view.az || view.tilt || view.zoom !== 1 || following;
// ---------- Action camera: finds the biggest fight, glides there, and slows time for the big kills ----------
const film3 = { on: false, k: 0, acts: [], who: null, x: 0, y: 0, z: 0, held: 0, az: .5, d: 6, pace: 1, slow: 0, deep: 0, rest: 0, back: 0, sway: 0, p: .32, az0: 0, went: 0 };
function note(e, w) { film3.acts.push({ x: e.x, y: e.y, z: e.z, w }); if (film3.acts.length > 90) film3.acts.shift(); }
function slowdown(e, len, pace) {        // time slows and the camera commits to this one explosion
  if (!film3.on || calm || film3.rest > 0 || team.on) return; film3.slow = len; film3.deep = pace; film3.rest = len + 5; film3.who = null; film3.x = e.x; film3.y = e.y; film3.z = e.z; film3.d = pace < .25 ? 6 : 4.6; film3.held = -len; frameUp();
}
const loud = p => { let s = 0; for (const a of film3.acts) { const d2 = (a.x - p.x) ** 2 + (a.y - p.y) ** 2 + (a.z - p.z) ** 2; if (d2 < 16) s += a.w * Math.exp(-d2 / 4); } return s; };
function frameUp() {                     // picks a side where no rock or planet blocks the view, planet in the background if possible
  const b = g.bodies[0], out = Math.atan2(film3.x - b.x, film3.z - b.z), d = film3.d, free3 = az => { const c = { x: film3.x + Math.sin(az) * .94 * d, y: film3.y + .34 * d, z: film3.z + Math.cos(az) * .94 * d }; let m = clear(g, c, film3) ? 9 : 0; for (const r of [...g.rt.rocks.filter(r => !r.gone), station.position]) { const dx = film3.x - c.x, dy = film3.y - c.y, dz = film3.z - c.z, k = Math.max(0, Math.min(.86, ((r.x - c.x) * dx + (r.y + .3 - c.y) * dy + (r.z - c.z) * dz) / (d * d))), q = Math.hypot(c.x + dx * k - r.x, c.y + dy * k - r.y - .3, c.z + dz * k - r.z); m = Math.min(m, q - .85); } return m; };
  let best2 = -99; for (const o of [.55, -.55, 1, -1, .15, 1.5, -1.5, 2.1, -2.1, 3]) { const s = Math.min(.5, free3(out + o)) - Math.abs(o) * .05; if (s > best2) { best2 = s; film3.az = out + o; } } film3.sway = R() < .5 ? -1 : 1;
}
// A story scene: tries many sides and heights, and takes the one where no rock stands before the subject or close to the lens, also not after the glide. R is the subject's radius.
const GLIDE = .3;
function frameScene(R, tilt = .32) {
  const f = film3, d = f.d * (tall ? 1.35 : 1), rocks3 = [...g.rt.rocks.filter(r => !r.gone).map(r => [r.x, r.y + .1, r.z, r.r * 1.15 + .15]), ...(Math.hypot(f.x - station.position.x, f.z - station.position.z) > .2 ? [[station.position.x, station.position.y, station.position.z, 1.4]] : [])], sunA = Math.atan2(starlight.x, starlight.z);
  let hoop = null; world.traverse(o => { if (o.material?.uniforms?.ringOn?.value) hoop = o.material.uniforms; });
  const veiled = (az, p) => {            // does a planet's ring hang between the camera and the subject
    if (!hoop || R > 1.6) return 0; const N = hoop.ringN.value, C = hoop.C.value, K = hoop.K.value; from.set(f.x - C.x, f.y - C.y, f.z - C.z); dir.set(Math.sin(az) * Math.cos(p), Math.sin(p), Math.cos(az) * Math.cos(p)).multiplyScalar(d); const b = dir.dot(N); if (Math.abs(b) < 1e-4) return 0; const t = -from.dot(N) / b; if (t < -.2 || t > 1) return 0; const r = from.addScaledVector(dir, t).length() / K; return r > 17 && r < 33 ? 1.2 : 0;
  };
  const free4 = (az, p) => {
    const c = { x: f.x + Math.sin(az) * Math.cos(p) * d, y: f.y + Math.sin(p) * d, z: f.z + Math.cos(az) * Math.cos(p) * d }; let m = 9; for (const b of g.bodies) if (Math.hypot(b.x - f.x, b.y - f.y, b.z - f.z) > .1) m = Math.min(m, Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z) - b.r - .6); if (m > 0 && R < 1.6 && !clear(g, c, f)) m = -1;
    for (const [x, y, z, r] of rocks3) { const l = Math.hypot(x - c.x, y - c.y, z - c.z); if (l < r + .3) return -9; if (l > d + R) continue; const a = Math.acos(Math.max(-1, Math.min(1, ((x - c.x) * (f.x - c.x) + (y - c.y) * (f.y - c.y) + (z - c.z) * (f.z - c.z)) / l / d))) - Math.asin(Math.min(1, r / l)); if (Math.hypot(x - f.x, y - f.y, z - f.z) > .1) m = Math.min(m, a - Math.asin(Math.min(1, R / d)) * .9, l < d * .5 ? a - .3 : 9); } return m;
  };
  let top3 = -99; for (let i = 0; i < 48; i++) for (const p of [tilt, .32, .12, .55, -.15, .85, -.45, 1.1]) for (const s of [1, -1]) { const az = i / 48 * TAU, q = Math.min(.06, free4(az, p), free4(az + s * GLIDE / 2, p), free4(az + s * GLIDE, p)) * 25 - veiled(az + s * GLIDE / 2, p) - Math.abs(p - tilt) * .3 + Math.cos(az + s * GLIDE / 2 - sunA - s * .8) * .3; if (q > top3) { top3 = q; f.az = f.az0 = az; f.p = p; f.sway = s; } } f.went = 0; openView(R, d);
}
// Whatever still stands in the way is left out of this shot: asteroids with their towers, and small rocks of the belt. closeView brings them back.
const beltWas = belt.children.map(q => q.instanceMatrix.array.slice());
function openView(R, d) {
  const f = film3, eyes = [0, .5, 1].map(k => { const a = f.az0 + f.sway * GLIDE * k; return [f.x + Math.sin(a) * Math.cos(f.p) * d, f.y + Math.sin(f.p) * d, f.z + Math.cos(a) * Math.cos(f.p) * d]; });
  const blocks = (x, y, z, r) => Math.hypot(x - f.x, y - f.y, z - f.z) > .1 && eyes.some(c => { const X = x - c[0], Y = y - c[1], Z = z - c[2], l = Math.hypot(X, Y, Z); if (l < r + .5) return true; if (l > d + R) return false; const a = Math.acos(Math.max(-1, Math.min(1, (X * (f.x - c[0]) + Y * (f.y - c[1]) + Z * (f.z - c[2])) / l / d))) - Math.asin(Math.min(1, r / l)); return a < Math.asin(Math.min(1, R / d)) || (l < d * .55 && a < .45); });
  for (const r of g.rt.rocks) r.off = blocks(r.x, r.y, r.z, r.r * 1.25); setRocks(); shade(R < 1.6 ? f : null);
  belt.children.forEach((q, n) => { const m = q.instanceMatrix.array, c = Math.cos(q.rotation.y), s = Math.sin(q.rotation.y); m.set(beltWas[n]); for (let i = 0; i < q.count; i++) { const o = i * 16, x = m[o + 12], z = m[o + 14]; if (blocks(x * c + z * s, m[o + 13], z * c - x * s, Math.hypot(m[o], m[o + 1], m[o + 2]) * 1.3)) m.fill(0, o, o + 12); } q.instanceMatrix.needsUpdate = true; });
}
// Shadows for a close-up: the same map covers only the subject, so that every plate throws a sharp one.
function shade(p) {
  const s = sun.shadow, w = p ? 2.6 : 11; sun.target.position.set(p?.x || 0, p?.y || 0, p?.z || 0); sun.position.copy(starlight).multiplyScalar(24).add(sun.target.position); sun.target.updateMatrixWorld(); s.normalBias = p ? .008 : .03; s.bias = p ? -.0003 : -.0006; Object.assign(s.camera, { left: -w, right: w, top: w, bottom: -w }); s.camera.updateProjectionMatrix(); s.needsUpdate = true;
}
function closeView() { shade(null); for (const r of g.rt.rocks) r.off = false; setRocks(); belt.children.forEach((q, n) => { q.instanceMatrix.array.set(beltWas[n]); q.instanceMatrix.needsUpdate = true; }); }
function direct(dt) {
  if (tale.on) { film3.went += dt; film3.az = film3.az0 + film3.sway * GLIDE * (1 - Math.exp(-film3.went * .09)); film3.pace = 1; film3.k += (1 - film3.k) * (1 - Math.exp(-dt * 6)); return; }
  const f = film3; f.rest -= dt; f.slow = Math.max(0, f.slow - dt); f.pace += ((f.slow > 0 ? f.deep : 1) - f.pace) * (1 - Math.exp(-dt * (f.slow > 0 ? 14 : 3))); if (!f.slow && f.pace > .97) f.pace = 1;
  for (const a of f.acts) a.w *= Math.exp(-dt * f.pace / 1.6); f.acts = f.acts.filter(a => a.w > .04); f.k += ((f.on ? 1 : 0) - f.k) * (1 - Math.exp(-dt * 3)); f.back = Math.max(0, f.back - dt); if (!f.on) return;
  f.held += dt; f.az += dt * .07 * f.sway * f.pace; if (f.who?.hp > 0) { f.x = f.who.x; f.y = f.who.y; f.z = f.who.z; } else if (f.who) { f.who = null; }
  if (f.held < 3.2) return;
  const now = loud(f) + (f.who ? FOES[f.who.k].r : 0); let top3 = null, s = 0;
  for (const o of g.foes) { const q = loud(o) + FOES[o.k].r * (o.k === 'boss' ? 5 : o.k === 'comet' ? 4 : 1) + (o.d / g.len) * .8; if (q > s && clear(g, o, { x: o.x + (o.x - g.bodies[0].x), y: o.y + 2, z: o.z + (o.z - g.bodies[0].z) })) { s = q; top3 = o; } }
  if (top3 ? (s > now * 1.5 + .4 || !f.who || f.held > 9) : f.held > 9) {
    f.held = 0; f.who = top3; const o = top3 || (g.towers.length ? g.towers[Math.floor(R() * g.towers.length)] : station.position); f.x = o.x; f.y = o.y; f.z = o.z; f.d = !top3 ? 6.5 : top3.k === 'boss' ? 6.5 : 4.4 + R() * 1.2; frameUp();
  }
}
function action(on) {
  if (on === film3.on || (on && mode !== 'play')) return; film3.on = on; film3.slow = 0; film3.back = 1.6; document.body.classList.toggle('film', on); if (on) { holding = null; cur = -1; film3.held = 99; film3.who = null; film3.acts.length = 0; unpick(); $('strategy').focus({ preventScroll: true }); } else show();
}
function shoot(dt) {                     // moves the camera smoothly to where it should be
  direct(dt);
  const q = calm ? 1 : 1 - Math.exp(-dt * 5), who = following && sel, d = (who ? 7 : fit.d) * view.zoom;
  if (film3.on) {
    const f = film3, s = calm ? 1 : 1 - Math.exp(-dt * (f.slow ? 3.2 : 1.9)); eye.d += (f.d * (f.slow ? .82 : 1) * (tall ? 1.35 : 1) - eye.d) * s; eye.look.lerp(probe.set(f.x, f.y, f.z), Math.min(1, s * 1.5)); eye.az += Math.atan2(Math.sin(f.az - eye.az), Math.cos(f.az - eye.az)) * s; eye.p += ((tale.on ? f.p : .32) - eye.p) * s;
    const j = calm || tale.on ? 0 : shake * .05;      // no movement by hand: Arsen wants a steady picture, and in a scene nothing at all may shake it
    aim(eye.d, dir.copy(eye.look).add(probe.set(Math.sin(clock * 27) * j, Math.cos(clock * 23) * j, Math.sin(clock * 19) * j)), eye.az, eye.p); return;
  }
  const home3 = calm ? 1 : film3.back > 0 ? 1 - Math.exp(-dt * 4) : 1; eye.az += Math.atan2(Math.sin(baseAz() + view.az - eye.az), Math.cos(baseAz() + view.az - eye.az)) * home3; eye.p += (pitch() - eye.p) * home3;
  eye.d += (d - eye.d) * q; eye.look.lerp(who ? probe.set(who.x, who.y, who.z) : fit.look, q);
  const sway = calm ? 0 : mode === 'menu' ? Math.sin(clock * .12) * .3 : Math.sin(clock * .1) * .02, j = calm ? 0 : shake * .045;
  aim(eye.d, dir.copy(eye.look).add(probe.set(Math.sin(clock * 26) * j, Math.cos(clock * 21) * j, 0)), eye.az + sway, eye.p);
}

// ---------- Film look: glow, wide lens streaks, grain ----------
const half = { type: T.HalfFloatType, depthBuffer: false }, film = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }), chain = [2, 4, 8, 16, 32].map(div => ({ div, a: new T.WebGLRenderTarget(4, 4, half), b: new T.WebGLRenderTarget(4, 4, half) })), streak = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, half));
const shock = [0, 1, 2].map(() => ({ value: new T.Vector4(0, 0, 0, 0) })), rays = { value: new T.Vector3() }, asp = { value: 1 };   // shockwaves that bend the picture, and the sun's place on screen
const pass = (name, uniforms, body) => shader(name, { depthTest: false, depthWrite: false, uniforms, vertexShader: QUAD, fragmentShader: 'varying vec2 vUv;' + body }), tex = t => ({ value: t.texture });
const bright = pass('bright', { t: { value: null }, px: { value: new T.Vector2() }, cut: { value: 1 } }, 'uniform sampler2D t;uniform vec2 px;uniform float cut;void main(){vec3 c=vec3(0.);for(int i=-1;i<2;i+=2)for(int j=-1;j<2;j+=2)c+=min(texture2D(t,vUv+vec2(i,j)*px).rgb,vec3(14.));c*=.25;float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*max(0.,m-cut)/max(m,.001),1.);}');
const blur = pass('blur', { t: { value: null }, px: { value: new T.Vector2() } }, 'uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,vUv).rgb*.227;c+=(texture2D(t,vUv+px*1.385).rgb+texture2D(t,vUv-px*1.385).rgb)*.316;c+=(texture2D(t,vUv+px*3.231).rgb+texture2D(t,vUv-px*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
const deepT = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }), soft = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, half));   // distance to the camera, and a blurred copy of the picture
const deepMat = onGPU ? GPU.depth() : new T.ShaderMaterial({ vertexShader: 'varying float z; void main(){ vec4 q=vec4(position,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nq=modelViewMatrix*q; z=-q.z; gl_Position=projectionMatrix*q; }', fragmentShader: 'varying float z; void main(){ gl_FragColor=vec4(vec3(z/100.),1.); }' });
function focusPass() {                   // depth of field, only while the action camera runs
  scene.traverse(o => { if (o.castShadow && o.isMesh) o.layers.enable(1); }); const was = scene.background; scene.background = null; scene.overrideMaterial = deepMat; cam.layers.set(1); const sh = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false;
  gl.setClearColor('#ffffff', 1); gl.setRenderTarget(deepT); gl.render(scene, cam); gl.setRenderTarget(null); gl.setClearColor('#000000', 1); scene.background = was; scene.overrideMaterial = null; cam.layers.set(0); gl.shadowMap.autoUpdate = sh;
  const w = 1 / soft[0].width, h = 1 / soft[0].height; smear(film, soft[0], w * 1.4, 0); smear(soft[0], soft[1], 0, h * 1.4); smear(soft[1], soft[0], w * .8, h * .8); smear(soft[0], soft[1], w * .8, -h * .8);
}
const lens = pass('lens', { deep: tex(deepT), blurred: tex(soft[1]), focus: { value: 5 }, dof: { value: 0 }, t: tex(film), a: tex(chain[0].a), b: tex(chain[1].a), c: tex(chain[2].a), d: tex(chain[3].a), e: tex(chain[4].a), s: tex(streak[0]), time: { value: 0 }, w0: shock[0], w1: shock[1], w2: shock[2], rays, asp }, `uniform sampler2D t,a,b,c,d,e,s,deep,blurred;uniform float time,focus,dof,asp;uniform vec4 w0,w1,w2;uniform vec3 rays;
  vec2 push(vec4 w){vec2 q=(vUv-w.xy)*vec2(asp,1.);float l=length(q),d=(l-w.z)/(.012+w.z*.16);return -q/max(l,.001)*exp(-d*d)*w.w/vec2(asp,1.);}
  float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  void main(){ vec2 v=vUv-.5; float r=dot(v,v); vec2 bend=push(w0)+push(w1)+push(w2),at=vUv+bend,o=v*r*.0045+bend*.05;
    vec3 k=vec3(texture2D(t,at+o).r,texture2D(t,at).g,texture2D(t,at-o).b);
    if(dof>.01){ vec2 px=1.2/vec2(textureSize(deep,0)); float m=0.; for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) m+=smoothstep(.22,.8,abs(texture2D(deep,vUv+vec2(i,j)*px).r*100.-focus)/focus); k=mix(k,texture2D(blurred,vUv).rgb,dof*m/9.); }
    k+=texture2D(a,vUv).rgb*.22+texture2D(b,vUv).rgb*.26+texture2D(c,vUv).rgb*.26+texture2D(d,vUv).rgb*.24+texture2D(e,vUv).rgb*.2+texture2D(s,vUv).rgb*vec3(.35,.55,1.)*.22;
    if(rays.z>.001){ vec3 g=vec3(0.); vec2 st=(rays.xy-vUv)/18.,p=vUv,z=(rays.xy-vUv)*vec2(asp,1.); float f=1.; for(int i=0;i<16;i++){p+=st;g+=texture2D(c,p).rgb*f;f*=.93;} k+=g*vec3(1.,.8,.58)*rays.z*exp(-dot(z,z)*2.6); }
    float y=dot(k,vec3(.3,.59,.11)); k=max(vec3(0.),mix(vec3(y),k,1.14))*mix(vec3(.84,1.02,1.2),vec3(1.05,1.,.94),smoothstep(0.,.5,y));   // film colours: teal shadows, warm light
    k*=1.-r*.95; gl_FragColor=vec4(k,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(h(gl_FragCoord.xy+fract(time)*91.)-.5)*.022; }`);
const smear = (src, dst, x, y) => { blur.uniforms.t.value = src.texture; blur.uniforms.px.value.set(x, y); blit(blur, dst); };
function present() {
  if (!bloom) return gl.render(scene, cam);
  gl.setRenderTarget(film); gl.render(scene, cam); let src = film;
  chain.forEach((l, i) => { bright.uniforms.t.value = src.texture; bright.uniforms.px.value.set(1 / src.width, 1 / src.height); bright.uniforms.cut.value = i ? 0 : 1.1; blit(bright, l.a); smear(l.a, l.b, 1 / l.a.width, 0); smear(l.b, l.a, 0, 1 / l.a.height); src = l.a; });
  const w = 1 / streak[0].width; smear(chain[2].a, streak[0], w * 2, 0); smear(streak[0], streak[1], w * 5, 0); smear(streak[1], streak[0], w * 12, 0); smear(streak[0], streak[1], w * 3, 0); smear(streak[1], streak[0], w, 0);
  const deep = film3.k > .02 && (!onGPU || quality > .7); if (deep) focusPass(); lens.uniforms.dof.value = deep ? film3.k * .85 : 0; lens.uniforms.focus.value = eye.d;
  lens.uniforms.time.value = calm ? 0 : clock; asp.value = cam.aspect; probe.copy(starlight).multiplyScalar(210).project(cam); const ahead = dir.copy(starlight).dot(cam.getWorldDirection(from)) > 0, off = Math.max(Math.abs(probe.x), Math.abs(probe.y));
  rays.value.set((probe.x + 1) / 2, onGPU ? (1 - probe.y) / 2 : (probe.y + 1) / 2, ahead ? .05 * Math.max(0, Math.min(1, (1.7 - off) / .7)) : 0); blit(lens, null);
}

// ---------- Drawing a frame ----------
const props = new Map();                 // tower -> its 3D object
const pool = make => { const a = []; let n = 0; return { next() { if (!a[n]) { a[n] = make(); scene.add(a[n]); } a[n].visible = true; return a[n++]; }, done() { for (let i = n; i < a.length; i++) a[i].visible = false; n = 0; } }; };
const hdr = (c, k, extra) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), transparent: true, depthWrite: false, blending: T.AdditiveBlending, ...extra });
const missiles = pool(() => mesh(bake([cyl('#f1eee4', 0, 0, 0, .05, .05, .24, [0, 0, Math.PI / 2], 12), part(new T.ConeGeometry(.05, .11, 12), '#e2531f', [.17, 0, 0], [1, 1, 1], [0, 0, -Math.PI / 2]), block('#4a5160', -.1, 0, 0, .08, .18, .015, .007), block('#4a5160', -.1, 0, 0, .08, .015, .18, .007)])));
const spot2 = stops => paint(128, 128, q => { const a = q.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [s, c] of stops) a.addColorStop(s, c); q.fillStyle = a; q.fillRect(0, 0, 128, 128); });
const flare = spot2([[0, '#fff'], [.18, 'rgba(255,220,170,.65)'], [.5, 'rgba(255,120,40,.14)'], [1, 'rgba(255,90,20,0)']]), wave3 = spot2([[0, 'rgba(255,170,90,0)'], [.72, 'rgba(255,170,90,.02)'], [.9, 'rgba(255,190,130,.55)'], [.95, '#fff'], [1, 'rgba(255,200,150,0)']]);
const glow = map => pool(() => new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending }))), comas = glow(spot2([[0, '#fff'], [.12, 'rgba(255,255,255,.5)'], [.4, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']])), flashes = glow(spot2(Array.from({ length: 13 }, (_, i) => { const x = i / 12, f = Math.pow(1 - x, 2) * Math.exp(-x * 4.5); return [x, `rgb(${Math.round(255 * f)},${Math.round(205 * f * (1 - x * .4))},${Math.round(150 * f * (1 - x))})`]; }))), rings = glow(wave3);   // fades to nothing at its edge
{ const s = new T.Sprite(new T.SpriteMaterial({ map: flare, color: new T.Color(14, 13, 12), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); s.position.copy(starlight).multiplyScalar(210); s.scale.setScalar(34); s.renderOrder = -7.5; world.add(s); }   // the star that lights everything
// Explosions: each is a small cloud of burning gas worked out inside its square, which cools into smoke. A big one also throws out a flat ring.
const later = [];                                       // blasts that go off a moment after the first
const FIRES = lite || tablet ? 30 : 48, fireInfo = new T.InstancedBufferAttribute(new Float32Array(FIRES * 4), 4).setUsage(T.DynamicDrawUsage), fires = new T.InstancedMesh(new T.PlaneGeometry(2, 2).setAttribute('info', fireInfo), shader('fire', { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
  vertexShader: 'attribute vec4 info; varying vec2 vUv; varying vec4 k4; void main(){vUv=uv;k4=info;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', uniforms: { sheet: { value: BLASTS } }, fragmentShader: `varying vec2 vUv; varying vec4 k4; uniform sampler2D sheet; const float VARIANTS=3.;
  vec3 frame(vec2 v, float f, float pick){ return texture2D(sheet,(vec2(mod(f,8.),floor(f/8.)+pick*4.)+clamp(v,.004,.996))/vec2(8.,VARIANTS*4.)).rgb; }
  float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
  void main(){ vec2 u=vUv*2.-1.; float r=length(u), age=k4.y; if(r>=1.) discard;
    if(k4.w>.5&&k4.w<1.5){ float e=.12+.8*(1.-pow(1.-age,2.6)), a=atan(u.y,u.x), n=ns(vec3(cos(a)*5.,sin(a)*5.,k4.x))*.6+ns(vec3(cos(a)*17.,sin(a)*17.,k4.x+age))*.4, d=(r-e)/(.014+.03*age), b=exp(-d*d)+step(r,e)*exp((r-e)*9.)*.1*n; vec3 c=mix(mix(vec3(1.,.42,.12),vec3(.2,.55,1.),k4.z),vec3(1.),exp(-d*d)*.6); gl_FragColor=vec4(c*b*(.4+n*1.3)*pow(1.-age,1.6)*2.6,0.); return; }
    if(k4.w<.5){   // filmed fire from the sheet, turned and mirrored so no two blasts match
      float pick=k4.z>.5?2.:floor(fract(k4.x*7.13)*2.), turn=k4.x*2.7, cs=cos(turn), sn=sin(turn), at=min(age,.999)*31., f0=floor(at); vec2 v=mat2(cs,sn,-sn,cs)*u; if(fract(k4.x*3.7)>.5) v.x=-v.x; v=v*.5+.5;
      vec3 A=frame(v,f0,pick), B=frame(v,min(f0+1.,31.),pick), c=mix(A,B,at-f0); float m=max(c.r,max(c.g,c.b)); vec3 l=pow(c,vec3(2.2));
      if(k4.z>.5) l=k4.z<1.5?vec3(dot(l,vec3(.3,.5,.2)))*vec3(.62,1.1,1.75)*1.7:l*1.5;   // ice and rock blow up in a cloud of dust and pieces
      gl_FragColor=vec4(l*(.75+1.5*m*m*m*m*exp(-age*5.)),k4.z>.5?smoothstep(.03,.5,m)*.9:smoothstep(.2,.95,m)*.85); return; }   // dim flame only adds light, so it has no dark rim
    float R=.3+.5*(1.-pow(1.-age,3.)), top=sqrt(1.-r*r), T=1.;   // what is left: smoke, hot inside at first
 vec3 C=vec3(0.);
    for(int i=0;i<${PUFF};i++){ vec3 q=vec3(u,top*(.92-float(i)*${(2 / PUFF).toFixed(4)})); float l=length(q); if(T<.03) break; if(l>R*1.47) continue; vec3 o=q/max(l,.01), s=q*(2.6/R)-o*age*1.6+k4.x; float n=ns(s)*.55+ns(s*2.3+4.)*.29+ns(s*5.1+9.)*.16;
      float d=clamp((R*(.42+1.05*n)-l)*7.,0.,1.)*(1.-smoothstep(.2,1.,age+(1.-n)*.35-.12))*${(3 / PUFF).toFixed(4)}; if(d<.01) continue;
      float t=clamp(.55-age*2.6+(n-.5)*1.2-l/R*.3,0.,1.6); vec3 hot=mix(vec3(.9,.09,.01),vec3(1.,.42,.08),smoothstep(.15,.6,t))*t*t*3.2+vec3(1.,.8,.5)*smoothstep(.75,1.5,t)*5.; hot=mix(hot,vec3(.15,.55,1.)*t*t*3.+vec3(.7,.9,1.)*smoothstep(.7,1.4,t)*5.,k4.z);
      hot+=vec3(.05,.042,.04)*(.5+.8*max(0.,dot(o,normalize(vec3(-.6,.7,.5))))); C+=T*d*.5*hot; T*=1.-d*.5; }
    gl_FragColor=vec4(C,1.-T); }` }), FIRES);
fires.count = 0; fires.frustumCulled = false; fires.renderOrder = 4.5; scene.add(fires);
const SMOKY = lite || tablet ? 1.5 : 2.2;      // how long smoke stays after the flames; it costs the same to the end, when it hardly shows
const boom = (o, r, life, ice = 0) => { if (calm) return; if (!ice) bits.push({ k: 'fire', smoke: true, free: true, x: o.x, y: o.y, z: o.z, vx: (o.dx || 0) * .4, vy: (o.dy || 0) * .4, vz: (o.dz || 0) * .4, r: r * 1.1, ice, life: life * SMOKY, t: life * SMOKY, seed: R() * 50 }); bits.push({ k: 'fire', free: true, x: o.x, y: o.y, z: o.z, vx: (o.dx || 0) * .4, vy: (o.dy || 0) * .4, vz: (o.dz || 0) * .4, r, ice, life, t: life, seed: R() * 50 }); };
const ringOut = (o, r, life, ice = 0) => { if (!calm) bits.push({ k: 'fire', free: true, flat: new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2 + (R() - .5) * .9, (R() - .5) * .9, 0)), x: o.x, y: o.y, z: o.z, vx: 0, vy: 0, vz: 0, r, ice, life, t: life, seed: R() * 50 }); };
const warp = (o, r, life, s) => { if (!calm) bits.push({ k: 'warp', x: o.x, y: o.y, z: o.z, r, life, t: life, s }); };
function drawFires() {
  const F = bits.filter(b => b.k === 'fire'); for (const b of F) b.far = cam.position.distanceToSquared(probe.set(b.x, b.y, b.z)); F.sort((a, b) => b.far - a.far); if (F.length > FIRES) F.splice(0, F.length - FIRES);
  F.forEach((b, i) => { dummy.position.set(b.x, b.y, b.z); dummy.quaternion.copy(b.flat || cam.quaternion); dummy.scale.setScalar(b.r); dummy.updateMatrix(); fires.setMatrixAt(i, dummy.matrix); fireInfo.setXYZW(i, b.seed, 1 - b.t / b.life, b.ice, b.flat ? 1 : b.smoke ? 2 : 0); }); fires.count = F.length; fires.instanceMatrix.needsUpdate = fireInfo.needsUpdate = true;
  const W = bits.filter(b => b.k === 'warp').sort((a, b) => b.s * b.t / b.life - a.s * a.t / a.life); shock.forEach(({ value: v }, i) => { const b = W[i]; if (!b) return v.set(0, 0, 0, 0); const p = b.t / b.life; probe.set(b.x, b.y, b.z); const l = cam.position.distanceTo(probe); probe.project(cam); if (probe.z > 1) return v.set(0, 0, 0, 0); v.set((probe.x + 1) / 2, onGPU ? (1 - probe.y) / 2 : (probe.y + 1) / 2, b.r * (1 - p * p) / (2 * l * Math.tan(cam.fov * Math.PI / 360)), b.s * p * p); });
}
const blasts = [0, 1, 2].map(() => { const l = new T.PointLight('#ff9a4a', 0, 7, 1.5); scene.add(l); return l; });
const CHIPS = lite || tablet ? 160 : 300, chips = inst(bake([rock(1, 31, undefined, undefined, undefined, lite || tablet ? 1 : 2)]), CHIPS, stone, !(lite || tablet)); chips.setColorAt(0, tint); const slung = inst(bake([rock(1, 31, undefined, undefined, undefined, lite ? 2 : 4)]), 160, stone); slung.setColorAt(0, tint);
const domeMat = () => shader('dome', { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { col: { value: new T.Color() } }, vertexShader: 'varying float e; void main(){vec4 q=modelMatrix*vec4(position,1.);vec3 n=normalize(mat3(modelMatrix)*normal);e=1.-abs(dot(n,normalize(cameraPosition-q.xyz)));gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: 'uniform vec3 col;varying float e;void main(){gl_FragColor=vec4(col*(pow(e,7.)*.8+pow(e,2.)*.07+.012),1.);}' });
const dome = new T.Mesh(new T.SphereGeometry(1, 48, 32), domeMat()); dome.renderOrder = 4; scene.add(dome);
const waves3 = pool(() => { const m = new T.Mesh(dome.geometry, domeMat()); m.renderOrder = 4; return m; }), hoops = pool(() => new T.Mesh(new T.RingGeometry(.86, 1, 72).rotateX(-Math.PI / 2), hdr('#b070ff', 1, { side: T.DoubleSide })));      // shock waves: a thin bubble and a ring on the plane of the tower
const LINKS = 64, halo2 = new T.Mesh(new T.RingGeometry(.5, .56, 48).rotateX(-Math.PI / 2), hdr('#5ab4ff', 2.5, { side: T.DoubleSide })); scene.add(halo2);
const orbMat = [hdr('#4aa8ff', 5), hdr('#ffb040', 5)], orbs = pool(() => new T.Mesh(new T.SphereGeometry(.045, 12, 8), orbMat[0]));   // circles a tower that has a special power
const links = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(LINKS * 6), 3)), new T.LineBasicMaterial({ color: '#ffb84a', transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending })); links.frustumCulled = false; scene.add(links);
function drawLinks(run) {                // a glowing line and running sparks from each booster to the towers it helps
  const p = links.geometry.attributes.position; let n = 0; const y = .25;
  const add = (a, b, on) => { if (n >= LINKS) return; p.setXYZ(n * 2, a.x, a.y + y, a.z); p.setXYZ(n * 2 + 1, b.x, b.y, b.z); n++; if (on && !calm && Math.sin(clock * 2.3 + n * 2.1) > .55) lum.strip('arc', { x: a.x, y: a.y + y, z: a.z }, b, .16, [2.6, 1.5, .4], n * 7, .55); if (on && run && !calm) { const k = (clock * .9 + n * .37) % 1; emit(a.x + (b.x - a.x) * k, a.y + y * (1 - k) + (b.y - a.y) * k, a.z + (b.z - a.z) * k, 0, 0, 0, 1.6, 1, .35, .3, .075); } };
  for (const t of g.towers) { const b = helper(g, t); if (b) add(b, t, true); }
  if (holding === 'boost' && free(g, cur)) { const q = seat(g.rt.rocks[cur]); for (const t of g.towers) if (helps(q, t, t.k)) add(q, t); }
  links.geometry.setDrawRange(0, n * 2); p.needsUpdate = true; links.visible = n > 0 && film3.k < .5;
}
const DRONE = [[-.155, 0, .055, .026], [-.155, 0, -.055, .026]], RAMJETS = [[-.34, 0, 0, .055]];
const ghosts = {}, squad = inst(bake(UNIT), CAP), menders = inst(bake(MENDER), 40), MINES = 800, NEARBY = lite || tablet ? 24 : 60, field3 = inst(bake(JETMINE), NEARBY), field4 = inst(bake(FARMINE), MINES, solid, !(lite || tablet)), jets = inst(new T.ConeGeometry(.034, .26, lite || tablet ? 5 : 8).rotateX(Math.PI).translate(0, -.13, 0), MINES * 2, hdr('#58b4ff', 5), false), rammers = inst(bake(RAMSHIP), 80), PIV = .5, sizeOf = { ice: .88, chunk: .85, comet: 1, scout: 1, fighter: 1.1, tank: .8, rock: .88, shard: .85, carrier: 1.05, mini: 1.1, boss: 1.15 };
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const perch = r => r.y + r.r * .79;
function range3(o, r, ok) { dome.visible = true; dome.position.set(o.x, o.y, o.z); dome.scale.setScalar(r); dome.material.uniforms.col.value.set(ok ? '#4a9cff' : '#ff4030'); lineMat.uniforms.spot.value.set(o.x, o.y, o.z, ok ? r : 0); }
function tag(x, y, z) { probe.set(x, y, z).project(cam); return [(probe.x + 1) / 2 * innerWidth, (1 - probe.y) / 2 * innerHeight, probe.z < 1]; }
// A ship keeps its nose on its course and leans into turns. Nose and wings follow smoothly, and a steep climb never flips it over.
const N1 = V(), U1 = V(), W1 = V(), LEAN = { scout: .5, fighter: .7, mini: .7, tank: .25, boss: .12, carrier: .15 };
function pose(m, u, x, y, z, run, sway = 0) {
  N1.set(x, y, z).normalize(); const o = u.pose ||= { n: N1.clone(), u: V(0, 1, 0), b: 0 }, k = 1 - Math.exp(-run * 5), flat = Math.hypot(o.n.x, o.n.z);
  if (k > 0) {
    const ox = o.n.x, oz = o.n.z; if (o.n.dot(N1) < -.95) o.n.addScaledVector(W1.crossVectors(o.n, o.u), .2); o.n.lerp(N1, k).normalize();
    const lean = LEAN[u.k] || .5, t = (ox * o.n.z - oz * o.n.x) / Math.max(run, .004) * lean; o.b += (Math.max(-lean * 1.2, Math.min(lean * 1.2, t)) - o.b) * (1 - Math.exp(-run * 4));
    U1.set(0, 1, 0).addScaledVector(o.n, -o.n.y); if (flat > .2) o.u.lerp(U1.normalize(), (1 - Math.exp(-run * 4)) * Math.min(1, (flat - .2) * 2));
  }
  o.u.addScaledVector(o.n, -o.u.dot(o.n)); if (o.u.lengthSq() < 1e-4) o.u.crossVectors(W1.set(.3, .2, 1), o.n); o.u.normalize(); W1.crossVectors(o.n, o.u);
  const c = Math.cos(o.b + sway), q = Math.sin(o.b + sway); U1.copy(o.u).multiplyScalar(c).addScaledVector(W1, q); W1.multiplyScalar(c).addScaledVector(o.u, -q); return m.makeBasis(o.n, U1, W1);
}
const X1 = V(), Y1 = V(), Z1 = V(); function heading(m, x, y, z, roll = 0) { X1.set(x, y, z).normalize(); Z1.crossVectors(X1, up3).normalize(); Y1.crossVectors(Z1, X1); if (roll) { const c = Math.cos(roll), s = Math.sin(roll), a = Y1.clone(); Y1.multiplyScalar(c).addScaledVector(Z1, s); Z1.multiplyScalar(c).addScaledVector(a, -s); } return m.makeBasis(X1, Y1, Z1); }
function label(x, y, z, s, lift3 = 0) { const [a, b, ok] = tag(x, y, z); if (!ok) return; tx.font = '600 13px "Barlow Semi Condensed",sans-serif'; tx.textAlign = 'left'; tx.globalAlpha = .8; tx.strokeStyle = 'rgba(200,220,245,.55)'; tx.lineWidth = 1; tx.beginPath(); tx.moveTo(a, b - lift3); tx.lineTo(a + 14, b - lift3 - 14); tx.lineTo(a + 22, b - lift3 - 14); tx.stroke(); tx.fillStyle = '#dfe8f4'; tx.shadowColor = '#000'; tx.shadowBlur = 5; tx.fillText(s, a + 26, b - lift3 - 10); tx.shadowBlur = 0; tx.globalAlpha = 1; }
let odd = 0;
function draw(dt) { if (thrift || tablet) { sun.shadow.autoUpdate = false; if (odd++ % 2 === 0) sun.shadow.needsUpdate = true; }      // on a phone or tablet the shadows are drawn for every second picture
  shoot(dt); const h = innerHeight, unitPx = h / (2 * Math.tan(cam.fov * Math.PI / 360)), near = p => unitPx / Math.max(.5, cam.position.distanceTo(p)), run = paused ? 0 : Math.min(dt, .05) * film3.pace, m0 = MAPS[g.m];
  tx.clearRect(0, 0, innerWidth, h); tags.style.opacity = 1 - film3.k; grid.visible = stems.visible = film3.k < .5 && m0.sky !== 'hole'; path.visible = !film3.on && (lineOn || !!holding || !!laying); lineMat.uniforms.pw.value = (holding || laying ? .7 : .24) * (1 - film3.k * .75); dotMat.uniforms.time.value = clock; dotMat.uniforms.px.value = cv.height / (2 * Math.tan(cam.fov * Math.PI / 360)); lineMat.uniforms.time.value = calm ? 0 : clock; lineMat.uniforms.spot.value.w = 0;
  OUTPOST.draw(g.lives, cam.position.distanceTo(station.position)); for (const q of belt.children) q.rotation.y = clock * q.userData.v; turnRocks();
  for (const [o, v, d] of spin) if (o.tick) o.tick(); else { o.rotation.y = clock * v; if (d) o.material.uniforms.drift.value = -clock * d; }

  for (const [t, o] of props) if (!g.towers.includes(t) || o.l !== t.l) { scene.remove(o); props.delete(t); }
  for (const t of g.towers) {
    const r = g.rt.rocks[t.rock]; let o = props.get(t);
    if (!o) { o = makeTower(t.k, t.l); o.position.set(r.x, perch(r), r.z); o.face = Math.atan2(-t.az, t.ax); o.lift = 0; o.top.rotation.order = 'YZX'; props.set(t, o); scene.add(o); }
    const grow = calm ? 1 : Math.min(1, (clock - o.born) * 4), s = (.95 + Math.min(t.l, 4) * .06 + Math.max(0, t.l - 4) * .02) * (grow < 1 ? .4 + .6 * grow + Math.sin(grow * Math.PI) * .25 : 1), pit = Math.asin(Math.max(-1, Math.min(1, t.ay)));
    o.visible = !r.off; o.scale.setScalar(s); o.face = turn(o.face, Math.atan2(-t.az, t.ax), .22); o.lift += ((!TOWERS[t.k].dmg || t.k === 'bay' || t.k === 'ram' || t.k === 'pulse' || t.k === 'forge' ? 0 : t.k === 'missile' ? Math.max(0, Math.min(.5, pit)) : Math.max(-.6, Math.min(.9, pit))) - o.lift) * .22;
    o.top.rotation.set(0, o.face, o.lift); o.top.position.set(0, PIV, 0).sub(dir.set(0, PIV, 0).applyEuler(o.top.rotation)); if (t.kick) o.top.position.addScaledVector(dir.set(1, 0, 0).applyEuler(o.top.rotation), -t.kick * .08);
    if (t.k === 'mine') {                // the ore basket turns and the drill throws sparks while it digs
      o.spun = (o.spun || 0) + (t.busy && !(t.frozen > 0) ? run * 3 : 0); o.top.position.set(0, 0, 0); o.top.rotation.set(0, o.spun, 0);
      if (run && t.busy && !(t.frozen > 0)) burst({ x: t.x + .42 * s, y: o.position.y + .02, z: t.z }, 2, 1.5, rgb.gold, .4, .06, 0, .7, 0);
    }
    if (t.k === 'pulse') { const ready = Math.max(0, 1 - Math.max(0, t.cd) * live(g, t).rate); o.top.rotation.set(0, 0, 0); o.top.position.set(0, .2 * ready * ready * (t.frozen > 0 ? 0 : 1) - .05 * t.kick, 0);
      if (ready > .45 && !(t.frozen > 0) && !calm) for (let i = 0; i < 4; i++) { if (Math.sin(clock * 9 + i * 1.9 + t.rock) < 1.1 - ready * 1.3) continue; const a = i * TAU / 4 + TAU / 8 - o.rotation.y; lum.strip('arc', from.set(t.x + Math.cos(a) * .3 * s, o.position.y + .57 * s, t.z + Math.sin(a) * .3 * s), dir.set(t.x + Math.cos(a) * .22 * s, o.position.y + (.62 + o.top.position.y) * s, t.z + Math.sin(a) * .22 * s), .13, [2.2, .9, 4], i * 5 + t.rock, .9, 1.4); } }
    if (t.k === 'boost') { o.spun = (o.spun || 0) + (t.frozen > 0 ? 0 : (run || .016) * 1.6); o.top.position.set(0, 0, 0); o.top.rotation.set(0, o.spun, 0); }
    if (t.k === 'forge') {               // the next one is made in the cradle, each kind in its own way, while the lamps weld it together
      const k = t.frozen > 0 ? .2 : Math.min(1, Math.max(0, 1 - Math.max(0, t.cd) * live(g, t).rate)), c = { x: t.x, y: o.position.y + .74 * s, z: t.z }; o.top.visible = false; worlds.forge({ c, R: .2 * s, k, kind: makes(t.l), id: t.rock * 1.7, run });
      if (k < 1 && !(t.frozen > 0)) { const a = clock * 2.3 + t.rock, p = { x: t.x + Math.cos(a) * .17 * k * s, y: c.y + Math.sin(a * 1.7) * .1 * k, z: t.z + Math.sin(a) * .17 * k * s }; for (let i = 0; i < 3; i++) { const q = i * TAU / 3 + .3 + o.rotation.y; lum.strip('beam', from.set(t.x + Math.cos(q) * .34 * s, o.position.y + .98 * s, t.z - Math.sin(q) * .34 * s), p, .035, [.7, 1.8, 3.6], i + t.rock, .3); } lum.spot('muzzle', p, .2, [1.4, 2.4, 4], Math.floor(clock * 20) % 30, .4); if (run && !calm && R() < .5) burst(p, 1, 1.2, rgb.gold, .4, .05); }
    }
    if (t.k === 'repair') o.top.visible = !g.fixers.some(u => u.home === t);
    if (t.k === 'bay') o.top.visible = g.units.filter(u => u.home === t).length < stats(t.k, t.l, t.sp).squad;
    if (t.k === 'laser' && t.tgt && t.tgt.hp > 0) {
      const f = t.tgt; from.set(t.x, o.position.y + .62 * s, t.z).addScaledVector(dir.set(t.ax, t.ay, t.az), .3); dir.set(f.x, f.y, f.z).sub(from); const l = dir.length(), w = .7 + Math.sin(clock * 60) * .12;
      lum.strip('beam', from, f, (.13 + t.heat * .2) * w, [3.4, 1.05, .3], t.rock, .8 + t.heat * .7); lum.spot('muzzle', from, .22 + t.heat * .2, [3.2, 1.2, .4], Math.floor(clock * 30) % 40, .35); lum.spot('impact', f, .5 + t.heat * .55, [4, 1.7, .5], Math.floor(clock * 14) % 40 + t.rock, .15 + clock * 14 % 1 * .85, .8); lum.spot('streak', f, 1.1 + t.heat * 1.4, [3, 1.3, .5], 0, .3, .5 + t.heat * .4, .3);
      if (run) burst(f, 1 + t.heat * 3 | 0, 2.2, rgb.gold, .35, .07); const q = flashes.next(); q.position.set(f.x, f.y, f.z); q.scale.setScalar(.5 + t.heat * .6); q.material.color.setScalar(2);
    }
    if (t.k === 'mind') {                // rings of light run down the beam and close around the one it is turning
      const nose = from.set(t.x, o.position.y + .5 * s, t.z).addScaledVector(dir.set(t.ax, t.ay, t.az), .42 * s), f = t.tgt, ready = t.frozen > 0 ? 0 : Math.max(0, 1 - Math.max(0, t.cd) * live(g, t).rate); if (ready > .2) lum.spot('muzzle', nose, .1 + .16 * ready, [2.6, .6, 2.1], t.rock, .4, ready * .8);
      if (f && f.hp > 0) { const k = t.heat, c = [2.8, .65, 2.3], x = f.x - nose.x, y3 = f.y - nose.y, z = f.z - nose.z; lum.strip('beam', nose, f, .06 + k * .05, c, t.rock, .16 + k * .22); for (let i = 0; i < 2; i++) lum.strip('arc', nose, f, .16 + k * .08, c, i * 9 + t.rock, .22);
        for (let i = 0; i < 5; i++) { const q = (clock * 1.7 + i / 5) % 1; lum.spot('gate', { x: nose.x + x * q, y: nose.y + y3 * q, z: nose.z + z * q }, .2 + q * .34, c, i + t.rock, .3, .5); } const w = FOES[f.k].r; for (let i = 0; i < 2; i++) lum.spot('gate', f, w * (4.5 - 2.4 * k) * (1 + i * .35), c, i * 3, .32 + .1 * i, .35 + k * .35); }
    }
    if (t.sp) { const m = orbs.next(), a = clock * 1.8 + t.rock; m.position.set(t.x + Math.cos(a) * .52, o.position.y + .55 + Math.sin(a * 2) * .08, t.z + Math.sin(a) * .52); m.material = orbMat[t.sp & 1 ? 0 : 1]; if (t.sp === 3) { const m2 = orbs.next(); m2.position.set(2 * t.x - m.position.x, m.position.y, 2 * t.z - m.position.z); m2.material = orbMat[1]; } if (run && !calm && R() < .6) emit(m.position.x, m.position.y, m.position.z, 0, 0, 0, ...(t.sp === 1 ? rgb.blue : rgb.gold).map(v => v * .5), .5, .07); }
    freeze(o, t.frozen > 0 ? Math.max(.01, Math.min(1, (2 - t.frozen) * 4, t.frozen * 2.5)) : 0); if (t.frozen > 0) { if (run && R() < .4) emit(t.x + R() - .5, o.position.y + R(), t.z + R() - .5, 0, .15, 0, .4, 1.1, 1.8, .8, .07); }
  }
  for (const w of g.pulses) {
    const k = 1 - w.r / w.s.range, m = waves3.next(), h = hoops.next(); m.position.set(w.x, w.y, w.z); m.scale.setScalar(w.r); m.material.uniforms.col.value.set('#a45cff').multiplyScalar(.6 + 2.4 * k); h.position.set(w.x, w.y - .3, w.z); h.scale.setScalar(w.r); h.material.color.set('#b070ff').multiplyScalar(.25 + 1.5 * k);
    if (run && !calm) for (let i = 0; i < 9; i++) { const a = R() * TAU, x = Math.cos(a), z = Math.sin(a); emit(w.x + x * w.r, w.y - .3 + (R() - .5) * .2, w.z + z * w.r, x * 2.2, (R() - .5) * .6, z * 2.2, 2.1, 1.1, 3.4, .35, .07); }
  }
  let rocks3 = 0; for (const b of g.slings) if (rocks3 < 160) {
    dummy.position.set(b.x, b.y, b.z); dummy.rotation.set(b.t * 5 + b.w, b.w * 2 + b.t * 3, 0); dummy.scale.set(.19, .16, .18); dummy.updateMatrix(); slung.setMatrixAt(rocks3, dummy.matrix); slung.setColorAt(rocks3++, b.s.slow ? tint.setRGB(.7, 1.5, 2.4) : tint.setRGB(1.25, 1.1, 1));
    if (run && !calm) { emit(b.x, b.y, b.z, 0, 0, 0, ...(b.s.slow ? rgb.ice.map(v => v * .35) : [.5, .36, .24]), .55, .13); if (R() < .6) emit(b.x + (R() - .5) * .2, b.y + (R() - .5) * .2, b.z + (R() - .5) * .2, b.vx * .2, b.vy * .2, b.vz * .2, ...rgb.ember.map(v => v * .7), .4, .05); }
  } slung.count = rocks3; slung.instanceMatrix.needsUpdate = true; slung.instanceColor.needsUpdate = true;
  waves3.done(); hoops.done(); if (tale.on) g.sent.length = 0; worlds.draw(run); drawLinks(run); guest.draw(run);
  orbs.done();

  const n = {}, au = {}; for (const k in FOES) n[k] = au[k] = 0;
  const mine3 = tale.on ? [] : g.turned.concat(g.sent.filter(u => FOES[u.k] && u.k !== 'ice')), coming = tale.on ? [] : g.queue.map(q => q.f).concat(g.fleet ? g.fleet.list.map(q => q.f) : []), here = g.foes.length + mine3.length; let nth = 0;
  for (const f of g.foes.concat(mine3, coming)) {
    const far = nth++ >= here, gold = f.gold && au[f.k] < 24, i = gold ? au[f.k]++ : n[f.k]; if (i >= CAP) continue; if (!gold) n[f.k]++;
    const b = FOES[f.k], st = sizeOf[f.k] * (b.rock ? 1 + f.w * .04 : 1) * (f.from ? (q => q + (1 - q) * Math.min(1, f.t / 1.2) ** 2)(worlds.start(SENDS[f.k])) : 1);
    if (b.rock) { const q = f.ours ? f.trip : f.d; dummy.rotation.set(q * 1.1 + f.w, f.w * 3, q * .9); base.makeRotationFromEuler(dummy.rotation); } else pose(base, f, f.dx, f.dy, f.dz, run, f.k === 'boss' ? 0 : Math.sin(clock + f.w) * .06);
    base.scale(probe.set(st, st, st)).setPosition(f.x, f.y, f.z);
    if (f.sent) { tint.setRGB(.75, 1.05, 1.35); lum.spot('muzzle', f, b.r * st * 1.7, [.3, .9, 2.2], 7 + f.w, .45, .35); if (f.from) lum.spot('gate', f, b.r * 2.6, [.3, .8, 1.7], f.w, f.t / 1.2, .6); } else if (f.ours) { const k = .8 + Math.sin(clock * 7 + f.w) * .2; tint.setRGB(1.5 + k, .75, 1.3 + k); lum.spot('muzzle', f, b.r * st * 1.9, [1.7 * k, .3, 1.4 * k], 11 + f.w, .45, .3); if (f.twist > 0) lum.spot('gate', f, b.r * 5, [3, .7, 2.4], f.w, 1 - f.twist / .6, .5); if (run && !calm && R() < .7) emit(f.x, f.y, f.z, (R() - .5) * .5, (R() - .5) * .5, (R() - .5) * .5, 1.6, .35, 1.3, .7, .1); } else if (f.slowT > 0) tint.setRGB(.6, 1.6, 2.8); else if (f.hit > 0 && f.k !== 'boss') tint.setRGB(1.7, 1.7, 1.7); else if (gold) onGPU ? tint.setRGB(1.3, 1.03, .8) : tint.setRGB(1.65, 1.3, .6); else tint.setRGB(1, 1, 1);
    if (f.gold) { lum.spot('muzzle', f, b.r * st * 2.4, [2.6, 1.5, .25].map(v => v * (.8 + Math.sin(clock * 5 + f.w) * .2)), 5 + f.w, .4, .3); if (run && !calm && R() < .5) emit(f.x + (R() - .5) * b.r * 2.4, f.y + (R() - .5) * b.r * 2, f.z + (R() - .5) * b.r * 2.4, 0, .1, 0, 1.5, .8, .16, .4 + R() * .4, .04); }
    (gold ? gilded : swarm)[f.k].forEach(m => { m.setMatrixAt(i, base); m.setColorAt(i, tint); }); if (ENGINES[f.k]) burn(base, ENGINES[f.k], f.ours ? FLAME.mind : f.slowT > 0 ? FLAME.cold : FLAME[f.k], (f.slowT > 0 ? 5 : 9) * (1 + (f.rush || 0) * 5), f.w, far && !f.rush ? .45 : 1 + (f.rush || 0));
    if (far && run && !calm && !(f.rush > .05)) { if (!b.rock && R() < .25) emit(f.x - f.dx * b.r, f.y, f.z - f.dz * b.r, -f.dx * .5, 0, -f.dz * .5, .9, .5, .3, .6, .2); }
    else if (run && !calm) {             // engine fire, and dust off the rocks
      if (f.rush > .05) for (let j = 0; j < 5; j++) { const q = j * .07 * f.rush * 3; emit(f.x - f.dx * q, f.y - f.dy * q, f.z - f.dz * q, 0, 0, 0, ...(b.rock ? [.5, .3, .16] : [.5, 1.1, 2.4]).map(v => v * f.rush), .35, .1 + .12 * f.rush); }      // a long streak while it races in
      const e = b.r * st, wide = f.k === 'boss' || f.k === 'carrier' || f.k === 'tank';
      if (b.rock) { if (R() < .3) emit(f.x + (R() - .5) * e, f.y + (R() - .5) * e, f.z + (R() - .5) * e, -f.dx * .3, 0, -f.dz * .3, .32, .24, .18, 1.6, .1 + R() * .1); if (f.slowT > 0) emit(f.x, f.y, f.z, R() - .5, R() - .5, R() - .5, ...rgb.ice.map(v => v * .4), .5, .1);
        if (f.k === 'comet') for (let j = 0; j < 11; j++) { const w = () => (R() - .5) * .34, q = R() * run; if (j < 6) emit(f.x + w(), f.y + w(), f.z + w(), -starlight.x * 3.4 + w() * .7, -starlight.y * 3.4 + w() * .7, -starlight.z * 3.4 + w() * .7, .09, .34, .85, 1.1 + R() * .9, .34 + R() * .24); else emit(f.x + w() - f.dx * q, f.y + w(), f.z + w() - f.dz * q, -f.dx * .5 + w(), -f.dy * .5 + w(), -f.dz * .5 + w(), .3, .27, .21, 1.2 + R() * 1.1, .34 + R() * .24); }   // a blue gas tail blown away from the star, and a pale dust tail along the path
        else if (b.icy && R() < .5) emit(f.x + (R() - .5) * e * 1.4, f.y + (R() - .5) * e * 1.4, f.z + (R() - .5) * e * 1.4, 0, 0, 0, .5, 1.1, 1.7, .5 + R() * .5, .05); }
      else for (let j = wide ? 3 : 1; j--;) { const o = wide ? (R() - .5) * e * 1.3 : 0, q = (R() - .5) * .25, l = Math.hypot(f.dx, f.dz) || 1; emit(f.x - f.dx * e * .95 - f.dz / l * o, f.y - f.dy * e * .95, f.z - f.dz * e * .95 + f.dx / l * o, -f.dx * 1.3 + q, -f.dy * 1.3 + q, -f.dz * 1.3 - q, ...(f.slowT > 0 ? rgb.ice : f.k === 'scout' ? [.5, 2.2, 1.7] : rgb.ember).map(v => v * .75), wide ? .7 : .5, wide ? .16 : .11); }
    }
    if (f.k === 'comet') { const m = comas.next(); m.position.set(f.x, f.y, f.z); m.scale.setScalar(1.9 + Math.sin(clock * 9 + f.w) * .08); m.material.color.setRGB(.35, 1, 2); }
    if (far) continue; const [a, c, ok] = tag(f.x, f.y + b.r * 1.35 * st, f.z); if (!ok) continue;
    if (f.hp < f.max) { const w = Math.max(20, b.r * 1.9 * near(f)), v = f.hp / f.max; tx.fillStyle = 'rgba(4,8,14,.75)'; tx.fillRect(a - w / 2 - 1, c - 5, w + 2, 5); tx.fillStyle = f.sent ? '#6fb8ff' : f.ours ? '#ff8ae6' : v > .4 ? '#7fe0a0' : '#ff6a4d'; tx.fillRect(a - w / 2, c - 4, w * v, 3); }
    if (f.k === 'boss') label(f.x, f.y + .5, f.z, f.gold ? 'Gold mothership' : 'Mothership', 8); else if (f.gold) label(f.x, f.y + b.r * .8, f.z, 'Gold', 8);
    if (f === sel) { const r = Math.max(14, b.r * 1.5 * near(f)), [x, y] = tag(f.x, f.y, f.z); tx.strokeStyle = '#7cc0ff'; tx.lineWidth = 1.5; tx.beginPath(); for (let q = 0; q < 4; q++) { const w = q * Math.PI / 2 + Math.PI / 4; tx.moveTo(x + Math.cos(w - .4) * r, y + Math.sin(w - .4) * r); tx.arc(x, y, r, w - .4, w + .4); } tx.stroke(); }
  }
  for (const k in gilded) for (const m of gilded[k]) { m.count = au[k]; if (au[k]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
  for (const k in swarm) for (const m of swarm[k]) { m.count = n[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }

  squad.count = Math.min(CAP, g.units.length);
  for (let i = 0; i < squad.count; i++) { const u = g.units[i]; pose(base, u, u.ax, u.ay, u.az, run).scale(probe.setScalar(.95)).setPosition(u.x, u.y, u.z); squad.setMatrixAt(i, base); burn(base, DRONE, FLAME.ours, 11, u.w); if (run && !calm && R() < .4) emit(u.x - u.ax * .2, u.y - u.ay * .2, u.z - u.az * .2, -u.ax, -u.ay, -u.az, ...rgb.blue, .3, .08); }
  squad.instanceMatrix.needsUpdate = true;
  menders.count = Math.min(40, g.fixers.length);
  for (let i = 0; i < menders.count; i++) {
    const u = g.fixers[i]; heading(base, u.ax, u.ay * .5, u.az, Math.sin(clock * 2 + u.w) * .2).scale(probe.setScalar(1.25)).setPosition(u.x, u.y, u.z); menders.setMatrixAt(i, base); if (u.on) lum.strip('arc', u, u.on, .12, FLAME.mend, u.w, .8); if (run && !calm && R() < .5) emit(u.x, u.y - .1, u.z, 0, -.7, 0, .3, 1.5, .6, .3, .07);
    if (u.on && run) { const o = u.on; for (let j = 0; j < 2; j++) { const k = R(); emit(u.x + (o.x - u.x) * k, u.y + (o.y - u.y) * k, u.z + (o.z - u.z) * k, 0, 0, 0, .4, 2.4, .9, .16, .08); } if (R() < .3) burst({ x: u.x + (o.x - u.x) * .6, y: u.y + (o.y - u.y) * .6, z: u.z + (o.z - u.z) * .6 }, 4, 1.4, [1, 4, 1.8], .35, .06); }
  }
  menders.instanceMatrix.needsUpdate = true;
  const shown = Math.min(MINES, g.mines.length); let nearest = 0, farther = 0;
  for (let i = 0; i < shown; i++) {   // a jetpack holds each mine still while it blinks; frost mines glow blue
    const m = g.mines[i], on = m.t < 1 || Math.sin(clock * 4 + m.w) > .3, cold = m.home.sp & 2; y = m.y + (m.t < 1 ? 0 : 0); const sag = (clock * .55 + m.w) % 1, a9 = m.t < 1 ? null : pull(g, m), fall = a9 ? (sag < .7 ? (sag / .7) ** 2 : ((1 - sag) / .3) ** 2) * .5 : 0; dummy.rotation.set(Math.sin(clock * 1.7 + m.w) * .09, m.w + clock * .25, Math.cos(clock * 1.3 + m.w) * .09); base.makeRotationFromEuler(dummy.rotation).scale(probe.setScalar(1.15)).setPosition(m.x + (a9 ? a9.x * fall : 0), y + (a9 ? a9.y * fall : 0), m.z + (a9 ? a9.z * fall : 0)); const close = nearest < NEARBY && cam.position.distanceToSquared(m) < 64, F3 = close ? field3 : field4, n3 = close ? nearest++ : farther++; F3.setMatrixAt(n3, base);
    for (const j of [0, 1]) { const fly = m.t < 1 || sag > .7, q = fly ? 1.7 : .3 + Math.sin(clock * 47 + m.w * 9 + j * 2) * .07 + Math.sin(clock * 29 + m.w * 5 + j) * .05, wide = fly ? 1 : .6; limb.makeTranslation(0, -.16, j ? .15 : -.15).scale(probe.set(wide, q, wide)); limb.premultiply(base); jets.setMatrixAt(i * 2 + j, limb); }
    F3.setColorAt(n3, cold ? tint.setRGB(.5, on ? 1.8 : 1.1, on ? 3.4 : 2) : tint.setScalar(on ? 1.6 : .7));
    if (on && m.t >= 1 && close) { const q = flashes.next(); q.position.set(m.x, m.y, m.z); q.scale.setScalar(.42); cold ? q.material.color.setRGB(.1, .4, .9) : q.material.color.setRGB(.95, .16, .05); }
    if (run && m.t < 1) emit(m.x, m.y, m.z, 0, 0, 0, ...(cold ? rgb.ice : rgb.ember).map(v => v * .6), .4, .07);
  }
  field3.count = nearest; field4.count = farther; if (farther) { field4.instanceMatrix.needsUpdate = true; if (field4.instanceColor) field4.instanceColor.needsUpdate = true; } jets.count = shown * 2; if (shown) jets.instanceMatrix.needsUpdate = true;      // empty lists stay off the graphics chip
  rammers.count = Math.min(80, g.rams.length);
  for (let i = 0; i < rammers.count; i++) {
    const u = g.rams[i], l = Math.hypot(u.dx, u.dz) || 1; pose(base, u, -u.dx, -u.dy, -u.dz, run, Math.sin(clock * 1.6 + u.w) * .06).scale(probe.setScalar(1.15)).setPosition(u.x, u.y, u.z); rammers.setMatrixAt(i, base); burn(base, RAMJETS, FLAME.ours, 10, u.w);
    if (run && !calm) emit(u.x + u.dx * .4, u.y + u.dy * .4, u.z + u.dz * .4, u.dx * 1.6, u.dy * 1.6, u.dz * 1.6, ...rgb.blue, .45, .1);
    if (u.hp < u.max) { const [a, c, ok] = tag(u.x, u.y + .3, u.z); if (ok) { tx.fillStyle = 'rgba(4,8,14,.75)'; tx.fillRect(a - 12, c - 5, 24, 5); tx.fillStyle = '#6fb8ff'; tx.fillRect(a - 11, c - 4, 22 * u.hp / u.max, 3); } }
  }
  for (const u of g.rockets) {           // the heavy rocket from the station is the same rocket, more than twice as big
    if (rammers.count >= 80) break; pose(base, u, u.ax, u.ay, u.az, run, clock * .5 + u.w).scale(probe.setScalar(2.5)).setPosition(u.x, u.y, u.z); rammers.setMatrixAt(rammers.count++, base); burn(base, RAMJETS, FLAME.ours, 12, u.w, 1.3);
    if (run && !calm) for (let i = 0; i < 3; i++) { const k = R() * .3; emit(u.x - u.ax * (.85 + k) + (R() - .5) * .08, u.y - u.ay * (.85 + k) + (R() - .5) * .08, u.z - u.az * (.85 + k) + (R() - .5) * .08, -u.ax * 1.2, -u.ay * 1.2, -u.az * 1.2, ...(i ? rgb.ember : rgb.blue), .7, .14); }
  }
  rammers.instanceMatrix.needsUpdate = true;
  field3.instanceMatrix.needsUpdate = true; if (field3.instanceColor) field3.instanceColor.needsUpdate = true;
  for (const b of g.shots) {
    dir.set(b.vx, b.vy, b.vz).normalize(); const w9 = (b.w9 ||= R() * 40);
    if (b.k !== 'missile') { const cold = b.k === 'cryo', l = cold ? .75 : b.ours ? .55 : .95, q = cold ? .14 : .11; lum.strip('bolt', from.set(b.x - dir.x * l, b.y - dir.y * l, b.z - dir.z * l), LQ.set(b.x + dir.x * l * .16, b.y + dir.y * l * .16, b.z + dir.z * l * .16), cold ? .3 : .24, cold ? [.6, 1.9, 3.6] : b.ours ? [.6, 1.6, 4] : [4.2, 1.35, .3], w9, 1.5); if (cold && run) burst(b, 2, .5, rgb.ice, .5, .12); continue; }
    const m = missiles.next(); m.position.set(b.x, b.y, b.z); lum.strip('plume', from.set(b.x - dir.x * .13, b.y - dir.y * .13, b.z - dir.z * .13), LQ.set(b.x - dir.x * 1.05, b.y - dir.y * 1.05, b.z - dir.z * 1.05), .17, [3.8, 1.6, .5], w9, 1.5);
    m.quaternion.setFromUnitVectors(fwd, dir.set(b.vx, b.vy, b.vz).normalize());
    if (run) for (let j = 0; j < (calm ? 1 : 4); j++) { const k = R() * run, w = j ? rgb.fire : rgb.smoke; emit(b.x - dir.x * .15 - b.vx * k, b.y - dir.y * .15 - b.vy * k, b.z - dir.z * .15 - b.vz * k, -dir.x * .8 + (R() - .5) * .4, -dir.y * .8 + (R() - .5) * .4, -dir.z * .8 + (R() - .5) * .4, ...w, j ? .22 + R() * .2 : 1.3, j ? .1 : .3); }
  }
  missiles.done(); drawDebris();

  let d = 0, lamps = 0; for (const l of blasts) l.intensity = 0;
  for (const b of bits) {
    const p = b.t / b.life;
    if (b.k === 'chip' && d < CHIPS) { dummy.position.set(b.x, b.y, b.z); dummy.rotation.set(b.t * 7 + b.r * 90, b.t * 5, 0); dummy.scale.setScalar(b.r * Math.min(1, p * 3)); dummy.updateMatrix(); chips.setMatrixAt(d, dummy.matrix); chips.setColorAt(d++, tint.set(b.c)); }
    if (b.k === 'bolt') { dir.set(b.vx, b.vy, b.vz).normalize(); lum.strip('bolt', from.set(b.x - dir.x * .7, b.y - dir.y * .7, b.z - dir.z * .7), LQ.set(b.x + dir.x * .1, b.y + dir.y * .1, b.z + dir.z * .1), .22, [4.4, .5, .3], b.life * 90, 1.5); }
    if (b.k === 'flash') { const m = flashes.next(); m.position.set(b.x, b.y, b.z); m.scale.setScalar(b.r * (1.5 - p * .6)); m.material.color.setScalar(p * p * 5); if (b.r > 1.4 && lamps < 3) { const l = blasts[lamps++]; l.position.set(b.x, b.y + .3, b.z); l.intensity = 22 * p * Math.min(3, b.r / 2); } }
    if (b.k === 'ring') { const m = rings.next(), e = 1 - (p ** 2.5); m.position.set(b.x, b.y, b.z); m.scale.setScalar(b.r * 2 * (.15 + .85 * e)); m.material.color.set(b.c || '#ffffff').multiplyScalar(p * p * 1.6); }
    if (b.k === 'text') { const [x, y] = tag(b.x, b.y + .3 + (1 - p) * .6, b.z); tx.globalAlpha = Math.min(1, p * 2.5); tx.font = `600 ${b.big ? 28 : 16}px "Barlow Semi Condensed",sans-serif`; tx.textAlign = 'center'; tx.shadowColor = '#000'; tx.shadowBlur = 5; tx.fillStyle = b.big ? '#ffc93c' : '#ffd08a'; tx.fillText(b.s, x, y); tx.shadowBlur = 0; tx.globalAlpha = 1; }
  }
  drawFires(); chips.count = d; chips.instanceMatrix.needsUpdate = true; chips.instanceColor.needsUpdate = true; lum.draw(run); comas.done(); flashes.done(); rings.done();

  badges.length = 0; stars3.length = 0; if (mode === 'play' && !holding && !film3.on && !g.over) for (const t of g.towers) {   // an arrow over each tower the player can afford to upgrade
    const c = upCost(t), arrow = c && g.coins >= c, sc = specialCost(t), star = sc && g.coins >= sc; if (!arrow && !star) continue; const [x9, y0, ok] = tag(t.x, t.y + .75 + t.l * .05, t.z); if (!ok) continue; const y = y0 + (calm ? 0 : Math.sin(clock * 3 + t.rock) * 2);
    if (star) { const x = x9 + (arrow ? 13 : 0); tx.fillStyle = '#3b8eea'; tx.beginPath(); tx.arc(x, y, 10, 0, TAU); tx.fill(); tx.fillStyle = '#fff'; tx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? 2.7 : 6.2; tx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } tx.fill(); stars3.push({ t, x, y }); }
    if (!arrow) continue; const x = x9 - (star ? 13 : 0);
    tx.fillStyle = '#ff8436'; tx.beginPath(); tx.arc(x, y, 10, 0, TAU); tx.fill(); tx.strokeStyle = '#1c0c02'; tx.lineWidth = 2.4; tx.lineCap = tx.lineJoin = 'round'; tx.beginPath(); tx.moveTo(x - 4.5, y); tx.lineTo(x, y - 4.5); tx.lineTo(x + 4.5, y); tx.moveTo(x, y - 4); tx.lineTo(x, y + 5); tx.stroke(); badges.push({ t, x, y });
  }
  dome.visible = halo2.visible = false; let c = 0;
  if (mode === 'play') g.rt.rocks.forEach((r, i) => { if (!free(g, i) || film3.on) return; dummy.position.set(r.x, perch(r) + .03, r.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar((i === cur && holding) || i === site ? 1.25 : 1); dummy.updateMatrix(); pads.setMatrixAt(c, dummy.matrix); holding || i === site ? tint.setRGB(.5, 1.5, 3).multiplyScalar(1.1 + Math.sin(clock * 5) * .4) : tint.setRGB(.08, .2, .38); pads.setColorAt(c++, tint); });
  pads.count = c; pads.instanceMatrix.needsUpdate = true; pads.instanceColor.needsUpdate = true;
  if (sel?.home === undefined && sel?.rock !== undefined && TOWERS[sel.k].range) range3(sel, live(g, sel).range, true); if (isTower(sel) && sel.k === 'boost') range3(sel, auraOf(sel), true);
  for (const k in ghosts) ghosts[k].visible = false;
  const r = g.rt.rocks[cur];
  if (r && mode === 'play' && (holding || keyCursor)) {
    if (holding) {
      const o = ghosts[holding] ||= (q => (scene.add(q), q))(makeTower(holding, 0, true)), ok = free(g, cur); o.visible = ok; o.position.set(r.x, perch(r), r.z); if (TOWERS[holding].range || holding === 'boost') range3(seat(r), TOWERS[holding].range || TOWERS.boost.aura, ok);
      if (ok) { const [x, y] = tag(r.x, perch(r) + 1.25, r.z), s = holding === 'boost' ? (n => n ? `Boosts ${n} tower${n > 1 ? 's' : ''}` : 'No tower near enough yet')(g.towers.filter(t => helps(seat(r), t, t.k)).length) : holding === 'forge' ? `Its rocks cover ${Math.round(gateOf(g, seat(r)) * 100 / g.len)}% of the path` : holding === 'ram' ? 'Rockets launch from the station' : holding === 'repair' ? 'Reaches every tower' : holding === 'mine' ? `Up to ${TOWERS.mine.pay[0] * TOWERS.mine.loads} credits a wave` : `Covers ${Math.round(reach(g, holding, cur) * 25 / g.len)}% of the path`; tx.font = '600 14px "Barlow Semi Condensed",sans-serif'; tx.textAlign = 'center'; const w = tx.measureText(s).width + 16; tx.fillStyle = 'rgba(12,16,22,.85)'; tx.fillRect(x - w / 2, y - 16, w, 22); tx.fillStyle = '#dcebff'; tx.fillText(s, x, y); }
    }
    halo2.visible = true; halo2.position.set(r.x, perch(r) + .05, r.z);
  }
  if (isPad(sel) && free(g, sel.pad)) { const q = g.rt.rocks[sel.pad]; halo2.visible = true; halo2.position.set(q.x, perch(q) + .05, q.z); } drawPads();
  orderMark(); team.draw(near);
  if (mode === 'play' && !holding && !tale.on && g.fleet?.list.length && film3.k < .5) {      // where the next wave waits: a label on it, or an arrow at the edge of the screen that points there
    const l = g.fleet.list, c = k => l.reduce((n, q) => n + q.f[k], 0) / l.length, p = [c('x'), c('y'), c('z')], text = `Wave ${g.fleet.n}${g.eta > 0 && !busy(g) ? `, here in ${Math.ceil(g.eta)} s` : ''}`; let [x, y, ok] = tag(...p); const W = innerWidth, H = innerHeight, top = H * .3, low = H * .6;
    if (ok && x > 10 && x < W - 150 && y > top - 40 && y < low + 40) label(...p, text, 10);
    else { let a = Math.atan2(y - H * .45, x - W / 2); if (!ok) a += Math.PI; const s = Math.min((W / 2 - 24) / Math.max(.001, Math.abs(Math.cos(a))), H * .15 / Math.max(.001, Math.abs(Math.sin(a)))), ex = W / 2 + Math.cos(a) * s, ey = H * .45 + Math.sin(a) * s, left = ex < W / 2;
      tx.save(); tx.translate(ex, ey); tx.rotate(a); tx.fillStyle = '#ff9a4a'; tx.beginPath(); tx.moveTo(9, 0); tx.lineTo(-5, -7); tx.lineTo(-2, 0); tx.lineTo(-5, 7); tx.fill(); tx.restore(); tx.font = '600 14px "Barlow Semi Condensed",sans-serif'; tx.textAlign = left ? 'left' : 'right'; tx.shadowColor = '#000'; tx.shadowBlur = 5; tx.fillStyle = '#ffd9b8'; tx.fillText(text, ex + (left ? 16 : -16), ey + 5); tx.shadowBlur = 0; }
  }
  if (mode === 'play' && !holding) { for (const b of m0.bodies) label(b.x, b.y, b.z, b.name, b.r * .75 * near(b)); label(station.position.x, station.position.y, station.position.z, !rocketKnown && !g.guest && busy(g) ? 'Station: tap for a rocket' : 'Station', .9 * near(station.position)); }
  if (mode === 'play' && isBase(sel)) { const f = rocketTarget(g); if (f) aimMark(f); } for (const u of mode === 'play' ? g.rockets : []) if (u.f) aimMark(u.f);
  onGPU ? GPU.run(run, clock, dotMat.uniforms.px.value) : sendDots(); present();
}

// ---------- Loose debris: every piece feels the pull of the planets and the big asteroids, falls, slingshots, collides and burns up ----------
const LOOSE = lite ? 90 : 180, loose = [], redBolt = hdr('#ff3a20', 6), debris = inst(bake([rock(1, 57, undefined, undefined, undefined, lite ? 2 : tablet ? 3 : 5)]), LOOSE, stone); if (lite) debris.castShadow = false; debris.setColorAt(0, tint);
const chunkSize = () => .022 + R() ** 3.4 * .15, hits = { planet: 0, rock: 0, pair: 0 };
function launchRock(o = {}, first) {     // two thirds circle a planet in one broad disk, the rest fall in from far away, some of them against the traffic
  const B = g.bodies, falls = R() < .34, b = !falls && B.length > 1 && R() < .14 ? B[1] : B[0], m = mass(MAPS[g.m], b), a = R() * TAU, c = Math.cos(a), s = Math.sin(a);
  const r = falls ? (first ? 3 + R() * 7 : 8.5 + R() * 3) : b.r * 1.4 + R() ** 1.3 * (b === B[0] ? 5 : 1.1), tilt = (R() - .5) * (falls ? 1.1 : .3), v = Math.sqrt(m / r) * (falls ? (R() < .35 ? -1 : 1) * (.12 + R() * .5) : .9 + R() * .22);
  return Object.assign(o, { x: b.x + c * r, y: b.y + Math.sin(tilt) * r * c, z: b.z + s * r, vx: -s * v, vy: -Math.sin(tilt) * s * v, vz: c * v, s: chunkSize() * (falls ? 1.25 : 1), w: R() * 9, hot: 0, age: first ? 1 : 0 });
}
function shove(e, far, v) { for (const o of loose) { const l = dist(o, e); if (l > far) continue; const k = v * (1 - l / far) / (l || 1); o.vx += (o.x - e.x) * k; o.vy += (o.y - e.y) * k; o.vz += (o.z - e.z) * k; o.hot = 1; } }
function spray(o, n, nx, ny, nz, v, size) {      // splinters that fly off along a direction and then fall back by themselves
  if (!calm) for (let i = 0; i < n; i++) { const w = () => (R() - .5) * v * 1.3, k = v * (.4 + R()), life = 1.2 + R() * 1.6; bits.push({ k: 'chip', x: o.x + nx * .03, y: o.y + ny * .03, z: o.z + nz * .03, vx: nx * k + w(), vy: ny * k + w(), vz: nz * k + w(), r: size * (.25 + R() * .5), c: '#ffffff', life, t: life }); }
}
function drift(dt) {
  if (loose.g !== g.m) { loose.g = g.m; loose.length = 0; for (let i = 0; i < LOOSE; i++) loose.push(launchRock({}, true)); }
  const map = MAPS[g.m], hole = map.sky === 'hole', M = g.bodies.map(b => mass(map, b)), rocks = g.rt.rocks;
  for (let n = Math.min(6, Math.ceil(dt / .02)), h = dt / n; n--;) for (const o of loose) {
    for (let i = 0; i < M.length; i++) { const b = g.bodies[i], x = b.x - o.x, y = b.y - o.y, z = b.z - o.z, l = Math.max(b.r * .7, Math.hypot(x, y, z)), k = M[i] / (l * l * l) * h; o.vx += x * k; o.vy += y * k; o.vz += z * k; if (hole && l < b.r * 3.2) { const q = 1 - .05 * h; o.vx *= q; o.vy *= q; o.vz *= q; } }      // close to the black hole orbits decay, so pieces spiral in
    o.x += o.vx * h; o.y += o.vy * h; o.z += o.vz * h;
  }
  for (const o of loose) {
    o.hot = Math.max(0, o.hot - dt * .4); o.age = Math.min(1, o.age + dt * .7); if (Math.hypot(o.x, o.y, o.z) > 14) { launchRock(o); continue; }
    let gone = false; for (const b of g.bodies) { const x = o.x - b.x, y = o.y - b.y, z = o.z - b.z, l = Math.hypot(x, y, z) || 1, v = Math.hypot(o.vx, o.vy, o.vz); if (l < b.r * 1.5 && v > .9) o.hot = Math.max(o.hot, Math.min(1, (b.r * 1.5 - l) / (b.r * .4))); if (l > b.r * 1.01) continue;
      gone = true; hits.planet++; if (hole) { flash(o, .3 + o.s * 5, .2); break; }
      const big = o.s > .07, nx = x / l, ny = y / l, nz = z / l; burst(o, big ? 22 : 8, big ? 1.6 : .9, rgb.fire, big ? .8 : .5, .07, nx * 1.1, ny * 1.1, nz * 1.1); flash(o, .5 + o.s * 9, big ? .3 : .18); spray(o, big ? 7 : 2, nx, ny, nz, big ? 1.5 : 1, o.s * .7);
      if (big) { boom(o, o.s * 5, .9, map.sky === 'giant' ? 0 : 2); ring3(o, o.s * 6, .5, '#ffb070'); } break; }
    if (gone) { launchRock(o); continue; }
    for (const q of rocks) { if (q.gone) continue; const x = o.x - q.x, y = o.y - q.y, z = o.z - q.z; if (Math.abs(x) > 1.3 || Math.abs(y) > 1.3 || Math.abs(z) > 1.3) continue; const l = Math.hypot(x, y, z) || 1, k = .1 * q.r / Math.max(.3, l * l) * dt / l; o.vx -= x * k; o.vy -= y * k; o.vz -= z * k;      // the big asteroids pull a little, too
      if (l > q.r * .92 + o.s) continue; const nx = x / l, ny = y / l, nz = z / l, into = o.vx * nx + o.vy * ny + o.vz * nz; o.x = q.x + nx * (q.r * .92 + o.s); o.y = q.y + ny * (q.r * .92 + o.s); o.z = q.z + nz * (q.r * .92 + o.s); if (into >= 0) continue;
      o.vx -= nx * into * 1.55; o.vy -= ny * into * 1.55; o.vz -= nz * into * 1.55; o.w += 1; if (into < -.25) { hits.rock++; burst(o, 5, .5, rgb.smoke, .8, .1, nx * .4, ny * .4, nz * .4); spray(o, o.s > .06 ? 4 : 2, nx, ny, nz, .7, o.s * .6 + .012); if (into < -.5) flash(o, .35, .08); } }
  }
  for (let i = 0; i < loose.length; i++) { const a = loose[i]; for (let j = i + 1; j < loose.length; j++) {      // pieces that meet bounce, and small ones break when they meet fast
    const b = loose[j], x = b.x - a.x; if (x > .3 || x < -.3) continue; const y = b.y - a.y, z = b.z - a.z, near = (a.s + b.s) * 1.15 + .035, l2 = x * x + y * y + z * z; if (l2 > near * near) continue;
    const l = Math.sqrt(l2) || .001, nx = x / l, ny = y / l, nz = z / l, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz; if (v >= 0) continue; hits.pair++;
    const ma = a.s ** 3, mb = b.s ** 3, f = -1.5 * v / (ma + mb); a.vx -= nx * f * mb; a.vy -= ny * f * mb; a.vz -= nz * f * mb; b.vx += nx * f * ma; b.vy += ny * f * ma; b.vz += nz * f * ma; a.w += 2; b.w += 2;
    if (v > -.3) continue; const at3 = { x: a.x + x * .5, y: a.y + y * .5, z: a.z + z * .5 }, small = a.s < b.s ? a : b; flash(at3, .4 + (a.s + b.s) * 2, .12); burst(at3, 10, 1.4, rgb.gold, .4, .05); a.hot = b.hot = Math.max(a.hot, .8);
    if (v < -.6) { spray(at3, 6, nx, ny, nz, 1, small.s * .7 + .012); launchRock(small); }
  } }
}
const Q3 = new T.Quaternion(), X3 = V(1, 0, 0);
function drawDebris() {
  const hole = MAPS[g.m].sky === 'hole', b0 = g.bodies[0];
  loose.forEach((o, i) => {
    dummy.position.set(o.x, o.y, o.z); const k = o.age * o.s, near = hole ? Math.max(0, 1 - (dist(o, b0) / b0.r - 1) / 1.1) : 0;
    if (near > 0) { dummy.quaternion.copy(Q3.setFromUnitVectors(X3, dir.set(o.vx, o.vy, o.vz).normalize())); dummy.scale.set(k * (1 + near * 5), k * (1 - near * .6), k * (1 - near * .6)); }      // tides stretch what comes too close to the black hole
    else { dummy.rotation.set(clock * .7 + o.w, o.w * 2 + clock * .5, 0); dummy.scale.set(k, k * .75, k * .9); }
    dummy.updateMatrix(); debris.setMatrixAt(i, dummy.matrix); debris.setColorAt(i, tint.setRGB(1 + o.hot * 2.4, 1 + o.hot * .7, 1 + o.hot * .1));
    if (!calm && !paused && !tale.on && (o.hot > .25 ? R() < .5 : R() < .012)) emit(o.x, o.y, o.z, o.vx * .15, o.vy * .15, o.vz * .15, ...(o.hot > .25 ? rgb.ember.map(v => v * .6 * (.4 + o.hot)) : [.16, .15, .14]), o.hot > .25 ? .9 : 1.2, .05 + o.s * .5);
  });
  dummy.rotation.set(0, 0, 0); debris.count = tale.on ? 0 : loose.length;      // in a scene nothing floats through the picture
  debris.instanceMatrix.needsUpdate = debris.instanceColor.needsUpdate = true;
}

// ---------- Sound ----------
let lineOn = store.get('field', true); $('line').onclick = () => { store.set('field', lineOn = !lineOn); labels(); };      // the field lines along the flight path: faint, and brighter while something is being placed
let ac, iceTold = false;                                // the mixer itself is in sound.js
const wakeAudio = () => { try { ac ||= new AudioContext(); if (ac.state !== 'running' && !document.hidden) ac.resume(); openMix(); } catch {} };
addEventListener('pointerdown', wakeAudio); addEventListener('keydown', wakeAudio);

// ---------- What the simulation reports ----------
const HULL = { scout: '#8b95a5', fighter: '#d8483a', tank: '#75864f', rock: '#ffffff', shard: '#ffffff', ice: '#8fd0ff', chunk: '#8fd0ff', comet: '#8fd0ff', boss: '#ff9a5a', carrier: '#7fb0b8', mini: '#ff8a3c' };
let jolted = -9; const jolt = n => { if (clock - jolted < 2.5) return; jolted = clock; shake = Math.max(shake, n); };      // a short nudge of the camera, never one after another
const flash = (o, r, life) => { if (!calm) bits.push({ k: 'flash', x: o.x, y: o.y, z: o.z, r, life, t: life }); }, ring3 = (o, r, life, c) => bits.push({ k: 'ring', x: o.x, y: o.y, z: o.z, r, life, t: life, c });
function shatter(e, n, v, size, c) { if (calm) return; for (let i = 0; i < n; i++) { const u = R() * 2 - 1, a = R() * TAU, q = Math.sqrt(1 - u * u), s = v * (.3 + R()), life = .9 + R() * 1.2; bits.push({ k: 'chip', x: e.x, y: e.y, z: e.z, vx: q * Math.cos(a) * s + (e.dx || 0), vy: u * s + (e.dy || 0), vz: q * Math.sin(a) * s + (e.dz || 0), r: size * (.3 + R() * R()), c, life, t: life }); } }
let swayTold = false;
let blown = 0;      // mine blasts of the last moment
function events() {
  if (g.t - (g.blownAt || 0) > .25 || g.t < g.blownAt) { blown = 0; g.blownAt = g.t; }
  for (const e of g.ev) {
    learn.see(e); choices.see(e); talk.see(e); guest.see(e); worlds.see(e);
    if (e.e === 'fire') { if (e.t && e.k !== 'bay') { const t = e.t, o = { x: t.x + t.ax * .45, y: t.y + t.ay * .45, z: t.z + t.az * .45 }; flash(o, e.k === 'missile' ? .9 : .55, .09); lum.add('muzzle', o, e.k === 'missile' ? .6 : .36, .12, e.k === 'cryo' ? [.6, 1.7, 3] : [3.2, 1.4, .45], .7); if (e.k === 'missile') lum.add('impact', { x: t.x - t.ax * .5, y: t.y - t.ay * .5 + .1, z: t.z - t.az * .5 }, .7, .3, [2.6, 1.1, .4], .7); burst(o, 3, 1.5, e.k === 'cryo' ? rgb.ice : rgb.fire, .2, .07, t.ax * 2, t.ay * 2, t.az * 2); } fx({ blaster: 'blaster', missile: 'missile', bay: 'zap', cryo: 'cryo', sling: 'lay' }[e.k] || 'zap', e.t || e, e.k === 'sling' ? 2 : 1, e.k === 'sling' ? .7 : 1, { bay: 'drone', unit: 'drone' }[e.k] || (['blaster', 'missile', 'cryo', 'sling'].includes(e.k) ? e.k : 'laser')); }
    if (e.e === 'strafe') { const l = dist(e.t, e), o = { x: e.t.x + (R() - .5) * .5, y: e.t.y + .2 + R() * .4, z: e.t.z + (R() - .5) * .5 }; bits.push({ k: 'bolt', x: e.x, y: e.y, z: e.z, vx: (o.x - e.x) / l * 15, vy: (o.y - e.y) / l * 15, vz: (o.z - e.z) / l * 15, life: l / 15, t: l / 15, free: true, end: o }); fx('zap', e, .8, .75, 'strafe'); continue; }
    if (e.e === 'arrive') { const b = FOES[e.k]; if (b.rock) { lum.add('streak', e, 1.4, .3, [2.4, 1.6, 1], .5, .3); continue; } const q = Math.min(1.5, b.r * 3); lum.add('gate', e, q, .5, [.4, 1, 2.4], .24); lum.add('streak', e, q * 1.7, .35, [.7, 1.4, 2.8], .4, .2); continue; }   // the braking flash at the start of the path
    if (e.e === 'pulse') { flash(e, 1.3, .16); lum.add('gate', { x: e.x, y: e.y + .3, z: e.z }, 1.7, .45, [2.2, .9, 4]); lum.add('streak', e, 2.6, .3, [2, 1, 4], .8, .3); burst(e, 26, 3.4, [2.1, 1.1, 3.4], .4, .09); warp(e, e.r * 1.5, .5, .02); shove(e, e.r, 1); fx('pulse', e); }
    if (e.e === 'crack') { shatter(e, e.last ? 9 : 4, 2, e.last ? .1 : .06, '#ffffff'); burst(e, e.last ? 16 : 8, 2.4, rgb.ember, .45, .08); burst(e, e.last ? 5 : 2, .8, rgb.smoke, 1, .25); flash(e, .7, .1); fx('boomS', e, .75, .8, 'rock-hit'); if (e.last) shove(e, 1, .5); }
    if (e.e === 'spark') { fx('spark', e); burst(e, 5, 2.2, e.ours ? rgb.blue : rgb.gold, .3, .06); flash(e, .4, .08); lum.add('impact', e, .42, .26, e.ours ? [.5, 1.3, 3.4] : [3.2, 1.4, .4], .9); }
    if (e.e === 'splat' && e.k === 'layer' && ++blown > 3) { burst(e, 16, 2.6, e.cold ? rgb.ice : rgb.fire, .5, .12); lum.add('impact', e, e.r * 1.7, .4, e.cold ? [.5, 1.6, 3] : [3, 1.2, .35], .6); continue; }      // many mines at once: only the first few get the full blast
    if (e.e === 'splat') { if (e.k === 'cryo') { burst(e, 26, 2.2, rgb.ice, .7, .07); shatter(e, 7, 1.7, .045, '#d8f0ff'); flash(e, .7, .12); lum.add('frost', e, e.r * 1.3, .95, [.6, 1.7, 3.2], 1.2); } else { burst(e, 34, 3.2, rgb.fire, .55, .13); burst(e, 14, 1.2, rgb.ember, .9, .3); ring3(e, e.r * 1.1, .4); flash(e, 1.9, .25); fx('boomS', e, 1.1, 1, { layer: 'mine-hit', ram: 'ram-hit', mind: 'mind-hit' }[e.k] || 'missile-hit'); shove(e, 1.6, .9); boom(e, e.r * 1.15, .95); lum.add('impact', e, e.r * 1.7, .5, [3, 1.2, .35], .6); lum.add('streak', e, e.r * 1.8, .3, [3, 1.5, .7], .5, .25); warp(e, e.r * 1.6, .4, .012); } }
    if (e.x !== undefined) note(e, e.e === 'pop' ? (e.k === 'boss' ? 14 : FOES[e.k].r > .4 ? 5 : 1.4) : e.e === 'bite' ? 5 : e.e === 'splat' ? 1.2 : e.e === 'freeze' ? 2.5 : .25);
    if (e.e === 'pop' && e.k === 'boss') { film3.rest = 0; slowdown(e, 2.6, .16); } else if (e.e === 'pop' && FOES[e.k].r > .4 && Math.hypot(e.x - eye.look.x, e.y - eye.look.y, e.z - eye.look.z) < 5) slowdown(e, 1.1, .3);
    if (e.e === 'scramble') { lum.add('gate', e, .8, .4, [.6, 1.5, 4], .8); ring3(e, .9, .45, '#58b4ff'); burst(e, 20, 2, rgb.blue, .5, .1); flash(e, .9, .15); fx('launch', e, 1, 1, 'scramble'); }
    if (e.e === 'grip') fx('zap', e, 1.4, .45, 'grip');
    if (e.e === 'sway') { lum.add('gate', e, 1.7, .6, [3, .7, 2.4], .8); lum.add('streak', e, 2.2, .35, [2.6, .7, 2.2], .6, .3); burst(e, 34, 2.2, [2.4, .5, 1.9], .7, .1); ring3(e, 1.1, .5, '#ff8ae6'); if (e.pay) bits.push({ k: 'text', x: e.x, y: e.y + .2, z: e.z, s: '+' + e.pay, life: 1, t: 1 }); fx('mend', e, 1.1, .62, 'sway'); if (e.k === 'boss') { if (mode === 'play') say('The mothership is yours now, for good.'); } else if (mode === 'play' && !swayTold) { swayTold = true; say(`That ${FOES[e.k].name[0]} is yours for good now. It hunts the others until its hull gives out.`); } if (sel && sel.ours) unpick(); }
    if (e.e === 'heavy') { lum.add('gate', e, 1.5, .7, [3.4, 1.7, .6], .8); ring3(e, 1.4, .6, '#ffb060'); burst(e, 60, 2.4, rgb.fire, .8, .13); burst(e, 30, 1.2, rgb.ember, 1.1, .2); flash(e, 1.5, .25); bits.push({ k: 'text', x: e.x, y: e.y + .5, z: e.z, s: '−1 core', life: 1.2, t: 1.2 }); fx('launch', e, 1.6, .7, 'heavy'); }
    if (e.e === 'heavyhit') { boom(e, 2, 1.7); burst(e, 80, 4, rgb.fire, .9, .13); burst(e, 30, 1.6, rgb.ember, 1.2, .26); ring3(e, e.r * 1.3, .6); flash(e, 2.6, .35); shove(e, 2.2, 1.2); lum.add('impact', e, 3, .6, [3, 1.3, .4], .6); lum.add('streak', e, 4, .5, [3, 1.6, .8], .6, .25); warp(e, 2.6, .5, .013); fx('boomS', e, 1.5, .75, 'heavy-hit'); }
    if (e.e === 'ram') { lum.add('impact', e, .9, .35, [2, 2, 3.4], 1.2); burst(e, 14, 3, rgb.gold, .4, .08); flash(e, .8, .1); fx('boomS', e, .8, 1.2, 'ram'); }
    if (e.e === 'lay') { fx('lay', e.t); flash(e.t, .4, .08); }
    if (e.e === 'splat' && e.cold) { burst(e, 34, 2.2, rgb.ice, .9, .11); ring3(e, e.r * 1.3, .55, '#7fd4ff'); }
    if (e.e === 'thaw') { burst(e, 30, 1.8, [1, 4, 1.8], .6, .09); ring3(e, .9, .4, '#8dffb0'); fx('mend', e, 1, 1, 'thaw'); }
    if (e.e === 'dig') { bits.push({ k: 'text', x: e.x, y: e.y + .3, z: e.z, s: '+' + e.pay, life: 1, t: 1 }); burst(e, 14, 1.3, rgb.gold, .6, .09, 0, .8, 0); fx('dig', e); }
    if (e.e === 'mend') { burst(e, 40, 1.6, [1, 4, 1.8], .8, .1); ring3(e, 1.6, .7, '#8dffb0'); bits.push({ k: 'text', x: e.x, y: e.y + .4, z: e.z, s: '+1 core', life: 1.2, t: 1.2 }); fx('mend', e); }
    if (e.e === 'freeze') { const t = e.t, n = calm ? 6 : 60; for (let i = 0; i < n; i++) { const k = R(); emit(e.x + (t.x - e.x) * k + (R() - .5) * .16, e.y + (t.y - e.y) * k + (R() - .5) * .16, e.z + (t.z - e.z) * k + (R() - .5) * .16, (t.x - e.x) * .9, (t.y - e.y) * .9, (t.z - e.z) * .9, ...rgb.ice, .25 + k * .5, .13); } burst(t, 40, 2, rgb.ice, .8, .11); ring3(t, 1, .5, '#8fdcff'); flash(t, 1.2, .25); fx('freeze', t); allowed('repair') && !g.towers.some(q => q.k === 'repair') ? cue('frozen', 'pip-frozen') : cue('pip-frozen'); if (mode === 'play' && !iceTold) { iceTold = true; say('Ice asteroids freeze the nearest tower for two seconds. Lasers melt them fastest, and repair drones thaw towers.'); } }
    if (e.e === 'launch') { lum.add('muzzle', e, .7, .2, [3.6, 1.6, .5]); burst(e, 12, 1.5, rgb.ember, .4, .1); fx('launch', e, .8, 1, 'carrier'); }
    if (e.gold) { burst(e, 70, 3.4, rgb.gold, 1.1, .1); burst(e, 30, 1.3, rgb.gold, 1.6, .07); lum.add('streak', e, 4.5, .7, [3.4, 2, .5], .7, .2); fx('upgrade', e, .8, 1.15); if (mode === 'play') say(`Gold! You earned ${e.pay} credits.`); }
    if (e.e === 'pop') {
      const b = FOES[e.k], boss = e.k === 'boss', big = b.r > .4, s = boss ? 5 : big ? 2 : b.r > .3 ? 1.4 : 1, v = [e.dx * .8, e.dy * .8, e.dz * .8];
      flash(e, boss ? 4.5 : big ? 2.4 : 1.4, boss ? .5 : .2); burst(e, 26 * s, 2.6 * Math.sqrt(s), b.icy ? rgb.ice : b.rock ? rgb.ember : rgb.fire, .6 * Math.sqrt(s), .1, ...v); burst(e, 10 * s, .9 * Math.sqrt(s), b.icy ? rgb.ice : rgb.ember, .8 * Math.sqrt(s), .3 * Math.sqrt(s), ...v); burst(e, 6 * s, .7, rgb.smoke, 2, .5, ...v);
      const cold = b.icy ? 1 : b.rock ? 2 : 0; if (cold === 1) lum.add('frost', e, b.r * 4.6, 1.3, [.6, 1.6, 2.9], 1); else if (!cold) { lum.add('impact', e, b.r * (boss ? 6 : 3.6), boss ? 1.3 : .6, [3, 1.2, .35], .55); if (big || boss) lum.add('streak', e, boss ? 9 : 4, boss ? 1.1 : .5, [3, 1.8, 1], .6, .2); } if (boss) { boom(e, 3.6, 3.4); for (let i = 0; i < 4; i++) later.push([.25 + i * .22 + R() * .2, () => { const o = { x: e.x + (R() - .5) * 3, y: e.y + (R() - .5) * 2, z: e.z + (R() - .5) * 3 }; boom(o, 1.1 + R() * .7, 1.5 + R()); burst(o, 30, 3, rgb.fire, .8, .1); }]); ringOut(e, 6, 1.5); warp(e, 7, 1.2, .02); } else { boom(e, b.r * (b.rock ? 3.6 : 4.2), .9 + b.r * 1.7, cold); if (big) { if (!b.rock) ringOut(e, b.r * 5, .8); warp(e, b.r * 6, .6, .015); boom({ x: e.x + (R() - .5) * b.r * 1.5, y: e.y + (R() - .5) * b.r, z: e.z + (R() - .5) * b.r * 1.5, dx: e.dx, dy: e.dy, dz: e.dz }, b.r * 2.6, 1.2, cold); } }
      if (!big && b.r > .3) ring3(e, b.r * 3.2, .5); if (boss) { jolt(.6); if (mode === 'play') say('Four ships escaped the wreck. Finish them off.'); }
      shove(e, boss ? 7 : big ? 3 : 1.6, boss ? 3 : big ? 1.4 : .7);
      shatter(e, b.rock ? 10 * s : 4 * s, 1.4, b.r * (b.rock ? .32 : .2), HULL[e.k]); bits.push({ k: 'text', x: e.x, y: e.y, z: e.z, s: '+' + e.pay, life: e.gold ? 2.2 : 1, t: e.gold ? 2.2 : 1, big: e.gold }); fx(b.icy ? 'ice' : boss ? 'boomL' : big ? 'boomM' : 'boomS', e, 1, b.k === 'mini' ? 1.25 : 1, b.icy ? 'ice-end' : boss ? 'boss-end' : big ? 'big-end' : 'small-end'); if (b.icy && big) fx('boomM', e, .7, 1, 'ice-boom'); if (boss) { fx('hit', e, .6, .7, 'boss-hit'); cue('bossdown'); } else if (big) cue('praise');
      if (sel && sel.hp <= 0) unpick();
    }
    if (mode !== 'play') continue;
    if (e.e === 'bite') { jolt(.5); flash(e, 3, .4); burst(e, 90, 4, rgb.fire, .8, .14); ring3(e, 2.4, .6); boom(e, 2.2, 1.4); warp(e, 4, .6, .014); fx('hit', null, g.lives < 6 ? 1 : .7, 1, 'core'); g.lives > 0 && cue(g.lives < 6 && hasNew('corelow') ? 'corelow' : 'corehit'); if (sel && sel.hp <= 0) unpick(); }
    if (e.e === 'clear') { say(`Wave ${g.wave} cleared. You earned ${e.pay} credits.`); fx('clear'); cue('clear'); keep(); if (g.q === undefined && g.wave > (best[g.m] || 0)) { best[g.m] = g.wave; store.set('best', best); } }
    if (e.e === 'win') { fx('win'); if (g.q === undefined) cue('win'); finish(true); }
    if (e.e === 'lose') { fx('lose'); cue('lose'); finish(false); }
  }
  g.ev.length = 0;
}

// ---------- Saving: the state between waves ----------
const pack = () => ({ q: g.q, oi: g.oi || 0, m: g.m, coins: g.coins, lives: g.lives, wave: g.wave, won: g.won, l: g.L, near: g.guest?.near, asked: g.asked, sold: g.sold || 0, mine: g.turned.map(u => [u.k, Math.ceil(u.hp), Math.ceil(u.max), u.fury]), gone: g.rt.rocks.flatMap((r, i) => r.gone ? [i] : []), made: g.rt.rocks.flatMap((r, i) => r.made ? [[i, r.x, r.y, r.z]] : []), towers: g.towers.map(t => [t.k, t.rock, t.l, t.aim, t.spent, t.earned || 0, t.sp || 0, ...(t.k === 'layer' ? [g.mines.filter(o => o.home === t).length] : [])]) });
function keep(now) { if (team.on) return; if (mode === 'play' && (now || !busy(g)) && !g.over) store3(pack()); }
function store3(s) { if (g.q === undefined) store.set('save', saved = s); else store.set(mine('tsave'), savedTale = s); }   // story and free play each keep their own save
function load(s) {
  begin(s.m, s.q); Object.assign(g, { oi: s.oi || 0, coins: s.coins, lives: s.lives, wave: s.wave, won: s.won, L: s.l, asked: s.asked || {}, sold: s.sold || 0 }); if (g.guest && s.near >= 0) g.guest.near = s.near;
  for (const [i, x, y, z] of s.made || []) g.rt.rocks[i] = { x, y, z, r: PAD.r, turn: 0, look: 0, made: true }; for (const i of s.gone || []) if (g.rt.rocks[i]) g.rt.rocks[i].gone = true; setRocks();
  g.towers = s.towers.filter(t => g.rt.rocks[t[1]]).map(([k, i, l, aim, spent, earned, sp, out]) => makeSeat(g, k, i, { l, aim, spent, earned, sp, out })); stockMines(g); muster3(g, s.mine || []); store3(s); say(`Welcome back. Wave ${s.wave + 1} is next.`);
}

// ---------- Screens ----------
let hintT = 0;
const say = s => { $('hint').textContent = s; hintT = 5; }, HINT = 'Pick a tower, then an asteroid to build it on. Tap the orange arrow above a tower to upgrade it.';
const isTower = o => o && o.rock !== undefined, isBase = o => !!o && o.base === true;
let rocketKnown = store.get('rocket', false);
{ const warm = mesh(bake([part(new T.BoxGeometry(.002, .002, .002), '#fff')]), rimed); warm.frustumCulled = false; scene.add(warm); setTimeout(() => scene.remove(warm), 8000); }      // builds the frost shader early, so the first frozen tower doesn't stall the picture
function aimMark(f) { const [x, y, ok] = tag(f.x, f.y, f.z); if (!ok) return; const q = 13 + FOES[f.k].r * 14; tx.strokeStyle = '#ff8436'; tx.lineWidth = 2; tx.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { tx.moveTo(x + a * q, y + b * (q - 7)); tx.lineTo(x + a * q, y + b * q); tx.lineTo(x + a * (q - 7), y + b * q); } tx.stroke(); }      // brackets around the enemy a rocket will hit
function fire() { const no = rocketStop(g); if (no) return say(no + '.'); launchRocket(g); team.did('rocket'); if (!rocketKnown) store.set('rocket', rocketKnown = true); say(`Rocket launched for one core cell. ${g.lives} left.`); keep(); }
function show() {
  const play = mode === 'play', phone = onPhone(); $('menu').hidden = play; $('bar').hidden = !play; $('props').hidden = !play || !sel; $('dock').hidden = !play || (phone && !!sel); $('hint').hidden = !play || (phone && !!sel);
  if (sel) $('props').classList.toggle('left', !phone && tag(sel.x, sel.y, sel.z)[0] > innerWidth - 330);
  $('up').hidden = $('sell').hidden = !isTower(sel) && !isPad(sel); if (isBase(sel)) $('up').hidden = false; $('follow').hidden = isPad(sel) || isBase(sel); $('specials').hidden = !isTower(sel) || !specialCost(sel); $('aim').hidden = isBase(sel) ? false : !isTower(sel) || !TOWERS[sel.k].dmg || sel.k === 'layer' || sel.k === 'ram' || sel.k === 'pulse' || sel.k === 'forge'; $('follow').setAttribute('aria-pressed', following); rowsWas = '';
}
function unpick() { sel = null; site = -1; following = false; show(); }
function begin(m, q) {
  action(false);   g = newGame(m, q); hush(); mode = 'play'; mapId = m; sel = holding = null; layStop(); site = -1; following = false; cur = -1; bits = []; paused = false; $('end').hidden = true; Object.assign(view, { az: 0, tilt: 0, zoom: 1 });
  if (q === undefined) store.set('map', m); deal(); show(); setField(); hintT = 0; $('hint').textContent = HINT;
}
const allowed = k => g.q === undefined || STORY_TOOLS[g.q].includes(k);
function deal() { const n = KINDS.filter(k => { const ok = allowed(k); $('c-' + k).hidden = !ok; $('c-' + k).classList.toggle('fresh', g.q !== undefined && g.q > 0 && STORY[g.q].fresh.includes(k)); return ok; }).length; $('cards').classList.toggle('lots', n > 12); $('cards').classList.toggle('full', n > 13); $('cards').style.setProperty('--n', n + 1); $('cards').style.setProperty('--h', n > 7 ? Math.ceil((n + 1) / 2) : n + 1); $('cards').style.setProperty('--p', n > 5 ? Math.min(7, Math.ceil((n + 2) / 2)) : n + 2); guest.cards(); }   // the story hands out towers mission by mission
vault.quiet = () => mode !== 'play' || tale.on || !g || !g.wave;      // videos are fetched ahead only on the menu, on the briefing and before the first wave
function mission(q) { quest = q; store.set(mine('tsave'), savedTale = null); begin(STORY[q].m, q); eye.d = fit.d; vault.ahead(filesFor(q)); fetchLines(STORY[q].intro).then(() => fetchLines(ORDERS[q].map(n => [n[1], n[3]]), Object.values(STORY[q].radio), guest.outro(STORY[q].outro), ...guest.lines(q))); fetchFilm(`after-${q + 1}`); playOpener(`before-${q + 1}`, () => playScene(STORY[q].intro, () => { const s = STORY[q].fresh.map(k => TOWERS[k].name); say(q ? `Mission ${q + 1}: ${STORY[q].name}.${s.length ? ` New: ${s.join(' and ')}.` : ''}` : HINT); hintT = 9; })); }
function menu() {
  team.leave(); if (tab === 'team' && !team.offered) tab = 'free';
  const story_ = tab === 'story', lore = tab === 'lore'; if (story_) mapId = STORY[quest].m; else mapId = store.get('map', 0); if (!MAPS[mapId]) mapId = 0; hush();
  vault.ahead(filesFor(story_ ? quest : undefined));
  action(false);   mode = 'menu'; sel = holding = null; layStop(); site = -1; following = false; paused = false; speed = 1; bits = []; $('end').hidden = true; Object.assign(view, { az: 0, tilt: 0, zoom: 1 });
  g = newGame(mapId); g.coins = 1e6;
  for (const k of ['missile', 'blaster', 'cryo', 'laser', 'sling', 'pulse', 'ram', 'bay', 'layer']) { let b = -1, n = -1; g.rt.rocks.forEach((_, i) => { if (free(g, i)) { const r = reach(g, k, i); if (r > n) { n = r; b = i; } } }); place(g, k, b); }   // a battle runs behind the menu
  g.wave = 7; callWave(g); for (let i = 0; i < 700; i++) step(g, 1 / 60); g.ev.length = 0;
  MAPS.forEach((_, i) => $('map' + i).setAttribute('aria-pressed', i === mapId));
  $('tabs').hidden = $('tabl').hidden = !STORY.length; $('tabs').setAttribute('aria-pressed', story_); $('tabf').setAttribute('aria-pressed', !story_ && !lore && tab !== 'team'); team.menu(); $('tabl').setAttribute('aria-pressed', lore); $('shelf').hidden = $('reels').hidden = !lore; $('start').hidden = lore; shelf(); $('maps').hidden = story_ || lore; $('quests').hidden = !story_; $('stories').hidden = STORIES.length < 2 || !(story_ || lore); for (const b of $('stories').children) b.setAttribute('aria-pressed', b.dataset.id === story.id);
  put('blurb', lore ? 'Records from the outpost. Finish missions to open more.' : tab === 'team' ? 'Up to four players defend one station together. You share the credits and the core.' : story_ ? story.about : 'Protect the station for 20 waves on any map, with every tower.');
  STORY.forEach((q, i) => { const b = $('q' + i), n = progress.stars[i] || 0; b.disabled = i > progress.done; b.setAttribute('aria-pressed', i === quest); put('qs' + i, i > progress.done ? 'Locked' : n ? '★'.repeat(n) + '☆'.repeat(3 - n) : 'New'); });
  put('start', story_ ? `Play mission ${quest + 1}` : tab === 'team' ? 'Start a battle together' : 'Launch'); const s = story_ ? savedTale : tab === 'team' ? null : saved;
  $('resume').hidden = !s || lore; if (s) $('resume').textContent = `Resume ${story_ ? STORY[s.q].name : MAPS[s.m].name}, wave ${s.wave + 1}`;
  learn.menu(); show(); setField();
}
function finish(win) {
  if (!win && learn.lost()) return;
  action(false); hush(); const q = g.q, tale3 = STORY[q];
  if (tale3 && win && !tale.done && !g.told) {            // the closing scene plays first, then the score
    g.told = true; progress.done = Math.max(progress.done, q + 1); progress.stars[q] = Math.max(progress.stars[q] || 0, starsFor(g.lives)); store.set(mine('tale'), progress); store.set(mine('tsave'), savedTale = null);
    return playScene(guest.outro(tale3.outro), () => playFilm(q === STORY.length - 1 ? `ending-${store.get(mine('fate'), 0)}` : `after-${q + 1}`, () => finish(true)));
  }
  if (tale3) {
    const fresh3 = win && LORE.some((l, i) => l[0] === q + 1 && !loreRead().includes(i)) ? loreFrom(q + 1) : '';
    if (!win) store.set(mine('tsave'), savedTale = null); holding = null; unpick(); const n = starsFor(g.lives), last = q === STORY.length - 1;
    put('endt', win ? (last ? 'The end' : 'Mission complete') : 'Station lost'); put('ends', win ? '★'.repeat(n) + '☆'.repeat(3 - n) : ''); $('ends').hidden = !win; $('ends').setAttribute('aria-label', `${n} of 3 stars`);
    put('endp', win ? `${tale3.name} finished with ${g.lives} of 20 cells left.${n < 3 ? ' Keep 18 cells for three stars.' : ''}${last ? ' Thank you for playing.' : ''}${guest.result()}${fresh3 ? ` New in the archive: ${fresh3}.` : ''}` : `You reached wave ${g.wave} of ${g.total} in ${tale3.name}. Try another mix of towers.`);
    put('again', win ? 'Replay' : 'Try again'); $('again').classList.toggle('go', !win || last); put('more', 'Next mission'); $('more').classList.add('go'); $('more').hidden = !win || last; put('tomenu', 'Missions'); $('end').hidden = false; (win && !last ? $('more') : $('again')).focus(); return;
  }
  $('ends').hidden = true; put('again', 'Play again'); $('again').classList.add('go'); put('more', 'Keep going'); $('more').classList.remove('go'); put('tomenu', 'Change system');
  if (!win && !team.on) { saved = null; store.set('save', null); }
  holding = null; unpick();
  $('endt').textContent = win ? 'The station held' : 'Station lost';
  $('endp').textContent = win ? `All ${WAVES} waves beaten with ${g.lives} of 20 cells left.` : `You reached wave ${g.wave}. Your best at ${MAPS[g.m].name} is ${best[g.m] ? 'wave ' + best[g.m] + ' cleared' : 'still to come'}.`;
  $('more').hidden = !win; $('end').hidden = false; $('again').focus();
}
$('again').onclick = () => { if (g.q !== undefined) { const q = g.q; begin(g.m, q); return; } if (team.on) return team.again(); saved = null; store.set('save', null); begin(g.m); };
$('more').onclick = () => { if (g.q !== undefined) return mission(g.q + 1); $('end').hidden = true; say('Endless mode. The attackers keep getting tougher.'); };
$('tomenu').onclick = () => { if (g.q !== undefined) quest = Math.min(g.won ? g.q + 1 : g.q, STORY.length - 1, progress.done); menu(); }; $('tomenu2').onclick = () => { keep(); menu(); };
if (store.where === 'memory') $('ver').textContent += '. Saved games could not be opened, please reload';
$('gfx').textContent = onGPU ? 'Graphics: WebGPU' : navigator.gpu ? 'Graphics: WebGL' : 'Graphics: WebGL (no WebGPU here)'; $('gfx').disabled = !navigator.gpu; $('gfx').onclick = () => { const b = $('gfx'); if (!b.dataset.sure) { const was = b.textContent; b.dataset.sure = 1; b.textContent = `Tap again to switch to ${onGPU ? 'WebGL, the simpler graphics' : 'WebGPU'}`; setTimeout(() => { delete b.dataset.sure; b.textContent = was; }, 4000); return; } store.set('gfx', onGPU ? 'webgl' : 'webgpu'); window.name = onGPU ? 'orbit-webgl' : ''; store.flush().finally(() => location.reload()); };
$('own').onclick = () => team.host(mapId); $('start').onclick = () => tab === 'team' ? team.go(mapId) : tab === 'story' ? mission(quest) : begin(mapId); $('resume').onclick = () => load(tab === 'story' ? savedTale : saved);
for (const [id, t] of [['tabs', 'story'], ['tabf', 'free'], ['tabt', 'team'], ['tabl', 'lore']]) $(id).onclick = () => { tab = t; store.set('tab', t); menu(); };
function fillStory() {                   // the mission list and the archive of the chosen story
  $('quests').replaceChildren(...STORY.map((q, i) => { const m = MAPS[q.m], b = document.createElement('button'), dot = document.createElement('i'), t = document.createElement('b'), note = document.createElement('small'); b.className = 'quest'; b.id = 'q' + i; b.title = m.name; dot.style.background = m.sky === 'hole' ? '#000' : `radial-gradient(circle at 30% 28%,${m.orb},#05070b 95%)`; if (m.sky === 'hole') dot.style.boxShadow = '0 0 0 2px #ffb45a inset'; t.textContent = `${i + 1}. ${q.name}`; note.id = 'qs' + i; b.append(dot, t, note); b.onclick = () => { quest = i; menu(); }; return b; }));
  fillShelf();
}
$('stories').replaceChildren(...STORIES.map(s => { const b = document.createElement('button'); b.textContent = s.title; b.dataset.id = s.id; b.onclick = () => { useStory(s.id); quest = Math.min(progress.done, STORY.length - 1); fillStory(); menu(); }; return b; })); fillStory();
$('scene').onclick = e => { if (e.target.closest('#sskip')) skip(); else if (e.target.closest('#sa1')) choose2(0); else if (e.target.closest('#sa2')) choose2(1); else if (e.target.closest('#sa3')) choose2(2); else forward(); };
$('maps').innerHTML = MAP_ORDER.map(i => { const m = MAPS[i]; return `<button class="map" id="map${i}"><i style="background:radial-gradient(circle at 30% 28%,${m.orb},#05070b 95%);${m.sky === 'hole' ? 'background:#000;box-shadow:0 0 0 3px #ffb45a inset,0 0 10px #ff8a3c' : ''}"></i><span><b>${m.name}</b><small>${m.tip}${best[i] ? ` Best: wave ${best[i]}.` : ''}</small></span></button>`; }).join('');
MAPS.forEach((m, i) => $('map' + i).onclick = () => { store.set('map', i); menu(); });
const KINDS = Object.keys(TOWERS);
$('cards').innerHTML = KINDS.map(k => `<button class="card" id="c-${k}" title="${TOWERS[k].name}. ${TOWERS[k].tip}. ${TOWERS[k].cost} credits."><img src="icon-${k}.webp" alt="" width="50" height="54" draggable="false"><span><b>${TOWERS[k].short || TOWERS[k].name}</b><small>${TOWERS[k].cost}</small></span></button>`).join('') + `<button class="card" id="c-pad" title="An artificial platform to build a tower on. ${PAD.cost} credits."><img src="icon-platform.webp" alt="" width="50" height="54" draggable="false"><span><b>Platform</b><small>${PAD.cost}</small></span></button><button class="card" id="others" aria-expanded="false"><i aria-hidden="true">•••</i><b>More</b></button>`;
{ const b = $('c-pad'); let start = null, drag = false;       // tap to pick up, or drag straight to its place
  b.onpointerdown = e => { start = [e.clientX, e.clientY]; drag = false; b.setPointerCapture(e.pointerId); };
  b.onpointermove = e => { if (!start) return; if (!drag && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10) { drag = true; if (!laying && !layStart()) start = null; } if (start && drag) layMove(e.clientX, e.clientY - (e.pointerType === 'touch' ? 40 : 0)); };
  b.onpointerup = () => { if (start && drag) { if (laying?.p && !laying.why) layBuild(); else layStop(); } start = null; };
  b.onpointercancel = () => { start = null; if (drag) layStop(); };
  b.onclick = () => { if (drag) { drag = false; return; } layStart(); };
}
for (const k of KINDS) {
  const b = $('c-' + k); let start = null, drag = false;        // tap to pick up, or drag straight onto an asteroid
  b.onpointerdown = e => { start = [e.clientX, e.clientY]; drag = false; b.setPointerCapture(e.pointerId); };
  b.onpointermove = e => { if (!start) return; if (!drag && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10) { drag = true; if (!take(k)) start = null; } if (start && drag) { keyCursor = false; cur = rockAt(e.clientX, e.clientY - (e.pointerType === 'touch' ? 40 : 0), 70); } };
  b.onpointerup = () => { if (start && drag) { if (cur >= 0) build(cur); if (holding) drop(); } start = null; };
  b.onpointercancel = () => { start = null; if (drag) drop(); };
  b.onclick = () => { if (drag) { drag = false; return; } const there = site; if (holding === k) drop(); else if (take(k) && free(g, there)) build(there); };
}
function rockAt(x, y, far = 44) {        // the asteroid (or its tower) nearest to a point on the screen
  let b = -1, s = 1; g.rt.rocks.forEach((r, i) => { if (r.gone) return; const [a, c, ok] = tag(r.x, r.y + r.r * .5, r.z); if (!ok) return; const q = Math.hypot(a - x, c - y) / Math.max(far, .8 * innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360)) / cam.position.distanceTo(probe.set(r.x, r.y, r.z))); if (q < s) { s = q; b = i; } }); return b;
}
const stars3 = [], badges = [];                       // where the upgrade arrows were last drawn
function badgeAt(x, y, list = badges) { let b = null, s = 18; for (const q of list) { const r = Math.hypot(q.x - x, q.y - y); if (r < s) { s = r; b = q.t; } } return b; }
function foeAt(x, y) { let b = null, s = 26; for (const f of g.foes) { const [a, c, ok] = tag(f.x, f.y, f.z), q = Math.hypot(a - x, c - y); if (ok && q < s) { s = q; b = f; } } return b; }
function take(k) {
  if (mode !== 'play' || g.over) return false;
  const need = costOf(g, k) - g.coins; if (need > 0) { say(`${TOWERS[k].name} needs ${need} more credits.`); return false; }
  action(false); holding = k; sel = null; layStop(); site = -1; following = false; cur = -1; show(); say(`${TOWERS[k].name}: ${TOWERS[k].tip.toLowerCase()}. Tap a lit asteroid to build it.`); return true;
}
function drop() { holding = null; cur = -1; }
function build(i, again) {
  if (!free(g, i)) { say('That asteroid is taken.'); return; }
  const t = place(g, holding, i); if (!t) return; team.did('build', KINDS.indexOf(holding), i);
  fx('place', t); if (g.towers.length === 1) cue('firstbuild'); burst({ x: t.x, y: t.y - .4, z: t.z }, 30, 1.8, rgb.blue, .6, .08); keep(); if (!again || g.coins < TOWERS[holding].cost) drop();
}
const fingers = new Map(); let turned = false, gap = 0;
cv.onpointerdown = e => { if (!fingers.size) turned = false; fingers.set(e.pointerId, [e.clientX, e.clientY, e.clientX, e.clientY]); };
cv.onpointermove = e => {
  if (e.pointerType !== 'touch') { if (laying && !(turned && fingers.size)) layMove(e.clientX, e.clientY); keyCursor = false; cur = mode === 'play' ? rockAt(e.clientX, e.clientY) : -1; cv.style.cursor = turned && fingers.size ? 'grabbing' : (cur >= 0 && (holding || towerOn(g, cur))) || badgeAt(e.clientX, e.clientY) ? 'pointer' : 'grab'; }
  const f = fingers.get(e.pointerId); if (!f) return;
  const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY;
  if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(gap / d); gap = d; turned = true; return; }
  if (!turned && Math.hypot(f[0] - f[2], f[1] - f[3]) > 8) { turned = true; try { cv.setPointerCapture(e.pointerId); } catch {} }
  if (turned && !film3.on) { view.az -= dx * .006; view.tilt = Math.max(-1.35 - basePitch(), Math.min(1.45 - basePitch(), view.tilt + dy * .005)); }
};
const lift = e => { fingers.delete(e.pointerId); gap = 0; };
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); addEventListener('pointerup', lift);
function zoom(k) { if (film3.on) return; view.zoom = Math.max(.12, Math.min(1.8, view.zoom * k)); }
cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .002)); }, { passive: false });
$('home').onclick = () => { Object.assign(view, { az: 0, tilt: 0, zoom: 1 }); following = false; show(); };
cv.onpointerleave = () => { if (!keyCursor) cur = -1; };
function act(i, x, y, again, touch) {
  if (mode !== 'play' || g.over || film3.on) return;
  if (laying) return x === undefined ? layBuild() : layTap(x, y, touch);
  const pick = !holding && x !== undefined && badgeAt(x, y, stars3), near2 = (l, t) => { const q = l.find(o => o.t === t); return q ? Math.hypot(q.x - x, q.y - y) : 99; };   // a star opens the panel with the two powers
  if (pick && near2(stars3, pick) < near2(badges, badgeAt(x, y))) { sel = pick; return show(); }
  const quick = !holding && x !== undefined && badgeAt(x, y); if (quick) { if (levelUp(quick)) say(`${TOWERS[quick.k].name} is now level ${quick.l + 1}.`); return show(); }
  const t = towerOn(g, i); if (holding && i >= 0 && !t) return build(i, again);
  if (!holding && x !== undefined) {     // the station, unless a tower, a rock or a ship is closer to the finger
    const s = station.position, off = o => { const [a, b, ok] = tag(o.x, o.y, o.z); return ok ? Math.hypot(a - x, b - y) : 1e9; }, far = off(s), rock3 = g.rt.rocks[i], foe3 = foeAt(x, y);
    if (far < Math.max(28, 900 / cam.position.distanceTo(s)) && !(rock3 && off(rock3) < far) && (far < 18 || !foe3 || far < off(foe3))) { sel = { base: true, x: s.x, y: s.y, z: s.z }; following = false; site = -1; return show(); }
  }
  const f = !holding && x !== undefined && foeAt(x, y); if (f || t) { sel = f || t; holding = null; following = following && !!sel; return show(); }
  if (!holding && free(g, i) && !(isPad(sel) && sel.pad === i)) { sel = padOf(i); following = false; site = -1; return show(); }
  if (holding) drop(); unpick();
}
cv.onclick = e => { if (turned) { turned = false; return; } keyCursor = false; act(rockAt(e.clientX, e.clientY), e.clientX, e.clientY, e.shiftKey, e.pointerType === 'touch'); };
$('others').onclick = ev => { ev.stopPropagation(); $('others').setAttribute('aria-expanded', document.body.classList.toggle('more')); };
addEventListener('click', () => { document.body.classList.remove('more'); $('others').setAttribute('aria-expanded', false); });
$('close').onclick = unpick; $('action').onclick = () => action(true); $('strategy').onclick = () => action(false); $('next2').onclick = () => $('next').click();
// Auto upgrade: spends spare credits, one level at a time. It never touches the credits for a tower the crew asks for, keeps 100 for a new tower while there is room for one, and leaves the special powers to the player.
const worth = t => { const b = TOWERS[t.k], late3 = g.total ? g.wave / g.total : 0; return (b.dmg || t.k === 'pulse' || t.k === 'forge' || t.k === 'mind' || t.k === 'cryo' ? .4 + reach(g, t.k, t.rock) * .12 : t.k === 'boost' ? .5 + .4 * g.towers.filter(o => o !== t && helps(t, o, o.k)).length : t.k === 'mine' ? 1.6 * (1 - late3) : .7) / upCost(t); };
function autoUpgrade(dt) {
  if (!autoUp || g.remote || mode !== 'play' || g.over || holding || laying || (upRest -= dt) > 0) return; upRest = .8; const o = g.order, asked = o && (o.up ? g.towers.find(t => t.rock === o.spot && upCost(t)) : null);
  if (asked) { if (g.coins >= upCost(asked)) levelUp(asked, true); return; }
  const spare = g.coins - (o ? TOWERS[o.k].cost : g.rt.rocks.some((_, i) => free(g, i)) ? 100 : 0), best3 = g.towers.filter(t => upCost(t) && upCost(t) <= spare).sort((a, b) => worth(b) - worth(a))[0]; if (best3) levelUp(best3, true);
}
$('autoup').onclick = () => { autoUp = !autoUp; upRest = .8; store.set('autoup', autoUp); say(autoUp ? 'Auto upgrade is on. Spare credits go into your towers. You still choose the special powers.' : 'Auto upgrade is off.'); };
function levelUp(t, self) { const was = makes(t.l); if (upgrade(g, t)) { team.did('up', t.rock, t.l); if (t.k === 'forge' && makes(t.l) !== was) say(`The forge makes ${SENDS[makes(t.l)].name[1]} now.`); fx('upgrade', t, self ? .5 : 1); burst(t, 40, 2, rgb.gold, .7, .08); keep(); return true; } if (upCost(t)) say(`This upgrade needs ${upCost(t) - g.coins} more credits.`); return false; }
$('up').onclick = () => { if (isBase(sel)) fire(); else if (isPad(sel)) { const i = sel.pad; unpick(); site = i; say('Pick the tower to build here.'); } else if (isTower(sel)) levelUp(sel); };
for (const n of [1, 2]) $('sp' + n).onclick = () => { if (!isTower(sel) || !special(g, sel, n)) return; team.did('power', sel.rock, n); const q = SPECIALS[sel.k][n - 1]; say(`${TOWERS[sel.k].name}: ${q.name}. ${q.tip}.`); fx('upgrade', sel, 1.2, .8, 'special'); burst(sel, 60, 2.4, rgb.blue, .8, .09); keep(); show(); };
$('sell').onclick = () => { if (isPad(sel)) return padSell(sel.pad); if (!isTower(sel) || !team.maySell(sel)) return; team.did('sell', sel.rock); sell(g, sel); unpick(); keep(); };
$('aim').onclick = () => { if (isBase(sel)) { g.hunt = g.hunt === 'nearest' ? 'strongest' : 'nearest'; team.did('hunt', g.hunt === 'nearest' ? 1 : 0); } else if (isTower(sel)) { sel.aim = (sel.aim + 1) % 4; sel.tgt = null; team.did('aim', sel.rock, sel.aim); keep(); } };
$('follow').onclick = () => { if (!sel) return; following = !following; view.zoom = 1; show(); };
$('next').onclick = ev => { if (mode !== 'play' || !$('end').hidden || learn.hold(ev) || guest.hold(ev)) return; const e = earlyBonus(g); keep(true); if (callWave(g)) { paused = false; team.did('wave', g.wave); horn(); say(e ? `Early call. ${e} bonus credits.` : `Wave ${g.wave} is coming.`); } };
const horn = () => { fx('braam', null, g.wave % 5 ? .5 : 1, g.wave % 5 ? 1.12 : .9, 'horn'); cue(g.wave === g.total ? 'lastwave' : 'wave'); };
$('pause').onclick = () => { if (mode === 'play') { paused = !paused; team.did('pace', speed, paused ? 1 : 0); } };
const speeds = [...document.querySelectorAll('[data-s]')]; for (const b of speeds) b.onclick = () => { speed = +b.dataset.s; paused = false; team.did('pace', speed, 0); };
$('auto').onclick = () => { auto = !auto; rest = 0; store.set('auto', auto); say(auto ? (g.wave ? 'Auto skip is on. The next wave starts as soon as this one has launched.' : 'Auto skip is on. Start wave 1 when you are ready.') : 'Auto skip is off.'); };
$('order').onclick = orderTap;
$('sound').onclick = () => { mute = !mute; if (mute) hushVoice(); store.set('mute', mute); };
addEventListener('keydown', e => {
  if (tale.on) { if (e.key === 'Escape') skip(); else if ((e.key === ' ' || e.key === 'ArrowRight') && !e.target.closest?.('button')) forward(); return; }
  if (mode !== 'play' || e.target.closest?.('input') || e.ctrlKey || e.metaKey || e.altKey || !$('end').hidden) return;
  const k = e.key.toLowerCase(), go = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
  if (go && laying && document.activeElement === cv) { e.preventDefault(); layNudge(...go); }
  else if (go && document.activeElement === cv) {      // hop to the next asteroid in that direction on screen
    e.preventDefault(); keyCursor = true; const r = g.rt.rocks, o = r[cur] ? tag(r[cur].x, r[cur].y, r[cur].z) : [innerWidth / 2, innerHeight / 2]; let b = cur, s = 1e9;
    r.forEach((q, i) => { if (i === cur || q.gone) return; const [x, y] = tag(q.x, q.y, q.z), a = (x - o[0]) * go[0] + (y - o[1]) * go[1], w = Math.abs((x - o[0]) * go[1]) + Math.abs((y - o[1]) * go[0]); if (a > 4 && a + w * 2 < s) { s = a + w * 2; b = i; } }); cur = Math.max(0, b);
  } else if (k === 'enter' && document.activeElement === cv) act(cur, undefined, undefined, e.shiftKey);
  else if (KINDS.filter(allowed)[k - 1]) take(KINDS.filter(allowed)[k - 1]);
  else if (k === 'c') action(!film3.on);
  else if (k === 'escape') { if (film3.on) return action(false); layStop(); drop(); unpick(); }
  else if (k === 'n') $('next').click(); else if (k === 'p') $('pause').click(); else if (k === 'f') { speed = { 1: 2, 2: 3, 3: 5 }[speed] || 1; team.did('pace', speed, paused ? 1 : 0); } else if (k === 'a') $('auto').click();
  else if (k === 'u') $('up').click(); else if (k === 's') $('sell').click();
});
const put = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
let rowsWas = '';
let padShown = null, padInfo = [];
function labels() {
  $('home').hidden = mode !== 'play' || film3.on || !moved() || (onPhone() && !!sel); orderCard(); guest.hud(); if (mode !== 'play') return;
  put('place', g.q !== undefined ? `${g.q + 1}. ${STORY[g.q].name}` : MAPS[g.m].name); put('lives', g.lives + ''); put('coins', g.coins + ''); put('wave', g.wave + (g.won ? '' : ' / ' + g.total));
  put('pause', paused ? 'Play' : 'Pause'); for (const b of speeds) b.setAttribute('aria-pressed', +b.dataset.s === speed); $('auto').setAttribute('aria-pressed', auto); $('autoup').setAttribute('aria-pressed', autoUp); put('autoup', autoUp ? 'Auto upgrade on' : 'Auto upgrade off'); put('line', lineOn ? 'Path on' : 'Path off'); put('sound', mute ? 'Sound off' : 'Sound on');
  for (const k of KINDS) { const b = $('c-' + k); b.classList.toggle('on', holding === k); b.classList.toggle('poor', g.coins < costOf(g, k)); }
  const n = g.wave + 1, last3 = g.q !== undefined && g.wave >= g.total, wait = g.queue.length > 0 || last3; $('next').disabled = wait || g.over;
  put('nextt', last3 ? 'Last wave' : wait ? `Wave ${g.wave}` : busy(g) ? `Call wave ${n}` : `Start wave ${n}`);
  put('next2', wait ? `Wave ${g.wave} incoming` : busy(g) ? `Call wave ${n}` : `Start wave ${n}`); $('next2').disabled = wait || g.over; put('mini', `Wave ${g.wave}${g.won ? '' : ' / ' + g.total}, core ${g.lives}, ${g.coins} credits`);
  put('nexts', last3 ? 'Hold the station' : wait ? 'Incoming' : (busy(g) ? `+${earlyBonus(g)} credits. ` : g.eta > 0 ? `Here in ${Math.ceil(g.eta)} s. ` : '') + waveList(n, g.q).map(([k, q]) => q + ' ' + FOES[k].name[q > 1 ? 1 : 0]).join(', '));
  $('c-pad').classList.toggle('on', !!laying); $('c-pad').classList.toggle('poor', g.coins < PAD.cost);
  if (!sel) return; const r = Math.round; let rows;
  if (isPad(sel)) { if (!free(g, sel.pad)) return unpick(); put('pname', g.rt.rocks[sel.pad].made ? 'Artificial platform' : 'Empty asteroid'); if (padShown !== sel) { padShown = sel; padInfo = padRows(sel.pad); } rows = padInfo; put('up', 'Build a tower here'); $('up').disabled = false; put('sell', `Sell for ${padSale(g, sel.pad)}`); }
  else if (isBase(sel)) {
    const no = rocketStop(g), f = rocketTarget(g), n = f && HEAVY.dmg * tough(f); put('pname', 'Station'); rows = [['Core cells', `${g.lives} of 20`], ['Rocket aims at', f ? FOES[f.k].name[0] : 'nobody yet']]; if (f) rows.push(['Hull', `${r(f.hp)}`], ['Rocket takes', n >= f.hp ? 'all of it' : `${r(n)}`]); if (g.rockets.length) rows.push(['On the way', g.rockets.length]);
    put('up', no || 'Launch a rocket for 1 cell'); $('up').disabled = !!no; put('aim', `Aim: ${g.hunt}`);
  } else if (isTower(sel)) {
    const s = live(g, sel), u = upCost(sel), v = u && live(g, sel, sel.l + 1), by = helper(g, sel), pc = n => r(n * 100) + '%', to = (a, b) => u && a !== b ? `${a} → ${b}` : a;
    put('pname', TOWERS[sel.k].name); if (sel.k === 'boost') { const q = n => `+${pc(n)}`; rows = [['Level', to(sel.l + 1, sel.l + 2)], ['Damage', to(q(s.boost), v && q(v.boost))], ['Cooldown', to('−' + pc(s.boost), v && '−' + pc(v.boost))], ['Range', to(q(s.boost), v && q(v.boost))], ['Reaches', to(s.aura.toFixed(1), v && v.aura.toFixed(1))], ['Towers helped', g.towers.filter(t => helps(sel, t, t.k)).length]]; } else if (sel.k === 'repair') rows = [['Level', to(sel.l + 1, sel.l + 2)], ['Repair drones', to(s.squad, v && v.squad)], ['Core cell every', to(r(TOWERS.repair.mend / s.squad / (s.weld || 1)) + ' s', v && r(TOWERS.repair.mend / v.squad / (v.weld || 1)) + ' s')], ['Reach', 'whole map']]; else if (sel.k === 'mine') { const b = TOWERS.mine; rows = [['Level', to(sel.l + 1, sel.l + 2)], ['Credits a load', to(loadPay(sel), u && loadPay(sel, sel.l + 1))], ['Most a wave', to(loadPay(sel) * b.loads, u && loadPay(sel, sel.l + 1) * b.loads)], ['Loads left', (busy(g) && sel.loads) || 0], ['Earned so far', sel.earned || 0]]; } else if (sel.k === 'ram') rows = [['Level', to(sel.l + 1, sel.l + 2)], ['Ship hull', to(r(s.dmg), r(v.dmg))], ['Ship every', to((1 / s.rate).toFixed(1) + ' s', v && (1 / v.rate).toFixed(1) + ' s')], ['Ships flying', g.rams.length], ['Reach', 'whole path']]; else if (sel.k === 'forge') { const n = l => { const q = SENDS[makes(l)].name[0]; return q[0].toUpperCase() + q.slice(1); }; rows = [['Level', to(sel.l + 1, sel.l + 2)], ['Makes', to(n(sel.l), u && n(sel.l + 1))], ['Hull', to(r(s.dmg), v && r(v.dmg))], ['One every', to((1 / s.rate).toFixed(1) + ' s', v && (1 / v.rate).toFixed(1) + ' s')], ['On the path', g.sent.filter(o => o.s && o.k !== 'shard').length], ['Covers', pc(gateOf(g, sel) / g.len) + ' of the path']]; } else if (sel.k === 'mind') rows = [['Level', to(sel.l + 1, sel.l + 2)], ['Turns hulls up to', to(r(s.dmg), v && r(v.dmg))], ['Motherships up to', to(r(s.dmg * BOSS_HULL), v && r(v.dmg * BOSS_HULL))], ['One every', to((1 / s.rate + HOLD).toFixed(1) + ' s', v && (1 / v.rate + HOLD).toFixed(1) + ' s')], ['On your side now', g.turned.length], ['Turned so far', sel.won || 0], ['Range', to(s.range.toFixed(1), v && v.range.toFixed(1))]]; else if (sel.k === 'layer') rows = [['Level', to(sel.l + 1, sel.l + 2)], ['Damage', to(r(s.dmg), r(v.dmg))], ['Mines out', `${g.mines.filter(m => m.home === sel).length} of ${MOST_MINES}`], ['New mine every', to((1 / s.rate).toFixed(1) + ' s', v && (1 / v.rate).toFixed(1) + ' s')], ['Range', to(s.range.toFixed(1), v && v.range.toFixed(1))]]; else rows = [['Level', to(sel.l + 1, sel.l + 2)], sel.k === 'laser' ? ['Burn a second', to(r(s.dmg), r(v.dmg))] : ['Damage', to(r(s.dmg), r(v.dmg))], sel.k === 'laser' ? ['Heat', r(sel.heat * 100) + '%'] : sel.k === 'sling' || sel.k === 'pulse' ? ['Cooldown', to((1 / s.rate).toFixed(2) + ' s', v && (1 / v.rate).toFixed(2) + ' s')] : ['Shots a second', to(s.rate.toFixed(1), v && v.rate.toFixed(1))], ['Range', to(s.range.toFixed(1), v && v.range.toFixed(1))]];
    if (sel.frozen > 0) rows.splice(1, 0, ['Frozen for', sel.frozen.toFixed(1) + ' s']); if (s.squad && sel.k !== 'repair') rows.push(['Units', to(s.squad, v && v.squad)]); if (s.push) rows.push(['Hits', 'all in range']); if (s.thru) rows.push(['Goes through', `${s.thru} enemies`]); if (s.slow) rows.push(['Slows by', to(r(s.slow * 100) + '%', r(v.slow * 100) + '%')]); if (TOWERS[sel.k].splash) rows.push(['Blast size', to(s.splash.toFixed(1), v && v.splash.toFixed(1))]);
    if (by) rows.push(['Boosted by', pc(stats('boost', by.l, by.sp).boost)]);
    if (g.guest) rows.push(['Noise', NOISE[sel.k] ? `${NOISE[sel.k]} while it fires` : 'silent']);
    rows.push(['Special', sel.sp ? SPECIALS[sel.k].filter((_, i) => sel.sp & 1 << i).map(q => q.name).join(', ') : sel.l < 2 ? 'at level 3' : 'choose one']); if (sel.sp && sel.sp < 3) rows.push(['Second special', sel.l < 6 ? 'at level 7' : 'ready']);
    const sc = specialCost(sel); $('specials').hidden = !sc; if (sc) SPECIALS[sel.k].forEach((q, i) => { const b = $('sp' + (i + 1)); b.hidden = !!(sel.sp & 1 << i); b.disabled = g.coins < sc; put('sn' + (i + 1), `${q.name}, ${sc}`); put('st' + (i + 1), q.tip); });
    put('up', u ? `Upgrade for ${u}` : 'Fully upgraded'); $('up').disabled = !u || g.coins < u; put('aim', `Aim: ${AIMS[sel.aim]}`); put('sell', `Sell for ${sellFor(sel)}`);
  } else { const b = FOES[sel.k], s = (sel.gold ? 'gold ' : '') + b.name[0]; put('pname', s[0].toUpperCase() + s.slice(1)); rows = [['Hull', `${Math.max(1, r(sel.hp))} / ${r(sel.max)}`], ['Speed', (b.speed * (sel.slowT > 0 ? 1 - sel.slow : 1)).toFixed(2)], b.icy ? ['Weak to', 'lasers'] : ['Armor', b.armor], ['Damage to core', b.bite], ['Reward', payOf(sel)], ['To station', Math.max(0, g.len - sel.d).toFixed(1)]]; }
  const html = rows.map(([a, b]) => `<div><span>${a}</span><span>${b}</span></div>`).join(''); if (html !== rowsWas) $('rows').innerHTML = rowsWas = html;
}

// ---------- Loop ----------
let last = 0, acc = 0;
// Between two waves the next one is already on its way: it gathers far out, a clock runs, and it races in when the clock is done or when the player is ready. The first wave of a battle waits for the player.
const ARRIVE = 45;
function gather(dt) {
  if (mode !== 'play' || g.over) { g.fleet = null; approach(g); return; } approach(g); const more = g.won || g.wave < g.total;
  if (!more || g.queue.length) { g.fleet = null; g.eta = null; return; }
  if (g.fleet?.n !== g.wave + 1) { g.fleet = muster(g, g.wave + 1); g.eta = g.wave ? ARRIVE : null; }
  if (g.eta > 0 && !busy(g) && $('end').hidden && !g.remote) { g.eta -= dt; if (g.eta <= 0) { g.eta = null; $('next').click(); if (g.queue.length) return; } }      // a question from the crew can still hold the wave back; then it waits for the player
  g.fleet.away += ((g.eta ?? ARRIVE) / ARRIVE - g.fleet.away) * Math.min(1, dt); approach(g, g.fleet);
}
function tick(dt) {
  if (hintT > 0 && (hintT -= dt) <= 0 && mode === 'play') $('hint').textContent = g.wave < 3 ? HINT : '';
  if (filmOn) return;
  if (tale.on) { sceneTick(dt); clock += dt; for (const b of bits) b.t -= dt; bits = bits.filter(b => b.t > 0); return; }
  if (paused || team.waiting) return;
  if (mode === 'play') { if (!radioWaits()) radioTick(dt); orders(); if (g.q !== undefined && g.wave !== g.heard) { if (g.heard !== undefined || g.wave) { radio(STORY[g.q].radio[g.wave]); guest.radio(g.wave); } g.heard = g.wave; } }
  shake = Math.max(0, shake - dt * 2.5); const quick = mode === 'play' ? speed : 1; acc += dt * film3.pace * (film3.pace < 1 ? Math.min(quick, 1 + film3.pace * (quick - 1)) : quick) * team.pace; dt *= film3.pace; clock += dt;
  while (acc >= 1 / 60) { step(g, 1 / 60); acc -= 1 / 60; }
  autoUpgrade(dt); gather(dt * speed); events(); for (let i = later.length; i--;) if ((later[i][0] -= dt) <= 0) later.splice(i, 1)[0][1]();
  if (mode === 'play' && auto && !g.remote && g.wave && !g.over && !g.queue.length && (g.won || g.wave < g.total) && $('end').hidden) { if ((rest += dt * speed) > 1.5) { rest = 0; $('next').click(); } } else rest = 0;   // auto skip: calls the next wave once the last one has fully launched
  if (mode === 'menu') { g.lives = 20; if (!busy(g)) { g.wave = 7; callWave(g); } }
  for (const b of bits) {
    b.t -= dt; if (b.vx === undefined) continue; if (!b.free) { const a = pull(g, b); b.vx += a.x * dt; b.vy += a.y * dt; b.vz += a.z * dt; if (g.bodies.some(o => dist(o, b) < o.r)) { b.t = 0; if (b.r > .05) burst(b, 4, .6, rgb.ember, .5, .08); } } b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.end && b.t <= 0) { burst(b.end, 5, 1.6, rgb.ember, .3, .06); flash(b.end, .35, .07); }
  }
  drift(dt);
  bits = bits.filter(b => b.t > 0);
}
let thrift = lite;      // thrift: shadows for every second picture
let slow = 0, seen = 0, drawn = 0, late = 0, calm3 = 0, again = 0;                   // drops resolution, then shadow detail, then the film look, on slow devices
let due = 0;      // at most 60 pictures a second, and 30 behind the menu: a 120 Hz screen would otherwise have the graphics chip draw twice as many
function frame(n) {
  if (n < due - 3) return requestAnimationFrame(frame);
  const step = 1000 / (mode === 'menu' ? 30 : 60); due = Math.max(due + step, n + step - 3);
  const dt = Math.min(.1, (n - last) / 1000); last = n; team.tick(dt); tick(dt); clipTick(dt); mixTick(dt); if (!filmOn) { labels(); draw(dt); } if (++drawn === 120) window.gfxOK = true; if (drawn > 40 && drawn < 400 && drawn % 25 === 0) worlds.prepare(); requestAnimationFrame(frame);
  if (mode === 'menu') return;      // held at 30 there, which says nothing about how fast the device is
  if (dt < .1) slow += dt; if (++seen < 90) return;
  const floor = innerWidth * innerHeight < 6e5 ? 1.5 : 1;      // never below this: a phone that saves power draws 30 frames a second whatever the resolution, and a coarse picture only looks broken
  const ms = slow / seen; late = ms > (tablet && (!thrift || gl.getPixelRatio() > 1.26) ? .0222 : .04) ? late + 1 : 0;      // a tablet reacts below 45 pictures a second, first with steps that hardly show
  window.sceneNote = `${mode}${tale.on ? ', scene' : ''}, ${g.towers.length} towers${g.towers.length ? ` (${KINDS.map(k => [g.towers.filter(t => t.k === k).length, k]).filter(q => q[0]).map(q => q.join(' ')).join(', ')})` : ''}, zoom ${view.zoom.toFixed(2)}, ${g.foes.length} foes, ${g.sent.length + g.turned.length} sent, ${g.units.length} drones, ${g.mines.length} mines, ${g.towers.filter(t => t.frozen > 0).length} frozen (${g.iced || 0} so far), ${g.rockets.length} rockets, ${bits.length} bits, ${speed}x`;
  if (lite) $('perf').textContent = `${onGPU ? 'WebGPU' : 'WebGL'}, ${Math.round(seen / Math.max(.001, slow))} frames a second, detail ${+gl.getPixelRatio().toFixed(2)}${belt.visible ? '' : ', fewer rocks'}`;
  calm3 = tablet && quality === 1.25 && ms < .019 ? calm3 + 1 : 0; if (calm3 > 20 && again < 2) { calm3 = 0; again++; quality = 2; resize(); }      // a tablet that has been smooth for half a minute gets the sharp picture back, twice at most
  if (late > 1) { late = 0; if (lite && belt.visible) belt.visible = false; else if (tablet && !thrift) { thrift = true; belt.children.forEach(q => { q.count = q.count >> 1; }); } else if (tablet && gl.getPixelRatio() > 1.26) { quality = 1.25; resize(); } else if (quality > floor) { quality = Math.max(floor, quality - .5); resize(); } else if (onGPU) {} else if (sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } else bloom = false; }
  slow = seen = 0;
}
const hot = window.claude?.hot; hot?.snapshot(() => mode === 'play' && !g.over && !team.on ? { orbit: tale.on || filmOn || busy(g) ? (g.q === undefined ? saved : savedTale) : pack(), speed } : {});
addEventListener('resize', () => { show(); resize(); });
// The page stays at one size on a tablet or phone. Their browsers may ignore the limits in the viewport tag, so a pinch is also turned down here; the battle reads its own pinch from the pointers.
if (navigator.maxTouchPoints > 1) { const stay = e => e.preventDefault(); for (const k of ['gesturestart', 'gesturechange']) document.addEventListener(k, stay, { passive: false }); document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false }); }
// The browser's own bars come and go, and a turned tablet reports its size late: the picture is fitted again, and a page that slid is put back.
{ let again = 0; const fit_ = () => { clearTimeout(again); again = setTimeout(() => { if (scrollX || scrollY) scrollTo(0, 0); show(); resize(); }, 250); }; visualViewport?.addEventListener('resize', fit_); addEventListener('orientationchange', fit_); }
new ResizeObserver(() => { const b = $('bar').getBoundingClientRect(); if (b.height) document.body.style.setProperty('--bar', b.bottom + 'px'); }).observe($('bar'));   // what hangs below the top bar follows its height
function boot(d) { d?.orbit && MAPS[d.orbit.m] ? (load(d.orbit), speed = d.speed || 1) : menu(); eye.d = fit.d * 1.7; eye.look.copy(fit.look); requestAnimationFrame(n => { last = n; frame(n); }); }
hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
