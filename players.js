// Who is playing. Names are typed in the menu and stay on this device. When the crew has videos that say a name, they are mixed in with the ordinary versions of a comment;
// for any other name the crew says "Captain". Videos are found by a code made from the name, so the game's files hold no list of names.
// NAMED_LINES and NAMED are written by crew-call/names/names.py.
const NAMED_LINES = {"hello": [["marsh", "Captain {name}, welcome aboard. The station is yours."], ["tam", "Hey, {name}! Good to see you. Towers are warmed up and ready."], ["pip", "{name} is here! {name} is here! Pip is so happy!"]], "wave": [["marsh", "Here they come, {name}. Make every shot count."]], "clear": [["tam", "That's all of them, {name}. Nice work out there."]], "praise": [["pip", "Did you see that? {name} is the best captain ever!"], ["marsh", "Outstanding shooting, {name}. The whole fleet will hear about this."]], "corehit": [["tam", "{name}, the core's been hit! We need more towers, quickly!"]], "needupgrade": [["tam", "{name}, we've got credits to spare. How about an upgrade?"]], "bossdown": [["marsh", "You did it, {name}! That mothership is finished!"]], "win": [["marsh", "The station is safe because of you, {name}. Thank you."]], "lose": [["tam", "We lost this one, {name}. Dust yourself off, we'll try again."]]};
const NAMED = {"46vhzy": {"id": "46vhzy", "has": ["hello", "hello-2", "hello-3", "wave", "clear", "praise", "praise-2", "corehit", "needupgrade", "bossdown", "win", "lose"]}};
const nameKey = n => n.normalize('NFKD').replace(/[^\p{L}]/gu, '').toLowerCase(), nameCode = n => lineId('', nameKey(n));   // Zoë, zoe and ZOE are the same name
const players = { list: store.get('players', []), now: store.get('player', ''), met: '', adding: false, open: false };
if (!players.list.includes(players.now)) players.now = players.list[0] || '';
const namedSet = () => players.now && nameKey(players.now) ? NAMED[nameCode(players.now)] : undefined;
function named(cue) {                                    // the versions of a comment that say this player's name
  const set = namedSet(); if (!set) return []; const say = NAMED_LINES[cue] || [];
  return say.map(([who, words], i) => ({ n: i ? `${cue}-${i + 1}` : cue, clip: `${cue}-for-${set.id}${i ? `-${i + 1}` : ''}`, who, words: words.replaceAll('{name}', players.now) })).filter(v => set.has.includes(v.n));
}
function greet() { if (players.met !== players.now && !g.foes.length && !tale.radio.length && named('hello').length) cue('hello'); }   // once a visit for each player, in a quiet moment; markHeard() notes that it played
function playAs(n) { players.now = n; store.set('player', n); store.set('players', players.list); players.adding = false; roll(); }
function roll(note = '') {                               // the "Who's playing?" part of the menu: one line, which opens to choose, add or remove a name
  const box = $('who'); box.replaceChildren(); const add = (tag, text, cls, on, to = box) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; if (on) e.onclick = on; to.append(e); return e; };
  if (!players.open) { const b = add('button', players.now ? `Playing as ${players.now}` : "Who's playing?", 'as', () => { players.open = true; players.adding = !players.list.length; roll(); $('newname')?.focus(); }); b.setAttribute('aria-expanded', 'false'); return; }
  add('h2', "Who's playing?"); const row = add('div', '', 'names');
  for (const n of players.list) add('button', n, '', () => playAs(n), row).setAttribute('aria-pressed', n === players.now);
  if (!players.adding && players.list.length < 8) add('button', 'Add player', '', () => { players.adding = true; roll(); $('newname').focus(); }, row);
  if (players.adding) {
    const f = add('form', '', 'newplayer'), i = add('input', '', '', null, f); add('button', 'Save', 'go', null, f); i.id = 'newname'; i.maxLength = 16; i.autocomplete = 'off'; i.placeholder = 'First name or nickname'; i.setAttribute('aria-label', 'First name or nickname');
    i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { players.adding = false; players.open = !!players.list.length; roll(); } };
    f.onsubmit = e => { e.preventDefault(); const n = i.value.trim().replace(/\s+/g, ' '); if (!nameKey(n)) { roll('Please use letters.'); return $('newname').focus(); } const old = players.list.find(p => nameKey(p) === nameKey(n)); if (!old) players.list.push(n); playAs(old || n); };
  }
  if (note) add('small', note).setAttribute('role', 'alert');
  else if (players.now && !players.adding) add('small', namedSet() ? `The crew knows you, ${players.now}.` : `The crew has no videos with ${players.now} in them yet, so they will say Captain.`);
  const end = add('div', '', 'names'); add('button', 'Done', '', () => { players.open = players.adding = false; roll(); }, end);
  if (players.now && !players.adding) add('button', `Remove ${players.now}`, 'drop', () => { players.list = players.list.filter(p => p !== players.now); playAs(players.list[0] || ''); }, end);
}
roll();
