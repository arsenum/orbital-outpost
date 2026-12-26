// Story mode: scenes, radio calls and requests from the crew. The stories themselves are packs (packs.js).
const THANKS = {                         // said when it is built on the marked spot, somewhere else, or upgraded
  marsh: ['Right where I wanted it. Thank you, Captain.', 'Good. That spot works too.', 'Much better. Thank you, Captain.'],
  tam:   ['Perfect spot. Nice work!', 'Not where I would have put it, but I like it.', 'Now that is an upgrade.'],
  pip:   ['Exactly there! Pip is so happy.', 'Pip likes it there too!', 'Shiny! Pip approves.'],
  claudia: ['Exactly on the mark. I would smile, but I am still practicing.', 'Not the spot I marked. I ran the numbers again. It works.', 'Stronger. I approve. This is my excited voice.'],
};
const ORDER_PAY = 20;
const starsFor = lives => lives >= 18 ? 3 : lives >= 10 ? 2 : 1;

// ---------- Scenes: the camera cuts around the real map while someone talks ----------
const tale = { on: false, lines: [], i: 0, t: 0, done: null, was: '', radio: [], said: 0, left: 0 };
function voice(who, text, call, written) {         // every line is spoken by its talking video; a line that has none yet, or whose video cannot play, is written only
  hushVoice(); const id = lineId(who, text), solo = call === talkers.scene, box = $('sbox').classList;
  const plain = () => { tale.heard = tale.video = null; if (solo) box.add('plain'); else { call.note(CAST[who].name, text); tale.left = 3.5 + text.length * .06; } };
  if (!solo && !fitsCall(who, text)) { tale.left = 0; return; }
  if (written || !LINES.has(id)) return plain(); if (solo) { box.remove('plain'); call.focus(who); }
  const mine = tale.video = { id }; tale.heard = id; const v = solo ? { clip: 'line-' + id, who, words: '' } : version('line-' + id, who, text); if (!v) { tale.heard = tale.video = null; tale.left = 0; return; } call.say(v.who, v.clip, { weight: solo ? 9 : 3, ttl: 20, words: v.words, still: solo ? null : () => fitsCall(who, text) }).then(how => { if (tale.video !== mine) return; tale.heard = tale.video = null; if (how === 'played') tale.gap = 1.1; else if (solo || fitsCall(who, text)) plain(); else tale.left = 0; });
}
function hushVoice() { if (tale.video) for (const c of [talkers.scene, talkers.battle]) c.cut(); tale.heard = tale.video = null; talkers.battle.note(); }
async function fetchLines(...lists) { for (const [who, text] of lists.flat()) { const id = lineId(who, text); if (LINES.has(id)) await CrewCall.fetch(clipUrl('line-' + id)); } }   // a mission's videos load ahead, one by one
const secs = () => talkers.scene.length;
function playScene(lines, done, { pick = null, end = '', told = false } = {}) {
  if (!lines?.length) return done();
  action(false); Object.assign(tale, { on: true, lines, i: 0, done, pick, end, told, was: '' }); hush(); g.foes = []; g.shots = [];
  document.body.classList.add('film', 'scene'); film3.on = true; film3.slow = 0; film3.who = null; film3.acts.length = 0; holding = null; cur = -1; unpick(); $('scene').hidden = false; fetchLines(lines); cut(); $('snext').focus({ preventScroll: true });
}
function cut() {                         // one line: who speaks, what they say, and a camera move if the subject changes
  const [who, text, at3, show3, ask] = tale.lines[tale.i], c = CAST[who]; tale.t = 0; tale.gap = 0; voice(who, text, talkers.scene); tale.cps = 0; if (tale.told) tale.gap = 3 + text.length * .03;
  $('scene').style.setProperty('--hue', c.hue); put('sname', c.name); put('srole', c.role); $('stext').textContent = ''; $('sfull').textContent = `${c.name}: ${text}`;
  $('snext').hidden = !!ask; $('sskip').hidden = !!ask; $('sask').hidden = !ask; if (ask) for (let i = 0; i < 3; i++) { $('sa' + (i + 1)).hidden = !ask[i]; if (ask[i]) put('sa' + (i + 1), ask[i][0]); }
  put('snext', tale.i === tale.lines.length - 1 ? (tale.end || (g.won ? 'Finish' : 'Begin')) : 'Next');
  const key = at3 + (show3 || ''); if (key === tale.was) return; tale.was = key;
  g.foes = []; if (show3) for (let i = 0; i < show3[1]; i++) { const f = spawn(g, show3[0], 1, 2.6 - i * (FOES[show3[0]].r * 2 + .35)); f.hp = f.max = 1; g.foes.push(f); }
  const b = g.bodies[0], gate = at(g, 2.2), p = at3 === 'guest' && g.guest ? guest.at() : at3 === 'world' ? b : at3 === 'gate' ? g.foes[0] || gate : at3 === 'tower' && g.towers.length ? g.towers[0] : at3 === 'tower' ? g.rt.rocks[4] : station.position;
  Object.assign(film3, { x: p.x, y: p.y, z: p.z, d: at3 === 'world' ? b.r * 3.4 + 1.6 : at3 === 'gate' ? (show3?.[0] === 'boss' ? 5.2 : 4) : 4.4, held: 0 }); frameScene(at3 === 'world' ? b.r : at3 === 'gate' ? .6 : at3 === 'tower' ? .8 : 1.05, at3 === 'station' ? .62 : .32);
  film3.y -= film3.d * (tall ? .2 : .1); eye.az = film3.az; eye.p = film3.p; eye.d = film3.d * (tall ? 1.35 : 1) * 1.12; eye.look.set(film3.x, film3.y, film3.z);
}
function forward() {                     // first press finishes the sentence, the next one moves on
  if (!tale.on) return; const [, text, , , ask] = tale.lines[tale.i];
  if (tale.n < text.length) { tale.t = 9999; return; }
  if (ask) return; if (++tale.i < tale.lines.length) cut(); else leave();
}
function skip() { const i = tale.lines.findIndex((l, n) => n >= tale.i && l[4]); if (i > tale.i) { tale.i = i; cut(); } else if (i < 0) leave(); }
function choose2(n) { const ask = tale.lines[tale.i][4]; if (!ask?.[n]) return; tale.pick?.(n); if (g.won && g.q === STORY.length - 1) store.set(mine('fate'), Math.min(n, 1));      // only the choice that closes a story is its ending
  const rest = tale.lines.slice(tale.i + 1); tale.lines = [...ask[n][1], ...rest]; tale.i = 0; if (!tale.lines.length) return leave(); tale.was = ''; cut(); $('snext').focus({ preventScroll: true }); }
function leave() { if (!tale.on) return; tale.on = false; closeView(); hushVoice(); g.foes = []; document.body.classList.remove('scene'); $('scene').hidden = true; film3.on = true; action(false); const f = tale.done; tale.done = null; f?.(); }
function sceneTick(dt) {
  tale.t += dt; const text = tale.lines[tale.i][1], rate = secs() ? Math.max(12, text.length / (secs() * .94)) : 46, n = tale.n = calm ? text.length : Math.min(text.length, Math.floor(tale.t * rate)); if ($('stext').textContent.length !== n) $('stext').textContent = text.slice(0, n);
  if (tale.gap > 0 && n === text.length && !tale.lines[tale.i][4] && (tale.gap -= dt) <= 0) { forward(); if (!tale.on) return; }   // with voices on, a scene plays by itself
  for (const f of g.foes) { f.d += FOES[f.k].speed * .16 * dt; put3(g, f); } const a = g.foes[0]; if (a) { const k = 1 - Math.exp(-dt * 2.5); film3.x += (a.x - film3.x) * k; film3.y += (a.y - film3.d * (tall ? .2 : .1) - film3.y) * k; film3.z += (a.z - film3.z) * k; }      // follows softly, so a bend in the flight path is no jerk
}
// ---------- Radio: short lines during a battle, which never stop the game ----------
function radio(line, card) { if (line && fitsCall(line[0], line[1])) { line = [line[0], line[1]]; line.wave = g.wave; line.card = card; tale.radio.push(line); } }      // someone who was dropped from the call stays silent
function hush() { tale.radio.length = 0; tale.left = 0; hushVoice(); }
function radioTick(dt) {
  if (tale.heard && tale.left > 0) tale.left = Math.max(tale.left, .9);   // stays up until the voice is done
  if (tale.left > 0 && (tale.left -= dt) <= 0) talkers.battle.note();
  if (tale.left > 0 || !tale.radio.length) return; const line = tale.radio.shift(), [who, text] = line; if (line.wave !== g.wave) return;      // the moment has passed
  const id = 'line-' + lineId(who, text), again = !MORE[id] && knows(id); if (again && line.card) return;      // a line that this player has heard is written the next time; a request has its card
  voice(who, text, talkers.battle, again); if (tale.video) tale.left = 1;
}

// ---------- Orders: the crew asks for a tower and marks an asteroid for it ----------
const lived = (k, up) => up ? g.towers.reduce((n, t) => n + (t.k === k ? t.l : 0), 0) : g.towers.filter(t => t.k === k).length;
function suggest(o) {                    // the best free asteroid for that tower, or the tower to upgrade
  if (o[4]) { const t = g.towers.filter(t => t.k === o[2] && t.l < TOP).sort((a, b) => b.l - a.l || reach(g, b.k, b.rock) - reach(g, a.k, a.rock))[0]; return t ? t.rock : -1; }
  if (o[2] === 'boost') { let b = -1, s = -1; g.rt.rocks.forEach((r, i) => { if (!free(g, i)) return; const p = seat(r), n = g.towers.filter(t => helps(p, t, t.k)).length + reach(g, 'blaster', i) * .001; if (n > s) { s = n; b = i; } }); return b; }      // beside as many towers as possible
  let b = -1, s = -1e9; const far = TOWERS[o[2]].range > 0; g.rt.rocks.forEach((r, i) => { if (!free(g, i)) return; const n = reach(g, far ? o[2] : 'blaster', i) * (far ? 1 : -1); if (n > s) { s = n; b = i; } }); return b;
}
function orders() {                      // runs every frame of a mission
  if (g.q === undefined || g.over || g.won) { g.order = null; return; }
  if (learn.asks()) return; const list = ORDERS[g.q], o = g.order;
  if (o) {
    if (lived(o.k, o.up) > o.base) { const spot = g.towers.at(-1)?.rock === o.spot; g.coins += ORDER_PAY; bits.push({ k: 'text', x: station.position.x, y: station.position.y + 1, z: station.position.z, s: '+' + ORDER_PAY, life: 1.4, t: 1.4 }); thank(o.who, o.up ? 2 : spot ? 0 : 1); g.order = null; g.oi++; keep(); return; }
    if (g.towers.length + (g.pads || 0) * 100 !== o.seen || o.lv !== lived(o.k, true)) { o.seen = g.towers.length + (g.pads || 0) * 100; o.lv = lived(o.k, true); o.spot = suggest(o.raw); }
  }
  let i = g.oi || 0; while (list[i + 1] && list[i + 1][0] <= g.wave + (busy(g) ? 0 : 1) && list[i][0] < list[i + 1][0]) i++;   // a newer request replaces one that was not met
  if (i !== g.oi) { g.oi = i; g.order = null; }
  const n = list[i]; if (g.order || !n || busy(g) || n[0] > g.wave + 1) return;
  if (learn.skips(n)) { g.oi++; return; }
  if (n[4] && !g.towers.some(t => t.k === n[2] && t.l < TOP)) { g.oi++; return; }
  g.order = { who: n[1], k: n[2], up: !!n[4], raw: n, base: lived(n[2], n[4]), spot: suggest(n) }; radio([n[1], n[3]], true);
}
function orderCard() {                   // the small card that says what is wanted
  const o = g.order, phone = onPhone(), off = !o || tale.on || film3.on || mode !== 'play' || !$('end').hidden || !$('cask').hidden || (phone && !!sel); if ($('order').hidden !== off) $('order').hidden = off; if (off) return;
  const c = CAST[o.who], t = o.up && g.towers.find(t => t.rock === o.spot), cost = o.up ? (t ? upCost(t) : 0) : TOWERS[o.k].cost; $('order').style.setProperty('--hue', c.hue);
  put('oname', o.up ? `Upgrade the ${TOWERS[o.k].name.toLowerCase()}` : `Build: ${TOWERS[o.k].name}`); put('otext', o.note ? o.note : g.coins < cost ? `Needs ${cost - g.coins} more credits` : `${cost} credits, ${ORDER_PAY} back as thanks${g.guest && NOISE[o.k] > g.guest.limit ? '. Loud!' : ''}`);
}
function orderTap() { const o = g.order; if (!o) return; if (o.up) { sel = g.towers.find(t => t.rock === o.spot) || null; holding = null; layStop(); show(); } else take(o.k); }
function orderMark() {                   // a marker over the suggested asteroid
  const o = g.order; if (!o || !(o.spot >= 0) || film3.on || mode !== 'play') return; const r = g.rt.rocks[o.spot], [x, y0, ok] = tag(r.x, perch(r) + (o.up ? 1.5 : .35), r.z); if (!ok) return;
  const hue = CAST[o.who].hue, y = y0 - (o.up ? 16 : 0) - (calm ? 0 : Math.abs(Math.sin(clock * 3)) * 7), s = o.up ? 'Upgrade this' : TOWERS[o.k].name + ' here'; tx.font = '600 14px "Barlow Semi Condensed",sans-serif'; tx.textAlign = 'center'; const w = tx.measureText(s).width + 16;
  const card = $('order').hidden ? null : $('order').getBoundingClientRect(), row3 = $('cast').hidden ? null : $('ccall').getBoundingClientRect(), under = q => q && q.width && x + w / 2 > q.left && x - w / 2 < q.right && y - 33 < q.bottom && y > q.top - 8;
  if (under(row3) || under(card)) {       // the crew or the card would cover it: then it points up from below
    const v = Math.max(y0 + 30, under(row3) ? row3.bottom + 14 : 0, card && x - w / 2 < card.right ? card.bottom + 14 : 0) + (y0 - y); tx.fillStyle = hue; tx.beginPath(); tx.moveTo(x, v - 11); tx.lineTo(x - 8, v); tx.lineTo(x + 8, v); tx.fill(); tx.beginPath(); tx.roundRect(x - w / 2, v, w, 23, 4); tx.fill(); tx.fillStyle = '#120d06'; tx.fillText(s, x, v + 16.5);
  } else { tx.fillStyle = hue; tx.beginPath(); tx.moveTo(x, y); tx.lineTo(x - 8, y - 11); tx.lineTo(x + 8, y - 11); tx.fill(); tx.beginPath(); tx.roundRect(x - w / 2, y - 33, w, 23, 4); tx.fill(); tx.fillStyle = '#120d06'; tx.fillText(s, x, y - 16.5); }
  const [cx, cy] = tag(r.x, perch(r) + .02, r.z), k = calm ? .5 : clock * .8 % 1, px = innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360)) / Math.max(1, cam.position.distanceTo(probe.set(r.x, r.y, r.z))); tx.strokeStyle = hue; tx.lineWidth = 2.5; tx.globalAlpha = 1 - k; tx.beginPath(); tx.ellipse(cx, cy, px * (.35 + k * .4), px * (.35 + k * .4) * .55, 0, 0, TAU); tx.stroke(); tx.globalAlpha = 1;
}
