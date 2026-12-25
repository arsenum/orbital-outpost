// Models: every one is a list of coloured parts baked into one geometry, so it draws in one call.
const TAU = Math.PI * 2, T = THREE;
const shader = (name, p) => onGPU ? GPU.shader(name, p) : new T.ShaderMaterial(p);   // WebGPU has its own version of each shader in gpu.js
const lit = (m, plate) => { if (onGPU) return GPU.lit(m, plate); m.onBeforeCompile = q => {   // lamp-coloured parts give off light; hulls get plating
  q.vertexShader = 'attribute float glow; varying float vGlow; varying vec3 vObj;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow; vObj = position;');
  q.fragmentShader = 'varying float vGlow; varying vec3 vObj; float hp(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\n' + q.fragmentShader
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * 2.6;')
    .replace('#include <color_fragment>', '#include <color_fragment>\n' + (plate ? 'vec3 pq = vObj * vec3(17., 19., 17.); pq.x += hp(floor(pq.yyz)) * .8; float ph = hp(floor(pq)); vec3 pe = abs(fract(pq) - .5); float seam = smoothstep(.44, .49, max(pe.x, max(pe.y, pe.z))); diffuseColor.rgb *= (.88 + ph * .2) * (1. - seam * .22 * (1. - vGlow));' : ''))
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (plate ? 'roughnessFactor = clamp(roughnessFactor + (ph - .5) * .35, .15, 1.);' : ''));
}; m.customProgramCacheKey = () => plate ? 'plate' : 'plain'; return m; };
const LAMPS = new Set(['#ffb04a', '#ff8a3c', '#ffe08a', '#7fe0c8', '#9fe0ff', '#4aa3e0', '#ffd089', '#fff0c8', '#ff5a3c', '#d8f4ff', '#7dff9a']);
const solid = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .55 }), true);
const stone = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0 }));
const ghostMat = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .45, transparent: true, opacity: .65 }), true);
const part = (geo, col, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) => ({ geo, col, m: new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...s)) });
const unit = new T.SphereGeometry(1, 18, 12);
const ball = (col, x, y, z, a, b = a, d = a, r) => part(unit, col, [x, y, z], [a, b, d], r);
const cyl = (col, x, y, z, r1, r2, h, r, n = 20) => part(new T.CylinderGeometry(r1, r2, h, n), col, [x, y, z], [1, 1, 1], r);
const ringG = (col, x, y, z, R, r, rot = [Math.PI / 2, 0, 0]) => part(new T.TorusGeometry(R, r, 8, 28), col, [x, y, z], [1, 1, 1], rot);
const lathe = (col, pts) => part(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 28), col);
const stick = (col, a, b, r, r2 = r) => {
  const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
  return { geo: new T.CylinderGeometry(r2, r, d.length(), 7), col, m: new T.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new T.Vector3(1, 1, 1)) };
};
const block = (col, x, y, z, w, h, d, r, rot) => {            // box with round corners
  const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r, e = Math.min(r, d / 2) * .6;
  s.absarc(a, b, r - e, 0, TAU / 4); s.absarc(-a, b, r - e, TAU / 4, TAU / 2); s.absarc(-a, -b, r - e, TAU / 2, TAU * .75); s.absarc(a, -b, r - e, TAU * .75, TAU);
  const geo = new T.ExtrudeGeometry(s, { depth: d - e * 2, bevelSize: e, bevelThickness: e, bevelSegments: 3, curveSegments: 6 }); geo.translate(0, 0, -(d - e * 2) / 2);
  return part(geo, col, [x, y, z], [1, 1, 1], rot);
};
function bake(parts) {
  const pos = [], nor = [], col = [], glow = [], c = new T.Color();
  for (const p of parts) {
    const q = (p.geo.index ? p.geo.toNonIndexed() : p.geo.clone()).applyMatrix4(p.m), a = q.attributes.position.array, b = q.attributes.normal.array;
    if (typeof p.col !== 'function') c.set(p.col);
    for (let i = 0; i < a.length; i += 3) { if (typeof p.col === 'function') c.set(p.col(a[i], a[i + 1], a[i + 2])); pos.push(a[i], a[i + 1], a[i + 2]); nor.push(b[i], b[i + 1], b[i + 2]); col.push(c.r, c.g, c.b); glow.push(LAMPS.has(p.col) ? 1 : 0); }
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T.Float32BufferAttribute(col, 3)); out.setAttribute('glow', new T.Float32BufferAttribute(glow, 1));
  return out;
}
const mesh = (geo, mat = solid) => { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };

// Towers: a fixed base and one moving part, rebuilt per level.
const GOLD = '#ffc52e', RED = '#c9211e';
const foot = l => [cyl('#2b303b', 0, .05, 0, .33, .37, .1), cyl('#f1eee4', 0, .16, 0, .2, .29, .14), ...[...Array(l + 1)].map((_, i) => ringG(i ? GOLD : '#e2531f', 0, .11 + i * .06, 0, .32 - i * .045, .022))];
const UNIT = [part(new T.ConeGeometry(.075, .34, 10), '#f4f6f8', [.04, 0, 0], [1, 1, .8], [0, 0, -Math.PI / 2]), ball('#2f7fc4', .03, .045, 0, .075, .04, .04), ...[-1, 1].flatMap(z => [stick('#2f7fc4', [-.02, 0, z * .04], [-.12, 0, z * .23], .034, .02), stick('#f4f6f8', [-.18, 0, z * .23], [.06, 0, z * .23], .02)]), ball('#9fe0ff', -.14, 0, 0, .045)];
const MINE = [ball('#39414f', 0, 0, 0, .1), ringG('#8b93a0', 0, 0, 0, .1, .014), ...[[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [.6, .6, .6], [-.6, .6, .6], [.6, .6, -.6], [-.6, .6, -.6], [.6, -.6, .6], [-.6, -.6, .6], [.6, -.6, -.6], [-.6, -.6, -.6]].flatMap(([x, y, z]) => [stick('#aab1bc', [x * .08, y * .08, z * .08], [x * .145, y * .145, z * .145], .014), ball('#ff5a3c', x * .15, y * .15, z * .15, .024)])];   // space mine
const JETMINE = [...MINE, block('#f1eee4', 0, -.02, 0, .13, .13, .235, .025), ...[-1, 1].flatMap(z => [cyl('#c9a227', 0, -.03, z * .15, .042, .042, .16), ball('#f1eee4', 0, .055, z * .15, .042), cyl('#2b303b', 0, -.135, z * .15, .03, .048, .06)])];   // a mine wearing a two-nozzle jetpack
const RAMSHIP = [part(new T.ConeGeometry(.12, .34, 6), '#f4f6f8', [.2, 0, 0], [1, 1, .8], [0, 0, -Math.PI / 2]), block('#f4f6f8', -.04, 0, 0, .3, .13, .18, .04), block('#2f7fc4', -.02, .07, 0, .22, .05, .1, .02), ball('#9fe0ff', .1, .065, 0, .06, .035, .04), ...[-1, 1].flatMap(z => [block('#2f7fc4', -.06, 0, z * .17, .22, .03, .2, .01), cyl('#4a5160', -.08, 0, z * .27, .045, .05, .28, [0, 0, Math.PI / 2], 12), ball('#4aa3e0', -.23, 0, z * .27, .042)]), ringG('#4aa3e0', .2, 0, 0, .095, .014, [0, Math.PI / 2, 0])];   // interceptor
const MENDER = [ball('#f4f6f8', 0, 0, 0, .1, .085, .1), ball('#7dff9a', .07, .02, 0, .045), ringG('#3f9c5c', 0, 0, 0, .15, .022), ...[-1, 1].flatMap(z => [stick('#aab1bc', [.04, -.03, z * .07], [.2, -.05, z * .05], .014), cyl('#3f9c5c', -.03, 0, z * .19, .045, .045, .07), ball('#7dff9a', -.03, -.045, z * .19, .032)])];   // repair drone
const MODEL = {
  blaster: l => ({
    base: [...foot(l), cyl('#4a5160', 0, .29, 0, .12, .14, .16)],
    top: [ball('#f1eee4', 0, .48, 0, .23, .2, .21), block('#e2531f', -.12, .5, 0, .2, .2, .3, .05), block('#2b303b', .13, .52, 0, .12, .1, .2, .03), ...(l < 2 ? [-1, 1] : [-1, 0, 1]).flatMap(z => [stick('#4a5160', [.1, .48, z * .1], [.48, .48, z * .1], .045), stick('#1b2029', [.44, .48, z * .1], [.52, .48, z * .1], .058)])] }),
  cryo: l => ({
    base: [...foot(l), ...[0, 1, 2].map(i => stick('#aab1bc', [Math.cos(i * 2.1) * .2, .2, Math.sin(i * 2.1) * .2], [Math.cos(i * 2.1) * .24, .62, Math.sin(i * 2.1) * .24], .025))],
    top: [cyl('#6fc7ec', 0, .43, 0, .175, .175, .36), ball('#a9e4fb', 0, .61, 0, .175, .15), cyl('#f1eee4', 0, .3, 0, .19, .19, .07), cyl('#f1eee4', 0, .53, 0, .19, .19, .05), stick('#4a5160', [.1, .56, 0], [.42, .66, 0], .06, .08), stick('#d8f4ff', [.4, .653, 0], [.45, .67, 0], .07)] }),
  missile: l => ({
    base: [...foot(l), cyl('#4a5160', 0, .27, 0, .13, .16, .14)],
    top: [block('#4a5160', -.02, .36, 0, .3, .12, .6, .04), ...[-1, 1].flatMap(z => [block('#f1eee4', .02, .52, z * .19, .54, .32, .33, .05), ...[-.07, .07].flatMap(y => [-.075, .075].flatMap(q => [cyl('#1b2029', .285, .52 + y, z * .19 + q, .058, .058, .03, [0, 0, Math.PI / 2], 12), ball('#e2531f', .29, .52 + y, z * .19 + q, .06, .04, .04)]))]), ...(l ? [-1, 1].map(z => block(GOLD, -.02, .69, z * .19, .4, .03, .08 * l, .01)) : [])] }),
  laser: l => ({
    base: [...foot(l), stick('#4a5160', [0, .2, 0], [0, .5, 0], .06)],
    top: [part(new T.LatheGeometry([[.03, 0], [.16, .03], [.27, .1], [.33, .19], [.35, .19], [.29, .07], [.17, -.01], [.03, -.04]].reverse().map(p => new T.Vector2(...p)), 30), '#f1eee4', [-.12, .66, 0], [1, 1, 1], [0, 0, -Math.PI / 2]), ringG(l ? GOLD : '#e2531f', .07, .66, 0, .34, .018 + l * .006, [0, Math.PI / 2, 0]), ball('#4a5160', -.14, .6, 0, .12), ...[0, 1, 2].map(i => stick('#4a5160', [.04, .66 + Math.cos(i * 2.1) * .3, Math.sin(i * 2.1) * .3], [.26, .66, 0], .013)), ball('#ff8a3c', .27, .66, 0, .055)] }),
  bay: l => ({
    base: [block('#2b303b', 0, .05, 0, .84, .1, .84, .05), block('#f1eee4', 0, .2, 0, .72, .24, .72, .07), block('#1b2029', .345, .2, 0, .05, .15, .44, .02), block('#3b4352', 0, .33, 0, .6, .04, .6, .02), ringG('#4aa3e0', 0, .355, 0, .23, .018), ...[-1, 1].flatMap(x => [-1, 1].map(z => ball('#4aa3e0', x * .26, .36, z * .26, .032))), stick('#8b93a0', [-.3, .3, -.3], [-.3, .72, -.3], .02), ball('#e2531f', -.3, .74, -.3, .035), ...[...Array(l)].map((_, i) => block(GOLD, 0, .16 + i * .09, .365, .5, .035, .02, .008))],
    top: UNIT.map(p => ({ ...p, m: new T.Matrix4().makeTranslation(0, .45, 0).multiply(p.m) })) }),
  mine: l => ({
    base: [...foot(l), block('#d98a2b', 0, .32, 0, .3, .2, .3, .04), block('#2b303b', .1, .34, 0, .14, .1, .24, .02), stick('#d98a2b', [.05, .4, 0], [.42, .62, 0], .035), stick('#aab1bc', [.42, .66, 0], [.42, .24, 0], .045), part(new T.ConeGeometry(.1, .3, 8), '#8b93a0', [.42, .1, 0], [1, 1, 1], [Math.PI, 0, 0]), ringG('#2b303b', .42, .24, 0, .085, .025), ball('#ffb04a', .1, .45, .13, .025)],
    top: [cyl('#4a5160', 0, .5, 0, .24, .14, .16), ringG('#f1eee4', 0, .58, 0, .235, .022), ...[0, 1, 2, 3, 4, 5, 6].slice(0, 4 + l).map(i => part(new T.ConeGeometry(.07, .22 + (i % 3) * .06, 5), i % 2 ? '#ffd089' : GOLD, [Math.cos(i * 2.4) * .11, .64, Math.sin(i * 2.4) * .11], [1, 1, 1], [Math.sin(i * 2.4) * .4, 0, -Math.cos(i * 2.4) * .4]))] }),
  ram: l => ({
    base: [...foot(l), cyl('#f1eee4', 0, .34, 0, .1, .16, .28), cyl('#2f7fc4', 0, .5, 0, .2, .13, .1), cyl('#9fe0ff', 0, .555, 0, .185, .195, .035), cyl('#f1eee4', 0, .59, 0, .14, .2, .04), ...[...Array(2 + l)].map((_, i, a) => ball('#4aa3e0', Math.cos(i * TAU / a.length) * .3, .19, Math.sin(i * TAU / a.length) * .3, .035))],
    top: [stick('#aab1bc', [0, .6, 0], [0, .76, 0], .022), ...RAMSHIP.map(p => ({ ...p, m: new T.Matrix4().makeTranslation(0, .84, 0).multiply(p.m) }))] }),
  layer: l => ({
    base: [...foot(l), cyl('#4a5160', 0, .3, 0, .15, .17, .16), ...[...Array(3 + l)].map((_, i, a) => ball('#ff5a3c', Math.cos(i * TAU / a.length) * .3, .2, Math.sin(i * TAU / a.length) * .3, .035))],
    top: [block('#f1eee4', -.08, .5, 0, .4, .26, .44, .07), block('#c9a227', -.08, .64, 0, .3, .03, .34, .01), ...[-1, 1].map(z => block('#2b303b', -.02, .5, z * .235, .3, .16, .05, .02)), cyl('#3b4352', .24, .52, 0, .15, .13, .28, [0, 0, -Math.PI / 2]), ringG('#e2531f', .37, .52, 0, .15, .025, [0, Math.PI / 2, 0]), ...MINE.map(p => ({ ...p, m: new T.Matrix4().makeTranslation(.42, .52, 0).multiply(new T.Matrix4().makeScale(.8, .8, .8)).multiply(p.m) }))] }),
  repair: l => ({
    base: [block('#2b303b', 0, .05, 0, .84, .1, .84, .05), block('#f1eee4', 0, .2, 0, .72, .24, .72, .07), block('#1b2029', .345, .2, 0, .05, .15, .44, .02), block('#3b4352', 0, .33, 0, .6, .04, .6, .02), ringG('#7dff9a', 0, .355, 0, .23, .018), block('#e8f4ec', .372, .2, 0, .02, .2, .07, .008), block('#e8f4ec', .372, .2, 0, .02, .07, .2, .008), ...[-1, 1].flatMap(x => [-1, 1].map(z => ball('#7dff9a', x * .26, .36, z * .26, .032))), stick('#8b93a0', [-.3, .3, -.3], [-.3, .72, -.3], .02), ball('#7dff9a', -.3, .74, -.3, .035), ...[...Array(l)].map((_, i) => block(GOLD, 0, .16 + i * .09, .365, .5, .035, .02, .008))],
    top: MENDER.map(p => ({ ...p, m: new T.Matrix4().makeTranslation(0, .45, 0).multiply(p.m) })) }),
};
const glassMat = new T.MeshStandardMaterial({ color: '#a5e4ff', transparent: true, opacity: .5, roughness: .05, emissive: '#5fb8dc', emissiveIntensity: .25 }), baked = {};
function makeTower(k, l, ghost) {
  const n = Math.min(l, 2), crown = l < 3 ? [] : [...[...Array(l - 2)].map((_, i) => ringG('#9fe0ff', 0, .03 + i * .05, 0, .46 + i * .07, .022)), ...[0, 1, 2, 3].flatMap(i => [stick('#aab1bc', [Math.cos(i * 1.571 + .785) * .4, 0, Math.sin(i * 1.571 + .785) * .4], [Math.cos(i * 1.571 + .785) * .47, .3 + l * .04, Math.sin(i * 1.571 + .785) * .47], .022), ball('#9fe0ff', Math.cos(i * 1.571 + .785) * .47, .32 + l * .04, Math.sin(i * 1.571 + .785) * .47, l > 3 ? .05 : .035)])];   // levels 4 and 5 add glowing rings and pylons
  const b = baked[k + l] ||= (m => ({ base: bake([...m.base, ...crown]), top: bake(m.top), glass: m.glass }))(MODEL[k](n)), o = new T.Group(), mat = ghost ? ghostMat : solid;
  const base = mesh(b.base, mat), top = mesh(b.top, mat); o.add(base, top); o.top = top; o.k = k; o.l = l; o.born = clock;
  if (b.glass) { const q = new T.Mesh(unit, glassMat); q.scale.set(.045, .27, .27); q.position.y = .68; top.add(q); }
  if (ghost) base.castShadow = top.castShadow = false;
  return o;
}

// Enemies: one instanced mesh per kind.
// Rocks: a lumpy ball with craters pressed in, flat shaded so the facets catch the light.
function rock(size, seed, c1 = '#5e4a40', c2 = '#c7a78f', c3 = '#9a7c69') {
  const geo = new T.IcosahedronGeometry(1, 5), p = geo.attributes.position, v = new T.Vector3(), pits = [];
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) pits.push([new T.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), .22 + rnd() * .3]);
  const deep = q => pits.reduce((m, [d, r]) => Math.max(m, 1 - q.distanceTo(d) / r), 0);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = 1 + Math.sin(v.x * 3.1 + seed % 7) * .1 + Math.sin(v.y * 4.3 + v.z * 2) * .09 + Math.sin(v.z * 7 + v.x * 5) * .035 - Math.min(.16, deep(v) * .3); p.setXYZ(i, v.x * k * size, v.y * k * size * .88, v.z * k * size); }
  geo.computeVertexNormals();
  return part(geo, (x, y, z) => { const d = deep(v.set(x, y / .88, z).normalize()); return d > .3 ? c1 : d > .02 ? c2 : c3; });
}
// Ice: the same lumps, sharpened with crystals.
const frost = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .12, flatShading: true, emissive: '#1c6fb0', emissiveIntensity: .3 }));
const iceRock = (size, seed, n) => { let s = seed; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(); return [rock(size, seed, '#2f78a8', '#e6f6ff', '#8cc6e6'), ...[...Array(n)].map(() => { v.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); e.setFromQuaternion(q.setFromUnitVectors(new T.Vector3(0, 1, 0), v)); const h = size * (.4 + rnd() * .6); return part(new T.ConeGeometry(size * (.1 + rnd() * .12), h, 5), rnd() < .5 ? '#c9ecff' : '#7cc3ee', v.multiplyScalar(size * .92).toArray(), [1, 1, 1], [e.x, e.y, e.z]); })]; };
const BUG = {
  ice: [iceRock(.44, 913, 13)], chunk: [iceRock(.2, 377, 5)], comet: [iceRock(.27, 551, 7)],
  scout: [[part(new T.LatheGeometry([[0, -.07], [.13, -.06], [.29, 0], [.13, .06], [0, .07]].map(p => new T.Vector2(...p)), 24), '#7a8494'), ball('#7fe0c8', 0, .05, 0, .125, .11), ringG('#e2531f', 0, 0, 0, .27, .02), ...[0, 1, 2, 3].map(i => ball('#ffe08a', Math.cos(i * 1.57 + .78) * .2, .04, Math.sin(i * 1.57 + .78) * .2, .025))]],
  fighter: [[part(new T.ConeGeometry(.085, .5, 10), '#d8dce4', [.08, 0, 0], [1, 1, 1], [0, 0, -Math.PI / 2]), ball('#2a6fd6', .06, .06, 0, .1, .055, .055), ...[-1, 1].flatMap(s => [part(new T.CylinderGeometry(.19, .19, .025, 3), '#c42f2f', [-.1, 0, s * .15], [1, 1, 1.15], [0, s > 0 ? .5 : -.5 + Math.PI, 0]), stick('#5b6474', [-.2, 0, s * .29], [.16, 0, s * .29], .022), ball('#ffb04a', -.2, 0, s * .07, .05)])]],
  tank: [[block('#59654a', 0, 0, 0, .56, .17, .28, .06), block('#75864f', -.1, .1, 0, .3, .1, .2, .04), part(new T.ConeGeometry(.13, .3, 4), '#59654a', [.4, -.01, 0], [1, 1, 1.1], [0, Math.PI / 4, -Math.PI / 2]), ...[-1, 1].flatMap(s => [block('#39422d', -.06, -.02, s * .25, .2, .06, .24, .02), cyl('#2f3626', -.12, -.02, s * .37, .085, .1, .46, [0, 0, Math.PI / 2], 14), ball('#ff8a3c', -.36, -.02, s * .37, .05, .075, .075), stick('#22281c', [.05, -.06, s * .16], [.5, -.06, s * .16], .025), ball('#ff5a3c', .02, .02, s * .47, .03)]), ball('#ff8a3c', -.3, 0, 0, .05, .06, .1)]],
  rock: [[rock(.42, 77)]],
  shard: [[rock(.2, 1234)]],
  carrier: [[block('#3f6f78', -.06, 0, 0, .82, .22, .5, .08), block('#2f5058', -.2, .16, 0, .42, .14, .3, .05), ball('#7fe0c8', .0, .2, 0, .07, .05, .1), ...[-1, 1].flatMap(z => [block('#dfe5e8', -.02, .0, z * .31, .98, .28, .15, .06), block('#ff8a3c', .1, .145, z * .31, .5, .02, .06, .008), cyl('#2b303b', -.53, 0, z * .31, .08, .1, .1, [0, 0, Math.PI / 2], 14), ball('#ffb04a', -.58, 0, z * .31, .06)]), block('#ffd089', .355, 0, 0, .03, .13, .36, .01), block('#1b2029', .36, .085, 0, .06, .04, .4, .01), block('#1b2029', .36, -.085, 0, .06, .04, .4, .01)]],
  mini: [[part(new T.ConeGeometry(.1, .3, 4), '#d9541c', [.03, 0, 0], [1, 1, .45], [0, 0, -Math.PI / 2]), ...[-1, 1].map(z => stick('#3f6f78', [-.02, 0, 0], [-.14, .02, z * .17], .03, .018)), ball('#fff0c8', -.13, 0, 0, .04)]],
  boss: [[part(new T.LatheGeometry([[0, -.2], [.3, -.18], [.72, -.03], [.76, 0], [.72, .04], [.4, .16], [0, .2]].map(p => new T.Vector2(...p)), 40), '#59506b'), ringG('#c42f2f', 0, 0, 0, .75, .035), ball('#8d83a3', 0, .15, 0, .36, .22), ball('#ff5a3c', 0, .34, 0, .1, .07), ...[...Array(10)].map((_, i) => ball('#ffe08a', Math.cos(i * TAU / 10) * .56, .105, Math.sin(i * TAU / 10) * .56, .042)), ...[-1, 1].flatMap(s => [stick('#3a3348', [.5, 0, s * .3], [.98, -.02, s * .22], .07, .03), stick('#3a3348', [-.5, 0, s * .4], [-.95, .05, s * .5], .1, .07), ball('#ffb04a', -.97, .05, s * .505, .07)])]],
};

// Large asteroids that carry towers: several layers of noise, craters, and a flattened landing spot on top.
const lattice = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), m = (a, b, t) => a + (b - a) * t; return m(m(m(lattice(i, j, k), lattice(i + 1, j, k), u), m(lattice(i, j + 1, k), lattice(i + 1, j + 1, k), u), v), m(m(lattice(i, j, k + 1), lattice(i + 1, j, k + 1), u), m(lattice(i, j + 1, k + 1), lattice(i + 1, j + 1, k + 1), u), v), w); }
function bigRock(seed) {
  let s0 = seed * 7919 + 13; const rnd = () => (s0 = s0 * 16807 % 2147483647) / 2147483647, v = new T.Vector3(), geo = new T.IcosahedronGeometry(1, 22), p = geo.attributes.position, tone = new Map(), pits = [];
  for (let i = 0; i < 16; i++) pits.push([new T.Vector3(rnd() - .5, rnd() * .8 - .6, rnd() - .5).normalize(), .1 + rnd() * rnd() * .42]);
  const o = seed * 11.3, key = (x, y, z) => `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); const { x, y, z } = v;
    let h = (noise3(x * 1.5 + o, y * 1.5, z * 1.5) - .5) * .62 + (noise3(x * 3.7 + o, y * 3.7, z * 3.7) - .5) * .2 + (noise3(x * 9 + o, y * 9, z * 9) - .5) * .09 + (noise3(x * 21 + o, y * 21, z * 21) - .5) * .035, dark = 0;
    for (const [d, r] of pits) { const q = v.distanceTo(d) / r; if (q < 1.25) { h += q < 1 ? -.3 * r * (1 - q * q) : 0; h += .1 * r * Math.exp(-(((q - 1) * 6) ** 2)); if (q < .9) dark = Math.max(dark, 1 - q); } }
    const k = 1 + h, flat = Math.max(0, (y - .62) / .38); v.multiplyScalar(k); v.y = v.y * .85; if (flat > 0) v.y += (.8 - v.y) * Math.min(1, flat * 2.4);
    p.setXYZ(i, v.x, v.y, v.z); tone.set(i, noise3(x * 5 + o, y * 5, z * 5) * .5 + h * .55 + .25 - dark * .22);
  }
  geo.computeVertexNormals(); const nn = geo.attributes.normal, sum = new Map();   // smooth the facets
  for (let i = 0; i < p.count; i++) { const k = key(p.getX(i), p.getY(i), p.getZ(i)), a = sum.get(k) || [0, 0, 0]; a[0] += nn.getX(i); a[1] += nn.getY(i); a[2] += nn.getZ(i); sum.set(k, a); }
  for (let i = 0; i < p.count; i++) { const a = sum.get(key(p.getX(i), p.getY(i), p.getZ(i))), l = Math.hypot(...a); l > .001 ? nn.setXYZ(i, a[0] / l, a[1] / l, a[2] / l) : nn.setXYZ(i, 0, 1, 0); }
  const c1 = new T.Color('#4a4038'), c2 = new T.Color('#b09a85'), c = new T.Color(), col = [];
  for (let i = 0; i < p.count; i++) { c.copy(c1).lerp(c2, Math.max(0, Math.min(1, tone.get(i)))); col.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setAttribute('glow', new T.Float32BufferAttribute(new Float32Array(p.count), 1)); return geo;
}
