// Talking video clips that comment on the battle and say what is needed. One face and one voice per character.
// id: [who, words, seconds before it may come again, weight, tower it asks for]. Nobody talks over anybody: a heavier clip goes next, and lines that are out of date are dropped.
const CLIPS = {
  wave: ['marsh', 'Here they come, Captain. All towers, weapons free!', 75, 2], lastwave: ['marsh', 'This is the last wave, Captain. Hold the line, whatever it takes.', 200, 4],
  clear: ['marsh', 'Sector clear. Good shooting, Captain. Use the quiet to build.', 70, 2], praise: ['marsh', "Beautiful shot! Keep that up and they'll never reach us.", 60, 1], firstbuild: ['marsh', 'Good position, Captain. That tower covers the whole approach.', 1e4, 2],
  corehit: ['marsh', 'They hit our core! Captain, we need more towers on that path!', 26, 5], corelow: ['marsh', 'Our core is almost gone! One more hit and we lose everyone!', 40, 6], leak: ['marsh', "They're slipping past the front line! Cover the station, now!", 38, 4],
  comet: ['marsh', "Comet inbound, and it's fast! Lasers, burn it down now!", 40, 3], 'tam-comet': ['tam', 'Comet coming in fast! Hit it before it gets past us!', 40, 3], ice: ['marsh', "Ice asteroids on approach. They'll freeze our towers, so melt them early.", 80, 3], rocks: ['marsh', 'Big rocks coming in. Break them up, and watch the pieces.', 70, 2], carrier: ['marsh', "Enemy carrier! It's launching drones at us, take it out first!", 60, 4],
  frozen: ['marsh', 'One of our towers is frozen solid! We need a repair bay out here!', 60, 3, 'repair'], 'pip-frozen': ['pip', "Oh no, oh no! Pip's tower is frozen solid!", 45, 3],
  boss: ['marsh', "That's a mothership. Everything we have, Captain, hit it now!", 60, 5], 'keeper-boss': ['keeper', 'My mothership has found you. Give me your core.', 100, 5], bossdown: ['marsh', "Mothership destroyed! I don't believe it. You actually did it, Captain!", 30, 5],
  needtowers: ['marsh', "We're too thin out here. Put more towers along that path.", 60, 1], needupgrade: ['marsh', 'We have credits to spare, Captain. Upgrade those towers while you can.', 60, 1], needmissile: ['marsh', "They're coming in tight groups. Get me a missile battery up there.", 80, 1, 'missile'], needcryo: ['marsh', "They're moving too fast for us. A cryo tower would slow them down.", 80, 1, 'cryo'],
  needlaser: ['marsh', 'That armor is shrugging off our blasters. We need a laser.', 80, 1, 'laser'], needmine: ['marsh', "We're running low on credits. A mining rig would pay for itself.", 90, 1, 'mine'], needlayer: ['marsh', 'Nothing is guarding the far end. Drop a mine layer on that path.', 90, 1, 'layer'],
  win: ['marsh', "It's over. The station held. I've never been prouder of a crew.", 5, 7], lose: ['marsh', "We've lost the core. All hands, abandon station. Go, go!", 5, 8],
};
let CLIP_EXT = 'mp4';
const READY = new Set(['clear', 'firstbuild', 'ice', 'keeper-boss', 'lastwave', 'leak', 'needlayer', 'needmine', 'needmissile', 'needupgrade', 'pip-frozen', 'tam-comet', 'win']);   // clips that exist and say the right words
const crew = { v: document.getElementById('cvid'), id: null, next: null, wait: 0, last: {}, quiet: 3, look: 0, seen: new Set(), t: 0 };
const cooled = id => crew.t - (crew.last[id] ?? -1e9) > CLIPS[id][2];
function cue(...ids) {                                   // ask for a clip; the one played longest ago wins
  if (mode !== 'play' || tale.on) return; const id = ids.filter(i => READY.has(i) && cooled(i)).sort((a, b) => (crew.last[a] ?? -1e9) - (crew.last[b] ?? -1e9))[0]; if (!id) return;
  const w = CLIPS[id][3]; if (crew.next && CLIPS[crew.next][3] >= w) return; crew.next = id; crew.wait = w > 3 ? 9 : 4;
}
function showClip(id) {
  const [who, words, , w, k] = CLIPS[id], c = CAST[who]; crew.id = id; crew.last[id] = crew.t; window.clipOn = true;
  crew.v.src = `clip-${id}.${CLIP_EXT}`; crew.v.poster = face(who); crew.v.muted = mute; crew.v.volume = 1; const b = $('cast'); b.style.setProperty('--hue', c.hue); put('cname', c.name); put('cwords', words); $('cask').hidden = !k; if (k) put('cask', `Build: ${TOWERS[k].name}, ${TOWERS[k].cost}`);
  b.classList.toggle('alarm', w > 3); b.hidden = false; b.style.animation = 'none'; b.offsetWidth; b.style.animation = ''; crew.left = 9; crew.v.play().catch(() => { crew.left = Math.min(crew.left, 4); });
}
function endClip() { crew.id = null; window.clipOn = false; crew.v.pause(); $('cast').hidden = true; crew.quiet = speed > 1 ? 2.5 : 4; }
crew.v.onended = () => { crew.left = .5; }; crew.v.onerror = () => { if (crew.id) crew.left = Math.min(crew.left, 3.5); };
document.getElementById('cast').onclick = () => { const k = CLIPS[crew.id]?.[4]; if (k && !holding) take(k); endClip(); };
const radioWaits = () => !!crew.id || (!!crew.next && CLIPS[crew.next][3] > 3 && tale.left <= 0);   // the radio holds its next line meanwhile
function clipTick(dt) {
  if (mode !== 'play' || tale.on) { if (crew.id) endClip(); crew.next = null; return; }
  if (paused) { if (crew.id && !crew.v.paused) crew.v.pause(); return; } if (crew.id && crew.v.paused && !crew.v.ended && crew.left > 4) crew.v.play().catch(() => {});
  crew.t += dt; if (crew.id) { crew.v.muted = mute; if ((crew.left -= dt) <= 0) endClip(); }
  if (crew.next) { const w = CLIPS[crew.next][3], turn = !crew.id && tale.left <= 0 && (w > 3 || (crew.quiet <= 0 && !tale.radio.length)); if (turn) { const n = crew.next; crew.next = null; showClip(n); } else if ((crew.wait -= dt) <= 0) crew.next = null; }
  crew.quiet -= dt; if ((crew.look -= dt) > 0 || g.over) return; crew.look = .7; watch();
}
function watch() {                                       // looks at the battle, then at what is missing
  const F = g.foes, has = k => g.towers.some(t => t.k === k), can = k => allowed(k) && !has(k), pay = k => g.coins >= TOWERS[k].cost, fresh = f => !crew.seen.has(f) && crew.seen.add(f);
  if (crew.game !== g) { crew.game = g; crew.seen = new Set(); crew.last = {}; crew.next = null; }
  for (const f of F) if (fresh(f)) { if (f.k === 'boss') cue('boss', 'keeper-boss'); else if (f.k === 'carrier') cue('carrier'); else if (f.k === 'comet') cue('comet', 'tam-comet'); else if (f.k === 'ice') cue('ice'); else if (f.k === 'rock') cue('rocks'); }
  if (F.some(f => f.d > g.len * .8 && f.k !== 'shard' && f.k !== 'chunk')) cue('leak');
  if (crew.id || crew.next || crew.quiet > 0 || tale.left > 0 || !g.wave) return;
  if (F.some(f => FOES[f.k].armor > 2) && can('laser') && pay('laser')) cue('needlaser'); else if (F.length > 9 && can('missile') && pay('missile')) cue('needmissile'); else if (F.some(f => FOES[f.k].speed > 1.3) && can('cryo') && pay('cryo')) cue('needcryo');
  else if (g.wave > 1 && g.towers.length < 2 + g.wave * .6 && g.coins >= 60) cue('needtowers'); else if (g.wave > 3 && can('layer') && pay('layer')) cue('needlayer'); else if (g.wave > 1 && g.coins < 90 && can('mine')) cue('needmine'); else if (g.towers.some(t => upCost(t) && g.coins > upCost(t) * 1.25)) cue('needupgrade');
}
