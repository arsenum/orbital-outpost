// Packs: stories, films, comments and names that can be added without changing the game. The format is described in packs/README.md.
const CAST = {
  marsh:  { name: 'Commander Marsh', role: 'Runs the outpost', hue: '#ff9a4a', pitch: 300 },
  tam:    { name: 'Tam Reyes', role: 'Engineer', hue: '#ffd04a', pitch: 420 },
  pip:    { name: 'Pip', role: 'Repair drone', hue: '#7dff9a', pitch: 900 },
  claudia: { name: 'Claudia', role: 'Station computer', hue: '#b9a8ff', pitch: 520 },
  keeper: { name: 'The Keeper', role: 'Unknown signal', hue: '#ff5a5a', pitch: 110 },
  ines:   { name: 'Ines Okafor', role: 'Station Four', hue: '#8fd8ff', pitch: 380 },
};
const PACK_FORMAT = 1, HOME = 'far-line';                // the newest format this game reads, and the story whose saves carry no pack name
const mapOf = m => MAPS.findIndex(x => x.name === m), lineId = (who, text) => { let h = 5381; for (const c of who + text) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h.toString(36); };   // names the video of a line

function checkPack(p, id) {                              // what is wrong with a pack, in words; an empty list means it can be used
  const bad = [], no = s => bad.push(s), text = s => typeof s === 'string' && s.length > 0, name = s => /^[a-z0-9-]+$/.test(s), list = a => Array.isArray(a), cast = { ...CAST, ...p?.cast }, thanks = k => THANKS[k] || cast[k]?.thanks;
  if (!p || typeof p !== 'object') return ['pack.json is not an object'];
  if (!(p.format >= 1)) no('format is missing'); else if (p.format > PACK_FORMAT) return [`it needs a newer game (format ${p.format})`];
  if (!name(p.id) || (id && p.id !== id)) no(`id "${p.id}" is not the name of its folder`); if (!text(p.title)) no('title is missing');
  for (const [k, c] of Object.entries(p.cast || {})) if (!name(k) || !text(c.name) || !/^#[0-9a-f]{6}$/i.test(c.hue) || !(c.idles || []).every(name)) no(`cast ${k}: needs a name, a hue like #ffb03a, and idles that are clip names`);
  const line = (l, at) => {
    if (!list(l) || !cast[l[0]] || !text(l[1])) return no(`${at}: "${l?.[1]}" needs a known speaker and words`);
    if (l[2] && !['station', 'world', 'gate', 'tower', 'guest'].includes(l[2])) no(`${at}: unknown camera ${l[2]}`); if (l[3] && (!FOES[l[3][0]] || !(l[3][1] > 0))) no(`${at}: unknown enemy ${l[3]}`);
    if (l[4]) { if (!list(l[4]) || l[4].length < 2 || l[4].length > 3) return no(`${at}: a choice has two or three buttons`); for (const [s, then] of l[4]) { if (!text(s) || !list(then)) no(`${at}: a choice needs a label and lines`); else then.forEach(x => line(x, `${at}, "${s}"`)); } }
  };
  if (p.missions && (!list(p.missions) || !p.missions.length)) no('missions is not a list with missions');
  else (p.missions || []).forEach((m, i) => {
    const at = `mission ${i + 1}`; if (!text(m.name)) no(`${at}: name is missing`); if (mapOf(m.map) < 0) no(`${at}: unknown map "${m.map}"`); if (!(m.coins > 0)) no(`${at}: coins is missing`);
    if (!list(m.waves) || !m.waves.length || !m.waves.every(w => list(w) && w.length && w.every(([k, n, s]) => FOES[k] && n > 0 && s > 0))) no(`${at}: a wave needs [enemy, how many, seconds] with known enemies`);
    for (const k of m.fresh || []) if (!TOWERS[k]) no(`${at}: unknown tower ${k}`);
    (m.intro || []).forEach(l => line(l, `${at} intro`)); (m.outro || []).forEach(l => line(l, `${at} outro`)); Object.values(m.radio || {}).forEach(l => line(l, `${at} radio`));
    if (m.guest) { const q = m.guest; if (!text(q.name) || !(q.limit >= 0) || !(q.need > 0)) no(`${at}: guest needs a name, limit (noise it can bear) and need (quiet seconds)`); [q.scared, ...(q.close || []), ...(q.away || [])].forEach(l => l && line(l, `${at} guest`)); }
    (m.asks || []).forEach(a => { const w = `${at} question after wave ${a.after}`; if (!(a.after > 0) || a.after >= m.waves.length || !name(a.set)) no(`${w}: needs after (not the last wave) and set (a name for the answer)`); [...(a.before || []), a.line].forEach(l => line(l, w)); if (!list(a.options) || a.options.length < 2 || a.options.length > 3 || !a.options.every(o => text(o.label) && name(o.value) && list(o.then))) no(`${w}: needs two or three options with label, value and then`); else a.options.forEach(o => [...o.then, ...Object.values(o.radio || {})].forEach(l => line(l, w))); });
    (m.orders || []).forEach(o => { if (!(o[0] > 0) || !cast[o[1]] || !TOWERS[o[2]] || !text(o[3])) no(`${at}: an order needs [wave, who, tower, words]`); else if (!thanks(o[1])) no(`${at}: ${o[1]} cannot ask for a tower without `+'`thanks`'+` in cast (three lines: built on the marked spot, built elsewhere, upgraded)`); });
  });
  (p.missions || []).forEach((m, i) => (m.lessons || []).forEach(l => {   // a decision in front of a wave, see learn.js
    const at = `mission ${i + 1} lesson before wave ${l.wave}`; if (!(l.wave > 1) || l.wave >= m.waves.length) no(`${at}: it cannot stand before the first or the last wave`);
    if (!list(l.plans) || l.plans.length !== 2 || !l.plans.every(q => cast[q.who] && thanks(q.who) && TOWERS[q.tower] && text(q.why))) no(`${at}: needs two plans with who, tower and why`); else l.plans.forEach(q => { line(q.say, at); line(q.picked, at); });
    if (l.guess?.of?.length !== 2 || !l.guess.of.every(k => m.waves[l.wave - 1]?.some(w => w[0] === k))) no(`${at}: guess.of needs two enemies from that wave`); else ['ask', 'right', 'wrong', 'tie'].forEach(k => line(l.guess[k], at));
    ['ask', 'hint', 'safe', 'hurt', 'better', 'same', 'both'].forEach(k => line(l[k], at));
    const c = l.challenge; if (c) { if (c.doubts?.length !== 2 || c.reasons?.length !== 2 || !c.reasons.every(r => r?.length === 2 && r.every(text))) no(`${at}: a challenge needs two doubts and two reasons for each plan`); else [...c.doubts, c.swap, c.held].forEach(q => line(q, at)); }
  }));
  if (p.missions && !p.missions.concat({ fresh: p.tools }).some(m => m.fresh?.length)) no('no mission gives the player a tower'); for (const k of p.tools || []) if (!TOWERS[k]) no(`tools: unknown tower ${k}`);
  (p.records || []).forEach(r => { if (!list(r) || !(r[0] >= 0) || !cast[r[1]] || !text(r[2]) || !text(r[3]) || !(r[4] ? list(r[4]) : p.epilogues?.length === 2)) no(`record "${r?.[2]}" needs [missions finished, who, title, kind, [paragraphs]], or two epilogues instead of the paragraphs`); });
  for (const [k, f] of Object.entries(p.films || {})) if (!name(k) || !text(f.title) || !list(f.captions) || !/^(before-\d+|after-\d+|ending-[01]|tale)$/.test(f.slot)) no(`film ${k}: needs a slot, a title and captions`);
  for (const c of p.clips || []) if (!name(c)) no(`clip ${c}: only a-z, 0-9 and -`);
  const versions = (o, at) => { for (const [k, a] of Object.entries(o || {})) if (!name(k) || !list(a) || !a.flatMap(v => [v, ...(v?.then || [])]).every(v => name(v.clip) && cast[v.who] && text(v.words))) no(`${at} ${k}: each version needs clip, who and words`); };
  versions(p.comments, 'comment'); if (p.names) { versions(p.names.lines, 'name line'); if (!list(p.names.codes) || !p.names.codes.every(name)) no('names: codes is missing'); }
  return bad;
}

// What is installed, and the story being played. A story's data keeps short names, because the rules read it in every battle.
const PACKS = [], STORIES = [], CLIP_AT = {}, FILMS = {};
let story = null, STORY = [], ORDERS = [], STORY_TOOLS = [], LORE = [], FATE = [], progress = { done: 0, stars: [] }, savedTale = null;
const keyOf = (id, k) => id === HOME ? k : `${id}:${k}`, mine = k => keyOf(story?.id || HOME, k);      // every story keeps its own progress, saved battle, ending and read records
const clipUrl = id => CLIP_AT[id] || `clip-${id}.mp4`;

function addPack(p) {
  const at = `packs/${p.id}/`; PACKS.push(p); for (const [k, c] of Object.entries(p.cast || {})) { CAST[k] = { role: '', pitch: 300, ...c, ...CAST[k] }; if (p.missions) CAST[k].home ||= p.id; }      // `home`: the story this character belongs to, where they call in by themselves
  for (const c of [...(p.clips || []), ...Object.values(p.cast || {}).flatMap(c => c.idles || []), ...Object.values({ ...p.comments, ...p.names?.lines }).flat().flatMap(v => [v, ...(v.then || [])]).map(v => v.clip)]) { const r = p.reels?.[c]; CLIP_AT[c] = r ? `${at}reel-${r[0]}.mp4#${r[1]}-${r[2]}` : `${at}clip-${c}.mp4`; }      // released packs hold many clips in one file
  for (const [k, f] of Object.entries(p.films || {})) FILMS[keyOf(p.id, k)] = { from: 0, ...f, pack: p.id, url: `${at}film-${k}.mp4` };
  if (p.missions) STORIES.push({ id: p.id, title: p.title, about: p.about || '', tools: p.tools || [], records: p.records || [], epilogues: p.epilogues || [], missions: p.missions.map(m => ({ hp: 1, fresh: [], intro: [], radio: {}, outro: [], ...m, m: mapOf(m.map) })) });
}
function useStory(id) {
  story = STORIES.find(s => s.id === id) || STORIES[0] || null; if (!story) return; store.set('story', story.id);
  STORY = story.missions; ORDERS = STORY.map(m => m.orders || []); STORY_TOOLS = STORY.map((_, i) => [...story.tools, ...STORY.slice(0, i + 1).flatMap(m => m.fresh)]); LORE = story.records; FATE = story.epilogues;
  progress = store.get(mine('tale'), { done: 0, stars: [] }); savedTale = store.get(mine('tsave'), null); if (savedTale && !STORY[savedTale.q]) savedTale = null;
}
async function loadPacks() {                             // a pack that is missing or wrong is left out; the game always starts
  const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
  let ids = []; try { ids = (await get('packs/index.json')).packs.filter(p => /^[a-z0-9-]+$/.test(p.id) && !(p.format > PACK_FORMAT)).map(p => p.id); } catch (e) { console.warn('No packs: ' + e.message); }
  for (const p of await Promise.all(ids.map(id => get(`packs/${id}/pack.json`).then(p => { const bad = checkPack(p, id); if (bad.length) throw new Error(bad.join('; ')); return p; }).catch(e => { console.warn(`Pack ${id} was left out. ${e.message}`); })))) if (p) addPack(p);
  useStory(store.get('story', HOME));
}
if (typeof document !== 'undefined') window.stageReady = Promise.all([window.stageReady, loadPacks()]);   // the loader waits for this
