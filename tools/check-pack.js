// Checks packs with the same rules the game uses, and that every video is there. Usage: node check-pack.js packs/<id> [packs/<id> ...]
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const c = vm.createContext({ console }); vm.runInContext(read('sim.js') + '\n' + read('story.js').match(/const THANKS = \{[\s\S]*?\n\};/)[0] + '\n' + read('packs.js') + '\nthis.checkPack = checkPack; this.lineId = lineId;', c);
let failed = false;
for (const dir of process.argv.slice(2)) {
  const id = path.basename(path.resolve(dir)); let p, bad, notes = []; try { p = JSON.parse(fs.readFileSync(path.join(dir, 'pack.json'), 'utf8')); bad = c.checkPack(p, id); } catch (e) { bad = [e.message]; }
  if (!bad.length) {
    const has = f => fs.existsSync(path.join(dir, f)), clips = new Set([...(p.clips || []), ...Object.values(p.cast || {}).flatMap(x => x.idles || []), ...Object.values({ ...p.comments, ...p.names?.lines }).flat().flatMap(v => [v, ...(v.then || [])]).map(v => v.clip)]);
    for (const k of clips) if (!has(`clip-${k}.mp4`)) bad.push(`clip-${k}.mp4 is missing`); for (const k in p.films || {}) if (!has(`film-${k}.mp4`)) bad.push(`film-${k}.mp4 is missing`);
    const used = new Set([...clips].map(k => `clip-${k}.mp4`).concat(Object.keys(p.films || {}).map(k => `film-${k}.mp4`))); for (const f of fs.readdirSync(dir)) if (f.endsWith('.mp4') && !used.has(f)) notes.push(`${f} is not used by pack.json`);
    const said = []; const walk = l => { said.push(l); for (const [, then] of l[4] || []) then.forEach(walk); }; for (const m of p.missions || []) { [...(m.intro || []), ...(m.outro || []), ...Object.values(m.radio || {})].forEach(walk); for (const o of m.orders || []) said.push([o[1], o[3]]); if (m.guest) [m.guest.scared, ...(m.guest.close || []), ...(m.guest.away || [])].filter(Boolean).forEach(walk); for (const a of m.asks || []) { [...(a.before || []), a.line].forEach(walk); for (const o of a.options) [...o.then, ...Object.values(o.radio || {})].forEach(walk); } }
    const mute = said.filter(l => !clips.has('line-' + c.lineId(l[0], l[1]))).length; if (mute) notes.push(`${mute} of ${said.length} lines have no video and will be text`);
    for (const l of said) if (p.cast?.[l[0]] && !p.cast[l[0]].idles?.length && clips.has('line-' + c.lineId(l[0], l[1]))) { bad.push(`${l[0]} speaks on video, so cast.${l[0]}.idles needs a listening loop`); break; }
    const titles = (p.records || []).map(r => r[2]); for (const [k, f] of Object.entries(p.films || {})) if (f.record && !titles.includes(f.record)) bad.push(`film ${k}: there is no record "${f.record}"`);
  }
  console.log(`${id}: ${bad.length ? 'NOT USABLE' : 'ok'}`); for (const b of bad) console.log('  - ' + b); for (const n of notes) console.log('  note: ' + n); failed ||= bad.length > 0;
}
process.exitCode = failed ? 1 : 0;
