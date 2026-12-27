// Playing together: up to four players defend one station. They share the credits and the core, and everybody can build, upgrade and start waves.
// How it works: every player runs the whole battle, and one of them (the lead) decides. Six times a second the lead sends the state of the battle, and the others bring theirs in line with it.
// What a player does happens on their own screen at once and goes to the lead as a request with a number. The lead carries it out or not, and answers with the last number it has seen.
// When the lead leaves, puts the game away or loses the connection, the player who has been here longest goes on from where the battle is.
// Whoever leads a battle lets others in or turns them away: somebody who wants to join comes into the battle's room with a `knock` and is no player yet. The lead's `door` holds the answers, and its state names who is `in`; everybody ignores anyone else there.
// Every battle has a code of five digits, to say aloud or to share: on an open link it stands behind the # in the address, and opening that address, or typing the code, leads to the battle, now or once it starts.
// Who gets together: a player who starts while somebody sits alone in a battle joins that one. If two started at the same moment, one of them is offered the way to the other.
// A capital letter in front of a ship's name means that it is made of gold.
// The connection is the `room` capability of a claude.ai page. Anything with the same join(name), presence(patch) and peers() can take its place: put a function that returns it in window.orbitRoom, as direct.js does.
const team = (() => {
  const MOST = 4, EVERY = 1000 / 6, ROOM = 3500, QUIET = 1500, GONE = 4000, COLORS = ['#ff9a4a', '#5cc8ff', '#8be36b', '#e08bff'], FK = Object.keys(FOES), SHOWN = 5, CODE = /^\d{5}$/, KIND = 'abcdefghijklmnopqrstuvwxyz', b36 = n => Math.max(0, Math.round(n)).toString(36), un36 = s => parseInt(s, 36);
  let lobby = null, room = null, on = false, lead = false, term = 0, round = 0, code = '', me = '', since = 0;
  let asks = [], seq = 0, asked = 0, acks = {}, due = 0, heard = 0, was = null, fresh = false, pace = 1, joining = false, joinedAt = 0, note = '', listed = '', chips = '', pointed = '', beat = 0, target = '', call = null, allowed = null, copied = 0, own = '', turn = 0, ours = '';
  const opened = location.hash.slice(1);      // the code in the link that opened this page; the menu rewrites the address before the connection is ready
  const answers = new Map();
  const now = () => performance.now(), text = v => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, 16) : '';

  // ---------- Who is here ----------
  const mates = () => room ? room.peers().filter(p => p.kind !== 'agent' && Number.isFinite(p.presence.since) && (!allowed || p.peer === me || allowed.has(p.peer))).sort((a, b) => a.presence.since - b.presence.since || (a.peer < b.peer ? -1 : 1)) : [];
  const nameOf = (peer, all = mates()) => { const i = all.findIndex(p => p.peer === peer); return i < 0 ? 'A player who left' : text(all[i].presence.name) || `Player ${i + 1}`; };
  const colorOf = (peer, all) => { const i = all.findIndex(p => p.peer === peer); return i < 0 ? '#8a94a3' : COLORS[i % COLORS.length]; };
  const here = peer => mates().some(p => p.peer === peer), self = r => r.peers().find(p => p.sameTab)?.peer || '', linked = () => !room || !room.connected || room.connected();
  const tell = (r, patch) => r?.presence(patch).catch(e => console.warn('Playing together: ' + (e.message || e.code)));

  const battles = () => lobby ? lobby.peers().filter(p => !p.sameTab).map(p => p.presence.battle).filter(b => b && CODE.test(b.code) && MAPS[b.m] && Number.isInteger(b.w) && Number.isInteger(b.n)).sort((a, b) => (b.n === 1) - (a.n === 1) || b.w - a.w || (a.code < b.code ? -1 : 1)).slice(0, 200) : [];
  const cutOff = () => !!lobby?.connected && !lobby.connected(), others = () => lobby ? lobby.peers().filter(p => !p.sameTab && p.kind !== 'agent').length : 0;      // somebody who only has the public link is never connected
  const alone = () => battles().find(b => b.n === 1 && b.code !== code), whose = b => text(b.by) ? `${text(b.by)}'s battle` : 'the open battle';

  // ---------- The state of the battle, as short text ----------
  const padText = () => g.rt.rocks.flatMap((r, i) => r.made && !r.gone ? [[i, r.x.toFixed(3), r.y.toFixed(3), r.z.toFixed(3)].join(':')] : r.gone ? [i + ''] : []).join(' ');
  function report(off) {
    const who = [...new Set(g.towers.map(t => t.by || ''))], foe = f => `${f.gold ? KIND[FK.indexOf(f.k)].toUpperCase() : KIND[FK.indexOf(f.k)]}${f.id}:${b36(f.d * 50)}:${b36(Math.ceil(f.hp))}`;
    const s = { term, round, code, m: g.m, t: +g.t.toFixed(3), at: +(g.calledAt || 0).toFixed(3), w: g.wave, left: g.queue.length, c: Math.floor(g.coins), l: g.lives, eta: g.eta > 0 ? +g.eta.toFixed(1) : null, hunt: g.hunt === 'nearest' ? 1 : 0, sp: speed, ps: paused ? 1 : 0, won: g.won ? 1 : 0, over: g.over ? 1 : 0, owed: g.owed, clr: g.cleared || [0, 0], rk: g.launched || 0, sold: g.sold || 0, pads: padText(), who, off: off ? 1 : 0, acks, ...(allowed ? { in: [...allowed].slice(-12) } : {}),
      tw: g.towers.map(t => [KINDS.indexOf(t.k), t.rock, t.l, t.aim, t.sp || 0, who.indexOf(t.by || ''), t.spent, Math.max(0, Math.round((t.frozen || 0) * 10)), t.k === 'layer' ? g.mines.filter(o => o.home === t).length : 0].join('.')).join(' '), my: g.turned.map(foe).join(' '), cut: -1, f: '' };
    let left = ROOM - JSON.stringify(s).length; const list = g.foes.filter(f => f.hp > 0).sort((a, b) => b.d - a.d), out = [];      // in a very big battle the ones farthest from the station are left out, and `cut` says from where on
    for (const f of list) { const q = foe(f); if ((left -= q.length + 1) < 0) { s.cut = +f.d.toFixed(2); break; } out.push(q); } s.f = out.join(' '); return s;
  }
  const readFoes = (s, most) => String(s || '').split(' ').filter(Boolean).slice(0, most).flatMap(q => { const [a, d, hp] = q.split(':'), k = FK[KIND.indexOf(a[0].toLowerCase())], gold = a[0] !== a[0].toLowerCase(), id = a.slice(1), n = un36(id); return k && /^[0-9a-z]+\.[0-9a-z]+$/.test(id) && n >= 0 && un36(d) >= 0 && un36(hp) >= 0 ? [{ k, id, n, gold, d: Math.min(g.len, un36(d) / 50), hp: un36(hp) }] : []; });

  // ---------- Following the lead ----------
  function open(s) { begin(s.m); g.remote = true; g.seed = `${code}-${s.round}`; g.t = s.t; round = s.round; eye.d = fit.d; fresh = true; pace = 1; asks = []; tell(room, { asks }); }
  function make(q, from) {               // a ship this game doesn't know yet: a splinter, a drone, or everything, for somebody who has just joined
    const max = hullOf(g, Math.max(1, q.n)) * FOES[q.k].hp, f = seeded(g, q.id, () => spawn(g, q.k, max, q.d, from)); f.id = q.id; f.max = Math.max(max, q.hp); return f;
  }
  function follow(s) {
    if (s.round !== round || s.m !== g.m || !g.remote) { if (!MAPS[s.m] || !Number.isFinite(s.t)) return; open(s); }
    if (Array.isArray(s.in)) allowed = new Set(s.in.slice(0, 12).filter(v => typeof v === 'string'));
    const drift = s.t - g.t; if (fresh || Math.abs(drift) > 2) { g.t = s.t; pace = 1; } else pace = Math.max(.6, Math.min(1.6, 1 + drift * .8));
    const seenTo = s.acks?.[me] || 0; if (asks.length && asks[0][0] <= seenTo) { asks = asks.filter(a => a[0] > seenTo); tell(room, { asks }); }
    if (asks.length && now() - asked < 3000) return;                  // the answer to what was done here is still on its way
    if ([1, 2, 3, 5].includes(s.sp)) speed = s.sp; paused = !!s.ps;
    const stash = new Map();
    if (g.wave > s.w) { g.wave = s.w; g.queue = []; g.fleet = null; } else if (g.wave < s.w) { for (const q of g.queue) stash.set(q.f.id, q.f); g.queue = []; g.wave = s.w - 1; g.won = g.over = false; if (callWave(g) && !fresh) { horn(); say(`Wave ${g.wave} is coming.`); } }
    if (g.calledAt !== s.at && g.queue.length) { for (const q of g.queue) q.at += s.at - g.calledAt; g.calledAt = s.at; }
    while (g.queue.length > s.left) { const f = g.queue.shift().f; f.rush = 0; stash.set(f.id, f); }
    // ships and rocks
    const mine3 = new Map(g.foes.concat(g.born).map(f => [f.id, f])), alive = new Set(), ours = new Map(g.turned.map(u => [u.id, u])), kept = new Set();
    for (const q of readFoes(s.my, ALLIES + 8)) {
      let u = ours.get(q.id); kept.add(q.id); if (!u) { u = mine3.get(q.id) || stash.get(q.id) || make(q); const pay = payOf(u), gold = u.gold; u.gold = false; enlist(g, u, 1); if (!fresh) g.ev.push({ e: 'sway', k: u.k, x: u.x, y: u.y, z: u.z, pay, gold }); } u.hp = q.hp; u.max = Math.max(u.max, q.hp);
    }
    g.turned = g.turned.filter(u => { if (kept.has(u.id)) return true; g.ev.push({ e: 'splat', k: 'mind', boss: u.k === 'boss', icy: FOES[u.k].icy, x: u.x, y: u.y, z: u.z, r: FOES[u.k].r * 1.6 }); return false; });
    for (const q of readFoes(s.f, 600)) {
      alive.add(q.id); let f = mine3.get(q.id); if (f?.ours) continue;
      if (!f) { f = stash.get(q.id); if (f) { f.d = q.d; put3(g, f); } else { const at3 = q.id.search(/[smc]\d+$/), from = at3 > 0 ? mine3.get(q.id.slice(0, at3)) : null; f = make(q, from); if (from && q.id[at3] === 'm') g.ev.push({ e: 'launch', x: from.x, y: from.y, z: from.z }); } g.foes.push(f); }
      const far = q.d - f.d; f.d += Math.abs(far) > 1.2 ? far : far * .35; f.gold = q.gold; f.hp = Math.max(.5, q.hp); f.max = Math.max(f.max, q.hp);
    }
    const total = waveList(Math.max(1, s.w)).reduce((n, q) => n + q[1], 0);
    g.foes = g.foes.filter(f => {
      if (f.ours) return false; if (alive.has(f.id) || f.d < s.cut + .6 && s.cut >= 0 || (un36(f.id) === s.w && f.nth >= total - s.left)) return true;      // the last one: it got here before it did in the lead's game
      if (!fresh) g.ev.push(f.d > g.len - 1 && s.l < g.lives ? { e: 'bite', k: f.k, x: f.x, y: f.y, z: f.z } : { e: 'pop', x: f.x, y: f.y, z: f.z, dx: f.dx, dy: f.dy, dz: f.dz, d: f.d, k: f.k, pay: payOf(f), gold: f.gold }); f.hp = 0; return false;
    });
    // asteroids and platforms first, then the towers on them
    if (padText() !== s.pads) {
      const rocks = g.rt.rocks, own = route(g.m).rocks.length; for (let i = 0; i < own; i++) rocks[i].gone = false; for (let i = own; i < rocks.length; i++) rocks[i].gone = true;
      for (const q of String(s.pads || '').split(' ').filter(Boolean).slice(0, 80)) { const [i, x, y, z] = q.split(':').map(Number); if (!(Number.isInteger(i) && i >= 0 && i < own + PAD.most + 20)) continue; if (x === undefined) { if (rocks[i]) rocks[i].gone = true; else rocks[i] = { x: 0, y: -99, z: 0, r: PAD.r, turn: 0, look: 0, made: true, gone: true }; } else if ([x, y, z].every(Number.isFinite)) rocks[i] = { x, y, z, r: PAD.r, turn: 0, look: 0, made: true }; }
      for (let i = 0; i < rocks.length; i++) rocks[i] ||= { x: 0, y: -99, z: 0, r: PAD.r, turn: 0, look: 0, made: true, gone: true }; setRocks();
    }
    const stand = new Map(g.towers.map(t => [t.rock, t])), next = [];
    for (const q of String(s.tw || '').split(' ').filter(Boolean).slice(0, 60)) {
      const [k, rock, l, aim3, sp, by, spent, ice, laid] = q.split('.').map(Number), kind = KINDS[k]; if (!kind || !g.rt.rocks[rock] || !(l >= 0 && l <= TOP)) continue; let t = stand.get(rock); const owner = s.who?.[by] || '';
      if (t?.k !== kind) { t = makeSeat(g, kind, rock, { l, out: fresh ? laid || 0 : 0 }); if (!fresh) { arrived(t, `${nameOf(owner)} built: ${TOWERS[kind].name}.`); } } else if (l > t.l) arrived(t, '', true); else if ((sp & ~(t.sp || 0)) && !fresh) arrived(t, '', true);
      Object.assign(t, { l, aim: aim3 & 3, sp: sp & 3, spent, by: owner, laid: Math.max(0, Math.min(MOST_MINES, laid | 0)) }); if (ice > 0) { if (!(t.frozen > 0)) { t.heat = 0; t.tgt = null; const from = g.foes.filter(f => FOES[f.k].freeze).sort((a, b) => dist(a, t) - dist(b, t))[0]; if (from) g.ev.push({ e: 'freeze', x: from.x, y: from.y, z: from.z, t }); } t.frozen = ice / 10; } else if (t.frozen > 0) t.frozen = 0; next.push(t);
    }
    g.towers = next; if (fresh) stockMines(g); else for (const t of next) if (t.k === 'layer') matchMines(t, t.laid);
    if (s.rk > (g.launched || 0)) { if (!fresh) for (let n = Math.min(6, s.rk - (g.launched || 0)); n-- > 0;) { g.lives = 20; launchRocket(g); } } g.launched = s.rk | 0;      // several players can launch between two reports; the real number of cells follows below
    if (s.clr?.[0] > (g.cleared?.[0] || 0)) { g.cleared = s.clr; if (!fresh) g.ev.push({ e: 'clear', pay: s.clr[1] | 0 }); }
    g.coins = s.c | 0; g.lives = s.l | 0; g.owed = s.owed | 0; g.eta = s.eta > 0 ? s.eta : null; g.hunt = s.hunt ? 'nearest' : 'strongest'; g.sold = s.sold | 0;
    if (s.won && !g.won) { g.won = true; if (!fresh) g.ev.push({ e: 'win' }); } if (s.over && !g.over) { g.over = true; g.ev.push({ e: 'lose' }); events(); }
    if (isTower(sel) && !g.towers.includes(sel)) unpick(); fresh = false;
  }
  function matchMines(t, n) {            // mines go off at slightly different moments in each game; a layer that has drifted too far gets as many as the lead has, so that nothing is missing when somebody takes over
    const own = g.mines.filter(o => o.home === t); if (own.length > n + 4) { const extra = new Set(own.slice(n)); g.mines = g.mines.filter(o => !extra.has(o)); }
    else if (own.length < n - 4) { const s = live(g, t), all = mineSpots(g, t, s); for (let i = own.length; i < n; i++) { const m = layMine(g, t, s, all); if (!m) break; m.t = 1; Object.assign(m, m.to); } }
  }
  function arrived(t, words, up) { fx(up ? 'upgrade' : 'place', t, .8); burst(up ? t : { x: t.x, y: t.y - .4, z: t.z }, 30, 1.9, up ? rgb.gold : rgb.blue, .6, .08); if (words) say(words); }

  // ---------- Leading ----------
  function carry(peer, op, a) {          // does what another player asked for, if the battle still allows it
    const t = towerOn(g, a[0]);
    if (op === 'build') { const k = KINDS[a[0]], b = k && Number.isInteger(a[1]) && place(g, k, a[1]); if (b) { b.by = peer; arrived(b, `${nameOf(peer)} built: ${TOWERS[k].name}.`); } }
    else if (op === 'up') { if (t && t.l === a[1] - 1 && upgrade(g, t)) arrived(t, '', true); }
    else if (op === 'power') { if (t && (a[1] === 1 || a[1] === 2) && special(g, t, a[1])) { arrived(t, '', true); if (sel === t) show(); } }
    else if (op === 'sell') { if (t && (t.by === peer || !here(t.by))) { sell(g, t); if (sel === t) unpick(); } }
    else if (op === 'aim') { if (t && a[1] >= 0 && a[1] < AIMS.length) { t.aim = a[1] | 0; t.tgt = null; } }
    else if (op === 'hunt') g.hunt = a[0] ? 'nearest' : 'strongest';
    else if (op === 'wave') { if (a[0] === g.wave + 1 && callWave(g)) { paused = false; horn(); say(`${nameOf(peer)} called wave ${g.wave}.`); } }
    else if (op === 'pace') { if ([1, 2, 3, 5].includes(a[0])) { speed = a[0]; paused = !!a[1]; say(paused ? `${nameOf(peer)} paused the battle.` : `${nameOf(peer)} set the speed to ${speed}×.`); } }
    else if (op === 'rocket') launchRocket(g);
    else if (op === 'pad') { if (a.slice(0, 3).every(Number.isFinite) && layPad(g, { x: a[0], y: a[1], z: a[2] }) >= 0) setRocks(); }
    else if (op === 'unpad') { if (Number.isInteger(a[0]) && sellPad(g, a[0])) { if (isPad(sel) && sel.pad === a[0]) unpick(); setRocks(); } }
    else if (op === 'again') { if (g.over || g.won) again(); }
  }
  function takeLead(n) {
    term = n; lead = true; pace = 1; asks = []; g.remote = false; for (const f of g.foes) if (f.d >= g.len - .4) f.d = g.len - .4; due = 0; tell(room, { asks });
  }
  function again() { if (!lead) return did('again'); round++; begin(g.m); g.seed = `${code}-${round}`; due = 0; }
  const send = off => { due = now() + EVERY; tell(room, { s: report(off) }); };

  // ---------- Every picture ----------
  function tick(dt) {
    if (call) waitFor(); if (!on) { if (mode === 'menu' && tab === 'team' && now() > beat) { beat = now() + 400; list(); if (ours && battles().some(b => b.code === ours)) join(ours); } return; } if (!room) return;
    me ||= self(room); const all = mates(), T = now(); if (!me) return;
    let top3 = null; for (const p of all) { const s = p.presence.s; if (s && s.code === code && Number.isInteger(s.term) && (!top3 || s.term > top3.presence.s.term || (s.term === top3.presence.s.term && p.peer < top3.peer))) top3 = p; }
    if (lead && top3 && top3.peer !== me && top3.presence.s.term >= term) { lead = false; was = null; heard = T; round = -1; tell(room, { s: null }); tell(lobby, { battle: null }); }      // somebody else went on with the battle while this game was away
    if (lead) {
      for (const p of all) if (p.peer !== me && Array.isArray(p.presence.asks)) for (const q of p.presence.asks.slice(0, 40)) if (Array.isArray(q) && Number.isInteger(q[0]) && q[0] > (acks[p.peer] || 0)) { acks[p.peer] = q[0]; try { carry(p.peer, q[1], q.slice(2)); } catch (e) { console.warn('Playing together: ' + e.message); } due = 0; }
      if (T >= due) { for (const k in acks) if (!all.some(p => p.peer === k)) delete acks[k]; send(); tell(lobby, { battle: { code, m: g.m, w: g.wave, n: all.length, by: text(players.now) } }); }
    } else {
      const s = top3 && top3.peer !== me ? top3.presence.s : null; if (s && s !== was) { was = s; heard = T; term = s.term; acks = { ...s.acks }; try { follow(s); } catch (e) { console.warn('Playing together: ' + e.stack); } }
      const ready = g.remote && !fresh, lost = !top3 || s?.off || T - heard > GONE;
      if (ready && lost && linked()) { const line = all.filter(p => p.peer !== top3?.peer && !p.presence.away), i = line.findIndex(p => p.peer === me); if (i >= 0 && T - heard > (top3 && !s?.off ? GONE : 300) + i * 1500) { takeLead(term + 1); say('The player who led the battle is away. It goes on from here.'); } }
      else if (!ready && T - joinedAt > 12000) { note = 'That battle has ended.'; return menu(); }
    }
    const at3 = JSON.stringify([mode === 'play' ? cur : -1, holding ? KINDS.indexOf(holding) : -1]); if (at3 !== pointed && T > beat) { beat = T + 120; pointed = at3; tell(room, { at: JSON.parse(at3) }); }
    crew(all, top3); door(all); if (room.media) cams.sync({ link: room.media, me, tell: patch => tell(room, patch), all: all.map((p, i) => ({ peer: p.peer, name: nameOf(p.peer, all), hue: COLORS[i % COLORS.length], cam: p.presence.cam })) });
  }
  function crew(all, top3) {             // the line of names under the top bar
    $('auto').hidden = $('autoup').hidden = !lead;      // both belong to whoever leads
    const wait3 = waiting(), other = lead && all.length < 2 && !g.over ? alone() : null, mine = other && (g.wave - other.w || (code < other.code ? 1 : -1)) > 0, key = JSON.stringify([all.map(p => [p.peer, p.presence.name, p.presence.away]), wait3, all.length, cutOff(), call && doing(), other && [other.code, other.by, mine, g.towers.length > 0]]); if (key === chips) return; chips = key; const box = $('crew3'); box.hidden = false;
    const row = all.map((p, i) => { const e = document.createElement('span'), dot = document.createElement('i'); dot.style.background = COLORS[i % COLORS.length]; e.className = p.presence.away ? 'away' : ''; e.append(dot, nameOf(p.peer, all) + (p.peer === me ? ' (you)' : '')); return e; });
    if (wait3 || all.length < 2) { const e = document.createElement('span'); e.textContent = wait3 ? (linked() ? 'Waiting for the battle…' : 'Connection lost. Trying again…') : cutOff() || !linked() ? 'Not connected to other players' : other && mine ? `${text(other.by) || 'Another player'} is also waiting and can join you` : 'Waiting for others to join'; row.push(e); }
    if (other && !mine) { const e = document.createElement('button'); e.textContent = `Join ${whose(other)}${g.towers.length ? ' and end this one' : ''}`; e.onclick = () => join(other.code); e.disabled = !!call; if (call) e.textContent = doing(); row.push(e); }      // only one of the two gets this button, or they would change places
    if (lobby.direct && !other && all.length < MOST && !wait3) { const e = document.createElement('button'); e.className = 'inv'; e.textContent = `Invite: ${code}`; e.setAttribute('aria-label', `Share the link to this battle, code ${code}`); e.onclick = share; row.push(e); }
    box.replaceChildren(...row);
  }
  // ---------- Letting others in ----------
  const said = yes => [...answers].filter(q => q[1] === yes).map(q => q[0]).slice(-8), letters = () => Array.from({ length: 8 }, () => KIND[Math.random() * 26 | 0]).join('');
  const knocks = () => room.peers().filter(p => !p.sameTab && !Number.isFinite(p.presence.since) && /^[a-z]{8}$/.test(p.presence.knock?.id) && !answers.has(p.presence.knock.id));
  function answer(p, yes) { answers.set(p.presence.knock.id, yes); if (yes) { allowed ||= new Set([me]); allowed.delete(p.peer); allowed.add(p.peer); } due = 0; send(); tell(room, { door: { yes: said(true), no: said(false) } }); }
  let doors = '';
  function door(all) {                     // the question for whoever leads: one player at a time
    const box = $('knock'), line = lead && !g.over ? knocks() : []; if (all.length >= MOST) { for (const p of line.splice(0)) answer(p, false); }
    const p = line[0], key = p ? p.presence.knock.id + line.length : ''; if (key === doors) return; doors = key; box.hidden = !p; if (!p) return;
    $('knockt').textContent = `${text(p.presence.knock.name) || 'Another player'} wants to join${line.length > 1 ? ` (${line.length - 1} more waiting)` : ''}`; $('knocky').onclick = () => answer(p, true); $('knockn').onclick = () => answer(p, false);
  }
  const leader = r => r.peers().filter(p => !p.sameTab && p.presence.s?.code === r.code && !p.presence.s.off).sort((a, b) => b.presence.s.term - a.presence.s.term)[0];
  async function knock(c, patient) {       // resolves to the battle's room once the lead has said yes, else to null. A patient one waits for a battle that hasn't started yet
    const mark = call = { code: c, id: letters(), by: '', patient, from: mode + code + on, at: 0, seen: now() }; list(); let r; const answer3 = new Promise(done => { mark.done = done; });
    try { r = await lobby.join(c); } catch (e) { if (call === mark) call = null; throw e; } r.code = c; if (call !== mark) { r.leave().catch(() => {}); return null; }
    mark.room = r; mark.seen = now(); tell(r, { knock: { id: mark.id, name: text(players.now) } }); return await answer3 ? r : null;
  }
  function hangUp(ok, why = '') { const c = call; if (!c) return; call = null; note = why; if (why && mode === 'play') say(why); if (!ok) { joining = false; turn++; c.room?.leave().catch(() => {}); } c.done(ok); if (mode === 'menu') { address(); list(); } }
  function waitFor() {
    const c = call, T = now(); if (c.from !== mode + code + on) return hangUp(false); if (!c.room) return;      // the player did something else meanwhile
    const p = leader(c.room); if (!p) { if (!c.patient && T - c.seen > (c.at ? GONE : 25000)) hangUp(false, c.at ? 'That battle has ended.' : 'That battle could not be reached. Try again.'); return; }
    const s = p.presence.s, door3 = p.presence.door, has = l => Array.isArray(l) && l.includes(c.id); c.seen = T; c.at ||= T; const by = text(p.presence.name) || 'the other player'; if (by !== c.by) c.by = by;
    if (has(door3?.yes)) hangUp(true); else if (has(door3?.no)) hangUp(false, Array.isArray(s.in) && s.in.length >= MOST ? 'That battle is full.' : `${by[0].toUpperCase() + by.slice(1)} didn't let you in.`); else if (T - c.at > 60000) hangUp(false, 'No answer yet. You can ask again.');
  }
  const doing = () => !call ? 'Connecting…' : call.by ? `Waiting for ${call.by} to let you in…` : call.patient ? `Battle ${call.code} isn't open yet. You'll join as soon as it is.` : 'Connecting…';

  // ---------- Codes and links ----------
  const pick = () => { let c; do c = String(10000 + Math.random() * 90000 | 0); while (battles().some(b => b.code === c)); try { sessionStorage.setItem('orbit-code', c); } catch {} return own = c; };
  const address = () => { if (lobby?.direct) history.replaceState(null, '', location.pathname + location.search + (on ? '#' + code : tab === 'team' ? '#' + (call?.patient ? call.code : own) : '')); }, link = c => location.origin + location.pathname + '#' + c;
  const waiting = () => on && !!room && !lead && (fresh || !g.remote || now() - heard > QUIET || !linked());
  function draw(near) {                    // whose tower is whose, and where the others point
    if (!on || !room || mode !== 'play' || film3.on) return; const all = mates(); if (all.length < 2) return;
    for (const t of g.towers) { if (!t.by) continue; const [x, y, ok] = tag(t.x, t.y - .78, t.z); if (!ok) continue; tx.fillStyle = 'rgba(4,8,14,.8)'; tx.beginPath(); tx.arc(x, y, 5.5, 0, TAU); tx.fill(); tx.fillStyle = colorOf(t.by, all); tx.beginPath(); tx.arc(x, y, 3.8, 0, TAU); tx.fill(); }
    for (const p of all) {
      if (p.peer === me || !Array.isArray(p.presence.at)) continue; const [i, k] = p.presence.at, r = g.rt.rocks[i]; if (!r || r.gone) continue; const [x, y, ok] = tag(r.x, r.y + r.r * .5, r.z); if (!ok) continue; const c = colorOf(p.peer, all);
      tx.strokeStyle = c; tx.lineWidth = 2; tx.beginPath(); tx.arc(x, y, Math.max(20, 1.1 * near(r)), 0, TAU); tx.stroke(); tx.font = '600 14px "Barlow Semi Condensed",sans-serif'; tx.textAlign = 'center'; tx.shadowColor = '#000'; tx.shadowBlur = 5; tx.fillStyle = c; const words = nameOf(p.peer, all) + (KINDS[k] ? `: ${TOWERS[KINDS[k]].name}` : ''), half3 = tx.measureText(words).width / 2 + 6; tx.fillText(words, Math.max(half3, Math.min(innerWidth - half3, x)), y + Math.max(20, 1.1 * near(r)) + 16); tx.shadowBlur = 0;
    }
  }

  // ---------- Coming and going ----------
  function enter(r, c) {
    allowed = null; answers.clear(); doors = ''; room = r; code = c; me = self(r); since = Date.now(); on = true; asks = []; acks = {}; was = null; chips = pointed = ''; joinedAt = heard = now();
    r.onPeers?.(() => {}, () => { if (room === r) { room = null; lead = true; g.remote = false; $('crew3').hidden = $('knock').hidden = true; cams.leave(); say('The connection to the others has ended. You can finish this battle alone.'); } });
    tell(r, { since, name: text(players.now), away: null, knock: null, door: null, cam: null, asks, s: null }); address();
  }
  async function start(work) {
    if (call?.patient) hangUp(false); if (joining || !lobby) return; const mark = ++turn; joining = true; note = ours = ''; list(); try { await work(); } catch (e) { note = e.code === 'limit_reached' ? 'No room for another battle right now. Try again in a moment.' : 'Could not connect. Try again.'; console.warn('Playing together: ' + (e.message || e.code)); } if (turn === mark) joining = false; list();
  }
  const host = m => start(async () => {
    if (!own || battles().some(b => b.code === own)) pick(); const c = own, r = await lobby.join(c); if (mode !== 'menu') { r.leave().catch(() => {}); return; }
    enter(r, c); allowed = new Set([me]); term = 1; round = 1; lead = true; begin(m); g.seed = `${code}-1`; eye.d = fit.d; due = 0; say('Others can join from Together in their menu. Build your first towers.');
  });
  const go = m => target ? join(target) : host(m);      // what the big button says
  const join = (c, patient) => start(async () => { const r = await knock(c, patient); if (!r) return; if (mode !== 'menu') { tab = 'team'; menu(); } enter(r, c); lead = false; term = 0; round = -1; fresh = false; });
  function leave() {
    cams.leave(); $('knock').hidden = true; doors = '';
    if (!on) return; if (code === own && room && mates().length > 1) pick(); if (lead && room && mates().length > 1) tell(room, { s: report(true) }); const r = room; room = null; on = lead = false; $('crew3').hidden = true; $('auto').hidden = $('autoup').hidden = false; tell(lobby, { battle: null }); setTimeout(() => r?.leave().catch(() => {}), 300); address();      // the last report has to get out first
  }
  function did(op, ...a) {
    if (!on) return; if (op === 'build') { const t = towerOn(g, a[1]); if (t) t.by = me; } if (lead) { due = 0; return; }
    asks.push([++seq, op, ...a.map(v => Number.isInteger(v) ? v : +v.toFixed(4))]); if (asks.length > 40) asks.shift(); asked = now(); tell(room, { asks });
  }
  function maySell(t) { if (!on || !room || !t.by || t.by === me || !here(t.by)) return true; say(`${nameOf(t.by)} built this one, so only ${nameOf(t.by)} can sell it.`); return false; }

  // ---------- The menu ----------
  function list() {
    const box = $('mates'); if (box.hidden) return; const every = battles(), games = every.slice(0, SHOWN);
    const off = cutOff(), more = others(), key = JSON.stringify([copied > now(), games.map(b => [b.code, b.m, b.w, b.n, b.by]), call && doing(), every.length, own, joining, note, players.now, off, more]); if (key === listed) return; listed = key; const el = (tag3, words, cls) => { const e = document.createElement(tag3); e.textContent = words; if (cls) e.className = cls; return e; }, out = [];
    out.push(el('h2', off ? lobby.direct ? 'Looking for other players' : 'Not connected to other players' : games.length ? 'Battles you can join' : 'No open battles yet'));
    for (const b of games) { const e = el('button', '', 'open'), t = el('b', text(b.by) ? `${text(b.by)}'s battle` : 'Open battle'), full = b.n >= MOST; t.append(el('small', `${MAPS[b.m].name}, ${b.w ? `wave ${b.w}` : 'about to start'}, ${b.n} of ${MOST} players`)); e.append(t, el('span', full ? 'Full' : 'Join')); e.disabled = full || (joining && !call?.patient); e.onclick = () => join(b.code); out.push(e); }
    if (every.length > SHOWN) out.push(el('small', `${every.length - SHOWN} more ${every.length - SHOWN === 1 ? 'battle is' : 'battles are'} open. To join a friend, ask for their code.`));
    if (off || !games.length) out.push(el('small', off ? lobby.direct ? 'Looking for the connection. If this stays, check your internet connection.' : 'This page connects only players who are signed in to Claude and invited to it. You can still play here alone.' : more ? `${more === 1 ? 'One other player has' : more + ' other players have'} this page open. Start a battle and they can join it.` : lobby.direct ? 'Nobody else is here right now. Send somebody the link to this page to play together.' : 'Nobody else is connected right now. This page connects only players who are signed in to Claude and invited to it.')); out.push(el('small', players.now ? `The others will see you as ${text(players.now)}.` : 'Pick a name above if the others should see it.'));
    if (lobby.direct && !off) { const e = el('button', copied > now() ? 'Link copied' : `Share your link, code ${own}`); e.onclick = share; out.push(e); }
    if (joining || note) { const e = el('small', joining ? doing() : note); e.setAttribute('role', 'status'); out.push(e); } if (call) { const e = el('button', 'Cancel'); e.onclick = () => hangUp(false); out.push(e); } box.replaceChildren(...out); $('start').disabled = $('own').disabled = joining && !call?.patient;
    const next = games.find(b => b.n === 1); target = next ? next.code : ''; put('start', next ? `Join ${whose(next)}` : 'Start a battle together'); $('own').hidden = !next;
  }
  async function share() {                // the address of this page: the device's own share sheet on a phone or tablet, the clipboard elsewhere
    const c = on ? code : own, url = link(c); if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: document.title, text: `Join my battle in Orbital Outpost. The code is ${c}.`, url }); } catch {} return; }
    let ok = true; try { await navigator.clipboard.writeText(url); } catch { ok = false; } if (on) return say(ok ? `Link copied. Or tell them the code: ${c}.` : `Tell them the code: ${c}. It is also in this page's address.`); if (ok) { copied = now() + 2500; note = ''; } else note = 'Copy the address from here: ' + url; list();
  }
// The number pad for a friend's code: buttons of the game's own, so that no keyboard slides over the screen. A real keyboard works as well.
  let typed = '';
  function pad(open = !$('codep').hidden) {
    $('codep').hidden = !open; $('codeb').setAttribute('aria-expanded', open); if (!open) typed = '';
    if (open && !typed) requestAnimationFrame(() => $('codek').lastElementChild?.scrollIntoView({ block: 'nearest' }));
    $('codei').replaceChildren(...Array.from({ length: 5 }, (_, i) => { const e = document.createElement('span'); e.textContent = typed[i] || ''; e.className = i === typed.length ? 'at' : ''; return e; })); $('codei').setAttribute('aria-label', typed ? [...typed].join(' ') : 'No digits yet');
  }
  function type(k) {
    if (k === 'Close') return pad(false); if (k === 'Delete') typed = typed.slice(0, -1); else if (typed.length < 5) typed += k; if (typed.length < 5) return pad(); const c = typed; pad(false);
    if (c === own && !battles().some(b => b.code === c)) { note = 'That is your own code. Give it to a friend and start a battle.'; return list(); } if (call?.patient) hangUp(false); join(c, true); address();
  }
  $('codek').append(...['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Close', '0', 'Delete'].map(k => { const e = document.createElement('button'); e.textContent = k; e.className = k.length > 1 ? 'word' : ''; e.onclick = () => type(k); return e; })); $('codeb').onclick = () => pad($('codep').hidden);
  addEventListener('keydown', e => { if ($('codep').hidden || $('codef').hidden || mode !== 'menu' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input')) return; const k = /^\d$/.test(e.key) ? e.key : { Backspace: 'Delete', Escape: 'Close' }[e.key]; if (k) { e.preventDefault(); e.stopImmediatePropagation(); type(k); } }, true);
  addEventListener('paste', e => { const c = (e.clipboardData?.getData('text') || '').match(/(?:^|\D)(\d{5})\D*$/)?.[1]; if (!c || $('codep').hidden || $('codef').hidden || mode !== 'menu') return; typed = ''; for (const k of c) type(k); });
  const heed = () => { const c = location.hash.slice(1); if (lobby.direct && CODE.test(c) && c !== (on ? code : call?.patient ? call.code : own)) location.reload(); };      // another battle's link opened in this same tab
  function menuPart() { const mine = tab === 'team'; if (mine) lobby?.wake?.(); $('tabt').hidden = !lobby; $('tabt').setAttribute('aria-pressed', mine); $('mates').hidden = $('codef').hidden = !mine; if (!mine) pad(false); $('own').hidden = true; if (!on) address(); $('start').disabled = false; listed = ''; list(); }
  addEventListener('visibilitychange', () => {
    if (!on || !room) return; const away = document.hidden; tell(room, { away: away || null }); if (away && lead && mates().length > 1) send(true); else heard = now();
  });
  addEventListener('pagehide', () => { if (on && lead && room) send(true); });
  (async () => { try { lobby = window.orbitRoom ? await window.orbitRoom() : window.claude?.use ? await window.claude.use('room') : null; } catch (e) { console.warn('Playing together: ' + e.message); } if (lobby && typeof lobby.join !== 'function') lobby = null;
    if (!lobby) return; while (typeof mode === 'undefined') await new Promise(r => setTimeout(r, 50));      // main.js comes right after this file
    try { own = sessionStorage.getItem('orbit-code') || ''; } catch {} if (!CODE.test(own)) pick(); addEventListener('hashchange', heed);
    if (lobby.direct && CODE.test(opened) && mode === 'menu') { tab = 'team'; menu(); if (opened === own) ours = opened; else join(opened, true); address(); }      // the same page loaded again goes back to its battle, if the others are still in it
    else if (mode === 'menu') store.get('tab', '') === 'team' ? (tab = 'team', menu()) : menuPart();
  })();
  return { tick, draw, did, host, go, leave, again, maySell, menu: menuPart, get on() { return on; }, get offered() { return !!lobby; }, get waiting() { return waiting(); }, get pace() { return on && !lead ? pace : 1; }, get lead() { return lead; } };
})();
