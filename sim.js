// Rules and simulation. No drawing here. Units: world units and seconds; y is up.
const WAVES = 20;
const spiral = (r0, r1, turns, start, tilt, node, bend = 1) => u => {
  const a = start + turns * 2 * Math.PI * u, r = r0 + (r1 - r0) * Math.pow(u, bend);
  return [Math.cos(a) * r * 1.12, r * Math.sin(a - node) * tilt, Math.sin(a) * r * .86];
};
const through = p => u => {              // smooth curve through a list of points
  const s = Math.min(p.length - 1.0001, u * (p.length - 1)), i = Math.floor(s), t = s - i, g = k => p[Math.max(0, Math.min(p.length - 1, k))], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
  return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
};
const MAPS = [
  { name: 'Ringed giant', tip: 'Easy. A long orbit.', sky: 'giant', neon: '#ff7a2a', orb: '#e08a4a', sun: '#fff0dc', coins: 220, tough: .95, seed: 5,
    path: spiral(9, 4, 1.4, -2.5, .4, .6), bodies: [{ name: 'Ringed giant', x: 0, y: 0, z: 0, r: 1.5 }] },
  { name: 'Lava world', tip: 'Hard. Two bodies, one crossing.', sky: 'lava', neon: '#ff3a18', orb: '#d2341c', sun: '#ffdcc4', coins: 220, tough: 1.2, seed: 9,
    path: through([[-10, 2.4, -6], [-5.4, 1.5, -4.2], [-1.2, .5, -2.9], [.6, 0, 0], [1.8, -.6, 2.5], [4.3, -1, 2.7], [6, 0, .2], [4.6, 1.1, -2.7], [1.7, 1, -2], [-.7, .1, 1.5], [-2.9, -.8, 3.1], [-5.6, -.4, 2.3], [-6.6, .3, -.3]]),
    bodies: [{ name: 'Lava world', x: -3, y: 0, z: 0, r: 1.6 }, { name: 'Cinder moon', x: 3.6, y: .1, z: -.1, r: .8 }] },
  { name: 'Black hole', tip: 'Brutal. One fast slingshot.', sky: 'hole', neon: '#ffb84a', orb: '#05070b', sun: '#ffe9c8', coins: 240, tough: .82, seed: 3,
    path: through([[10.5, 2.8, -4.6], [6, 1.9, -3.9], [2, 1.3, -3.6], [-2.1, 1, -3], [-3.9, .8, 0], [-2.4, 1, 3], [1.2, 1.3, 3.7], [4.6, 1.2, 2.9], [6.9, .6, 1.4]]),
    bodies: [{ name: 'Black hole', x: 0, y: 0, z: 0, r: 1.05 }] },
  { name: 'Earth orbit', tip: 'Medium. Spiral down to low orbit.', sky: 'earth', neon: '#3f9cff', orb: '#3f8fd0', sun: '#ffffff', coins: 220, tough: .88, seed: 12,
    path: spiral(9, 2.95, 1.25, -2.2, .3, 1.2), bodies: [{ name: 'Earth', x: 0, y: 0, z: 0, r: 1.75 }] },
];
const MAP_ORDER = [0, 3, 1, 2];          // easiest first; saves refer to a map by its place in MAPS
const TOWERS = {
  blaster: { name: 'Blaster', tip: 'Quick single shots', cost: 60, range: 2.8, dmg: 7, rate: 2.2, fly: 14 },
  cryo:    { name: 'Cryo pod', tip: 'Frost slows ships and rocks', cost: 80, range: 2.7, dmg: 4, rate: .9, fly: 8, splash: .95, slow: .4 },
  missile: { name: 'Missiles', tip: 'Big blast, misses fighters', cost: 120, range: 3.7, dmg: 27, rate: .6, fly: 6.5, splash: 1.15 },
  pulse:   { name: 'Shock wave', short: 'Shock', tip: 'Hits everything around it at once', cost: 140, range: 2.7, dmg: 24, rate: .5, push: .3 },   // a ring that grows from the tower to its full range and also throws enemies back
  sling:   { name: 'Asteroid launcher', short: 'Asteroids', tip: 'Throws rocks that plow through several enemies', cost: 170, range: 3.6, dmg: 15, rate: 1 / .75, steady: true, fly: 7, thru: 3 },   // one rock every 0.75 seconds at every level; a rock flies free, so it can miss, and gravity bends its way
  forge:   { name: 'Cosmic Forge', short: 'Forge', tip: 'Sends asteroids up the path, then comets, moons, planets and black holes', cost: 200, range: 0, dmg: 80, rate: .2 },   // dmg is the hull of what it makes: a crash takes the same amount off both sides. It works upstream from where it stands
  laser:   { name: 'Laser dish', tip: 'Beam cuts armor, melts ice', cost: 160, range: 3.5, dmg: 13, rate: 0 },
  bay:     { name: 'Drone bay', tip: 'Launches units that hunt', cost: 140, range: 4.1, dmg: 7, rate: 1.5, squad: 3 },
  layer:   { name: 'Mine layer', tip: 'Keeps up to 50 mines on the flight path', cost: 110, range: 2.9, dmg: 34, rate: .4, splash: .9 },   // lays them between waves too
  ram:     { name: 'Ram rockets', short: 'Rockets', tip: 'Rockets launch from the station and ram the enemy', cost: 150, range: 0, dmg: 38, rate: .2 },   // dmg is the rocket's hull: ramming takes the same amount off both sides
  repair:  { name: 'Repair bay', tip: 'Drones thaw towers, mend the station', cost: 130, range: 0, dmg: 0, rate: 0, squad: 1, mend: 16 },   // reaches the whole map; a drone mends one core cell in 16 seconds of battle
  mine:    { name: 'Mining rig', tip: 'Digs credits out of its asteroid', cost: 100, range: 0, dmg: 0, rate: 0, pay: [5, 9, 15, 23, 33, 44, 57, 72, 90, 112], every: 3.5, loads: 5 },   // up to five loads a wave, so waiting around earns nothing
  mind:    { name: 'Brainwasher', short: 'Brainwash', tip: 'Turns comets, asteroids and ships to your side for good', cost: 180, range: 3.1, dmg: 150, rate: 1 / 6 },   // dmg is the strongest hull it can take over, so a bigger enemy has to be shot down to that first
  boost:   { name: 'Booster', tip: 'Nearby towers hit harder, fire faster and reach farther', cost: 130, range: 0, dmg: 0, rate: 0, aura: 3.6, boost: [.2, .28, .36, .43, .5] },   // helps every tower that attacks within its aura; boosters do not add up, the strongest one counts
};
const FOES = {
  scout:   { name: ['scout','scouts'], hp: 22, speed: 1.15, armor: 0, pay: 4, bite: 1, r: .26 },
  fighter: { name: ['fighter','fighters'], hp: 24, speed: 1.75, armor: 0, pay: 5, bite: 1, r: .26, quick: true },
  tank:    { name: ['gunship','gunships'], hp: 70, speed: .8, armor: 4, pay: 9, bite: 2, r: .36 },
  rock:    { name: ['asteroid','asteroids'], hp: 130, speed: .6, armor: 0, pay: 9, bite: 3, r: .44, rock: true, split: ['shard', 3] },
  shard:   { name: ['meteor','meteors'], hp: 26, speed: 1.1, armor: 0, pay: 2, bite: 1, r: .2, rock: true },
  ice:     { name: ['ice asteroid','ice asteroids'], hp: 135, speed: .62, armor: 0, pay: 10, bite: 3, r: .44, rock: true, icy: true, split: ['chunk', 3], freeze: { every: 4.5, range: 2.5, last: 2 } },   // freezes the nearest tower; frost can't slow ice, and lasers melt it twice as fast
  chunk:   { name: ['ice chunk','ice chunks'], hp: 26, speed: 1.1, armor: 0, pay: 2, bite: 1, r: .2, rock: true, icy: true },
  comet:   { name: ['comet','comets'], hp: 58, speed: 2.7, armor: 0, pay: 12, bite: 2, r: .3, rock: true, icy: true, split: ['chunk', 2] },
  carrier: { name: ['carrier','carriers'], hp: 240, speed: .5, armor: 2, pay: 20, bite: 4, r: .5, launch: { k: 'mini', every: 2.4, max: 8 } },
  mini:    { name: ['drone','drones'], hp: 16, speed: 1.45, armor: 0, pay: 1, bite: 1, r: .16 },
  boss:    { name: ['mothership','motherships'], hp: 1100, speed: .45, armor: 6, pay: 120, bite: 8, r: .72, crew: ['fighter', 'tank', 'fighter', 'scout'] },   // these escape from the wreck when it dies
};
const AIMS = ['first', 'last', 'strongest', 'closest'];
const WAVE = [
  [['scout',7,.9]], [['scout',6,.8],['shard',9,.5]], [['scout',8,.7],['fighter',5,.7]], [['rock',2,2],['ice',1,2],['scout',6,.6]], [['fighter',6,.5],['comet',1,1],['carrier',1,1]],
  [['scout',14,.45],['rock',2,1.8],['ice',2,1.8]], [['tank',7,1.1],['comet',2,1.5]], [['shard',14,.3],['chunk',10,.3],['ice',3,1.6]], [['scout',18,.35],['carrier',2,3]], [['scout',12,.5],['boss',1,1]],
  [['fighter',15,.45],['comet',3,1.5]], [['tank',12,.7],['carrier',3,2.5]], [['rock',8,1],['ice',4,1.9]], [['fighter',14,.4],['ice',5,1.1],['comet',3,1.2]], [['tank',20,.55]],
  [['shard',25,.2],['chunk',20,.2],['comet',4,1]], [['carrier',5,2],['tank',10,.7]], [['fighter',24,.35],['comet',5,1]], [['tank',16,.5],['ice',8,.8],['carrier',4,2]], [['rock',5,.7],['ice',5,.7],['boss',2,4],['fighter',12,.4]],
];
function waveList(n, q) {                // n counts from 1; q is the story mission, if any
  if (q !== undefined) return STORY[q].waves[n - 1] || [];
  if (n <= WAVES) return WAVE[n - 1];
  const more = 1 + (n - WAVES) * .05;
  return WAVE[10 + (n - 1) % 10].map(([k, c, gap]) => [k, Math.ceil(c * more), gap / more]);
}
const hullOf = (g, n) => g.q !== undefined ? STORY[g.q].hp * Math.pow(1.1, n - 1) : hpScale(n) * MAPS[g.m].tough;      // how much stronger the hulls of wave n are
const hpScale = n => Math.pow(1.115, n - 1) * (n > WAVES ? Math.pow(1.05, n - WAVES) : 1);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

const mass = (map, b) => map.sky === 'hole' ? 4 : b.r * 1.1;
function pull(g, p) {                    // the acceleration that planets, moons and the black hole give anything that is loose
  const o = { x: 0, y: 0, z: 0 }, map = MAPS[g.m]; for (const b of g.bodies) { const x = b.x - p.x, y = b.y - p.y, z = b.z - p.z, l = Math.max(b.r * .7, Math.hypot(x, y, z)), k = mass(map, b) / (l * l * l); o.x += x * k; o.y += y * k; o.z += z * k; } return o;
}
// How each kind flies: how far it strays from the plotted line, how often it weaves, how likely it is to break off for a strafing run, and how likely it is to fly one wide, slow barrel roll on the way (tight ones looked like tumbling).
// Playing together (team.js): everyone runs the same battle, and one player's game decides. `dice` is used wherever a wave is made up, so that the same seed gives every player the same ships on the same lines.
// g.remote is set while somebody else's game decides: then nothing dies, escapes, freezes or changes sides here until that game says so.
let dice = Math.random;
function seeded(g, key, make) {
  if (!g.seed) return make(); let h = 2166136261; for (const c of g.seed + ':' + key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const was = dice; dice = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  try { return make(); } finally { dice = was; }
}
const STYLE = { scout: [.72, .5, .3, .55], fighter: [.85, .5, .75, .7], mini: [.62, .6, .45, .4], tank: [.5, .3, 0, 0], carrier: [.4, .22, 0, 0], boss: [.24, .16, 0, 0], comet: [.42, .3, 0, 0], rock: [.4, .2, 0, 0], ice: [.4, .2, 0, 0], shard: [.58, .4, 0, 0], chunk: [.58, .4, 0, 0] };
const swerve = f => { const [a, k] = STYLE[f.k], w = () => dice() * 6.28, v = () => .75 + dice() * .5; return { a: a * (.45 + dice() * .75), k: k * v(), k2: k * 2.7 * v(), p: w(), q: w(), p2: w(), q2: w(), roll: dice() < STYLE[f.k][3] ? { at: 2 + dice() * 12, long: 4 + dice() * 2, r: .22 + dice() * .16, turn: dice() < .5 ? 1 : -1 } : null, beat: .5 + dice() * .6, surge: FOES[f.k].rock ? 0 : .1 + dice() * .12 }; };
function lane(f, d) {                    // where this pilot flies, sideways and up, at one point of the trip
  const w = f.way; if (!w) return [f.ox, f.oy];
  let x = 0, y = 0; if (w.roll) { const k = (d - w.roll.at) / w.roll.long; if (k > 0 && k < 1) { const r = w.roll.r * Math.sin(k * Math.PI) ** 2, a = k * 6.283 * w.roll.turn; x = Math.cos(a) * r; y = Math.sin(a) * r; } }
  return [x + f.ox + w.a * (Math.sin(d * w.k + w.p) + .16 * Math.sin(d * w.k2 + w.p2)), y + f.oy + w.a * .8 * (Math.sin(d * w.k * 1.17 + w.q) + .16 * Math.sin(d * w.k2 * .9 + w.q2))];
}
function dodge(g, p, r) {                // keeps a ship out of planets and off the asteroids
  for (const b of g.bodies) { const x = p.x - b.x, y = p.y - b.y, z = p.z - b.z, l = Math.hypot(x, y, z) || 1, m = b.r + r + .12; if (l < m) { p.x = b.x + x / l * m; p.y = b.y + y / l * m; p.z = b.z + z / l * m; } }
  for (const b of g.rt.rocks) { const x = p.x - b.x, y = p.y - b.y - .2, z = p.z - b.z, m = b.r + r * .6 + .3; if (Math.abs(x) > m || Math.abs(y) > m || Math.abs(z) > m) continue; const l = Math.hypot(x, y, z) || 1; if (l < m) { p.x = b.x + x / l * m; p.y = b.y + .2 + y / l * m; p.z = b.z + z / l * m; } }
  return p;
}
// Flies toward a goal the way a real craft does: always moving forward, with a limited turn, banking into it.
function steer(g, u, to, v, agility, dt) {
  const l = dist(to, u) || 1, k = Math.min(1, agility * dt), ox = u.ax, oz = u.az; u.ax += ((to.x - u.x) / l - u.ax) * k; u.ay += ((to.y - u.y) / l - u.ay) * k; u.az += ((to.z - u.z) / l - u.az) * k;
  let n = Math.hypot(u.ax, u.ay, u.az); if (n < .15) { u.ax += .3; u.ay += .2; n = Math.hypot(u.ax, u.ay, u.az); } u.ax /= n; u.ay /= n; u.az /= n;
  const bank = Math.max(-1.25, Math.min(1.25, (ox * u.az - oz * u.ax) / Math.max(dt, .001) * .45)); u.roll = (u.roll || 0) + (bank - (u.roll || 0)) * Math.min(1, dt * 6);
  u.x += u.ax * v * dt; u.y += u.ay * v * dt; u.z += u.az * v * dt; dodge(g, u, .1); return l;
}
const beyond = (u, t, far) => { const w = () => (Math.random() - .5) * 2; return { x: t.x + u.ax * far + w() * 1.1, y: t.y + u.ay * far * .5 + .35 + Math.random() * .9, z: t.z + u.az * far + w() * 1.1 }; };   // where a craft turns around after its pass
const routes = {};
function route(m) {                      // even steps along the curve, plus asteroid sites beside it
  if (routes[m]) return routes[m];
  const map = MAPS[m], raw = [], pts = [], STEP = .05;
  for (let i = 0; i <= 3000; i++) raw.push(map.path(i / 3000));
  let left = 0; pts.push(raw[0]);
  for (let i = 1; i < raw.length; i++) {
    const a = raw[i - 1], b = raw[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); let at = STEP - left;
    for (; at <= l; at += STEP) pts.push(a.map((v, k) => v + (b[k] - v) * at / l));
    left = l - (at - STEP);
  }
  const rt = { pts, step: STEP, len: (pts.length - 1) * STEP, rocks: [] };
  let seed = map.seed; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) rnd();
  const end = pts.at(-1);
  for (let pass = 0; pass < 6 && rt.rocks.length < 20; pass++) for (let d = 2.2 + pass * .4; d < rt.len - .8 && rt.rocks.length < 20; d += 1.55) {
    const p = pts[Math.round(d / STEP)], q = pts[Math.min(pts.length - 1, Math.round(d / STEP) + 4)], dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1, side = rnd() < .5 ? 1 : -1, off = 1.05 + rnd() * .45;
    const r = { x: p[0] - dz / l * off * side, y: p[1] - .35 + (rnd() - .5) * .7, z: p[2] + dx / l * off * side, r: .5 + rnd() * .16, turn: rnd() * 6.28, look: Math.floor(rnd() * 3) };
    if (pts.some(v => Math.hypot(v[0] - r.x, v[1] - r.y, v[2] - r.z) < .95) || rt.rocks.some(o => dist(o, r) < 1.5) || map.bodies.some(b => dist(b, r) < b.r + .75) || Math.hypot(end[0] - r.x, end[1] - r.y, end[2] - r.z) < 1.5) continue;
    rt.rocks.push(r);
  }
  // Gravity sets the pace: ships dive past planets faster and climb away slower, and a whole trip still takes the same time.
  rt.pace = pts.map(p => Math.sqrt(.16 + map.bodies.reduce((n, b) => n + mass(map, b) / Math.max(b.r, Math.hypot(p[0] - b.x, p[1] - b.y, p[2] - b.z)), 0)));
  const slow = rt.pace.reduce((n, v) => n + 1 / v, 0) / rt.pace.length; rt.pace = rt.pace.map(v => Math.max(.62, Math.min(1.9, v * slow)));
  return routes[m] = rt;
}
function at(g, d) {
  const { pts, step } = g.rt, s = Math.max(0, Math.min(pts.length - 1.001, d / step)), i = Math.floor(s), t = s - i, a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l, dz: (b[2] - a[2]) / l };
}
function spotOf(g, f, d) {
  const p = at(g, d), h = Math.hypot(p.dx, p.dz) || 1, near = Math.min(1, Math.max(0, (g.rt.len - d) / 1.5)), [ox, oy] = lane(f, d);
  p.x -= p.dz / h * ox * near; p.z += p.dx / h * ox * near; p.y += oy * near;
  return f.way && near > .6 ? dodge(g, p, FOES[f.k].r * .8) : p;
}
// A station rocket flies a line of its own, with its own slow weave, and only swings onto its target's lane as it gets close. It steers like a weight on a spring, so it never jumps,
// and two rockets after the same enemy don't move together. The nose follows where it really goes.
function ride(g, u, f, dt) {
  const near = f ? Math.max(0, Math.min(1, (4.6 - (u.d - f.d)) / 3.6)) : 0, own = [Math.cos(u.w) * .42 + Math.sin(g.t * .9 + u.w * 3) * .1, Math.sin(u.w) * .3 + Math.cos(g.t * .7 + u.w * 5) * .07];
  const aim = f ? lane(f, f.d) : own, k = Math.min(1, dt * 4), to = u.to || (u.to = [...own]); u.n = (u.n || 0) + (near - (u.n || 0)) * k; to[0] += (aim[0] - to[0]) * k; to[1] += (aim[1] - to[1]) * k;      // a new target is taken up gradually
  const w = 3 + 4 * u.n, mix = i => own[i] + (to[i] - own[i]) * u.n;
  const push = (i, o, v) => Math.max(-14, Math.min(14, w * w * (mix(i) - o) - 2 * w * v));      // never a hard shove
  u.vx = (u.vx || 0) + push(0, u.ox, u.vx || 0) * dt; u.vy = (u.vy || 0) + push(1, u.oy, u.vy || 0) * dt; u.ox += u.vx * dt; u.oy += u.vy * dt; u.d -= 1.7 * dt;
  put3(g, u); const p = at(g, u.d), h = Math.hypot(p.dx, p.dz) || 1, x = p.dx * 1.7 + p.dz / h * u.vx, y = p.dy * 1.7 - u.vy, z = p.dz * 1.7 - p.dx / h * u.vx, l = Math.hypot(x, y, z) || 1;      // drawn the other way round, as it flies the path backwards
  u.dx = x / l; u.dy = y / l; u.dz = z / l;
}
function put3(g, f) {                    // every enemy flies its own line through space, near the plotted one, and points where it is going (looking a little ahead, so a swerve around an asteroid never snaps the nose around)
  const p = spotOf(g, f, f.d); if (f.way) { const n = spotOf(g, f, f.d + .45), x = n.x - p.x, y = n.y - p.y, z = n.z - p.z, l = Math.hypot(x, y, z); if (l > .001) { p.dx = x / l; p.dy = y / l; p.dz = z / l; } }
  return Object.assign(f, p);
}
const paceAt = (g, d) => { const p = g.rt.pace, s = Math.max(0, Math.min(p.length - 1.001, d / g.rt.step)), i = s | 0; return p[i] + (p[i + 1] - p[i]) * (s - i); };
// A ship has weight: it does not jump to the point its pilot wants, it accelerates toward it like a mass on a soft spring without a bounce, and it steers early, so rocks bend its course in a wide curve. The nose shows where it really goes.
const FEEL = { scout: 2.6, fighter: 2.5, mini: 2.6, tank: 1.7, carrier: 1.4, boss: 1.2 };      // how quickly each kind answers
function fly(g, f, go, dt) {
  if (!(dt > 0)) return; const w = FEEL[f.k] || 2, v = go / dt, ahead = f.d + v * 2 / w, c = at(g, f.d), q = at(g, ahead), t = spotOf(g, f, ahead);
  let o = f.o; if (!o) { o = f.o = { x: f.x - c.x, y: f.y - c.y, z: f.z - c.z, vx: 0, vy: 0, vz: 0 }; if (f.sp) { o.vx = f.dx * f.sp - c.dx * v; o.vy = f.dy * f.sp - c.dy * v; o.vz = f.dz * f.sp - c.dz * v; } }      // back from a strafing run it keeps its speed and direction
  let ax = w * w * (t.x - q.x - o.x) - 2 * w * o.vx, ay = w * w * (t.y - q.y - o.y) - 2 * w * o.vy, az = w * w * (t.z - q.z - o.z) - 2 * w * o.vz;
  const x = c.x + o.x, y = c.y + o.y, z = c.z + o.z, r = FOES[f.k].r * .6; for (const b of g.rt.rocks.concat(g.bodies)) { const X = x - b.x, Y = y - b.y, Z = z - b.z, l = Math.hypot(X, Y, Z) || 1, m = b.r + r + .42; if (l < m) { const k = 9 * (m - l) / l; ax += X * k; ay += Y * k; az += Z * k; } }      // a soft cushion around everything solid
  o.vx += ax * dt; o.vy += ay * dt; o.vz += az * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
  f.x = c.x + o.x; f.y = c.y + o.y; f.z = c.z + o.z;
  const X = c.dx * v + o.vx, Y = c.dy * v + o.vy, Z = c.dz * v + o.vz, l = Math.hypot(X, Y, Z); f.sp = l; if (l > .05) { f.dx = X / l; f.dy = Y / l; f.dz = Z / l; }
}
function newGame(m, q) {
  const way = route(m), rt = { ...way, rocks: way.rocks.map(r => ({ ...r })) }, tale = STORY[q];      // platforms can be sold and added, so every battle has its own
  return { q, total: tale ? tale.waves.length : WAVES, m, rt, len: rt.len, bodies: MAPS[m].bodies, coins: tale ? tale.coins : MAPS[m].coins, lives: 20, wave: 0, t: 0, queue: [], foes: [], towers: [], shots: [], born: [], units: [], fixers: [], mines: [], rams: [], rockets: [], spent: 0, hunt: 'strongest', turned: [], pulses: [], slings: [], sent: [], guest: tale?.guest ? { near: .15, loud: 0, limit: tale.guest.limit, need: tale.guest.need } : null, asked: {}, mend: 0, ev: [], owed: 0, over: false, won: false };
}
function clear(g, a, b) {                // nothing shoots through a planet
  for (const o of g.bodies) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz, t = Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.y - a.y) * dy + (o.z - a.z) * dz) / l2));
    if (Math.hypot(a.x + dx * t - o.x, a.y + dy * t - o.y, a.z + dz * t - o.z) < o.r * .96) return false;
  }
  return true;
}
const busy = g => g.queue.length > 0 || g.foes.length > 0;
const towerOn = (g, i) => g.towers.find(t => t.rock === i);
const free = (g, i) => i >= 0 && i < g.rt.rocks.length && !g.rt.rocks[i].gone && !towerOn(g, i);
// Platforms: an empty asteroid can be sold, each one for a little less, and artificial ones can be bought. A sold one keeps its number, because towers and saves use the numbers.
const PAD = { cost: 80, most: 12, r: .56, sale: [25, 20, 15, 10, 5], near: 1, far: 2.8 };
const padsMade = g => g.rt.rocks.filter(r => r.made && !r.gone).length;
const padSale = (g, i) => g.rt.rocks[i].made ? Math.floor(PAD.cost * .7) : PAD.sale[Math.min(PAD.sale.length - 1, g.sold || 0)];
function sellPad(g, i) { if (!free(g, i)) return 0; const n = padSale(g, i), r = g.rt.rocks[i]; r.gone = true; if (!r.made) g.sold = (g.sold || 0) + 1; g.coins += n; g.pads = (g.pads || 0) + 1; return n; }
const padBlocks = g => { const e = at(g, g.len); return [...g.rt.pts.map(p => [p[0], p[1], p[2], PAD.near]), ...g.rt.rocks.filter(r => !r.gone).map(r => [r.x, r.y, r.z, 1.5]), ...g.bodies.map(b => [b.x, b.y, b.z, b.r + .8]), [e.x, e.y, e.z, 1.55]]; };      // what a platform must keep away from: [x, y, z, how far]
function padSpot(g, p) {                 // the nearest place where it fits: pushed out of whatever it touches
  const all = padBlocks(g), q = { x: p.x, y: p.y, z: p.z };
  for (let n = 0; n < 40; n++) { let worst = null, deep = .001; for (const b of all) { const d = b[3] - Math.hypot(q.x - b[0], q.y - b[1], q.z - b[2]); if (d > deep) { deep = d; worst = b; } } if (!worst) break; const dx = q.x - worst[0], dy = (q.y - worst[1]) * .4, dz = q.z - worst[2], l = Math.hypot(dx, dy, dz) || 1, k = (deep + .02) * (1 + (n % 5) * .15) / l; q.x += dx ? dx * k : k * l; q.y += dy * k; q.z += dz * k; }
  return q;
}
function padWhy(g, p) {                  // why a platform cannot stand there, or ''
  if (g.rt.pts.every(q => Math.hypot(p.x - q[0], p.y - q[1], p.z - q[2]) > PAD.far)) return 'Closer to the flight path, please.';
  return padBlocks(g).some(b => Math.hypot(p.x - b[0], p.y - b[1], p.z - b[2]) < b[3] - .03) ? 'Something is in the way here.' : '';
}
function layPad(g, p) {                  // buys one; gives its number, or -1
  if (g.coins < PAD.cost || padsMade(g) >= PAD.most || padWhy(g, p)) return -1; g.coins -= PAD.cost; g.pads = (g.pads || 0) + 1;
  const r = { x: p.x, y: p.y, z: p.z, r: PAD.r, turn: 0, look: 0, made: true }, old = g.rt.rocks.findIndex(o => o.made && o.gone); if (old >= 0) { g.rt.rocks[old] = r; return old; } return g.rt.rocks.push(r) - 1;
}
const SPECIALS = {                       // from level 3 each tower can take one of two powers, from level 7 the other one too
  blaster: [{ name: 'Rapid barrels', tip: 'Fires 60% faster', fit: s => { s.rate *= 1.6; } }, { name: 'Piercing rounds', tip: 'Ignores armor, 25% more damage', fit: s => { s.pierce = true; s.dmg *= 1.25; } }],
  cryo:    [{ name: 'Wide frost', tip: 'Freezes a 60% wider area', fit: s => { s.splash *= 1.6; } }, { name: 'Deep freeze', tip: 'Slows longer, and works on ice', fit: s => { s.hold = 3.4; s.deep = true; } }],
  missile: [{ name: 'Seekers', tip: 'Can also hit fighters', fit: s => { s.seek = true; } }, { name: 'Big warheads', tip: '50% wider blast', fit: s => { s.splash *= 1.5; } }],
  pulse:   [{ name: 'Strong push', tip: 'Throws enemies back 60% farther', fit: s => { s.push *= 1.6; } }, { name: 'Ion charge', tip: 'Goes through armor, 25% more damage', fit: s => { s.pierce = true; s.dmg *= 1.25; } }],
  sling:   [{ name: 'Ice rocks', tip: 'Slow whatever they hit', fit: s => { s.slow = .4; } }, { name: 'Iron core', tip: 'Go through armor and two more enemies', fit: s => { s.pierce = true; s.thru += 2; } }],
  forge:   [{ name: 'Long reach', tip: 'Frost, storms and gravity reach 60% farther', fit: s => { s.wide = 1.6; s.hold = 2.6; } }, { name: 'Iron core', tip: 'A crash costs them only half as much hull', fit: s => { s.keep = 2; } }],
  laser:   [{ name: 'Quick heat', tip: 'Beam heats up 3× as fast', fit: s => { s.warm = 3; } }, { name: 'Long lens', tip: 'Reaches much farther', fit: s => { s.range += 1.4; } }],
  bay:     [{ name: 'Swarm', tip: 'Two more drones', fit: s => { s.squad += 2; } }, { name: 'Heavy guns', tip: 'Drones hit 60% harder', fit: s => { s.dmg *= 1.6; } }],
  layer:   [{ name: 'Magnetic mines', tip: 'Chase enemies that come close', fit: s => { s.pull = 1.9; } }, { name: 'Frost mines', tip: 'Also slow whatever they hit', fit: s => { s.slow = .5; } }],
  ram:     [{ name: 'Fast launch', tip: 'Launches 60% more often', fit: s => { s.rate *= 1.6; } }, { name: 'Blast hulls', tip: 'Rockets explode when they break', fit: s => { s.boom = 1.1; } }],
  repair:  [{ name: 'Bigger crew', tip: 'Two more drones', fit: s => { s.squad += 2; } }, { name: 'Core welders', tip: 'Mends the core twice as fast', fit: s => { s.weld = 2; } }],
  mind:    [{ name: 'Fury', tip: 'Turned enemies hit twice as hard', fit: s => { s.fury = 2; } }, { name: 'Two minds', tip: 'Also turns the enemy next to the first', fit: s => { s.twin = true; } }],
  boost:   [{ name: 'Warm field', tip: 'Towers it helps cannot freeze', fit: s => { s.thaw = true; } }, { name: 'Wide field', tip: 'Helps towers 40% farther away', fit: s => { s.aura *= 1.4; } }],
  mine:    [{ name: 'Rich vein', tip: '40% more credits a load', fit: s => { s.pay = 1.4; } }, { name: 'Heated drill', tip: "Can't freeze, 15% more credits", fit: s => { s.pay = 1.15; s.warmed = true; } }],
};
const specialCost = t => t.l < 2 || t.sp === 3 || (t.sp && t.l < 6) ? 0 : Math.round(TOWERS[t.k].cost * (t.sp ? 4 : 1.6) / 5) * 5;      // sp: 1 the first power, 2 the second, 3 both
function special(g, t, n) { const c = specialCost(t); if (!c || g.coins < c || t.sp & n) return false; g.coins -= c; t.spent += c; t.sp = (t.sp || 0) | n; return true; }
const loadPay = (t, l = t.l) => Math.round(TOWERS.mine.pay[l] * (stats(t.k, l, t.sp).pay || 1));
function stats(k, l, sp) {
  const b = TOWERS[k];
  const s = { dmg: b.dmg * [1, 1.8, 3.2, 5, 7.5, 10.5, 14.5, 19.5, 26, 35][l], range: b.range && b.range + [0, .3, .6, .8, 1, 1.1, 1.2, 1.3, 1.4, 1.5][l], rate: b.rate * [1, 1.15, 1.35, 1.5, 1.65, 1.75, 1.85, 1.95, 2.05, 2.2][l], splash: (b.splash || 0) + .1 * Math.min(l, 4) + .04 * Math.max(0, l - 4), push: b.push ? b.push + .03 * Math.min(l, 4) + .01 * Math.max(0, l - 4) : 0, slow: b.slow ? b.slow + [0, .1, .2, .25, .3, .31, .32, .33, .34, .35][l] : 0, squad: b.squad ? b.squad + Math.min(l, 4) + (Math.max(0, l - 4) >> 1) : 0, boost: b.boost ? b.boost[Math.min(l, b.boost.length - 1)] : 0, aura: b.aura ? b.aura + .3 * Math.max(0, l - 4) : 0 };      // a booster stops at 35%, as Arsen asked; after level 5 it reaches farther instead
  if (b.steady) { s.dmg *= s.rate / b.rate; s.rate = b.rate; s.thru = b.thru; }      // upgrades go into the hit, the cooldown stays
  if (k === 'forge') { const q = SENDS[makes(l)]; s.dmg *= q.hull; s.rate *= q.rate; }
  SPECIALS[k].forEach((q, i) => { if (sp & 1 << i) q.fit(s); }); return s;
}
const auraOf = t => t.k === 'boost' ? stats('boost', t.l, t.sp).aura : TOWERS.boost.aura;
const helps = (a, p, k) => TOWERS[k].dmg > 0 && dist(a, p) <= auraOf(a);   // can a booster at a reach a tower of kind k at p
function helper(g, t) {                  // the strongest booster that helps this tower
  if (!TOWERS[t.k].dmg) return null; let b = null, n = 0; for (const o of g.towers) if (o.k === 'boost' && !(o.frozen > 0) && helps(o, t, t.k)) { const s = stats('boost', o.l, o.sp).boost; if (s > n) { n = s; b = o; } } return b;
}
const boosts = n => [1 + n, 1 / (1 - n), 1 + n];      // more damage, a shorter cooldown and more range, all by the same share
const warmed = (g, t) => g.towers.some(o => o.k === 'boost' && o.sp & 1 && !(o.frozen > 0) && helps(o, t, t.k));
function live(g, t, l = t.l) {            // a tower's numbers with the help of its booster
  const s = stats(t.k, l, t.sp), b = helper(g, t); if (!b) return s; const [d, r, f] = boosts(stats('boost', b.l, b.sp).boost);
  s.dmg *= d; s.rate *= r; s.warm = (s.warm || 1) * r; s.range *= f; return s;
}
const PULSE = 6.5;                        // how fast a shock wave grows
const TOP = 9;                            // levels count from 0, so players see 1 to 10
const upCost = t => t.l >= TOP ? 0 : Math.round(TOWERS[t.k].cost * [.9, 1.8, 3, 4.5, 6.5, 9, 12.5, 17, 23][t.l] / 5) * 5;
const sellFor = t => Math.floor(t.spent * .7);
const seat = r => ({ x: r.x, y: r.y + r.r * .82 + .5, z: r.z });   // where a tower's guns are
function makeSeat(g, k, i, more) { return { k, rock: i, ...seat(g.rt.rocks[i]), l: 0, aim: k === 'mind' ? 2 : 0, spent: TOWERS[k].cost, cd: 0, heat: 0, kick: 0, tgt: null, ax: 1, ay: 0, az: 0, ...more }; }
const costOf = (g, k) => g.gift === k ? 0 : TOWERS[k].cost;   // a lesson can hand out one free tower
function place(g, k, i) {
  if (g.coins < costOf(g, k) || !free(g, i)) return null;
  g.coins -= costOf(g, k); if (g.gift === k) g.gift = null;
  const t = makeSeat(g, k, i); g.towers.push(t); return t;
}
function upgrade(g, t) { const c = upCost(t); if (!c || g.coins < c) return false; g.coins -= c; t.spent += c; t.l++; return true; }
function sell(g, t) { g.coins += sellFor(t); g.towers.splice(g.towers.indexOf(t), 1); }
const earlyBonus = g => busy(g) ? 10 + g.wave : 0;
// A wave gathers far out in space, in line with the start of the flight path. When it is called, each one accelerates and brakes just in time for its turn.
const TRIP = { scout: 2.3, comet: 2, fighter: 2.1, tank: 3, carrier: 3.6, boss: 4.2, rock: 3.2, ice: 3.2 }, FAR = [30, 52];
// Now and then an enemy of a wave is made of gold and pays far more. What enemies send out or break into is never gold, so nobody can farm it.
const GOLD = { chance: .015, pay: 750 }, payOf = f => f.gold ? GOLD.pay : FOES[f.k].pay;
const muster = (g, n) => seeded(g, 'wave' + n, () => gatherUp(g, n));
function gatherUp(g, n) {
  const mul = hullOf(g, n), list = []; let start = 0;
  for (const [k, c, gap] of waveList(n, g.q)) { for (let i = 0; i < c; i++) list.push({ at: Math.max(0, start + (i + (c > 1 ? (dice() - .5) * .8 : 0)) * gap), k }); start += Math.min(c * gap * .6, 7) + .6; }
  list.sort((a, b) => a.at - b.at); const wide = Math.min(7, Math.ceil(Math.sqrt(list.length * 1.6)));
  list.forEach((q, i) => { q.f = spawn(g, q.k, FOES[q.k].hp * mul, 0); q.f.id = `${n.toString(36)}.${i.toString(36)}`; q.f.nth = i; if (dice() < GOLD.chance) q.f.gold = true; const w = () => (dice() - .5) * .7, c = i % wide - (wide - 1) / 2, big = q.k === 'boss' || q.k === 'carrier'; q.spot = [(c + w()) * 1.7, (Math.floor(i / wide) % 3 - 1 + w()) * 1.3 + (big ? 1.6 : 0), Math.abs(c) * .9 + Math.floor(i / wide) * 1.9 + w()]; });
  return { n, list, away: 1 };
}
function approach(g, w) {                // moves those who are not in the battle yet: the next wave, or what is still on its way of this one
  const e = at(g, 0), h = Math.hypot(e.dx, e.dz) || 1, fx = e.dx / h, fz = e.dz / h, lift = .12;
  if (w) { const d = FAR[0] + (FAR[1] - FAR[0]) * w.away; for (const q of w.list) { const [a, b, c] = q.spot, l = d + c, f = q.f; f.x = e.x - fx * l - fz * a; f.y = e.y + l * lift + b + Math.sin(g.t * .6 + f.w) * .12; f.z = e.z - fz * l + fx * a; f.dx = fx; f.dy = -lift; f.dz = fz; } return; }
  for (const q of g.queue) {
    const f = q.f; if (!q.from) continue; const u = Math.min(1, (g.t - q.at) / q.trip + 1); if (u <= 0) { f.y = q.from.y + Math.sin(g.t * .6 + f.w) * .12; continue; }
    const p = spotOf(g, f, 0), v = FOES[q.k].speed * g.rt.pace[0] * q.trip, a = u * u * (3 - 2 * u), c = u * u * (u - 1), x = q.from.x + (p.x - q.from.x) * a + e.dx * v * c, y = q.from.y + (p.y - q.from.y) * a + e.dy * v * c, z = q.from.z + (p.z - q.from.z) * a + e.dz * v * c, l = Math.hypot(x - f.x, y - f.y, z - f.z);
    if (l > .004) { f.dx = (x - f.x) / l; f.dy = (y - f.y) / l; f.dz = (z - f.z) / l; } f.x = x; f.y = y; f.z = z; f.rush = 4 * u * (1 - u);
  }
}
function callWave(g) {
  if (g.queue.length || g.over || (g.q !== undefined && g.wave >= g.total)) return false;
  g.coins += earlyBonus(g); for (const t of g.towers) if (t.k === 'mine') { t.loads = TOWERS.mine.loads; t.cd = TOWERS.mine.every; }
  const n = ++g.wave, w = g.fleet?.n === n ? g.fleet : muster(g, n); g.fleet = null; approach(g, w); let wait = .3; for (const q of w.list) { q.trip = TRIP[q.k] || 2.6; wait = Math.max(wait, q.trip + .15 - q.at); }
  for (const q of w.list) { q.at += g.t + wait; q.from = { x: q.f.x, y: q.f.y, z: q.f.z }; g.queue.push(q); }
  g.owed += 24 + n * 3; g.calledAt = g.t;
  return true;
}
function spawn(g, k, hp, d, near) {
  const f = { k, hp, max: hp, d: Math.max(0, d), ox: (near ? near.ox : 0) + (dice() - .5) * (FOES[k].r > .4 ? .55 : 1.35), oy: (near ? near.oy : 0) + (dice() - .5) * (FOES[k].r > .4 ? .4 : 1.05), slowT: 0, slow: 0, hit: 0, w: dice() * 6 };
  f.way = swerve(f); if (dice() < STYLE[k][2]) f.raidAt = g.rt.len * (.12 + dice() * .55); put3(g, f);
  if (near && near.x !== undefined) { const p = at(g, f.d), w = () => (dice() - .5) * (near.hp > 0 ? .5 : 2.2); f.o = { x: near.x - p.x, y: near.y - p.y, z: near.z - p.z, vx: w(), vy: w(), vz: w() }; f.x = near.x; f.y = near.y; f.z = near.z; }   // pieces are thrown out of the blast, then find their way back to the stream
  return f;
}
const named3 = (f, from, how, i) => { f.id = `${from.id}${how}${i}`; return f; };      // what comes out of a ship or rock carries its name
function hurt(g, f, dmg, pierce) {
  if (f.hp <= 0 || f.ours) return;
  const b = FOES[f.k]; f.hp -= pierce ? dmg : Math.max(1, dmg - b.armor); f.hit = .1; if (g.remote) { f.hp = Math.max(.5, f.hp); return; }
  if (f.hp > 0) return;
  if (b.split) for (let i = 0; i < b.split[1]; i++) g.born.push(named3(spawn(g, b.split[0], FOES[b.split[0]].hp * f.max / b.hp, f.d + (i - 1) * .45, f), f, 's', i));
  if (b.crew) b.crew.forEach((k, i) => g.born.push(named3(spawn(g, k, FOES[k].hp * f.max / b.hp, f.d + (i - 1.5) * .4, f), f, 'c', i)));
  const pay = payOf(f); if (f.gold) g.gilt = (g.gilt || 0) + 1; g.coins += pay; g.ev.push({ e: 'pop', x: f.x, y: f.y, z: f.z, dx: f.dx, dy: f.dy, dz: f.dz, d: f.d, k: f.k, pay, gold: f.gold });
}
// The brainwasher: holds one enemy in its beam for a moment, and that enemy changes sides for good, motherships too. It hunts the others and rams them until its hull is used up,
// and between waves it circles where the next wave comes in. A mothership takes longer to turn. When its hull is gone, its crew gets away in four ships and stays on our side.
const HOLD = .9, HOLD_BOSS = 4, BOSS_HULL = 8, ALLIES = 60, swayed = (g, t, f, s) => f.hp <= s.dmg * (f.k === 'boss' ? BOSS_HULL : 1) && f.d < g.len - 1 && g.turned.length < ALLIES && !g.towers.some(o => o !== t && o.k === 'mind' && o.tgt === f);
function enlist(g, f, fury) {
  f.ours = true; f.fury = fury || 1; f.max = f.k === 'boss' ? f.max : f.hp; f.slowT = 0; f.raid = f.o = f.prey = null; f.ax = f.dx; f.ay = f.dy; f.az = f.dz; f.chase = 0; f.cd = .5; f.twist = .6; f.trip = f.d;
  f.post = { d: Math.min(g.len * .4, 1.8 + Math.random() * 3.2), r: .6 + Math.random() * .7, turn: Math.random() < .5 ? 1 : -1, up: (Math.random() - .5) * 1.1 }; g.turned.push(f);
}
function sway(g, t, f, s) {
  if (g.remote) return;
  const pay = payOf(f), gold = f.gold; f.gold = false; enlist(g, f, s.fury); g.coins += pay; t.won = (t.won || 0) + 1; g.ev.push({ e: 'sway', k: f.k, x: f.x, y: f.y, z: f.z, pay, gold, t });
}
function obey(g, dt) {                   // everyone who changed sides: hunt what is near, go after what got past, otherwise wait for the next wave
  const fled = []; let last = null; for (const f of g.foes) if (f.hp > 0 && !f.ours && f.d > .8 && (!last || f.d > last.d)) last = f;
  for (const u of g.turned) {
    const b = FOES[u.k], boss = u.k === 'boss', v = boss ? 1.1 : Math.max(1.75, b.speed * 1.35), o = u.post; u.hit -= dt; u.cd -= dt; u.twist -= dt; u.trip -= v * dt;
    if (u.prey && (u.prey.hp <= 0 || u.prey.ours || dist(u.prey, u) > 6)) u.prey = null;
    if (!u.prey) { let m = 4.2; for (const f of g.foes) { const r = dist(f, u); if (f.hp > 0 && !f.ours && f.d > .8 && r < m && clear(g, u, f)) { m = r; u.prey = f; } } if (u.prey) u.chase = 0; }
    let to = u.prey; if (to) { u.d = to.d; u.chase += dt; }
    else {
      const goal = last ? last.d : o.d, far = goal - u.d; u.d += Math.sign(far) * Math.min(Math.abs(far), v * dt); to = at(g, u.d);
      if (!last && Math.abs(far) < .2) { const a = g.t * v / o.r * .62 * o.turn + u.w; to.x += Math.cos(a) * o.r; to.y += o.up + Math.sin(a * .6) * .12; to.z += Math.sin(a) * o.r; }
    }
    steer(g, u, to, v, boss ? 1.6 : 3 + (u.prey ? u.chase * 1.6 : 0), dt); u.dx = u.ax; u.dy = u.ay; u.dz = u.az;
    const f = u.prey; if (f) {
      const r = dist(f, u) || 1, face3 = ((f.x - u.x) * u.ax + (f.y - u.y) * u.ay + (f.z - u.z) * u.az) / r;
      if (!b.rock && u.cd <= 0 && r < 2.6 && face3 > .8) { u.cd = .4; g.shots.push({ k: 'blaster', ours: true, x: u.x, y: u.y, z: u.z, vx: u.ax * 14, vy: u.ay * 14, vz: u.az * 14, v: 14, f, to: f, s: {}, dmg: Math.max(3, Math.min(40, u.max * .06)) * u.fury, t: 0 }); g.ev.push({ e: 'fire', k: 'unit', t: u }); }
      if (r < (b.r + FOES[f.k].r) * .8 + .1) { const n = Math.min(u.hp * u.fury, f.hp); u.hp -= n / u.fury; u.hit = .1; hurt(g, f, n, true); g.ev.push({ e: 'ram', x: (f.x + u.x) / 2, y: (f.y + u.y) / 2, z: (f.z + u.z) / 2 }); }
    }
    if (g.remote) u.hp = Math.max(.5, u.hp);
    if (u.hp <= 0) { g.ev.push({ e: 'splat', k: 'mind', boss, icy: b.icy, x: u.x, y: u.y, z: u.z, r: b.r * 1.6 }); if (b.crew) fled.push(u); }
  }
  g.turned = g.turned.filter(u => u.hp > 0);
  for (const u of fled) FOES.boss.crew.forEach((k, i) => { const f = spawn(g, k, FOES[k].hp * u.max / FOES.boss.hp, u.d); f.x = u.x + (i % 2 - .5) * .6; f.y = u.y + (i >> 1) * .4 - .2; f.z = u.z + (i % 3 - 1) * .4; f.dx = u.dx; f.dy = u.dy; f.dz = u.dz; named3(f, u, 'c', i); enlist(g, f, u.fury); });
}
function muster3(g, list) { for (const [k, hp, max, fury] of list) if (FOES[k]) { const f = spawn(g, k, hp, 1.8 + Math.random() * 3); f.id = `0.${g.turned.length}`; enlist(g, f, fury); f.max = max; f.twist = 0; } }      // a loaded game gets its turned ships back
function choose(g, t, s) {
  let best = null, score = -Infinity;
  for (const f of g.foes) {
    if (f.hp <= 0 || f.d < .8 || (t.k === 'missile' && FOES[f.k].quick && !s.seek) || f.ours || (t.k === 'mind' && !swayed(g, t, f, s))) continue;
    const r = dist(f, t); if (r > s.range) continue;
    const v = t.aim === 0 ? f.d : t.aim === 1 ? -f.d : t.aim === 2 ? f.hp * 100 + f.d : -r;
    if (v > score && clear(g, t, f)) { score = v; best = f; }
  }
  return best;
}
function throwRock(g, t, f, s) {          // aims at where the target will be when the rock gets there
  const v = TOWERS.sling.fly, pace = f.slowT > 0 ? 1 - f.slow : 1; let p = f;
  for (let i = 0; i < 3; i++) { const s3 = dist(p, t) / v; p = f.raid ? { x: f.x + f.ax * 2.4 * s3, y: f.y + f.ay * 2.4 * s3, z: f.z + f.az * 2.4 * s3 } : spotOf(g, f, Math.min(g.len, f.d + FOES[f.k].speed * pace * g.rt.pace[Math.min(g.rt.pace.length - 1, Math.max(0, f.d / g.rt.step | 0))] * s3)); }
  point3(t, p); t.cd = 1 / s.rate; t.kick = 1;
  g.slings.push({ s, x: t.x + t.ax * .5, y: t.y + t.ay * .5, z: t.z + t.az * .5, vx: t.ax * v, vy: t.ay * v, vz: t.az * v, t: 0, hit: new Set(), w: Math.random() * 6 }); g.ev.push({ e: 'fire', k: 'sling', t });
}
// The Cosmic Forge makes something bigger as it grows (the order is Arsen's) and sends it up the path against the enemy.
// It starts where the path passes the tower, so a place near the station covers the most. A crash takes the same hull off both sides.
// r: size, v: speed, hull and rate: compared with the tower's numbers, parts: what it breaks into, frost: how far it slows, storm: how far its lightning strikes, pull: how far its gravity reaches, bite: how near is a crash.
const SENDS = {                          // in order of size; `from` is the level that brings it, as players count. A new step is one more line here and a look in worlds.js
  rock:  { from: 1, name: ['asteroid', 'asteroids'], r: .4, v: 1, hull: 1, rate: 1, parts: ['shard', 2] },
  comet: { from: 3, name: ['comet', 'comets'], r: .3, v: 2.3, hull: 1, rate: 1, frost: 1.1 },
  moon:  { from: 5, name: ['rogue moon', 'rogue moons'], r: .46, v: .85, hull: 1.5, rate: .7, parts: ['rock', 2] },
  world: { from: 6, name: ['rogue planet', 'rogue planets'], r: .56, v: .8, hull: 1.8, rate: .58, parts: ['rock', 3], pull: 2.2 },
  ice:   { from: 7, name: ['ice giant', 'ice giants'], r: .62, v: .75, hull: 2, rate: .52, frost: 2.3, slow: .65 },
  gas:   { from: 8, name: ['gas giant', 'gas giants'], r: .7, v: .7, hull: 2.2, rate: .48, pull: 2.4, storm: 2.6 },
  hole:  { from: 9, name: ['black hole', 'black holes'], r: .3, v: .9, hull: 3, rate: .35, pull: 3.4, bite: .85 },
  shard: { name: ['meteor', 'meteors'], r: .2, v: 1.5 },
}, PART = .22, makes = l => { let k = 'rock'; for (const q in SENDS) if (SENDS[q].from <= l + 1) k = q; return k; };
function gateOf(g, t) { if (t.gate === undefined) { let n = 9e9; g.rt.pts.forEach((p, i) => { const r = Math.hypot(p[0] - t.x, p[1] - t.y, p[2] - t.z), d = i * g.rt.step; if (r < n && d < g.len - .4) { n = r; t.gate = d; } }); } return t.gate; }      // where the path passes this tower
function sendRock(g, t, s) {
  const d = gateOf(g, t); if (!g.foes.some(f => f.hp > 0 && !f.ours && f.d > .8 && f.d < d + .5)) { t.cd = .3; return; }
  const u = put3(g, { sent: true, k: makes(t.l), hp: s.dmg, max: s.dmg, s, d, ox: 0, oy: 0, w: Math.random() * 6, t: 0, from: { x: t.x, y: t.y + .18 + Math.min(t.l, 4) * .045 + Math.max(0, t.l - 4) * .015, z: t.z } }); t.cd = 1 / s.rate; t.kick = 1; point3(t, u); g.sent.push(u); Object.assign(u, u.from); g.ev.push({ e: 'send', k: u.k, ...u.from, t });
}
function slowNear(g, p, r, slow, hold) { for (const f of g.foes) if (f.hp > 0 && !f.ours && !FOES[f.k].icy && dist(f, p) <= r + FOES[f.k].r * .5) { f.slow = f.slowT > 0 ? Math.max(f.slow, slow) : slow; f.slowT = Math.max(f.slowT, hold); } }
function rollOn(g, dt) {
  const bits = []; for (const u of g.sent) {
    const b = SENDS[u.k], big = b.r > .45 || b.pull; let f = null; for (const o of g.foes) if (o.hp > 0 && !o.ours && !o.raid && o.d < u.d + .2 && (!f || o.d > f.d)) f = o;      // small thrusters nudge it into the way of the next one
    const k = Math.min(1, dt * (big ? 1 : 2)), [lx, ly] = f && u.d - f.d < 4 ? lane(f, f.d) : [0, 0]; u.ox += (lx - u.ox) * k; u.oy += (ly - u.oy) * k; u.d -= b.v * dt; u.t += dt; u.hit = (u.hit || 0) - dt; put3(g, u); u.dx *= -1; u.dy *= -1; u.dz *= -1;
    if (u.from) { const a = Math.min(1, u.t / 1.2), q = a * a * (3 - 2 * a); u.x = u.from.x + (u.x - u.from.x) * q; u.y = u.from.y + (u.y - u.from.y) * q + Math.sin(Math.sqrt(q) * Math.PI) * .6; u.z = u.from.z + (u.z - u.from.z) * q; if (a === 1) u.from = null; }
    const keep = u.s.keep || 1, wide = u.s.wide || 1, frost = b.frost * wide; if (frost) slowNear(g, u, frost, b.slow || .45, u.s.hold || 1.4);
    if (b.storm && !u.from && (u.bolt = (u.bolt || 0) - dt) <= 0) { let o = null, m = b.storm * wide; for (const q of g.foes) { const r = dist(q, u); if (q.hp > 0 && !q.ours && q.d > .8 && r < m) { m = r; o = q; } } if (o) { u.bolt = .45; g.ev.push({ e: 'storm', x: o.x, y: o.y, z: o.z, u }); hurt(g, o, u.max * .04, true); } }
    if (b.pull && !u.from) for (const o of g.foes) {      // its gravity drags the ships near it off their course and into it
      const r = dist(o, u), far = b.pull * wide; if (o.hp <= 0 || o.ours || r > far || o.d < .8) continue; if (o.raid) { o.raid = null; o.q = o.qv = null; }
      const w = FOES[o.k].r > .45 ? .35 : 1, a = 16 * w * (1 - r / far) * dt / (r || 1); if (o.o) { o.o.vx += (u.x - o.x) * a; o.o.vy += (u.y - o.y) * a; o.o.vz += (u.z - o.z) * a; }
    }
    for (const o of g.foes) {
      if (u.hp <= 0) break; if (o.hp <= 0 || o.ours || dist(o, u) > FOES[o.k].r + (b.bite || b.r) + .1) continue;
      const n = Math.min(u.hp * keep, o.hp); u.hp -= n / keep; u.hit = .1; if (u.k === 'hole') g.ev.push({ e: 'gulp', x: o.x, y: o.y, z: o.z, u }); hurt(g, o, n, true); if (u.k !== 'hole') g.ev.push({ e: 'crack', x: (o.x + u.x) / 2, y: (o.y + u.y) / 2, z: (o.z + u.z) / 2, last: u.hp <= 0 });
    }
    if (u.hp > .5) continue; u.hp = 0;
    if (frost) { slowNear(g, u, frost * 1.5, .6, (u.s.hold || 1.4) + .8); g.ev.push({ e: 'splat', k: 'cryo', x: u.x, y: u.y, z: u.z, r: frost * 1.2 }); } else g.ev.push({ e: 'break', k: u.k, x: u.x, y: u.y, z: u.z, dx: u.dx, dy: u.dy, dz: u.dz, r: b.r });
    if (b.parts) for (let i = 0; i < b.parts[1]; i++) { const w = i - (b.parts[1] - 1) / 2, hp = u.max * PART; bits.push(put3(g, { ...u, k: b.parts[0], hp, max: hp, hit: 0, d: u.d + w * .2, ox: u.ox + w * .55, oy: u.oy + (i % 2 - .5) * .3, w: Math.random() * 6, from: null })); }
  }
  g.sent = g.sent.filter(u => u.hp > 0 && u.d > .4); g.sent.push(...bits);
}
// Arsen, 2026-12-26: "50's the max", instead of 4 to 13 by level. The mines stay from wave to wave; a better layer lays them faster and they hit harder.
const MOST_MINES = 50, mineRoom = (g, t) => MOST_MINES - g.mines.filter(o => o.home === t).length;
function mineSpots(g, t, s) { const all = []; for (let d = 1.2; d < g.len - .9; d += .2) { const p = at(g, d); if (dist(p, t) <= s.range && clear(g, t, p)) all.push(p); } return all; }      // where on the path the tower can see
function layMine(g, t, s, all = mineSpots(g, t, s)) {      // picks an empty spot, and once the path is full any spot
  if (!all.length) return null; const empty = all.filter(p => !g.mines.some(o => dist(o.to, p) < .42)), spots = empty.length ? empty : all;
  const p = spots[Math.floor(Math.random() * spots.length)], w = () => (Math.random() - .5) * (empty.length ? .8 : 1.1), m = { home: t, from: { x: t.x, y: t.y, z: t.z }, to: { x: p.x + w(), y: p.y + w(), z: p.z + w() }, x: t.x, y: t.y, z: t.z, t: 0, w: Math.random() * 6 };
  g.mines.push(m); return m;
}
function stockMines(g) { for (const t of g.towers) if (t.k === 'layer') { const s = live(g, t), all = mineSpots(g, t, s); for (let n = Math.min(MOST_MINES, t.out ?? 10); n-- > 0;) { const m = layMine(g, t, s, all); if (!m) break; m.t = 1; Object.assign(m, m.to); } } }   // a loaded game starts with its mines in place
function point3(t, f) { const r = dist(t, f) || 1; t.ax = (f.x - t.x) / r; t.ay = (f.y - t.y) / r; t.az = (f.z - t.z) / r; }
function raid(g, f, pace, dt) {          // a strafing run: dive at a tower with guns firing, pull out past it, turn around and rejoin the others
  const q = f.raid, home = q.leg === 2 && spotOf(g, f, f.d), v = Math.max(2.1, FOES[f.k].speed * 1.7) * pace * (home && dist(home, f) > 2 ? 1.5 : 1); q.time += dt;
  const to = q.leg === 0 ? { x: q.t.x, y: q.t.y + .75, z: q.t.z } : q.leg === 1 ? q.out : home, go = f.sp = (f.sp || v) + (v - (f.sp || v)) * Math.min(1, dt * 2.5), l = steer(g, f, to, go, 2.8, dt); f.dx = f.ax; f.dy = f.ay; f.dz = f.az;
  if (q.leg === 0) {
    const face3 = ((to.x - f.x) * f.ax + (to.y - f.y) * f.ay + (to.z - f.z) * f.az) / l; if (l < 2.6 && face3 > .8 && (q.cd -= dt) <= 0) { q.cd = .13; g.ev.push({ e: 'strafe', x: f.x, y: f.y, z: f.z, t: q.t, dx: f.ax, dy: f.ay, dz: f.az }); }
    if (l < .6 || q.time > 3) { q.leg = 1; q.out = beyond(f, to, 1.7); q.time = 0; }
  } else if (q.leg === 1) { if (l < .5 || q.time > 1.3) { q.leg = 2; q.time = 0; } }
  else if (l < 1.3 || q.time > 2.5) { f.raid = null; }
}
// A guest near the station (missions with `guest`): towers that fire make noise. While a wave is on, quiet brings the guest closer and too much noise sends it back.
const NOISE = { blaster: 1, cryo: 0, missile: 3, pulse: 3, sling: 3, forge: 2, laser: 1, bay: 2, layer: 1, ram: 3, repair: 0, mine: 1, boost: 0, mind: 0 }, ECHO = 1.8;      // a shot is heard for this many seconds
function listen(g, dt) {
  const q = g.guest, was = q.loud > q.limit; q.loud = 0;
  for (const t of g.towers) { if (!(t.frozen > 0) && (t.k === 'laser' ? t.tgt : t.k === 'mine' ? t.busy : t.k === 'bay' ? g.units.some(u => u.home === t) : t.kick > .8)) t.heard = g.t; if (g.t - t.heard < ECHO) q.loud += NOISE[t.k]; }
  const loud = q.loud > q.limit; if (loud && !was) g.ev.push({ e: 'scared' }); if (busy(g)) q.near = Math.max(0, Math.min(1, q.near + dt * (loud ? -4 : 1) / q.need));
}
// The heavy rocket: the player launches it from the station by hand, and it costs one core cell. It follows the path outwards at speed, then turns onto its target.
const HEAVY = { dmg: 400, blast: 130, reach: 1.4, speed: 4.6 };                 // damage for enemies of the first waves; it grows as their hulls do
const tough = f => f.max / FOES[f.k].hp;
function rocketTarget(g, before = Infinity) {
  let b = null, s = -Infinity; for (const f of g.foes) { if (f.hp <= 0 || f.ours || f.raid || f.d < .8 || f.d > before) continue;
    const aimed = g.rockets.some(u => u.f === f && f.hp <= HEAVY.dmg * tough(f)), v = (g.hunt === 'nearest' ? f.d : f.hp + f.d * .01) - (aimed ? 1e7 : 0); if (v > s) { s = v; b = f; } }      // two rockets don't fly at an enemy that one will finish
  return b;
}
const rocketStop = g => g.over ? 'The battle is over' : g.guest ? 'Too loud for this mission' : g.lives <= 1 ? 'The last cell stays in the core' : !rocketTarget(g) ? 'No enemy in range yet' : '';   // why the station can't launch now
function launchRocket(g) {
  if (rocketStop(g)) return null; g.lives--; g.spent++; g.launched = (g.launched || 0) + 1; const p = at(g, g.len), q = at(g, g.len - 1), l = dist(p, q) || 1;
  const u = { f: rocketTarget(g), d: g.len, v: .5, x: p.x, y: p.y + .5, z: p.z, ax: (q.x - p.x) / l, ay: .7, az: (q.z - p.z) / l, off: { x: 0, y: .5, z: 0 }, w: Math.random() * 6 };
  g.rockets.push(u); g.ev.push({ e: 'heavy', x: u.x, y: u.y, z: u.z }); return u;
}
function comeHome(g, u) { u.done = true; g.spent--; g.lives = Math.min(20, g.lives + 1); const p = at(g, g.len); g.ev.push({ e: 'mend', x: p.x, y: p.y, z: p.z }); }
function flyRockets(g, dt) {
  for (const u of g.rockets) {
    u.v = Math.min(HEAVY.speed, u.v + dt * 3.4); if (!u.f || u.f.hp <= 0 || u.f.ours) { u.f = rocketTarget(g, u.lock ? Infinity : u.d + .3); if (u.lock) { const p = at(g, u.d); u.off = { x: u.x - p.x, y: u.y - p.y, z: u.z - p.z }; u.lock = false; } }
    const f = u.f, was = { x: u.x, y: u.y, z: u.z };
    if (!f && (u.d < .8 || (!g.foes.length && !g.born.length && !g.queue.length))) { comeHome(g, u); continue; }      // nobody left to hit: the cell comes back
    if (f && !u.lock && (dist(f, u) < 2.4 || f.d > u.d + .3)) u.lock = true;
    if (u.lock) {
      const l = dist(f, u) || 1, k = Math.min(1, dt * 7), go = Math.min(l, u.v * dt); u.ax += ((f.x - u.x) / l - u.ax) * k; u.ay += ((f.y - u.y) / l - u.ay) * k; u.az += ((f.z - u.z) / l - u.az) * k;
      const n = Math.hypot(u.ax, u.ay, u.az) || 1, near = Math.max(0, 1 - l / 1.2); u.x += (u.ax / n * (1 - near) + (f.x - u.x) / l * near) * go; u.y += (u.ay / n * (1 - near) + (f.y - u.y) / l * near) * go; u.z += (u.az / n * (1 - near) + (f.z - u.z) / l * near) * go; u.d = f.d;
      if (dist(f, u) < FOES[f.k].r * .8 + .15) {
        u.done = true; const s = tough(f), hit = { e: 'heavyhit', x: u.x, y: u.y, z: u.z, r: HEAVY.reach }; hurt(g, f, HEAVY.dmg * s, true); g.ev.push(hit);
        for (const o of g.foes) if (o !== f && o.hp > 0 && dist(o, u) < HEAVY.reach + FOES[o.k].r * .5) hurt(g, o, HEAVY.blast * tough(o), true);
      }
    } else {
      u.d = Math.max(0, u.d - u.v * dt); const p = at(g, u.d), k = Math.exp(-dt * 1.6); u.off.x *= k; u.off.y *= k; u.off.z *= k; u.x = p.x + u.off.x; u.y = p.y + u.off.y; u.z = p.z + u.off.z;
      const l = dist(was, u) || 1, t = Math.min(1, dt * 6); u.ax += ((u.x - was.x) / l - u.ax) * t; u.ay += ((u.y - was.y) / l - u.ay) * t; u.az += ((u.z - was.z) / l - u.az) * t;
    }
  }
  g.rockets = g.rockets.filter(u => !u.done);
}
function step(g, dt) {
  if (g.over) return;
  g.t += dt;
  while (g.queue.length && g.queue[0].at <= g.t) { const q = g.queue.shift(); q.f.rush = 0; if (dist(q.f, spotOf(g, q.f, 0)) > .5) put3(g, q.f); q.f.sp = FOES[q.f.k].speed * g.rt.pace[0]; g.foes.push(q.f); g.ev.push({ e: 'arrive', k: q.f.k, x: q.f.x, y: q.f.y, z: q.f.z }); }
  for (const f of g.foes) {
    f.slowT -= dt; f.hit -= dt;
    const pace = f.slowT > 0 ? 1 - f.slow : 1, bay = FOES[f.k].launch;
    const go = FOES[f.k].speed * pace * paceAt(g, f.d) * dt * (f.way?.surge ? 1 + f.way.surge * Math.sin(g.t * f.way.beat + f.way.p) : 1); f.d += f.raid ? go * .4 : go;
    if (f.raidAt && f.d > f.raidAt) { f.raidAt = 0; let t = null, s = 3.4; for (const o of g.towers) { const r = dist(o, f); if (r < s && r > .8 && clear(g, f, o)) { s = r; t = o; } } if (t) { f.raid = { t, leg: 0, time: 0, cd: 0 }; f.ax = f.dx; f.ay = f.dy; f.az = f.dz; } }
    if (bay && !g.remote && f.d > 1.5 && (f.sent || 0) < bay.max && (f.next = (f.next ?? 1.2) - dt * pace) <= 0) {   // carriers launch drones; frost slows the launches too
      f.next = bay.every; f.sent = (f.sent || 0) + 1;
      g.born.push(named3(spawn(g, bay.k, FOES[bay.k].hp * f.max / FOES[f.k].hp, f.d + .5, f), f, 'm', f.sent)); g.ev.push({ e: 'launch', x: f.x, y: f.y, z: f.z });
    }
    if (f.raid) { raid(g, f, pace, dt); f.o = null; } else fly(g, f, go, dt);
    const z = FOES[f.k].freeze;
    if (z && !g.remote && f.d > 1.2 && (f.chill = (f.chill ?? .8) - dt) <= 0) {   // a tower that has just thawed is safe for a moment
      let t = null, s = z.range; for (const o of g.towers) { const r = dist(o, f); if (r < s && !(o.frozen > -2.5) && !(o.k === 'mine' && o.sp & 2) && !warmed(g, o)) { s = r; t = o; } }
      if (t) { f.chill = z.every; t.frozen = z.last; g.iced = (g.iced || 0) + 1; t.heat = 0; t.tgt = null; g.ev.push({ e: 'freeze', x: f.x, y: f.y, z: f.z, t }); } else f.chill = .3;
    }
    if (g.remote) f.d = Math.min(f.d, g.len - .36);
    if (f.d >= g.len - .35) { f.hp = 0; g.lives = Math.max(0, g.lives - FOES[f.k].bite); g.ev.push({ e: 'bite', k: f.k, x: f.x, y: f.y, z: f.z }); }
  }
  for (const t of g.towers) {
    const s = live(g, t); t.cd -= dt; t.kick = Math.max(0, t.kick - dt * 5);
    if (t.frozen !== undefined && (t.frozen -= dt) > 0) { t.cd += dt; continue; }
    if (t.k === 'boost') continue;
    if (t.k === 'laser') {
      if (!t.tgt || t.tgt.hp <= 0 || t.tgt.ours || dist(t.tgt, t) > s.range || !clear(g, t, t.tgt)) { t.tgt = choose(g, t, s); t.heat = 0; }
      if (t.tgt) { t.heat = Math.min(1, t.heat + dt / 2.5 * (s.warm || 1)); point3(t, t.tgt); hurt(g, t.tgt, s.dmg * (1 + 3 * t.heat) * (FOES[t.tgt.k].icy ? 2 : 1) * dt, true); }
      continue;
    }
    if (t.k === 'mind') {
      const f = t.tgt; if (f && (f.hp <= 0 || f.ours || dist(f, t) > s.range + .5 || f.d > g.len - .7 || !clear(g, t, f))) { t.tgt = null; t.heat = 0; }
      if (!t.tgt) { if (t.cd <= 0) { t.tgt = choose(g, t, s); t.heat = 0; if (t.tgt) g.ev.push({ e: 'grip', t, x: t.x, y: t.y, z: t.z }); else t.cd = .15; } continue; }
      point3(t, t.tgt); t.heat += dt / (t.tgt.k === 'boss' ? HOLD_BOSS : HOLD); if (t.heat < 1) continue;
      const o = t.tgt; let two = null, m = 2; if (s.twin) for (const q of g.foes) { const r = dist(q, o); if (q !== o && q.hp > 0 && !q.ours && q.d > .8 && r < m && q.k !== 'boss' && swayed(g, t, q, s)) { m = r; two = q; } }
      sway(g, t, o, s); if (two) sway(g, t, two, s); t.tgt = null; t.heat = 0; t.kick = 1; t.cd = 1 / s.rate; continue;
    }
    if (t.k === 'mine') {
      const b = TOWERS.mine; t.busy = busy(g) && (t.loads || 0) > 0; if (!t.busy) { t.cd = b.every; continue; }
      if (t.cd <= 0) { t.cd = b.every; t.loads--; const pay = loadPay(t); g.coins += pay; t.earned = (t.earned || 0) + pay; g.ev.push({ e: 'dig', x: t.x, y: t.y, z: t.z, pay }); } continue;
    }
    if (t.k === 'repair') { if (t.cd <= 0 && g.fixers.filter(u => u.home === t).length < s.squad) { t.cd = 1; g.fixers.push({ home: t, x: t.x, y: t.y, z: t.z, ax: 1, ay: 0, az: 0, w: Math.random() * 6, job: null }); } continue; }
    if (t.cd > 0) continue;
    if (t.k === 'ram') { if (g.foes.some(f => f.d > .8)) { t.cd = 1 / s.rate; t.kick = 1; const u = put3(g, { hp: s.dmg, max: s.dmg, s, d: g.len - .5, ox: 0, oy: 0, w: (g.flown = (g.flown || 0) + 1) * 2.4 % 6.283 }); g.rams.push(u); g.ev.push({ e: 'scramble', x: u.x, y: u.y, z: u.z, t }); } continue; }
    if (t.k === 'forge') { sendRock(g, t, s); continue; }
    if (t.k === 'layer') { const m = mineRoom(g, t) > 0 ? layMine(g, t, s) : null; t.cd = m ? 1 / s.rate : .3; if (m) { t.kick = 1; point3(t, m.to); g.ev.push({ e: 'lay', t }); } continue; }
    if (t.k === 'pulse') { if (g.foes.some(f => f.hp > 0 && f.d > .8 && dist(f, t) < s.range * .85 && clear(g, t, f))) { t.cd = 1 / s.rate; t.kick = 1; g.pulses.push({ t, s, x: t.x, y: t.y, z: t.z, r: .2, hit: new Set() }); g.ev.push({ e: 'pulse', x: t.x, y: t.y, z: t.z, r: s.range }); } continue; }
    const f = choose(g, t, s);
    if (s.squad) {                       // drone bay: keeps a squad in the air while enemies are near
      if (f && g.units.filter(u => u.home === t).length < s.squad) { t.cd = 1.2; t.kick = 1; g.units.push({ home: t, x: t.x, y: t.y, z: t.z, ax: 1, ay: 0, az: 0, fuel: 14, cd: .3, w: Math.random() * 6, tgt: null }); g.ev.push({ e: 'fire', k: 'bay', t }); }
      continue;
    }
    if (!f) continue;
    if (t.k === 'sling') { throwRock(g, t, f, s); continue; }
    t.cd = 1 / s.rate; t.kick = 1; point3(t, f); g.ev.push({ e: 'fire', k: t.k, t });
    const v = TOWERS[t.k].fly, m = t.k === 'missile';
    g.shots.push({ k: t.k, x: t.x + t.ax * .4, y: t.y + t.ay * .4, z: t.z + t.az * .4, vx: t.ax * v * (m ? .5 : 1), vy: t.ay * v * (m ? .5 : 1) + (m ? 3.2 : 0), vz: t.az * v * (m ? .5 : 1), v, f, to: f, s, dmg: s.dmg, t: 0 });
  }
  for (const u of g.units) {             // friendly drones: chase, shoot, and fly home when it is quiet or fuel is low
    const t = u.home, s = live(g, t); u.cd -= dt; u.fuel -= dt;
    if (!u.tgt || u.tgt.hp <= 0 || u.tgt.ours || u.tgt.d >= g.len - .35 || dist(u.tgt, t) > s.range + .6) u.tgt = u.fuel > 0 ? choose(g, t, s) : null;
    if (u.fuel <= 0) u.tgt = null;
    if (u.tgt) {                         // attack runs: line up, fire on the way in, break off past the target and come around again
      const f = u.tgt, turn3 = u.leg === 1, to = turn3 ? u.out : { x: f.x + (f.dx || 0) * .15, y: f.y, z: f.z + (f.dz || 0) * .15 }, l = steer(g, u, to, 3.7, turn3 ? 4 : 5, dt); u.legT = (u.legT || 0) - dt;
      if (turn3 ? l < .45 || u.legT <= 0 : l < .42 + FOES[f.k].r * .5) { u.leg = turn3 ? 0 : 1; u.legT = .85 + Math.random() * .5; if (!turn3) u.out = beyond(u, f, 1.3 + Math.random() * .5); }
      const r = dist(f, u) || 1, face3 = ((f.x - u.x) * u.ax + (f.y - u.y) * u.ay + (f.z - u.z) * u.az) / r;
      if (u.cd <= 0 && r < 2.5 && face3 > .72) { u.cd = .36 / s.rate; g.shots.push({ k: 'blaster', ours: true, x: u.x, y: u.y, z: u.z, vx: u.ax * 14, vy: u.ay * 14, vz: u.az * 14, v: 14, f, to: f, s, dmg: s.dmg, t: 0 }); g.ev.push({ e: 'fire', k: 'unit', t: u }); }
    } else { const r = dist(t, u); u.leg = 0; steer(g, u, { x: t.x, y: t.y + .3, z: t.z }, Math.min(3.6, .5 + r * 2.2), 5 + 6 / (r + .3), dt); if (r < .6) u.done = true; }
  }
  g.units = g.units.filter(u => !u.done && g.towers.includes(u.home));
  g.fixers = g.fixers.filter(u => g.towers.includes(u.home));
  for (const u of g.fixers) {            // repair drones: frozen towers first, then the station's core, then home
    if (u.job && !(u.job.frozen > 0 && g.towers.includes(u.job))) u.job = null;
    if (!u.job) for (const t of g.towers) if (t.frozen > .3 && !g.fixers.some(o => o.job === t) && (!u.job || dist(t, u) < dist(u.job, u))) u.job = t;
    const p = g.rt.pts.at(-1), a = u.w + g.t * 1.1, hurt3 = g.lives < 20 && g.foes.length > 0, to = u.job || (hurt3 ? { x: p[0], y: p[1], z: p[2] } : u.home), off = u.job ? .55 : hurt3 ? 1.15 : .75;
    const q = { x: to.x + Math.cos(a) * off, y: to.y + .25 + Math.sin(a * 1.7) * .15, z: to.z + Math.sin(a) * off }, r = dist(q, u), go = Math.min(r, (u.job ? 8 : 3) * dt), near = r < .5;
    if (r > .001) { u.x += (q.x - u.x) / r * go; u.y += (q.y - u.y) / r * go; u.z += (q.z - u.z) / r * go; }
    const f = near ? to : q, l = dist(f, u) || 1, k = Math.min(1, dt * 7); u.ax += ((f.x - u.x) / l - u.ax) * k; u.ay += ((f.y - u.y) / l - u.ay) * k; u.az += ((f.z - u.z) / l - u.az) * k; u.on = null;
    if (near && u.job) { u.job.frozen -= dt * 7; u.on = u.job; if (u.job.frozen <= 0) g.ev.push({ e: 'thaw', x: to.x, y: to.y, z: to.z }); }
    else if (near && hurt3) { u.on = to; g.mend += dt / TOWERS.repair.mend * (u.home.sp & 2 ? 2 : 1); if (g.mend >= 1) { g.mend = 0; g.lives++; g.ev.push({ e: 'mend', x: to.x, y: to.y, z: to.z }); } }
  }
  if (g.rockets.length) flyRockets(g, dt);
  for (const u of g.rams) {              // interceptors fly the path backwards, line up with the next enemy and ram it
    let f = null; for (const o of g.foes) if (o.hp > 0 && !o.ours && !o.raid && o.d < u.d + .2 && (!f || o.d > f.d)) f = o;
    ride(g, u, f, dt);
    if (f && dist(f, u) < FOES[f.k].r + .22) {
      const n = Math.min(u.hp, f.hp); u.hp -= n; hurt(g, f, n, true); g.ev.push({ e: 'ram', x: (f.x + u.x) / 2, y: (f.y + u.y) / 2, z: (f.z + u.z) / 2 });
      if (u.hp <= 0) { g.ev.push({ e: 'splat', k: 'ram', x: u.x, y: u.y, z: u.z, r: u.s.boom || .5 }); if (u.s.boom) for (const o of g.foes) if (o.hp > 0 && dist(o, u) <= u.s.boom + FOES[o.k].r * .5) hurt(g, o, u.s.dmg * .6); }
    }
  }
  g.rams = g.rams.filter(u => u.hp > 0 && u.d > .8);
  g.mines = g.mines.filter(m => g.towers.includes(m.home));
  const force = new Map(), of = t => force.get(t) || (force.set(t, live(g, t)), force.get(t));      // there can be hundreds of mines, so each layer's numbers are worked out once
  for (const m of g.mines) {             // a mine flies out to its spot, then waits for an enemy to come close
    if (m.t < 1) { m.t = Math.min(1, m.t + dt * 1.3); const k = m.t * m.t * (3 - 2 * m.t); m.x = m.from.x + (m.to.x - m.from.x) * k; m.y = m.from.y + (m.to.y - m.from.y) * k + Math.sin(k * Math.PI) * .5; m.z = m.from.z + (m.to.z - m.from.z) * k; continue; }
    let f = null, s = 9; for (const o of g.foes) if (o.hp > 0) { const r = dist(o, m) - FOES[o.k].r * .6; if (r < s) { s = r; f = o; } }
    if (!f) continue; const q = of(m.home);
    if (s < (q.pull || .85)) { const r = dist(f, m) || 1, go = Math.min(r, (q.pull ? 2.6 : 1.7) * dt);   // the jetpack fires toward whoever flies by
      m.x += (f.x - m.x) / r * go; m.y += (f.y - m.y) / r * go; m.z += (f.z - m.z) / r * go; }
    if (s > .4) continue;
    m.done = true; g.ev.push({ e: 'splat', k: 'layer', cold: q.slow > 0, x: m.x, y: m.y, z: m.z, r: q.splash });
    for (const o of g.foes) if (o.hp > 0 && dist(o, m) <= q.splash + FOES[o.k].r * .5) { if (q.slow && !FOES[o.k].icy) { o.slow = o.slowT > 0 ? Math.max(o.slow, q.slow) : q.slow; o.slowT = 2; } hurt(g, o, q.dmg); }
  }
  g.mines = g.mines.filter(m => !m.done);
  for (const w of g.pulses) {            // a shock wave reaches the near ones first, and each enemy only once
    w.r = Math.min(w.s.range, w.r + dt * PULSE);
    for (const f of g.foes) {
      if (f.hp <= 0 || w.hit.has(f) || dist(f, w) > w.r + FOES[f.k].r * .5) continue; w.hit.add(f); if (!clear(g, w, f)) continue;
      if (f.k !== 'boss' && !f.raid && !(f.braced > g.t)) { f.braced = g.t + 1.8; f.d = Math.max(Math.min(f.d, .8), f.d - w.s.push * (FOES[f.k].r > .4 ? .4 : 1)); }      // big ones hardly move, and nobody can be held in place
      hurt(g, f, w.s.dmg, w.s.pierce);
    }
  }
  for (const b of g.slings) {            // thrown rocks fly free and lose nothing but their way
    const a = pull(g, b); b.vx += a.x * dt; b.vy += a.y * dt; b.vz += a.z * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.t += dt;
    if (b.t > b.s.range * 1.7 / TOWERS.sling.fly) b.done = true;
    if (g.bodies.some(o => dist(o, b) < o.r)) { b.done = true; g.ev.push({ e: 'crack', x: b.x, y: b.y, z: b.z, last: true }); continue; }
    for (const f of g.foes) {
      if (b.done || f.hp <= 0 || b.hit.has(f) || dist(f, b) > FOES[f.k].r + .24) continue; b.hit.add(f);
      if (b.s.slow && !FOES[f.k].icy) { f.slow = f.slowT > 0 ? Math.max(f.slow, b.s.slow) : b.s.slow; f.slowT = 1.8; }
      hurt(g, f, b.s.dmg, b.s.pierce); b.done = b.hit.size >= b.s.thru; g.ev.push({ e: 'crack', x: b.x, y: b.y, z: b.z, last: b.done });
    }
  }
  g.slings = g.slings.filter(b => !b.done);
  g.pulses = g.pulses.filter(w => w.r < w.s.range);
  for (const b of g.shots) {             // every shot steers to its target, or to where the target died
    b.t += dt;
    if (b.f && (b.f.hp <= 0 || b.f.ours)) { b.to = { x: b.f.x, y: b.f.y, z: b.f.z }; b.f = null; if (b.k === 'blaster') { b.done = true; continue; } }
    const r = dist(b.to, b), k = b.k === 'missile' ? Math.min(1, dt * (3 + b.t * 9)) : 1, v = b.k === 'missile' ? b.v * Math.min(1.5, .6 + b.t) : b.v;
    if (b.k === 'missile') { const a = pull(g, b); b.vx += a.x * dt * 1.6; b.vy += a.y * dt * 1.6; b.vz += a.z * dt * 1.6; }
    b.vx += ((b.to.x - b.x) / (r || 1) * v - b.vx) * k; b.vy += ((b.to.y - b.y) / (r || 1) * v - b.vy) * k; b.vz += ((b.to.z - b.z) / (r || 1) * v - b.vz) * k;
    if (r > Math.max(.12, v * dt * 1.1) && b.t < 4) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; continue; }
    b.done = true;
    if (b.k === 'blaster') { if (b.f) { hurt(g, b.f, b.dmg, b.s.pierce); g.ev.push({ e: 'spark', x: b.x, y: b.y, z: b.z, ours: b.ours }); } continue; }
    g.ev.push({ e: 'splat', k: b.k, x: b.x, y: b.y, z: b.z, r: b.s.splash });
    for (const f of g.foes) {
      if (f.hp <= 0 || (b.k === 'missile' && FOES[f.k].quick && !b.s.seek) || dist(f, b) > b.s.splash + FOES[f.k].r * .5) continue;
      if (b.s.slow && (!FOES[f.k].icy || b.s.deep)) { f.slow = f.slowT > 0 ? Math.max(f.slow, b.s.slow) : b.s.slow; f.slowT = b.s.hold || 1.8; }
      hurt(g, f, b.dmg);
    }
  }
  if (g.sent.length) rollOn(g, dt);
  if (g.turned.length) obey(g, dt);
  g.shots = g.shots.filter(b => !b.done);
  g.foes = g.foes.filter(f => f.hp > 0 && !f.ours);
  if (g.born.length) { g.foes.push(...g.born); g.born = []; }
  if (g.guest) listen(g, dt);
  if (g.remote) return;
  if (g.lives <= 0) { g.over = true; g.ev.push({ e: 'lose' }); return; }
  if (!busy(g) && g.rockets.length) { g.rockets.forEach(u => comeHome(g, u)); g.rockets = []; }      // before the wave is counted, so the stars, the end text and the saved game have the cells of rockets that found nobody
  if (!busy(g) && g.owed) { g.coins += g.owed; g.cleared = [g.wave, g.owed]; g.ev.push({ e: 'clear', pay: g.owed }); g.owed = 0; if (g.wave >= g.total && !g.won) { g.won = true; g.ev.push({ e: 'win' }); } }
}
function reach(g, k, i) {                // how much of the path a tower on asteroid i can hit
  const t = seat(g.rt.rocks[i]); let n = 0;
  for (let d = 1; d < g.len; d += .25) { const p = at(g, d); if (dist(p, t) <= TOWERS[k].range && clear(g, t, p)) n++; }
  return n;
}
