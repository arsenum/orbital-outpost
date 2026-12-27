// Learning: the crew asks instead of tells. A mission may carry `lessons` (plain data in its pack), one for each wave that has a decision in front of it.
// One lesson: two people argue for different towers, the player picks, places it, guesses what will come closest, watches, looks back, and may change one thing and fly the wave again.
//   { wave, replaces: [orders asked for before these waves], plans: [{ who, tower, why, say, picked }, { ... }], ask, hint,
//     guess: { of: [enemy, enemy], ask, right, wrong, tie }, safe, hurt, better, same, both,
//     challenge: { doubts: [line, line], reasons: [[text, text], [text, text]], swap, held } }      every line is [who, words]
// The challenge is optional: someone doubts the plan that was picked, and the player gives a reason or changes plans. Each list has one entry for each plan.
// Explorer gets a marked asteroid and short words; Pilot finds the spot (a hint comes on request) and sees the numbers; with "off" the game is as it was.
const LEVELS = { explorer: ['Explorer', 'The crew helps you choose'], pilot: ['Pilot', 'You work it out yourself'], off: ['Classic', 'The crew tells you what to build'] };
const learn = (() => {
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
#learn{position:fixed;inset:0;z-index:15;display:grid;place-items:end center;padding:16px;background:linear-gradient(rgba(2,4,8,.1),rgba(2,4,8,.72))}#learn[hidden]{display:none}
#lpanel{position:relative;inset:auto;width:min(860px,100%);max-height:100%;overflow:auto;display:grid;grid-template-columns:200px minmax(0,1fr);gap:20px;padding:18px;border-color:color-mix(in srgb,var(--hue,#7dff9a) 45%,transparent)}
#lpanel.plain{grid-template-columns:minmax(0,1fr)}#lpanel.plain #ltalk{display:none}#ltalk{width:200px;height:200px;border-radius:6px;overflow:hidden;background:#0a0d12}
#lname{color:var(--hue,#7dff9a);font:600 17px/1.2 "Barlow Semi Condensed",sans-serif}#lwords{margin:4px 0 14px;font-size:20px;line-height:1.35;min-height:54px}
#lopts{display:grid;grid-template-columns:1fr 1fr;gap:10px}#lopts button{display:grid;grid-template-columns:62px minmax(0,1fr);gap:12px;align-items:center;text-align:left;padding:10px 12px;min-height:84px;border:2px solid var(--line)}
#lopts button.said{border-color:var(--h)}#lopts img,#lopts svg{width:62px;height:66px;object-fit:contain}#lopts b{display:block;font-size:19px;font-weight:600}#lopts i{display:block;font:500 14px/1.2 Barlow,sans-serif;color:var(--h,var(--dim))}#lopts small{display:block;font:500 15px/1.3 Barlow,sans-serif;margin-top:3px}
#lacts{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}#lacts button{min-height:44px;padding:0 16px}
#lsky{margin:0 0 12px}#lsky svg{display:block;width:100%;height:auto}#lsky p{margin:6px 0 0;font-size:15px;color:#c3ccd8}#lsky ol{margin:8px 0 0;padding-left:20px;font-size:15px}
.explorer #lwords{font-size:23px}.explorer #lopts b{font-size:23px}.explorer #lopts img,.explorer #lopts svg{width:84px;height:88px}.explorer #lopts button{grid-template-columns:84px minmax(0,1fr)}
#levels{margin-bottom:12px}#levels div{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}#levels button{padding:6px}#levels small{display:block;margin-top:6px;color:#c3ccd8;font-size:13px}
body.learning #cast{display:none}#lends{display:flex;justify-content:space-between;color:var(--dim);font-size:13px}
#lhint{pointer-events:auto;background:rgba(17,20,26,.88);border-color:var(--line)}#lhint[hidden],#levels[hidden]{display:none}
@media(max-width:780px){#learn{padding:6px}#lpanel{grid-template-columns:minmax(0,1fr);gap:10px;padding:12px}#ltalk{width:110px;height:110px}#lwords{font-size:18px;min-height:0;margin-bottom:10px}#lopts{gap:6px}#lopts button,.explorer #lopts button{grid-template-columns:minmax(0,1fr);justify-items:center;text-align:center;padding:8px;gap:4px}}` }));
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const talk = el('div', { id: 'ltalk' }), name = el('div', { id: 'lname' }), words = el('p', { id: 'lwords' }), sky = el('div', { id: 'lsky' }), opts = el('div', { id: 'lopts' }), acts = el('div', { id: 'lacts' });
  const panel = el('div', { id: 'lpanel', className: 'panel' }, talk, el('div', {}, name, words, sky, opts, acts)), box = el('div', { id: 'learn', hidden: true }, panel), hint = el('button', { id: 'lhint', hidden: true, textContent: 'Give me a hint' }), levels = el('div', { id: 'levels', hidden: true });
  words.setAttribute('aria-live', 'polite'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'The crew has a question'); document.body.append(box); $('order').after(hint); $('quests').before(levels);
  const api = { open: false }, call = CrewCall(talk, { url: clipUrl, cast: callCast, idles: LARGE, solo: true });
  let turn = 0, saves = {}, fetched = null;                 // saves: the battle as it was before the choice and before the wave, kept only while the page is open

  // ---------- Who is playing, and how much help they want ----------
  const who = () => typeof players === 'undefined' ? '' : players.now, level = () => { const all = store.get('levels', {}), l = all[who()]; return LEVELS[l] ? l : 'pilot'; };
  const setLevel = l => { const all = store.get('levels', {}); all[who()] = l; store.set('levels', all); api.menu(); };
  api.level = level;
  api.menu = () => {                       // the question on the start menu; only a story with lessons asks it
    levels.hidden = tab !== 'story' || !STORY.some(m => m.lessons?.length); const now = level();
    levels.replaceChildren(el('div', {}, ...Object.entries(LEVELS).map(([k, [t]]) => { const b = el('button', { textContent: t, onclick: () => setLevel(k) }); b.setAttribute('aria-pressed', k === now); return b; })), el('small', { textContent: `${LEVELS[now][0]}: ${LEVELS[now][1].toLowerCase()}.` }));
  };

  // ---------- The lesson in front of a wave. Its stage is saved with the battle, in g.L ----------
  const all = () => g.q === undefined || level() === 'off' ? [] : STORY[g.q].lessons || [];
  const next = () => all().find(l => l.wave === g.wave + 1), flying = () => g.L?.stage === 'run' && all().find(l => l.wave === g.wave && l.wave === g.L.wave);
  const state = l => g.L?.wave === l.wave ? g.L : (saves = {}, g.L = { wave: l.wave, stage: 'ask', tries: [] });
  const gift = k => { if ((g.gift || null) === k) return; const show = (k, s) => { $('c-' + k).querySelector('small').textContent = s; }; if (g.gift) show(g.gift, TOWERS[g.gift].cost); g.gift = k; if (k) show(k, 'Free'); };   // the next tower of this kind costs nothing
  const built = k => g.towers.filter(t => t.k === k).length, shape = () => g.towers.map(t => t.k + t.rock + t.l + (t.sp || 0)).sort().join();
  const copy = o => JSON.parse(JSON.stringify(o)), lines = l => [...l.plans.flatMap(p => [p.say, p.picked]), l.ask, l.hint, l.guess.ask, l.guess.right, l.guess.wrong, l.guess.tie, l.safe, l.hurt, l.better, l.same, l.both, ...(l.challenge ? [...l.challenge.doubts, l.challenge.swap, l.challenge.held] : [])];
  const cap = s => s[0].toUpperCase() + s.slice(1), many = k => FOES[k].name[1], planName = p => `${CAST[p.who].name.replace(/^(Commander|Captain|Doctor) /, '').replace(/^(?!The )(\S+) .*/, '$1')}'s plan`;

  api.hold = e => {                        // before a wave is called: true means "not yet"
    if (api.open) return true; if (flying()) { if (!busy(g)) look(flying()); else if (e?.isTrusted) say('Let this wave finish first. Then we look back at it together.'); return true; }
    const l = next(); if (!l) return false; if (busy(g)) { if (e?.isTrusted) say('Finish this wave first. The crew has a question for you.'); return true; }
    const s = state(l); if (s.stage === 'ask') { ask(l); return true; }
    if (s.stage === 'place') { say(`Build your ${TOWERS[l.plans[s.plan].tower].name.toLowerCase()} first.`); return true; }
    if (s.stage === 'guess') { guess(l); return true; }
    if (s.stage === 'change' && shape() === s.was && !e?.isTrusted) { say('Change one thing first, then start the wave.'); return true; }
    saves.wave = copy(pack()); s.stage = 'run'; s.lives = g.lives + g.spent; s.track = Object.fromEntries(l.guess.of.map(k => [k, { far: 0, through: 0, at: [] }])); return false;
  };
  api.see = e => {                         // every event of the battle passes here
    if (mode !== 'play') return; const l = flying();
    if (l && (e.e === 'pop' || e.e === 'bite')) { const t = g.L.track?.[e.k]; if (t) { const d = e.e === 'bite' ? 1 : Math.min(.99, Math.max(0, e.d / (g.len - .35))); t.far = Math.max(t.far, d); t.at.push(+d.toFixed(3)); if (e.e === 'bite') t.through++; } }
    if (e.e !== 'clear') return; const m = g; soon(m, l ? () => look(l) : () => { const n = next(); if (n && state(n).stage === 'ask') ask(n); });
    if (all().some(x => x.wave > g.wave) && fetched !== g.q) { fetched = g.q; fetchLines(...all().map(lines)); }
  };
  const soon = (m, go, tries = 0) => setTimeout(() => { if (g !== m || mode !== 'play' || g.over || tries > 60) return; if (tale.on || filmOn || paused || busy(g) || !$('end').hidden || holding) return soon(m, go, tries + 1); go(); }, tries ? 500 : 1300);
  api.lost = () => { const l = flying(); if (!l || !saves.wave) return false; look(l, true); return true; };   // the station fell in this wave: look back before the end screen
  api.skips = o => all().some(l => l.replaces?.includes(o[0]));   // requests that a lesson stands in for
  api.asks = () => {                       // the tower that was chosen: shows the request until it is built. True while the lesson has the floor
    const l = next(), s = l && g.L?.wave === l.wave && g.L; if (!s || s.stage !== 'place') { hint.hidden = true; gift(null); if (g.order?.lesson) g.order = null; return !!s && s.stage !== 'ask'; }
    const p = l.plans[s.plan], o = g.order;
    if (built(p.tower) > s.base) { const t = g.towers.at(-1), exact = o?.spot >= 0 && t.rock === o.spot; g.coins += ORDER_PAY; s.stage = s.guess === undefined ? 'guess' : 'ready'; g.order = null; hint.hidden = true; gift(null); if (exact) thank(p.who, 0); say(s.stage === 'guess' ? `${ORDER_PAY} credits for deciding. Start the wave when you are ready.` : 'Same wave, other plan. Start it when you are ready.'); keep(); return true; }
    gift(p.tower);
    if (!o?.lesson) g.order = { lesson: true, who: p.who, k: p.tower, up: false, raw: [l.wave, p.who, p.tower, ''], base: 1e9, spot: -1, note: 'Free, from the shuttle' };
    if (g.order.seen !== g.towers.length + (g.pads || 0) * 100) { g.order.seen = g.towers.length + (g.pads || 0) * 100; g.order.spot = level() === 'explorer' || s.hint > 1 ? suggest(g.order.raw) : -1; }
    hint.hidden = level() === 'explorer' || s.hint > 1 || $('order').hidden; return true;
  };
  hint.onclick = () => { const l = next(), s = g.L; if (!l || !s) return; s.hint = (s.hint || 0) + 1; if (s.hint === 1) { if (fitsCall(...l.hint)) radio(l.hint); else say(l.hint[1]); hint.textContent = 'Show me a good rock'; } else if (g.order) { g.order.seen = -1; hint.textContent = 'Give me a hint'; } };

  // ---------- The panel ----------
  function open() { api.open = true; turn++; action(false); holding = null; layStop(); unpick(); hush(); crew.next = null; talkers.battle.cut(); document.body.classList.add('learning'); paused = true; box.className = level(); box.hidden = false; call.start(); call.mute(mute); for (const e of [sky, opts, acts]) e.replaceChildren(); return turn; }
  function close() { api.open = false; turn++; call.stop(); box.hidden = true; document.body.classList.remove('learning'); paused = false; }
  const choose = (w, text) => { const id = lineId(w, text), clip = 'line-' + id; return !onCall(w) ? { who: w, words: text } : MORE[clip] ? version(clip, w, text) || { who: w, words: text } : { clip: LINES.has(id) && clip, who: w, words: text }; };   // a version not heard yet; without `clip` only the words are shown
  async function speak([w, text], mine, v = choose(w, text)) {   // the talking video when there is one, otherwise only the words: never a still face
    if (mine !== turn) return; const c = CAST[w]; text = v.words; panel.style.setProperty('--hue', c.hue); name.textContent = c.name; words.textContent = text; const only = () => { panel.classList.add('plain'); return new Promise(r => setTimeout(r, 1200 + text.length * 55)); };
    if (!v.clip) return only(); panel.classList.remove('plain'); const how = await call.say(w, v.clip, { weight: 9, ttl: 20 }); if (how === 'played' || how === 'cut') markHeard(v.clip); if (mine === turn && how !== 'played' && how !== 'cut') return only();
  }
  function card(icon, title, by, text, hue, on) { const b = el('button', { onclick: on }); b.style.setProperty('--h', hue || 'var(--dim)'); b.append(icon, el('span', {}, el('b', { textContent: title }), ...(by ? [el('i', { textContent: by })] : []), ...(text ? [el('small', { textContent: text })] : []))); opts.append(b); return b; }
  const act = (text, go, main) => { const b = el('button', { textContent: text, onclick: go, className: main ? 'go' : '' }); acts.append(b); return b; };
  const COLOR = ['#ffb04a', '#6fc3ff'], svg = s => { const t = el('template', { innerHTML: s }); return t.content.firstElementChild; };   // only drawings made here, never text from a pack
  const ROCK = c => `<path d="M-9 -4 L-3 -9 L6 -8 L10 -1 L7 7 L-2 9 L-9 4Z" fill="${c}"/><circle cx="-2" cy="-2" r="2" fill="#0006"/><circle cx="4" cy="3" r="1.6" fill="#0006"/>`, SHIP = c => `<path d="M11 0 L-6 -8 L-3 0 L-6 8Z" fill="${c}"/>`;
  const mark = (k, c) => FOES[k].rock ? ROCK(c) : SHIP(c), foeIcon = (k, i) => svg(`<svg viewBox="-14 -14 28 28" aria-hidden="true">${mark(k, COLOR[i])}</svg>`);

  async function ask(l) {                  // two plans, one choice
    const s = state(l), mine = open(); saves.ask = copy(pack());
    const cards = l.plans.map((p, i) => { const t = TOWERS[p.tower]; return card(el('img', { src: `icon-${p.tower}.webp`, alt: '' }), t.name, planName(p), level() === 'explorer' ? p.why : `${p.why} ${t.tip}.`, CAST[p.who].hue, () => l.challenge ? doubt(l, i) : pick(l, i)); });
    act('Hear it again', () => again()); cards[0].focus(); let round = 0; const again = async () => { const r = ++round, live = () => r === round && mine === turn; while (call.busy && live()) { call.cut(); await new Promise(f => setTimeout(f, 120)); }
      for (const [i, p] of l.plans.entries()) { if (!live()) return; cards.forEach((c, n) => c.classList.toggle('said', n === i)); await speak(p.say, mine); } if (!live()) return; cards.forEach(c => c.classList.remove('said')); speak(l.ask, mine); }; again(); s.stage = 'ask';
  }
  function doubt(l, i) {                   // a second look at the choice: give a reason for it, or change it. Both are good answers
    const mine = open(), c = l.challenge, p = l.plans[i], other = 1 - i, v = choose(...c.doubts[i]), hear = () => speak(c.doubts[i], mine, v);
    for (const [n, r] of c.reasons[i].entries()) card(el('img', { src: `icon-${p.tower}.webp`, alt: '' }), r, 'I still want this plan', '', CAST[p.who].hue, () => { pick(l, i); g.L.because = n; keep(); });
    act(`Change to ${planName(l.plans[other])}`, () => { pick(l, other, true); radio(c.swap); }); act('Hear it again', () => { if (!call.busy) hear(); }); opts.firstChild.focus(); hear();
  }
  function pick(l, i, quiet) { const s = state(l), p = l.plans[i]; close(); Object.assign(s, { stage: 'place', plan: i, base: built(p.tower), hint: 0 }); hint.textContent = 'Give me a hint'; if (!quiet) radio(p.picked); say(level() === 'explorer' ? `Tap the ${TOWERS[p.tower].name.toLowerCase()}, then the marked asteroid.` : `Your ${TOWERS[p.tower].name.toLowerCase()} is free. Where will it help most?`); keep(); }
  function guess(l) {                      // a prediction, which the look back is measured against
    const mine = open(); l.guess.of.forEach((k, i) => { const n = waveList(l.wave, g.q).reduce((n, [a, c]) => n + (a === k ? c : 0), 0); card(foeIcon(k, i), cap(many(k)), '', level() === 'explorer' ? '' : `${n} of them, speed ${FOES[k].speed}, hull ${FOES[k].hp}`, COLOR[i], () => { state(l).guess = i; state(l).stage = 'ready'; close(); keep(); $('next').click(); }); });
    opts.firstChild.focus(); speak(l.guess.ask, mine);
  }
  function outcome(l, s) { const [a, b] = l.guess.of.map(k => s.track[k]); return a.through && b.through ? -1 : a.through ? 0 : b.through ? 1 : Math.abs(a.far - b.far) < .03 ? -1 : a.far > b.far ? 0 : 1; }
  function strip(l, s) {                   // the flight path pulled straight: a mark where each enemy was stopped
    const W = 600, x = d => 70 + d * 440; let out = `<svg viewBox="0 0 ${W} 104" role="img" aria-hidden="true"><circle cx="548" cy="52" r="26" fill="#1c3550" stroke="#8cc2ff" stroke-width="2"/><circle cx="548" cy="52" r="9" fill="#8cc2ff"/>`;
    l.guess.of.forEach((k, i) => { const y = 30 + i * 46; out += `<line x1="70" y1="${y}" x2="${x(1)}" y2="${y}" stroke="#ffffff26" stroke-width="3"/><g transform="translate(34 ${y}) scale(1.5)">${mark(k, COLOR[i])}</g>`; [...s.track[k].at].sort((a, b) => a - b).forEach((d, n) => { out += d >= 1 ? `<path d="M${x(1) - 6} ${y - 7 + n % 3 * 5}l9 9m0 -9l-9 9" stroke="#ff5a5a" stroke-width="3"/>` : `<circle cx="${x(d).toFixed(1)}" cy="${y + (n % 3 - 1) * 5}" r="5" fill="${COLOR[i]}" fill-opacity=".8"/>`; }); });
    return svg(out + '</svg>');
  }
  const cells = n => n === 1 ? '1 core cell lost' : `${n || 'no'} core cells lost`;
  async function look(l, fell) {           // what happened, next to what was guessed
    const s = g.L, mine = open(), real = outcome(l, s), lost = s.lives - g.lives - g.spent, far = Math.max(...l.guess.of.map(k => s.track[k].far)), old = s.tries.at(-1), first = !s.tries.length, simple = level() === 'explorer';
    s.stage = 'over'; s.tries.push({ plan: s.plan, change: s.change || '', lost, far }); const other = 1 - s.plan, untried = !s.tries.some(t => t.plan === other) && !!saves.ask;
    const won = many(l.guess.of[Math.max(0, real)]), total = l.guess.of.map(k => `${cap(many(k))}: ${s.track[k].at.length - s.track[k].through} of ${s.track[k].at.length} stopped.`).join(' ');
    sky.append(strip(l, s), el('div', { id: 'lends' }, el('span', { textContent: 'They start here' }), el('span', { textContent: 'Our station' })), el('p', { textContent: `You guessed the ${many(l.guess.of[s.guess])}. ${real < 0 ? 'Both came just as close' : `The ${won} came closest`}. ${cap(cells(lost))}.` }), ...(simple ? [] : [el('p', { textContent: `Each dot is where one was stopped, and a red cross is one that got through. ${total}` })]));
    const why = l.challenge?.reasons[s.plan][s.because]; if (why) sky.append(el('p', { textContent: `Your reason was: “${why}”. Did it turn out that way?` }));
    if (s.tries.length > 1) sky.append(el('ol', {}, ...s.tries.map(t => el('li', { textContent: `${planName(l.plans[t.plan])}${t.change ? ', ' + t.change : ''}: ${cells(t.lost)}` }))), ...(simple ? [] : [el('p', { textContent: 'The enemies fly a little differently every time, so one try is a clue, not proof.' })]));
    const go = (save, change) => { const { tries, guess, plan, because } = s, m = copy(saves[save]); close(); load(m); if (fell) $('end').hidden = true; g.L = { wave: l.wave, stage: 'change', tries, guess, plan, because, change, was: '' }; g.L.was = shape(); return g.L; };
    const same = change => { go('wave', change); say(`Change one thing, then start wave ${l.wave} again.`); keep(); }, swap = () => { go('ask', '').because = undefined; pick(l, other, true); };
    if (lost > 0) { if (simple) act('Change one thing and try again', () => same('one change'), true); else { act('Build one more tower', () => same('one more tower'), true); act('Upgrade a tower', () => same('an upgrade')); act('Move a tower', () => same('a tower moved')); } }
    if (untried) act(`Try ${planName(l.plans[other])}`, swap, !lost); act(fell ? 'Stop here' : 'Carry on', () => { close(); keep(); if (fell) finish(false); }); acts.firstChild.focus();
    if (first) await speak(real < 0 ? l.guess.tie : real === s.guess ? l.guess.right : l.guess.wrong, mine); else await speak(lost < old.lost || (lost === old.lost && far < old.far - .05) ? l.better : !lost && !old.lost ? l.both : l.same, mine);
    if (lost > 0) speak(l.hurt, mine); else if (first && why) speak(l.challenge.held, mine); else if (untried) speak(l.safe, mine);
  }
  addEventListener('keydown', e => { if (api.open && !['Tab', 'Enter', ' '].includes(e.key)) e.stopImmediatePropagation(); else if (api.open && e.key !== 'Tab') e.stopPropagation(); }, true);
  call.stop(); return api;
})();

const talk = { tick() {}, see() {} };      // "Ask the crew" is only in the iPad app
