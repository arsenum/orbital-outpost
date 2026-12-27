// Makes the folder that goes live: the game with the clips of each pack joined into a few files ("reels"), because a page may hold only 512 files.
// The clips of one mission share a reel, so they load together. The game also runs without this step, from the separate clips.
// "Ask the crew" is only in the iPad app, which is built from the game folder itself (Arsen, 2026-12-25: "ask is not core to game. conversations are"). Add the word ask at the end to bring it back to the page.
// The story films are not on the page either ("cinematics dont need to go on web page"): their words are told as a written scene instead. The word films brings them back.
// The page is full, so the newest crew conversations (packs/crew-talk-app) are only in the iPad app too (Arsen, 2026-12-26). The word talks brings them to the page.
// Usage: node release.js <game folder> <new empty folder> [folder with the small copies of the films and clips, made by small-films.py] [ask] [films] [talks]
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto'), [game, out, small, ...more] = process.argv.slice(2), ASK = more.includes('ask'), MOVIES = more.includes('films'), LEFT = ASK ? [] : ['talk.js', 'meaning.js', 'meaning.txt', 'examples.txt', 'guess.js'], SIZE = 3e6, FEW = 6e5;      // clips that are played one at a time and in any order share small files
const c = vm.createContext({ console }), tiny = f => small ? path.join(small, crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 20) + '.mp4') : f, read = f => fs.readFileSync(path.join(game, f), 'utf8');
vm.runInContext(read('sim.js') + '\n' + read('story.js').match(/const THANKS = \{[\s\S]*?\n\};/)[0] + '\n' + read('packs.js') + '\nthis.lineId = lineId;', c);
if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error(`${out} is not empty`);
fs.mkdirSync(path.join(out, 'packs'), { recursive: true });
const faces = fs.readdirSync(path.join(game, 'faces')).filter(f => f.endsWith('.webp')); fs.mkdirSync(path.join(out, 'faces')); for (const f of faces) fs.copyFileSync(path.join(game, 'faces', f), path.join(out, 'faces', f));      // the listening loops as pictures, see tools/faces.py
for (const f of fs.readdirSync(game)) if (!LEFT.includes(f) && !(f.startsWith('clip-idle-') && faces.includes(f.slice(5, -4) + '.webp')) && /\.(html|css|js|jpg|webp|mp3|mp4|txt|woff2)$/.test(f) && !/^(voice|face)-/.test(f)) fs.copyFileSync(/^clip-.*\.mp4$/.test(f) ? tiny(path.join(game, f)) : path.join(game, f), path.join(out, f));
if (ASK) fs.writeFileSync(path.join(out, 'meaning.txt'), require('zlib').gzipSync(Buffer.from(read('meaning.txt'), 'base64'), { level: 9 }).toString('base64'));      // the language model for questions, packed; talk.js unpacks it
const packs = JSON.parse(read('packs/index.json')); if (!more.includes('talks')) packs.packs = packs.packs.filter(p => p.id !== 'crew-talk-app'); if (!ASK) {
  const page = read('index.html'), list = "'meaning.js', 'talk.js', "; if (!page.includes(list)) throw new Error('index.html loads its scripts in another order'); packs.packs = packs.packs.filter(p => p.id !== 'ask-crew');
  fs.writeFileSync(path.join(out, 'index.html'), page.replace(list, '')); fs.writeFileSync(path.join(out, 'learn.js'), read('learn.js').trimEnd() + '\nconst talk = { tick() {}, see() {} };      // "Ask the crew" is only in the iPad app\n');
} fs.writeFileSync(path.join(out, 'packs/index.json'), JSON.stringify(packs));
for (const { id } of packs.packs) {
  const from = path.join(game, 'packs', id), to = path.join(out, 'packs', id), p = JSON.parse(fs.readFileSync(path.join(from, 'pack.json'), 'utf8')); fs.mkdirSync(to);
  const clips = new Set([...(p.clips || []), ...Object.values(p.cast || {}).flatMap(x => x.idles || []), ...Object.values({ ...p.comments, ...p.names?.lines }).flat().flatMap(v => [v, ...(v.then || [])]).map(v => v.clip)]), groups = [];
  for (const k of [...clips]) if (k.startsWith('idle-') && faces.includes(k + '.webp')) clips.delete(k);      // shown as pictures, so the video stays at home
  const most = p.missions || p.names ? SIZE * 2 : FEW * 2, take = ids => { let g = null, n = Infinity; for (const k of ids) { if (!clips.delete(k)) continue; const s = fs.statSync(tiny(path.join(from, `clip-${k}.mp4`))).size; if (n + s > most) { groups.push(g = []); n = 0; } g.push(k); n += s; } };
  for (const m of p.missions || []) { const ids = [], walk = l => { ids.push(l); for (const [, then] of l[4] || []) then.forEach(walk); }; [...(m.intro || []), ...Object.values(m.radio || {}), ...(m.outro || [])].forEach(walk); for (const o of m.orders || []) ids.push([o[1], o[3]]); JSON.stringify(m.lessons || [], (_, v) => { if (Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'string')) ids.push(v); return v; }); take(ids.map(l => 'line-' + c.lineId(l[0], l[1])).flatMap(k => [k, ...[...clips].filter(x => x.startsWith(k + '-'))])); }
  take([...clips]); p.reels = {};
  groups.forEach((g, i) => { let at = 0; const parts = g.map(k => { const b = fs.readFileSync(tiny(path.join(from, `clip-${k}.mp4`))); p.reels[k] = [i + 1, at, b.length]; at += b.length; return b; }); fs.writeFileSync(path.join(to, `reel-${i + 1}.mp4`), Buffer.concat(parts)); });
  for (const k in p.films || {}) { if (!MOVIES) { p.films[k].written = true; if (!p.films[k].captions.length) delete p.films[k]; continue; } const f = path.join(from, `film-${k}.mp4`); fs.copyFileSync(tiny(f), path.join(to, `film-${k}.mp4`)); }
  fs.writeFileSync(path.join(to, 'pack.json'), JSON.stringify(p)); console.log(id, groups.length, 'reels', groups.map(g => g.length).join(' '));
}
console.log('media.json', require('./media-list.js')(out), 'files');
