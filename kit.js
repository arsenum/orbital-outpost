// Models: every one is a list of coloured parts baked into one geometry, so it draws in one call.
const TAU = Math.PI * 2, T = THREE;
const shader = (name, p) => onGPU ? GPU.shader(name, p) : new T.ShaderMaterial(p);   // WebGPU has its own version of each shader in gpu.js
// Surfaces: tiling maps made by tools/skins.py, projected along the three axes of the model, so the models need no texture coordinates.
// Map a holds the slope of the surface and how open it is to light. Map b holds paint tone, roughness, and wear (or frost on ice).
const SKIN = { hull: { size: .85, bump: .62, fine: 0, rough: .55 }, rock: { size: .55, bump: 1.25, fine: 4.3, rough: .92 }, ice: { size: .9, bump: 1, fine: 3.7, rough: .35 } };      // rough: how the plain surface shines
// The game does not wait for these pictures. A surface starts plain, and the detail fades in once both of its maps have arrived (S.in runs from 0 to 1).
let swaps = Promise.resolve();                 // one picture is handed to the graphics chip at a time, so that none of this stutters
const skinMap = (name, file = `skin-${name}.jpg`) => {
  const t = new T.Texture(); Object.assign(t, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, flipY: false, anisotropy: 8, colorSpace: T.NoColorSpace });
  const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = name === 'blasts' ? '#000' : name.endsWith('a') ? 'rgb(128,128,255)' : 'rgb(128,128,0)'; x.fillRect(0, 0, 4, 4); t.image = c; t.needsUpdate = true;      // plain, and what stays if a map cannot load
  const load = async () => {
    await window.gameUp;      // the game's own files come first
    const im = new Image();
    if (typeof vault !== 'undefined') try { const u = URL.createObjectURL(new Blob([await vault.bytes(file)], { type: 'image/jpeg' })); try { im.src = u; await im.decode(); return im; } finally { URL.revokeObjectURL(u); } } catch {}
    im.src = file; await im.decode(); return im;
  };
  t.ready = load().then(im => swaps = swaps.then(() => new Promise(ok => { t.dispose(); t.image = im; t.needsUpdate = true; setTimeout(ok, 120); }))).catch(() => false); return t;
};
for (const k in SKIN) { const S = SKIN[k]; S.in = { value: 0 }; S.maps = ['a', 'b'].map(q => skinMap(`${k}-${q}`));
  Promise.all(S.maps.map(t => t.ready)).then(all => { if (all.includes(false)) return; let from = 0; const step = now => { from ||= now; S.in.value = Math.min(1, (now - from) / 700); if (S.in.value < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }); }
const BLASTS = skinMap('blasts', 'blasts.jpg');   // filmed explosions, a sheet of frames made by tools/blasts.py
window.picturesIn = Promise.all([BLASTS, ...Object.values(SKIN).flatMap(s => s.maps)].map(t => t.ready));      // vault.js fetches videos ahead after these
// Frost that grows over a frozen tower's own surface: first on what faces up, then everywhere, with some dark hull left in the gaps. ice runs from 0 to 1.
const RIME = `vec3 iq = vObj * 1.9 + .13, ia = iceAt(iceA, iq, sw), ib = iceAt(iceB, iq, sw), ic = iceAt(iceB, vObj * .8 + .4, sw); float upward = normalize(vFace).y * .5 + .5, rime = smoothstep(0., .5, ice * 1.02 - 1. + clamp(ic.r * .75 + upward * .3 + ib.b * .2, 0., 1.)) * smoothstep(0., .15, ice);
diffuseColor.rgb = mix(diffuseColor.rgb * mix(vec3(1.), vec3(.5, .72, .95), ice), mix(vec3(.2, .46, .66) * pow(ib.r * 2., 1.3), vec3(.86, .94, 1.), clamp(ib.b * .8 + upward * .35, 0., 1.)), rime * .92);
slope = mix(slope, vec4((ia.xyz * 2. - 1.) * 1.3, slope.w), rime * .8); worn *= 1. - rime; window *= 1. - ice; paint = mix(paint, 1., rime); lamp *= 1. - ice * .85;`;
const lit = (m, kind, cold) => { m.skin = kind; if (onGPU) { if (cold) m.customProgramCacheKey = () => 'rime'; return GPU.lit(m, kind, SKIN[kind], cold && SKIN.ice.maps); } const S = SKIN[kind], f = n => n.toFixed(3); m.onBeforeCompile = q => {   // lamp-coloured parts give off light and stay clean
  q.uniforms.skinIn = S.in; q.uniforms.skinA = { value: S.maps[0] }; q.uniforms.skinB = { value: S.maps[1] }; if (cold) { q.uniforms.iceA = { value: SKIN.ice.maps[0] }; q.uniforms.iceB = { value: SKIN.ice.maps[1] }; q.uniforms.ice = m.ice = { value: 1 }; }
  q.vertexShader = 'attribute float glow; varying float vGlow; varying vec3 vObj, vFace;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow; vObj = position; vFace = normal;');
  q.fragmentShader = `varying float vGlow; varying vec3 vObj, vFace; uniform sampler2D skinA, skinB; uniform float skinIn;
vec4 skinSlope(vec3 p, vec3 w) { vec3 x = texture2D(skinA, p.zy).rgb, y = texture2D(skinA, p.xz).rgb, z = texture2D(skinA, p.xy).rgb; vec2 a = x.xy * 2. - 1., b = y.xy * 2. - 1., c = z.xy * 2. - 1.; return vec4(b.x * w.y + c.x * w.z, a.y * w.x + c.y * w.z, a.x * w.x + b.y * w.y, x.z * w.x + y.z * w.y + z.z * w.z); }
vec3 skinTone(vec3 p, vec3 w) { return texture2D(skinB, p.zy).rgb * w.x + texture2D(skinB, p.xz).rgb * w.y + texture2D(skinB, p.xy).rgb * w.z; }
${cold ? `uniform sampler2D iceA, iceB; uniform float ice;
vec3 iceAt(sampler2D s, vec3 p, vec3 w) { return texture2D(s, p.zy).rgb * w.x + texture2D(s, p.xz).rgb * w.y + texture2D(s, p.xy).rgb * w.z; }
` : ''}` + q.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
vec3 sw = pow(abs(normalize(vFace)) + .001, vec3(${kind === 'hull' ? '10.' : '4.'})); sw /= sw.x + sw.y + sw.z; vec3 sp = vObj * ${f(S.size)}; float lamp = max(vGlow, 0.), solar = max(-vGlow, 0.), paint = 1. - abs(vGlow);
vec4 slope = skinSlope(sp, sw); vec3 tone = skinTone(sp, sw); ${S.fine ? `vec4 slope2 = skinSlope(sp.yzx * ${f(S.fine)} + .37, sw.yzx); slope.xyz += slope2.zxy * .55; slope.w *= mix(1., slope2.w, .6); tone.r *= mix(1., skinTone(sp * .23 + .61, sw).r * 2., .8);` : ''}
slope = mix(vec4(0., 0., 0., 1.), slope, skinIn); tone = mix(vec3(.5, ${f(S.rough)}, 0.), tone, skinIn);
${{ hull: `float worn = smoothstep(.1, .75, tone.b) * paint, window = smoothstep(.88, .97, tone.b) * paint; worn *= 1. - window; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), .26 * paint); diffuseColor.rgb = mix(diffuseColor.rgb * mix(1., tone.r * 2., paint), vec3(.42, .41, .4), worn * .85) * (1. - window * .9); vec2 cq = vObj.zy * vec2(14., 11.), ce = abs(fract(cq) - .5), cf = fwidth(cq); float wire = max(smoothstep(.47 - cf.x, .47 + cf.x, ce.x), smoothstep(.46 - cf.y, .46 + cf.y, ce.y)), cell = fract(sin(dot(floor(cq), vec2(12.99, 78.23))) * 43758.5); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.012, .022, .06) * (.7 + cell * .7), vec3(.3, .32, .36), wire * .7), solar);${cold ? RIME : ''}`,
        rock: 'diffuseColor.rgb *= pow(tone.r * 2., 1.35); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, .97, .84), tone.b);',
        ice: 'float snow = tone.b; diffuseColor.rgb = mix(diffuseColor.rgb * pow(tone.r * 2., 1.5) * .8, vec3(.8, .9, .97), snow * .75);' }[kind]}
diffuseColor.rgb *= mix(1., slope.w, .55 * paint);`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + { hull: 'roughnessFactor = mix(roughnessFactor, clamp(tone.g * 1.02 - worn * .16, .16, 1.), paint); roughnessFactor = mix(roughnessFactor, .2, solar);' + (cold ? ' roughnessFactor = mix(roughnessFactor, clamp(ib.g * .8, .12, .6), rime);' : ''), rock: 'roughnessFactor = clamp(tone.g * 1.02, .4, 1.);', ice: 'roughnessFactor = clamp(tone.g, .06, 1.);' }[kind])
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (kind === 'hull' ? 'metalnessFactor = mix(metalnessFactor, .95, worn);' : ''))
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), ox = dFdx(vObj), oy = dFdy(vObj); float grow = sqrt(dot(px, px) + dot(py, py)) / max(sqrt(dot(ox, ox) + dot(oy, oy)), 1e-7);   // tilts the normal by the slope of the map
vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dot(slope.xyz, ox) * r1 + dot(slope.xyz, oy) * r2) * grow * ${f(S.bump)} * paint); }`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat facing = saturate(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += mix(vColor.rgb, vec3(1.), pow(facing, 5.) * .5) * lamp * (.5 + 3.2 * facing * facing);' + (kind === 'hull' ? ' totalEmissiveRadiance += vec3(1., .72, .36) * window * 2.2;' + (cold ? ' totalEmissiveRadiance += vec3(.1, .34, .62) * ice * (.12 + .75 * pow(1. - facing, 2.5));' : '') : kind === 'ice' ? ' totalEmissiveRadiance *= mix(tone.r * 2.2, .35, snow);' : ''))
    .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix(1., slope.w, paint); reflectedLight.indirectSpecular *= mix(1., slope.w, paint);');
}; m.customProgramCacheKey = () => 'skin-' + kind + (cold ? '-cold' : ''); return m; };
const SOLAR = '#1d3a6b';   // solar cells
const LAMPS = new Set(['#ffb04a', '#ff8a3c', '#ffe08a', '#7fe0c8', '#9fe0ff', '#4aa3e0', '#ffd089', '#fff0c8', '#ff5a3c', '#d8f4ff', '#7dff9a', '#c58bff']);
const solid = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .25 }), 'hull');
const rimed = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .25 }), 'hull', true);      // a frozen tower wears this until it thaws
const stone = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0 }), 'rock');
const ghostMat = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .25, transparent: true, opacity: .65 }), 'hull');
// Averages the normals of faces that meet at a corner, except across edges sharper than the limit (a cosine).
function smooth(geo, limit = -1) {
  if (geo.index) geo = geo.toNonIndexed(); geo.computeVertexNormals(); const p = geo.attributes.position, n = geo.attributes.normal, at = new Map(), old = n.array.slice(), e = 1e-4;
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) / e)},${Math.round(p.getY(i) / e)},${Math.round(p.getZ(i) / e)}`; let a = at.get(k); if (!a) at.set(k, a = []); a.push(i); }
  for (const a of at.values()) for (const i of a) { let x = 0, y = 0, z = 0; for (const j of a) if (old[i * 3] * old[j * 3] + old[i * 3 + 1] * old[j * 3 + 1] + old[i * 3 + 2] * old[j * 3 + 2] >= limit) { x += old[j * 3]; y += old[j * 3 + 1]; z += old[j * 3 + 2]; } const l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); }
  return geo;
}
const part = (geo, col, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) => ({ geo, col, m: new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...s)) });
const unit = new T.SphereGeometry(1, 28, 18);
const ball = (col, x, y, z, a, b = a, d = a, r) => part(unit, col, [x, y, z], [a, b, d], r);
const cyl = (col, x, y, z, r1, r2, h, r, n = 32) => part(new T.CylinderGeometry(r1, r2, h, n), col, [x, y, z], [1, 1, 1], r);
const ringG = (col, x, y, z, R, r, rot = [Math.PI / 2, 0, 0]) => part(new T.TorusGeometry(R, r, 10, 44), col, [x, y, z], [1, 1, 1], rot);
const lathe = (col, pts) => part(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 40), col);
const stick = (col, a, b, r, r2 = r) => {
  const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
  return { geo: new T.CylinderGeometry(r2, r, d.length(), 12), col, m: new T.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new T.Vector3(1, 1, 1)) };
};
const block = (col, x, y, z, w, h, d, r, rot) => {            // box with round corners
  const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r, e = Math.min(r, d / 2) * .6;
  s.absarc(a, b, r - e, 0, TAU / 4); s.absarc(-a, b, r - e, TAU / 4, TAU / 2); s.absarc(-a, -b, r - e, TAU / 2, TAU * .75); s.absarc(a, -b, r - e, TAU * .75, TAU);
  const geo = new T.ExtrudeGeometry(s, { depth: d - e * 2, bevelSize: e, bevelThickness: e, bevelSegments: 3, curveSegments: 6 }); geo.translate(0, 0, -(d - e * 2) / 2);
  return part(smooth(geo, .75), col, [x, y, z], [1, 1, 1], rot);
};
function bake(parts) {
  const pos = [], nor = [], col = [], glow = [], c = new T.Color();
  for (const p of parts) {
    const q = (p.geo.index ? p.geo.toNonIndexed() : p.geo.clone()).applyMatrix4(p.m), a = q.attributes.position.array, b = q.attributes.normal.array;
    if (typeof p.col !== 'function') c.set(p.col);
    for (let i = 0; i < a.length; i += 3) { if (typeof p.col === 'function') c.set(p.col(a[i], a[i + 1], a[i + 2])); pos.push(a[i], a[i + 1], a[i + 2]); nor.push(b[i], b[i + 1], b[i + 2]); col.push(c.r, c.g, c.b); glow.push(LAMPS.has(p.col) ? 1 : p.col === SOLAR ? -1 : 0); }
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T.Float32BufferAttribute(col, 3)); out.setAttribute('glow', new T.Float32BufferAttribute(glow, 1));
  return out;
}
const mesh = (geo, mat = solid) => { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };

// The towers' shapes are in models.js.
const glassMat = new T.MeshStandardMaterial({ color: '#a5e4ff', transparent: true, opacity: .5, roughness: .05, emissive: '#5fb8dc', emissiveIntensity: .25 }), baked = {};
function makeTower(k, l, ghost) {
  const n = Math.min(l, 2), crown = l < 3 ? [] : pylons(Math.min(l, 7));   // from level 4 on there are armoured pylons and a thin ring of light
  const b = baked[k + l] ||= (m => ({ base: bake([...m.base, ...crown]), top: bake(m.top), glass: m.glass }))(MODEL[k](n)), o = new T.Group(), mat = ghost ? ghostMat : solid;
  const base = mesh(b.base, mat), top = mesh(b.top, k === 'forge' && !ghost ? stone : mat); if (!ghost) for (const m of [base, top]) { m.ice = 0; if (!onGPU) m.onBeforeRender = (a, b, c, d, mat) => { if (mat === rimed && mat.ice) { mat.ice.value = m.ice; mat.uniformsNeedUpdate = true; } }; } o.add(base, top); o.top = top; o.k = k; o.l = l; o.born = clock;
  if (b.glass) { const q = new T.Mesh(unit, glassMat); q.scale.set(.045, .27, .27); q.position.y = .68; top.add(q); }
  if (ghost) base.castShadow = top.castShadow = false;
  return o;
}

function freeze(o, k) { for (const m of o.children) if (m.ice !== undefined && m.material !== stone) { m.ice = k; m.material = k > 0 ? rimed : solid; } }      // k is how far the frost has grown

// Enemies: one instanced mesh per kind.
const lattice = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), m = (a, b, t) => a + (b - a) * t; return m(m(m(lattice(i, j, k), lattice(i + 1, j, k), u), m(lattice(i, j + 1, k), lattice(i + 1, j + 1, k), u), v), m(m(lattice(i, j, k + 1), lattice(i + 1, j, k + 1), u), m(lattice(i, j + 1, k + 1), lattice(i + 1, j + 1, k + 1), u), v), w); }
// Rocks: a lumpy ball with craters pressed in. The maps add the small detail.
function rock(size, seed, c1 = '#5e4a40', c2 = '#c7a78f', c3 = '#9a7c69', fine = 13) {
  let geo = new T.IcosahedronGeometry(1, fine), p = geo.attributes.position, v = new T.Vector3(), pits = [];
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) pits.push([new T.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), .22 + rnd() * .3]);
  const o3 = seed % 97, deep = q => pits.reduce((m, [d, r]) => Math.max(m, 1 - q.distanceTo(d) / r), 0);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = 1 + Math.sin(v.x * 3.1 + seed % 7) * .1 + Math.sin(v.y * 4.3 + v.z * 2) * .09 + Math.sin(v.z * 7 + v.x * 5) * .035 + (noise3(v.x * 2.2 + o3, v.y * 2.2, v.z * 2.2) - .5) * .42 + (noise3(v.x * 6 + o3, v.y * 6, v.z * 6) - .5) * .13 - Math.min(.16, deep(v) * .3); p.setXYZ(i, v.x * k * size, v.y * k * size * .88, v.z * k * size); }
  geo = smooth(geo);
  return part(geo, (x, y, z) => { const d = deep(v.set(x, y / .88, z).normalize()); return d > .3 ? c1 : d > .02 ? c2 : c3; });
}
// Ice: the same lumps, sharpened with crystals.
const frost = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: 0, emissive: '#1c6fb0', emissiveIntensity: .3 }), 'ice');
const iceRock = (size, seed, n, fine = lite ? 7 : tablet ? 9 : 13) => { let s = seed; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(); return [rock(size, seed, '#2f78a8', '#e6f6ff', '#8cc6e6', fine), ...[...Array(n)].map(() => { v.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); e.setFromQuaternion(q.setFromUnitVectors(new T.Vector3(0, 1, 0), v)); const h = size * (.4 + rnd() * .6); return part(smooth(new T.ConeGeometry(size * (.1 + rnd() * .12), h, 5), .95), rnd() < .5 ? '#c9ecff' : '#7cc3ee', v.multiplyScalar(size * .92).toArray(), [1, 1, 1], [e.x, e.y, e.z]); })]; };
const BUG = {
  ice: [iceRock(.44, 913, 13)], chunk: [iceRock(.2, 377, 5)], comet: [iceRock(.27, 551, 7)],
  rock: [[rock(.42, 77, undefined, undefined, undefined, lite ? 8 : tablet ? 10 : 13)]],
  shard: [[rock(.2, 1234, undefined, undefined, undefined, lite ? 5 : tablet ? 7 : 13)]],
};

// Large asteroids that carry towers: several layers of noise, craters, and a flattened landing spot on top.
function bigRock(seed) {
  let s0 = seed * 7919 + 13; const rnd = () => (s0 = s0 * 16807 % 2147483647) / 2147483647, v = new T.Vector3(), geo = new T.IcosahedronGeometry(1, lite ? 14 : tablet ? 20 : 28), p = geo.attributes.position, tone = new Map(), pits = [];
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
