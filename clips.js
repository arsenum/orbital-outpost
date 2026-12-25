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
const LINES = new Set('wrpar5 qzhvjf 1yo91zl wzxo41 2zjqxz hziou8 135ccu7 191zrx5 rfb09a pcczn1 15n0c67 1tvkmvu 1nmtupb rkbl7m 1g9xeiw 14wnqum 1uohw24 1bs9hmp 3aro7c 1wpgd3i rcy2ir kk6cmp 16riz9x 1sm20vo 1i1ku4v 1ss8kwy 2qxfi9 8m04fe vtvfwh izykfx 1rsojpg wmz2lq 16mv8zr azh95d 1pueszx 7txms8 1lw3e0n j9s0v5 wv3ptu 1cursie tpr5yz 8ixc9c vq3cje dzuti5 nzjz2x too40j bgjquc mlubft 8yxgyh 12ilbw6 1h00m4c 1yl8xix clf7mg 1hc1x85 106k1ba zscznz w8lth8 1q2hd8f 6mfo9w bwq8ez fhwbel 17l1jph 1qp7hwg jypkpz 1e7ad1u 1nv3by0 1hgiygk rdnxnj zk3qoc 1tbx77e 178kthh s2u33m 1v1o4ah my31q3 wqfo7b 4n8t39 ijzaib 1tt3r9c 10i50gl 1d4s5a 1kkyhtf 13v1lnz a8ssty xfcn80 1mzgmqc 1crjkrc 8pnk3l 1bt1ekx g7vzi3 f6uxxs cr2sor 9nm680 1rj802h 1gjfctm 10bfkxo n2ix7z 14ochvk 5x2ix8 1kp7c0f 2m3gpo ry8a2y cz33t5 ex1g3o 12sp0ak 1szxks0 tqewt8 pgh3i6 1okwb5y 1fat1c9 1vonwnm 17iwpfs h9wl2b 1v3kodw 1402wzk wsbhz3 n8996x 8puo0w 7ktphk 19e7oii o5mpsw 1yu0ikx 1g16jlq go2ryx 1qf0u0b osalde ubca5y 7edw74 1ah4vmg 1wmaxyd ffcoic 16pdglz 1lw2nqx 1s4f8a4 g07y9m 1w6l9t9 1t0iuif 1k45pti 9jk6ne rzvjj5'.split(' '));                               // story and radio lines that have their own talking video, by lineId
const crew = { next: null, wait: 0, last: {}, quiet: 3, look: 0, seen: new Set(), t: 0, on: false };
const callCast = Object.fromEntries(Object.entries(CAST).map(([k, c]) => [k, { name: c.name, hue: c.hue  }]));
const IDLES = { marsh: ['idle2-marsh'], tam: ['idle2-tam', 'idle-tam-2'], pip: ['idle-pip'], keeper: ['idle-keeper'] };   // listening loops; with several, a random one follows each time
const MORE = {
  wave: [{ clip: "wave", who: "marsh", words: "Here they come, Captain. All towers, weapons free!" }, { clip: "wave-2", who: "marsh", words: "Contacts on the scope. Light them up, Captain!" }, { clip: "wave-3", who: "tam", words: "Here comes the next bunch. Towers are hot and ready!" }, { clip: "wave-4", who: "marsh", words: "Another wave, right on schedule. Stay sharp, everyone." }, { clip: "wave-5", who: "pip", words: "Visitors! Lots of visitors! Pip does not think they are friendly!" }],
  clear: [{ clip: "clear", who: "marsh", words: "Sector clear. Good shooting, Captain. Use the quiet to build." }, { clip: "clear-2", who: "marsh", words: "That's the last of them. Breathe, Captain, then build." }, { clip: "clear-3", who: "tam", words: "Scope's clean. Good time to patch things up and add a tower." }, { clip: "clear-5", who: "marsh", words: "Nothing left out there but scrap. Nicely done." }],
  corehit: [{ clip: "corehit", who: "marsh", words: "They hit our core! Captain, we need more towers on that path!" }, { clip: "corehit-2", who: "tam", words: "Core's been hit! I can hold it together, but not forever!" }, { clip: "corehit-4", who: "pip", words: "Ow! They touched the core! Pip felt that one!" }, { clip: "corehit-5", who: "marsh", words: "Hull breach at the core! Get more guns on the approach!" }],
  praise: [{ clip: "praise", who: "marsh", words: "Beautiful shot! Keep that up and they'll never reach us." }, { clip: "praise-2", who: "tam", words: "Ha! Did you see that one go? Keep it coming!" }, { clip: "praise-3", who: "marsh", words: "Textbook shooting, Captain. They have no answer for that." }, { clip: "praise-4", who: "pip", words: "Boom! Pip gives that shot ten out of ten!" }],
  needupgrade: [{ clip: "needupgrade", who: "marsh", words: "We have credits to spare, Captain. Upgrade those towers while you can." }, { clip: "needupgrade-2", who: "tam", words: "Credits are piling up, Captain. Let me upgrade one of those towers." }, { clip: "needupgrade-3", who: "marsh", words: "Don't sit on that money. Stronger towers win this fight." }, { clip: "needupgrade-4", who: "pip", words: "Pip sees shiny credits! Pip suggests a shiny upgrade!" }],
  needtowers: [{ clip: "needtowers", who: "marsh", words: "We're too thin out here. Put more towers along that path." }, { clip: "needtowers-2", who: "tam", words: "There are holes in our line. Give me another tower out there." }, { clip: "needtowers-3", who: "marsh", words: "That's not enough firepower, Captain. Build while you still can." }],
  leak: [{ clip: "leak", who: "marsh", words: "They're slipping past the front line! Cover the station, now!" }, { clip: "leak-3", who: "marsh", words: "The line is broken! Every tower near the station, fire!" }],
};                                         // other versions of a comment: { cue or 'line-<id>': [{ clip, who, words }, ...] }, the first one included
const heard = store.get('heard', {});                    // which versions this player has heard, kept between battles
function version(id, who, words) {                       // one not heard yet; when all were heard a new round starts, never with the last one again
  const all = MORE[id]; if (!all || all.length < 2) return { clip: id, who, words }; const h = heard[id] ||= []; let left = all.filter(v => !h.includes(v.clip));
  if (!left.length) { const last = h.at(-1); heard[id] = []; left = all.filter(v => v.clip !== last); } return left[Math.floor(Math.random() * left.length)];
}
const markHeard = clip => { const id = clip.replace(/-\d+$/, ''); if (!MORE[id]) return; const h = heard[id] ||= []; if (!h.includes(clip)) h.push(clip); store.set('heard', heard); };
const dial = (id, more) => CrewCall(document.getElementById(id), { base: 'clip-', cast: callCast, idles: IDLES, ...more });
const talkers = { battle: dial('ccall', { live: ['marsh', 'tam', 'pip'], lively: true }), scene: dial('sface', { solo: true }) };   // the crew on a call: everyone listens and moves, one speaks at a time
talkers.battle.stop();
CrewCall.ontrouble = why => { document.getElementById('ver').textContent = document.getElementById('ver').textContent.split('. Video')[0] + '. Video problem: ' + why; };   // so a player can say what went wrong
const cooled = id => crew.t - (crew.last[id] ?? -1e9) > CLIPS[id][2];
function cue(...ids) {                                   // ask for a clip; the one played longest ago wins
  if (mode !== 'play' || tale.on || filmOn) return; const id = ids.filter(cooled).sort((a, b) => (crew.last[a] ?? -1e9) - (crew.last[b] ?? -1e9))[0]; if (!id) return;
  const w = CLIPS[id][3]; if (crew.next && CLIPS[crew.next][3] >= w) return; crew.next = id; crew.wait = w > 3 ? 9 : 4;
}
function showClip(id) { const w = CLIPS[id][3], { clip, who, words } = version(id, ...CLIPS[id]); crew.last[id] = crew.t; talkers.battle.say(who, clip, { weight: w, urgent: w > 3, words }); }
talkers.battle.onturn = (who, id) => {
  if (id) markHeard(id); const c = CLIPS[id?.replace(/-\d+$/, '')], b = document.getElementById('cast'); window.clipOn = !!id; b.classList.toggle('alarm', !!c && c[3] > 3); crew.ask = c?.[4]; $('cask').hidden = !crew.ask;
  if (!id) { crew.quiet = speed > 1 ? 2.5 : 4; return; } b.style.setProperty('--hue', CAST[who].hue); if (crew.ask) put('cask', `Build: ${TOWERS[crew.ask].name}, ${TOWERS[crew.ask].cost}`);
};
document.getElementById('cask').onclick = () => { if (crew.ask && !holding) take(crew.ask); };
const radioWaits = () => !!talkers.battle.speaker || (tale.left <= 0 && (talkers.battle.busy || (!!crew.next && CLIPS[crew.next][3] > 3)));   // the radio holds its next line meanwhile
function clipTick(dt) {
  const on = mode === 'play' && !tale.on && !filmOn, { battle, scene } = talkers;
  if (on !== crew.on) { crew.on = on; crew.next = null; if (on) battle.start(); else battle.stop(); $('cast').hidden = !on; }
  battle.mute(mute); scene.mute(mute); battle.pause(on && paused); scene.pause(!tale.on);
  if (!on || paused) return; battle.hold(tale.left > 0 && !tale.video); crew.t += dt;
  if (crew.next) { const w = CLIPS[crew.next][3]; if (tale.left <= 0 && (w > 3 || (!battle.busy && crew.quiet <= 0 && !tale.radio.length))) { const n = crew.next; crew.next = null; showClip(n); } else if ((crew.wait -= dt) <= 0) crew.next = null; }
  crew.quiet -= dt; if ((crew.look -= dt) > 0 || g.over) return; crew.look = .7; watch();
}
function watch() {                                       // looks at the battle, then at what is missing
  const F = g.foes, has = k => g.towers.some(t => t.k === k), can = k => allowed(k) && !has(k), pay = k => g.coins >= TOWERS[k].cost, fresh = f => !crew.seen.has(f) && crew.seen.add(f);
  if (crew.game !== g) { crew.game = g; crew.seen = new Set(); crew.last = {}; crew.next = null; }
  for (const f of F) if (fresh(f)) { if (f.k === 'boss') cue('boss', 'keeper-boss'); else if (f.k === 'carrier') cue('carrier'); else if (f.k === 'comet') cue('comet', 'tam-comet'); else if (f.k === 'ice') cue('ice'); else if (f.k === 'rock') cue('rocks'); }
  if (F.some(f => f.d > g.len * .8 && f.k !== 'shard' && f.k !== 'chunk')) cue('leak');
  if (talkers.battle.busy || crew.next || crew.quiet > 0 || tale.left > 0 || !g.wave) return;
  if (F.some(f => FOES[f.k].armor > 2) && can('laser') && pay('laser')) cue('needlaser'); else if (F.length > 9 && can('missile') && pay('missile')) cue('needmissile'); else if (F.some(f => FOES[f.k].speed > 1.3) && can('cryo') && pay('cryo')) cue('needcryo');
  else if (g.wave > 1 && g.towers.length < 2 + g.wave * .6 && g.coins >= 60) cue('needtowers'); else if (g.wave > 3 && can('layer') && pay('layer')) cue('needlayer'); else if (g.wave > 1 && g.coins < 90 && can('mine')) cue('needmine'); else if (g.towers.some(t => upCost(t) && g.coins > upCost(t) * 1.25)) cue('needupgrade');
}
