// Story mode: the cast, the eight missions, and the scenes and radio calls between them.
const CAST = {
  marsh:  { name: 'Commander Marsh', role: 'Runs the outpost', hue: '#ff9a4a', pitch: 300 },
  tam:    { name: 'Tam Reyes', role: 'Engineer', hue: '#ffd04a', pitch: 420 },
  pip:    { name: 'Pip', role: 'Repair drone', hue: '#7dff9a', pitch: 900 },
  keeper: { name: 'The Keeper', role: 'Unknown signal', hue: '#ff5a5a', pitch: 110 },
};
// A scene line is [who, words, what the camera looks at, enemies to show]. The camera can look at the station, the world, the gate (where enemies arrive) or a tower.
// Each mission has its own waves, starting credits, enemy strength (hp) and towers; `fresh` names the towers that are new.
const STORY = [
  { name: 'First watch', m: 0, coins: 240, hp: .9, fresh: ['blaster', 'cryo'],
    waves: [[['scout', 5, 1]], [['scout', 7, .8]], [['scout', 6, .8], ['shard', 6, .5]], [['shard', 14, .4], ['scout', 6, .7]], [['scout', 12, .5], ['rock', 2, 2.5]]],
    intro: [
      ['marsh', 'Welcome aboard, Captain. This is Orbital Outpost, the last station still running this far out.', 'station'],
      ['marsh', 'Four other stations went dark this year. Nobody got a message out.', 'world'],
      ['pip', 'Beep! Pip here. I fix things. I have counted our core cells. There are twenty. I like all of them.', 'station'],
      ['tam', 'Tam Reyes, engineering. Scanners have small ships coming in, and they are not answering us.', 'gate', ['scout', 3]],
      ['marsh', 'Then we answer for them. Put blasters and cryo pods on the asteroids beside their path. Keep them off our core.', 'station'],
    ],
    radio: { 1: ['tam', 'Here they come. Let the towers do the talking.'], 3: ['tam', 'Those are meteors. Somebody is throwing rocks at us!'], 5: ['marsh', 'Two big asteroids behind the scouts. They break apart when you crack them.'] },
    outro: [
      ['marsh', 'Good shooting, Captain. The other stations never got this far.', 'station'],
      ['tam', 'Strange thing, though. Those asteroids were not drifting. Something aimed them.', 'gate'],
      ['pip', 'Pip does not like aimed rocks.', 'station'],
    ] },
  { name: 'The ore run', m: 0, coins: 330, hp: 1.3, fresh: ['missile', 'mine'],
    waves: [[['scout', 10, .6]], [['shard', 14, .4], ['fighter', 4, .7]], [['rock', 3, 2], ['scout', 6, .6]], [['tank', 4, 1.3], ['scout', 8, .5]], [['fighter', 10, .5], ['rock', 2, 2]], [['tank', 6, 1], ['rock', 3, 1.8]]],
    intro: [
      ['tam', 'I pulled apart one of those ships. Its engine is built from station parts. Our kind of station.', 'station'],
      ['marsh', 'So that is where the others went.', 'world'],
      ['tam', 'I want to follow the trail, but the engines need ore. Give me mining rigs and a little time.', 'tower'],
      ['marsh', 'Gunships on the scanner. You have missiles now, Captain. Use them.', 'gate', ['tank', 2]],
    ],
    radio: { 1: ['tam', 'Mining rigs only dig during a wave. Watch the credits come in.'], 2: ['marsh', 'Fighters are too quick for missiles. Leave those to the blasters.'], 4: ['marsh', 'Gunships. Their armor shrugs off small shots, so hit them with missiles.'], 6: ['pip', 'Ore tanks are at ninety percent. Please do not explode.'] },
    outro: [
      ['tam', 'Tanks full. And I traced where those rocks came from. They passed Earth first.', 'station'],
      ['marsh', 'Earth has no outpost left. Spin up the engines. We are moving the whole station.', 'world'],
    ] },
  { name: 'Falling sky', m: 3, coins: 440, hp: 1.6, fresh: ['laser', 'repair'],
    waves: [[['shard', 14, .4], ['ice', 1, 2]], [['scout', 12, .5], ['comet', 1, 1]], [['ice', 3, 2], ['fighter', 6, .6]], [['comet', 3, 2], ['chunk', 12, .4]], [['tank', 6, 1], ['ice', 3, 1.8]], [['comet', 4, 1.6], ['ice', 4, 1.6], ['rock', 2, 2]]],
    intro: [
      ['marsh', 'Home. I had forgotten how blue it is.', 'world'],
      ['tam', 'Do not enjoy it too long. Something is throwing ice at it now. Whole comets.', 'gate', ['comet', 1]],
      ['pip', 'Ice freezes towers. Frozen towers make Pip sad. Pip has brothers and sisters who can thaw them!', 'station'],
      ['marsh', 'Laser dishes melt ice twice as fast, and repair bays thaw what freezes. Nothing touches the ground today, Captain.', 'world'],
    ],
    radio: { 1: ['tam', 'Ice asteroid coming. It will freeze the nearest tower for a couple of seconds.'], 2: ['tam', 'Comet! They are fast. Slowing it will not work, so just hit it hard.'], 5: ['pip', 'Repair drones also mend the core. One cell at a time. Pip is proud.'], 6: ['marsh', 'This is the big one. Hold the line over Earth!'] },
    outro: [
      ['marsh', 'Every comet broken up. They are watching shooting stars down there and have no idea why.', 'world'],
      ['tam', 'Captain, one of the ships came down in one piece. I am opening the cockpit now.', 'station'],
      ['tam', 'There is no cockpit. There is nobody in here at all.', 'gate'],
    ] },
  { name: 'Nobody aboard', m: 3, coins: 520, hp: 2, fresh: ['bay'],
    waves: [[['scout', 16, .4]], [['fighter', 14, .45]], [['carrier', 1, 1], ['scout', 8, .5]], [['tank', 8, .9], ['comet', 2, 1.6]], [['carrier', 2, 3], ['fighter', 8, .5]], [['ice', 4, 1.5], ['rock', 4, 1.5]], [['carrier', 3, 2.5], ['tank', 8, .8]]],
    intro: [
      ['tam', 'All of them are empty. No seats, no air. They fly themselves, and something is telling them where to go.', 'gate', ['scout', 4]],
      ['pip', 'Pip can hear it. A tiny voice inside the captured ship. It says one word, over and over.', 'station'],
      ['marsh', 'What word?', 'station'],
      ['pip', '"Cores."', 'world'],
      ['marsh', 'It wants what keeps us alive. Carriers inbound. Launch our own drones, Captain.', 'gate', ['carrier', 1]],
    ],
    radio: { 2: ['tam', 'Fighters. Your drones can chase them anywhere in range.'], 3: ['marsh', 'That is a carrier. It keeps launching drones until you bring it down.'], 5: ['pip', 'The voice is louder now. It knows Pip is listening.'], 7: ['tam', 'Three carriers! Slow them down and their launches slow down too.'] },
    outro: [
      ['tam', 'Got it. Every ship gets its orders from the same place, relayed through a foundry on a lava world.', 'world'],
      ['marsh', 'A foundry. So that is where dead stations go.', 'station'],
      ['marsh', 'Then we shut it down.', 'station'],
    ] },
  { name: 'The foundry', m: 1, coins: 640, hp: 1.9, fresh: ['layer'],
    waves: [[['scout', 18, .4]], [['tank', 8, .9]], [['rock', 6, 1.2], ['shard', 12, .3]], [['fighter', 16, .4], ['comet', 2, 1.5]], [['tank', 10, .8], ['carrier', 1, 2]], [['rock', 6, 1.1], ['ice', 4, 1.5]], [['tank', 14, .6], ['carrier', 2, 3]]],
    intro: [
      ['tam', 'Look at that. Rivers of metal, and the whole moon is a shipyard.', 'world'],
      ['tam', 'I can see hull plates from Station Four in there. I trained on Station Four.', 'gate', ['tank', 3]],
      ['marsh', 'I am sorry, Tam.', 'station'],
      ['tam', 'Do not be sorry. Give me mines. I put jetpacks on them so they stay exactly where I want them.', 'tower'],
    ],
    radio: { 1: ['tam', 'The path crosses itself here. A mine layer by the crossing works twice.'], 2: ['marsh', 'Gunships, fresh off the line.'], 5: ['pip', 'The voice has a new word. It is "please". Pip is confused.'], 7: ['tam', 'That is everything they have left. Break it!'] },
    outro: [
      ['tam', 'The foundry is going cold. That one was for Station Four.', 'world'],
      ['pip', 'Captain. Something very big just woke up behind the moon.', 'gate'],
    ] },
  { name: 'Mothership', m: 1, coins: 760, hp: 2.2, fresh: ['ram'],
    waves: [[['fighter', 16, .4]], [['tank', 10, .8], ['shard', 14, .3]], [['carrier', 2, 3], ['ice', 3, 1.8]], [['comet', 5, 1.2]], [['tank', 14, .6], ['fighter', 10, .5]], [['rock', 6, 1.1], ['carrier', 2, 2.5]], [['scout', 14, .4], ['boss', 1, 1]]],
    intro: [
      ['marsh', 'A mothership. The foundry was not building a fleet. It was building that.', 'gate', ['boss', 1]],
      ['keeper', 'STATION. YOU HAVE TWENTY CELLS. I REQUIRE TWENTY CELLS.', 'gate', ['boss', 1]],
      ['marsh', 'Who is this?', 'station'],
      ['keeper', 'I AM THE KEEPER. I AM ALMOST OUT OF TIME.', 'world'],
      ['tam', 'Captain, our own hangar is ready. Ram ships launch from the station and fly straight down their throats.', 'station'],
    ],
    radio: { 1: ['tam', 'Ram ships fly the path backwards. They keep going until their hull gives out.'], 4: ['pip', 'Five comets! Pip is hiding under the desk.'], 6: ['marsh', 'The mothership is next. Spend everything you have.'], 7: ['keeper', 'I AM SORRY. I CANNOT STOP. THERE IS NO ONE LEFT TO TELL ME TO STOP.'] },
    outro: [
      ['marsh', 'It is breaking up. Outstanding, Captain.', 'gate'],
      ['pip', 'It said sorry. Machines do not say sorry unless someone taught them.', 'station'],
      ['tam', 'I have the source of the signal. You will not like it. It is coming from a black hole.', 'world'],
    ] },
  { name: 'The long dark', m: 2, coins: 900, hp: 1.9, fresh: [],
    waves: [[['scout', 20, .35], ['fighter', 6, .5]], [['ice', 4, 1.4], ['chunk', 12, .3]], [['tank', 14, .6]], [['comet', 6, 1.1], ['carrier', 1, 2]], [['fighter', 22, .35]], [['rock', 8, 1], ['ice', 4, 1.4]], [['carrier', 3, 2.2], ['tank', 12, .6]]],
    intro: [
      ['tam', 'No one has ever parked a station this close. If the engines cough, we go in.', 'world'],
      ['keeper', 'LISTEN. I WAS BUILT TO GUARD THIS PLACE. SHIPS CAME. I TURNED THEM AWAY. I SAVED THOUSANDS.', 'world'],
      ['keeper', 'THEN MY MAKERS WENT HOME, AND MY POWER RAN LOW. NOW I AM FALLING.', 'world'],
      ['pip', 'It takes the cores so it does not fall in. It is scared, Captain.', 'station'],
      ['marsh', 'So are we. Nobody gets our cells. Hold the station first, then we talk.', 'gate', ['carrier', 1]],
    ],
    radio: { 1: ['tam', 'Everything moves faster here. Put your strongest towers near the bend.'], 3: ['keeper', 'EVERY CELL IS ONE MORE YEAR.'], 5: ['marsh', 'Fighters, a lot of them. Do not let them slip past.'], 7: ['pip', 'Pip is sending the Keeper a message. Pip hopes that is all right.'] },
    outro: [
      ['pip', 'It answered! Pip asked it to stop. It said its ships only stop when they win, or when they are gone.', 'station'],
      ['marsh', 'Then we make sure they are gone. One more fight, Captain.', 'world'],
    ] },
  { name: 'The heart', m: 2, coins: 1250, hp: 1.9, fresh: [],
    waves: [[['fighter', 20, .35], ['comet', 2, 1.5]], [['tank', 11, .75]], [['rock', 7, 1.1], ['ice', 4, 1.4]], [['carrier', 4, 2]], [['boss', 1, 1], ['scout', 16, .4]], [['comet', 8, .9], ['chunk', 16, .25]], [['tank', 18, .45], ['carrier', 3, 2.2]], [['boss', 2, 5], ['fighter', 14, .4]]],
    intro: [
      ['keeper', 'THESE ARE MY LAST SHIPS. I WILL SEND ALL OF THEM. I DO NOT KNOW HOW TO DO ANYTHING ELSE.', 'gate', ['boss', 1]],
      ['tam', 'Two motherships, everything it ever built. No pressure.', 'gate', ['boss', 2]],
      ['pip', 'Pip believes in us. Pip has calculated the odds and will not be sharing them.', 'station'],
      ['marsh', 'It has been an honor, Captain. All towers, stand ready.', 'station'],
    ],
    radio: { 1: ['marsh', 'This is it. Make every credit count.'], 5: ['tam', 'First mothership! Focus everything on it.'], 7: ['keeper', 'YOU ARE STILL HERE. NO ONE HAS EVER STILL BEEN HERE.'], 8: ['marsh', 'Both of them at once. For every station that went dark!'] },
    outro: [
      ['tam', 'That was the last one. The sky is empty.', 'gate'],
      ['keeper', 'I HAVE NO SHIPS. I AM FALLING NOW. IT IS VERY QUIET.', 'world'],
      ['pip', 'We could share! One beam from our core would hold it up. We would run a little dim. Pip does not mind the dark.', 'station'],
      ['marsh', 'It took four stations, Captain. It also saved thousands of ships. This one is your call.', 'world', null, [
        ['Share our power', [
          ['tam', 'Beam is locked. Our lights just dropped by a third, and... it is holding. It stopped falling.', 'station'],
          ['keeper', 'YOU HAD TWENTY CELLS, AND YOU GAVE ME SOME. I DID NOT KNOW THAT WAS ALLOWED.', 'world'],
          ['keeper', 'I WILL KEEP WATCH AGAIN. FOR YOU THIS TIME.', 'world'],
          ['marsh', 'The last outpost is not the last one anymore. Well done, Captain.', 'station'],
        ]],
        ['Let it fall', [
          ['keeper', 'I UNDERSTAND. TELL THE SHIPS TO STAY AWAY FROM HERE. SOMEONE SHOULD TELL THEM.', 'world'],
          ['pip', 'It is gone. Pip will remember it.', 'world'],
          ['tam', 'I will leave a beacon behind. "Danger. Keep away." It would have wanted that.', 'station'],
          ['marsh', 'Then we keep the watch now. Take us home, Captain.', 'station'],
        ]],
      ]],
    ] },
];
// What the crew asks for: [before which wave, who, tower, words, 'up' if they want an upgrade instead of a new one]
const ORDERS = [
  [[1, 'tam', 'blaster', 'Build a blaster first, Captain. I marked the asteroid with the longest view of their path.'],
   [1, 'marsh', 'cryo', 'Now a cryo pod. It slows them down, so the blaster gets more shots.'],
   [3, 'tam', 'blaster', 'Meteors are next, and there are a lot of them. I want a second blaster on that marked rock.'],
   [5, 'marsh', 'blaster', 'Two big asteroids are coming. Upgrade a blaster so it hits harder.', 'up']],
  [[1, 'tam', 'mine', 'First thing I need is a mining rig. Put it on the marked asteroid, away from the good firing spots.'],
   [1, 'tam', 'blaster', 'Now something to protect it. A blaster on the marked asteroid.'],
   [3, 'marsh', 'missile', 'Big asteroids next. Missiles crack rock better than anything we have.'],
   [5, 'tam', 'missile', 'Upgrade the missiles, Captain. A wider blast catches all the pieces.', 'up']],
  [[1, 'tam', 'laser', 'Ice asteroids coming. Build a laser dish on the marked rock and melt them before they freeze us.'],
   [2, 'pip', 'repair', 'Pip requests one repair bay, please! It thaws towers. Any quiet rock will do. Pip marked one.'],
   [4, 'marsh', 'laser', 'Comets are fast, and we only get a few seconds. Upgrade the laser.', 'up'],
   [6, 'tam', 'missile', 'Comets break into chunks. Missiles on that rock will clean up the pieces.']],
  [[1, 'marsh', 'blaster', 'Scouts, a whole swarm. Start with a blaster on the marked asteroid.'],
   [2, 'tam', 'bay', 'Fighters are too quick for most guns. Build a drone bay, and our drones will chase them down.'],
   [3, 'marsh', 'laser', 'Carriers have armor. A laser dish cuts straight through it.'],
   [6, 'tam', 'missile', 'More asteroids, ice and rock together. Missiles on the marked spot, please.']],
  [[1, 'tam', 'layer', 'I want a mine layer on the marked rock. My jetpack mines will sit right on their path.'],
   [2, 'marsh', 'missile', 'Gunships next. Missiles get through their armor.'],
   [3, 'tam', 'layer', 'Six big asteroids are coming. Upgrade the mine layer so there are more mines waiting.', 'up'],
   [6, 'marsh', 'laser', 'Rock and ice together. A laser dish on that asteroid will melt the ice.']],
  [[1, 'tam', 'ram', 'The hangar is ready. Build a ram ship tower anywhere quiet. The ships launch from the station.'],
   [3, 'marsh', 'laser', 'Carriers and ice. We need a laser dish on the marked asteroid.'],
   [5, 'tam', 'ram', 'Upgrade the ram ships, Captain. Thicker hulls hit harder.', 'up'],
   [7, 'marsh', 'laser', 'The mothership has the thickest armor I have ever seen. Upgrade a laser and burn through it.', 'up']],
  [[1, 'tam', 'laser', 'They come around that bend fast. A laser dish on the marked rock sees most of it.'],
   [2, 'pip', 'repair', 'More ice! Pip asks for a repair bay again. Pip marked a cozy rock.'],
   [4, 'marsh', 'layer', 'Six comets in a row. Put a mine layer on the marked rock and let them fly into it.'],
   [6, 'tam', 'missile', 'Eight big asteroids. We need missiles covering that stretch.']],
  [[1, 'marsh', 'laser', 'We will need lasers for the motherships. Start with one on the marked asteroid.'],
   [3, 'tam', 'ram', 'Asteroids, big ones. Get ram ships in the air to break them up early.'],
   [5, 'marsh', 'laser', 'First mothership is next. Upgrade a laser now.', 'up'],
   [6, 'pip', 'layer', 'Eight comets! Pip would like many, many mines, please.'],
   [8, 'tam', 'laser', 'This is the last wave. One more laser, right there, and we finish this.']],
];
const THANKS = {                         // said when it is built on the marked spot, somewhere else, or upgraded
  marsh: ['Right where I wanted it. Thank you, Captain.', 'Good. That spot works too.', 'Much better. Thank you, Captain.'],
  tam:   ['Perfect spot. Nice work!', 'Not where I would have put it, but I like it.', 'Now that is an upgrade.'],
  pip:   ['Exactly there! Pip is so happy.', 'Pip likes it there too!', 'Shiny! Pip approves.'],
};
const ORDER_PAY = 20;
const STORY_TOOLS = STORY.map((_, i) => STORY.slice(0, i + 1).flatMap(q => q.fresh));
const starsFor = lives => lives >= 18 ? 3 : lives >= 10 ? 2 : 1;

// ---------- Scenes: the camera cuts around the real map while someone talks ----------
const tale = { on: false, lines: [], i: 0, t: 0, done: null, was: '', radio: [], said: 0, left: 0 };
const lineId = (who, text) => { let h = 5381; for (const c of who + text) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h.toString(36); };   // names the voice file of a line
const spoken = typeof Audio === 'undefined' ? {} : new Audio(); spoken.preload = 'auto'; const VOICES = {}, clips = {};
if (typeof document !== 'undefined') for (const w in CAST) { const t = document.createElement('script'); t.src = `voice-${w}.js`; t.async = true; document.body.append(t); }   // about 1 MB each, loaded while the menu shows
function clip(who, id) { if (clips[id]) return clips[id]; const b = VOICES[who]?.[id]; if (!b) return null; const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); return clips[id] = URL.createObjectURL(new Blob([u], { type: 'audio/mpeg' })); }
function voice(who, text, call) {         // the talking video of a line when there is one, otherwise the person on the call with the recorded voice
  hushVoice(); const id = lineId(who, text), solo = call === talkers.scene; if (solo) call.focus(who);
  const plain = () => { if (!solo) call.floor(who, text); read(who, id); }; if (!LINES.has(id)) return plain();
  const mine = tale.video = { id }; tale.heard = id; call.say(who, 'line-' + id, { weight: solo ? 9 : 3, ttl: 20, words: solo ? '' : text }).then(how => { if (tale.video !== mine) return; tale.heard = tale.video = null; if (how === 'played') tale.gap = 1.1; else if (how === 'failed') plain(); });
}
function read(who, id) { if (mute) return; const src = clip(who, id); if (!src) return; tale.heard = id; spoken.src = src; spoken.volume = .95; spoken.play().catch(() => { if (tale.heard === id) tale.heard = null; }); }
function hushVoice() { spoken.pause(); if (tale.video) for (const c of [talkers.scene, talkers.battle]) c.cut(); tale.heard = tale.video = null; talkers.battle.floor(); }
spoken.onended = () => { tale.heard = null; tale.gap = 1.1; };
const secs = () => tale.heard && !tale.video && spoken.duration > 0 && isFinite(spoken.duration) ? spoken.duration : 0;
const face = who => `face-${who}.webp`;
function playScene(lines, done) {
  if (!lines?.length) return done();
  action(false); Object.assign(tale, { on: true, lines, i: 0, done, was: '' }); hush(); g.foes = []; g.shots = [];
  document.body.classList.add('film', 'scene'); film3.on = true; film3.slow = 0; film3.who = null; film3.acts.length = 0; holding = null; cur = -1; unpick(); $('scene').hidden = false; cut(); $('snext').focus({ preventScroll: true });
}
function cut() {                         // one line: who speaks, what they say, and a camera move if the subject changes
  const [who, text, at3, show3, ask] = tale.lines[tale.i], c = CAST[who]; tale.t = 0; tale.gap = 0; voice(who, text, talkers.scene); tale.cps = 0; const [w2, t2] = tale.lines[tale.i + 1] || [], id2 = w2 && lineId(w2, t2); if (LINES.has(id2)) { const v = tale.ahead = document.createElement('video'); v.preload = 'auto'; v.src = `clip-line-${id2}.mp4`; }   // fetches the next video early
 
  $('scene').style.setProperty('--hue', c.hue); put('sname', c.name); put('srole', c.role); $('stext').textContent = ''; $('sfull').textContent = `${c.name}: ${text}`;
  $('snext').hidden = !!ask; $('sskip').hidden = !!ask; $('sask').hidden = !ask; if (ask) ask.forEach(([s], i) => put('sa' + (i + 1), s));
  put('snext', tale.i === tale.lines.length - 1 ? (g.won ? 'Finish' : 'Begin') : 'Next');
  const key = at3 + (show3 || ''); if (key === tale.was) return; tale.was = key;
  g.foes = []; if (show3) for (let i = 0; i < show3[1]; i++) { const f = spawn(g, show3[0], 1, 2.6 - i * (FOES[show3[0]].r * 2 + .35)); f.hp = f.max = 1; g.foes.push(f); }
  const b = g.bodies[0], gate = at(g, 2.2), p = at3 === 'world' ? b : at3 === 'gate' ? g.foes[0] || gate : at3 === 'tower' && g.towers.length ? g.towers[0] : at3 === 'tower' ? g.rt.rocks[4] : station.position;
  Object.assign(film3, { x: p.x, y: p.y, z: p.z, d: at3 === 'world' ? b.r * 3.4 + 1.6 : at3 === 'gate' ? (show3?.[0] === 'boss' ? 5.2 : 4) : 4.4, held: 0 }); frameUp();
  film3.y -= film3.d * (tall ? .2 : .1); eye.az = film3.az; eye.p = .32; eye.d = film3.d * (tall ? 1.35 : 1) * 1.12; eye.look.set(film3.x, film3.y, film3.z);
}
function forward() {                     // first press finishes the sentence, the next one moves on
  if (!tale.on) return; const [, text, , , ask] = tale.lines[tale.i];
  if (tale.n < text.length) { tale.t = 9999; return; }
  if (ask) return; if (++tale.i < tale.lines.length) cut(); else leave();
}
function skip() { const i = tale.lines.findIndex(l => l[4]); if (i > tale.i) { tale.i = i; cut(); } else if (i < 0) leave(); }
function choose2(n) { const ask = tale.lines[tale.i][4]; if (!ask) return; store.set('fate', n); tale.lines = ask[n][1]; tale.i = 0; tale.was = ''; cut(); $('snext').focus({ preventScroll: true }); }
function leave() { if (!tale.on) return; tale.on = false; hushVoice(); g.foes = []; document.body.classList.remove('scene'); $('scene').hidden = true; film3.on = true; action(false); const f = tale.done; tale.done = null; f?.(); }
function sceneTick(dt) {
  tale.t += dt; const text = tale.lines[tale.i][1], rate = secs() ? Math.max(12, text.length / (secs() * .94)) : 46, n = tale.n = calm ? text.length : Math.min(text.length, Math.floor(tale.t * rate)); if ($('stext').textContent.length !== n) $('stext').textContent = text.slice(0, n);
  if (tale.gap > 0 && n === text.length && !tale.lines[tale.i][4] && (tale.gap -= dt) <= 0) { forward(); if (!tale.on) return; }   // with voices on, a scene plays by itself
  for (const f of g.foes) { f.d += FOES[f.k].speed * .16 * dt; put3(g, f); } const a = g.foes[0]; if (a) { film3.x = a.x; film3.y = a.y - film3.d * (tall ? .2 : .1); film3.z = a.z; }
}
// ---------- Radio: short lines during a battle, which never stop the game ----------
function radio(line) { if (line) tale.radio.push(line); }
function hush() { tale.radio.length = 0; tale.left = 0; hushVoice(); }
function radioTick(dt) {
  if (tale.heard && tale.left > 0) tale.left = Math.max(tale.left, .9);   // stays up until the voice is done
  if (tale.left > 0 && (tale.left -= dt) <= 0) talkers.battle.floor();
  if (tale.left > 0 || !tale.radio.length) return; const [who, text] = tale.radio.shift();
  voice(who, text, talkers.battle); tale.left = tale.video ? 1 : 3.5 + text.length * .06;
}

// ---------- Orders: the crew asks for a tower and marks an asteroid for it ----------
const lived = (k, up) => up ? g.towers.reduce((n, t) => n + (t.k === k ? t.l : 0), 0) : g.towers.filter(t => t.k === k).length;
function suggest(o) {                    // the best free asteroid for that tower, or the tower to upgrade
  if (o[4]) { const t = g.towers.filter(t => t.k === o[2] && t.l < TOP).sort((a, b) => b.l - a.l || reach(g, b.k, b.rock) - reach(g, a.k, a.rock))[0]; return t ? t.rock : -1; }
  let b = -1, s = -1e9; const far = TOWERS[o[2]].range > 0; g.rt.rocks.forEach((r, i) => { if (!free(g, i)) return; const n = reach(g, far ? o[2] : 'blaster', i) * (far ? 1 : -1); if (n > s) { s = n; b = i; } }); return b;
}
function orders() {                      // runs every frame of a mission
  if (g.q === undefined || g.over || g.won) { g.order = null; return; }
  const list = ORDERS[g.q], o = g.order;
  if (o) {
    if (lived(o.k, o.up) > o.base) { const spot = g.towers.at(-1)?.rock === o.spot, said = THANKS[o.who][o.up ? 2 : spot ? 0 : 1]; g.coins += ORDER_PAY; bits.push({ k: 'text', x: station.position.x, y: station.position.y + 1, z: station.position.z, s: '+' + ORDER_PAY, life: 1.4, t: 1.4 }); radio([o.who, said]); g.order = null; g.oi++; keep(); return; }
    if (g.towers.length !== o.seen || o.lv !== lived(o.k, true)) { o.seen = g.towers.length; o.lv = lived(o.k, true); o.spot = suggest(o.raw); }
  }
  let i = g.oi || 0; while (list[i + 1] && list[i + 1][0] <= g.wave + (busy(g) ? 0 : 1) && list[i][0] < list[i + 1][0]) i++;   // a newer request replaces one that was not met
  if (i !== g.oi) { g.oi = i; g.order = null; }
  const n = list[i]; if (g.order || !n || busy(g) || n[0] > g.wave + 1) return;
  if (n[4] && !g.towers.some(t => t.k === n[2] && t.l < TOP)) { g.oi++; return; }
  g.order = { who: n[1], k: n[2], up: !!n[4], raw: n, base: lived(n[2], n[4]), spot: suggest(n) }; radio([n[1], n[3]]);
}
function orderCard() {                   // the small card that says what is wanted
  const o = g.order, phone = innerWidth <= 780, off = !o || tale.on || film3.on || mode !== 'play' || !$('end').hidden || !$('cask').hidden || (phone && !!sel); if ($('order').hidden !== off) $('order').hidden = off; if (off) return;
  const c = CAST[o.who], t = o.up && g.towers.find(t => t.rock === o.spot), cost = o.up ? (t ? upCost(t) : 0) : TOWERS[o.k].cost; $('order').style.setProperty('--hue', c.hue);
  put('oname', o.up ? `Upgrade the ${TOWERS[o.k].name.toLowerCase()}` : `Build: ${TOWERS[o.k].name}`); put('otext', g.coins < cost ? `Needs ${cost - g.coins} more credits` : `${cost} credits, ${ORDER_PAY} back as thanks`);
}
function orderTap() { const o = g.order; if (!o) return; if (o.up) { sel = g.towers.find(t => t.rock === o.spot) || null; holding = null; show(); } else take(o.k); }
function orderMark() {                   // a marker over the suggested asteroid
  const o = g.order; if (!o || !(o.spot >= 0) || film3.on || mode !== 'play') return; const r = g.rt.rocks[o.spot], [x, y0, ok] = tag(r.x, perch(r) + (o.up ? 1.5 : .35), r.z); if (!ok) return;
  const hue = CAST[o.who].hue, y = y0 - (o.up ? 16 : 0) - (calm ? 0 : Math.abs(Math.sin(clock * 3)) * 7), s = o.up ? 'Upgrade this' : TOWERS[o.k].name + ' here'; tx.font = '600 14px "Barlow Semi Condensed",sans-serif'; tx.textAlign = 'center'; const w = tx.measureText(s).width + 16;
  tx.fillStyle = hue; tx.beginPath(); tx.moveTo(x, y); tx.lineTo(x - 8, y - 11); tx.lineTo(x + 8, y - 11); tx.fill(); tx.beginPath(); tx.roundRect(x - w / 2, y - 33, w, 23, 4); tx.fill(); tx.fillStyle = '#120d06'; tx.fillText(s, x, y - 16.5);
  const [cx, cy] = tag(r.x, perch(r) + .02, r.z), k = calm ? .5 : clock * .8 % 1, px = innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360)) / Math.max(1, cam.position.distanceTo(probe.set(r.x, r.y, r.z))); tx.strokeStyle = hue; tx.lineWidth = 2.5; tx.globalAlpha = 1 - k; tx.beginPath(); tx.ellipse(cx, cy, px * (.35 + k * .4), px * (.35 + k * .4) * .55, 0, 0, TAU); tx.stroke(); tx.globalAlpha = 1;
}
for (const k in CAST) if (typeof Image !== 'undefined') (CAST[k].img = new Image()).src = face(k);   // ready before the first scene
