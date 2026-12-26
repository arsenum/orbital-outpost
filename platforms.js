// Platforms: an asteroid without a tower can be sold for credits, and an artificial platform can be bought and put almost anywhere along the flight path.
// The rules (prices, where one fits) are in sim.js: PAD, padSale, sellPad, padSpot, padWhy, layPad.
let laying = null, site = -1;                            // the artificial platform being placed: { p: where, why: what is wrong there }; and the platform the next tower is for
const isPad = o => o?.pad !== undefined, padOf = i => { const r = g.rt.rocks[i]; return { pad: i, x: r.x, y: r.y + r.r, z: r.z }; };
const padAt = p => { const n = g.rt.pts.reduce((n, _, i) => { if (i % 5) return n; const q = at(g, i * g.rt.step), s = seat(p); return n + (dist(q, s) <= TOWERS.blaster.range && clear(g, s, q) ? 1 : 0); }, 0); return Math.round(n * 500 / g.rt.pts.length); };      // percent of the path a blaster would cover from here
const DECK = [cyl('#5b6472', 0, .7, 0, 1, .9, .18, undefined, 6), cyl('#8b93a0', 0, .77, 0, .84, .88, .06, undefined, 6), cyl('#3a4250', 0, .42, 0, .5, .3, .4, undefined, 6), cyl('#aab1bc', 0, .12, 0, .16, .26, .3), cyl('#ff8a3c', 0, -.05, 0, .1, .15, .05),
  ...[0, 1, 2, 3, 4, 5].flatMap(i => { const a = i * TAU / 6, x = Math.sin(a), z = Math.cos(a); return [stick('#aab1bc', [x * .86, .62, z * .86], [x * .24, .1, z * .24], .035), ball('#9fe0ff', x * .92, .8, z * .92, .05)]; }),
  ...[0, 1, 2].flatMap(i => { const a = i * TAU / 3 + TAU / 12, x = Math.sin(a), z = Math.cos(a); return [stick('#8b93a0', [x * .8, .66, z * .8], [x * 1.12, .5, z * 1.12], .05), cyl('#5b6472', x * 1.14, .44, z * 1.14, .1, .13, .26), cyl('#ff8a3c', x * 1.14, .29, z * 1.14, .09, .06, .05)]; })];

function layStart() {
  if (mode !== 'play' || g.over) return false; if (laying) { layStop(); return false; }
  if (padsMade(g) >= PAD.most) { say(`${PAD.most} artificial platforms are the most a system can hold. Sell one first.`); return false; }
  const need = PAD.cost - g.coins; if (need > 0) { say(`An artificial platform needs ${need} more credits.`); return false; }
  action(false); drop(); sel = null; following = false; site = -1; laying = { p: null, why: '' }; show(); say('Artificial platform: pick a place near the flight path, then build a tower on it.'); hintT = 9; return true;
}
function layStop() { laying = null; }
const eyeRay = new T.Vector3(), layPoint = new T.Vector3();
function layAt(x, y) {                                   // the place in space meant by a point on the screen: beside the part of the path that is nearest to it
  let P = null, s = 280; for (let i = 8; i < g.rt.pts.length - 8; i += 3) { const p = g.rt.pts[i], [a, b, ok] = tag(p[0], p[1], p[2]), q = Math.hypot(a - x, b - y) + cam.position.distanceTo(probe.set(p[0], p[1], p[2])) * .6; if (ok && q < s) { s = q; P = p; } }
  if (!P) return null; eyeRay.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, .5).unproject(cam).sub(cam.position).normalize();
  const flat = Math.abs(eyeRay.y) > .25, n = flat ? up3 : cam.getWorldDirection(probe), py = P[1] - .35, t = ((P[0] - cam.position.x) * n.x + (py - cam.position.y) * n.y + (P[2] - cam.position.z) * n.z) / eyeRay.dot(n);
  layPoint.copy(cam.position).addScaledVector(eyeRay, t); const dx = layPoint.x - P[0], dy = layPoint.y - py, dz = layPoint.z - P[2], l = Math.hypot(dx, dy, dz), k = Math.min(1, PAD.far * .95 / (l || 1));
  return padSpot(g, { x: P[0] + dx * k, y: py + dy * k, z: P[2] + dz * k });
}
function layMove(x, y) { if (!laying) return; laying.p = layAt(x, y); laying.why = laying.p ? padWhy(g, laying.p) : 'Closer to the flight path, please.'; }
function layNudge(dx, dy) {                              // arrow keys
  const e = cam.matrixWorld.elements, p = laying.p || { ...g.rt.rocks[0] }, f = Math.hypot(e[8], e[10]) || 1; laying.p = padSpot(g, { x: p.x + e[0] * dx * .4 + e[8] / f * dy * .4, y: p.y, z: p.z + e[2] * dx * .4 + e[10] / f * dy * .4 }); laying.why = padWhy(g, laying.p);
}
function layBuild() {
  if (!laying?.p || laying.why) { say(laying?.why || 'Pick a place near the flight path.'); return; }
  const i = layPad(g, laying.p); if (i < 0) return; const r = g.rt.rocks[i]; layStop(); setRocks(); fx('place', r); burst(r, 40, 2, rgb.blue, .7, .08); ring3(r, 1.4, .5); keep(); say('The platform is in place. Pick a tower, then tap the platform.');
}
function layTap(x, y, touch) {                           // a mouse shows the platform before the click; a finger places it first, and a second tap there builds it
  const was = laying.p && tag(laying.p.x, laying.p.y + .4, laying.p.z); if (touch && was && Math.hypot(was[0] - x, was[1] - y) < 48) return layBuild();
  layMove(x, y); if (!touch) return layBuild(); say(laying.why || 'Tap it again to build it here, or tap somewhere else.'); hintT = 9;
}
function padSell(i) {
  const r = g.rt.rocks[i], pay = sellPad(g, i); if (!pay) return; unpick(); setRocks(); fx('boomS', r, .6); burst(r, 50, 1.6, r.made ? rgb.blue : rgb.ember, .9, .09); bits.push({ k: 'text', x: r.x, y: r.y + .6, z: r.z, s: '+' + pay, life: 1.4, t: 1.4 }); keep(); say(`Sold for ${pay} credits.`);
}
const padRows = i => { const r = g.rt.rocks[i]; return [['Blaster covers', padAt(r) + '% of the path'], ['Sells for', padSale(g, i) + ' credits']]; };
let layGhost = null;
function drawPads() {                                    // every frame: the platform being placed
  if (layGhost) layGhost.visible = false; if (!laying?.p || mode !== 'play' || film3.on || tale.on) return; const { p, why } = laying;
  if (!layGhost) { layGhost = new T.Mesh(bake(DECK), new T.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false })); scene.add(layGhost); }
  layGhost.visible = true; layGhost.material.color.set(why ? '#ff4030' : '#6fc0ff'); layGhost.position.set(p.x, p.y, p.z); layGhost.scale.setScalar(PAD.r); range3(seat({ ...p, r: PAD.r }), TOWERS.blaster.range, !why);
  const [x, up] = tag(p.x, p.y + 1.3, p.z), y = up < (onPhone() ? 130 : 210) ? tag(p.x, p.y - .9, p.z)[1] + 16 : up, s = why || `${PAD.cost} credits. A blaster here covers ${padAt({ ...p, r: PAD.r })}% of the path`; tx.font = '600 14px "Barlow Semi Condensed",sans-serif'; tx.textAlign = 'center'; const w = tx.measureText(s).width + 16, X = Math.max(w / 2 + 6, Math.min(innerWidth - w / 2 - 6, x)); tx.fillStyle = 'rgba(12,16,22,.85)'; tx.fillRect(X - w / 2, y - 16, w, 22); tx.fillStyle = why ? '#ffb3a8' : '#dcebff'; tx.fillText(s, X, y);
}
