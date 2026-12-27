// Makes the folder for GitHub Pages: free play and playing together over an open link, with a direct connection (direct.js) in place of the claude.ai one.
// Given a folder made by tools/release.js, it is the whole game with its stories and crew videos, except the name packs: a player's name spoken aloud doesn't belong on an open page.
// Without one it holds no videos and nothing made from them: the crew are still portraits whose words are written, and the explosions do without the filmed fire. No packs, so no names and no stories.
// Usage: node tools/pages.js <new empty folder> [release folder]     Without a release folder it needs Python with Pillow for the portraits.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), game = path.join(__dirname, '..'), full = process.argv[3], out = path.resolve(process.argv[2]), read = f => fs.readFileSync(path.join(game, f), 'utf8'), put = (f, s) => fs.writeFileSync(path.join(out, f), s);
if (fs.existsSync(out) && fs.readdirSync(out).filter(f => f !== '.git').length) throw new Error(out + ' is not empty'); fs.mkdirSync(out, { recursive: true });
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('not found once: ' + a); return s.replace(a, () => b); };
const clean = t => t.replace(/Asked for by Arsen/g, 'Added').replace(/ ?\([^()]*\bArsen\b[^()]*\)/g, '').replace(/,? as Arsen asked/g, '').replace(/ Arsen wants [^,\n]*,/g, '').replace(/Arsen, [\d-]+: "[^"]*",? ?/g, '');      // remarks about who asked for what stay at home
const HEAD = '<title>Orbital Outpost</title>\n<meta name="description" content="A 3D tower defense game in open space for one to four players. Open the link, start a battle and defend one space station together.">\n<link rel="icon" href="icon-blaster.webp">', FIRST = '<script>try { localStorage.getItem(\'orbit-tab\') || localStorage.setItem(\'orbit-tab\', \'"team"\') } catch {}</script>';
// The version text is read from the clock, in Pacific time, so that it can't be mistyped.
const stamp = 'Together, ' + new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const dress = h => swap(h, "'team.js'", "'direct.js', 'team.js'").replace(/<title>.*?<\/title>/, HEAD).replace(/<meta name="claude:search".*?>\n?/, '').replace(/(<div id="ver">)[^<]*/, '$1' + stamp).replace('</section>\n<div id="lore"', () => '</section>\n' + FIRST + '\n<div id="lore"');
if (full) {
  fs.cpSync(full, out, { recursive: true }); for (const f of fs.readdirSync(out)) if (/\.(js|css)$/.test(f) && !f.includes('.min.')) put(f, clean(fs.readFileSync(path.join(out, f), 'utf8')));
  const packs = JSON.parse(fs.readFileSync(path.join(out, 'packs/index.json'), 'utf8')); for (const p of packs.packs) if (p.id.startsWith('name-')) fs.rmSync(path.join(out, 'packs', p.id), { recursive: true }); packs.packs = packs.packs.filter(p => !p.id.startsWith('name-')); put('packs/index.json', JSON.stringify(packs));
  for (const f of ['cams.js', 'team.js', 'style.css', 'direct.js']) put(f, clean(read(f))); fs.copyFileSync(path.join(game, 'trystero.min.js'), path.join(out, 'trystero.min.js')); put('.nojekyll', ''); let page = read('index.html'); for (const f of ['meaning.js', 'talk.js', 'soundlist.js', 'privacy.js']) if (!fs.existsSync(path.join(out, f))) page = swap(page, `, '${f}'`, ''); put('index.html', dress(page)); require('./media-list.js')(out); console.log('whole game,', packs.packs.length, 'packs'); process.exit();
}
fs.mkdirSync(path.join(out, 'faces')); fs.mkdirSync(path.join(out, 'packs'));
const page = read('index.html'), list = page.match(/for \(const f of \[(.*?)\]\) \{ await load/)[1], left = ['meaning.js', 'talk.js', 'soundlist.js', 'privacy.js'], files = [...new Set([...list.matchAll(/'([\w.]+\.js)'/g)].map(m => m[1]))].filter(f => !left.includes(f));
for (const f of [...files, 'style.css']) put(f, clean(read(f)));
for (const f of fs.readdirSync(game)) if (/^(icon|skin)-.*\.(webp|jpg)$/.test(f) || f === 'three.LICENSE.txt' || f === 'trystero.min.js') fs.copyFileSync(path.join(game, f), path.join(out, f));
put('direct.js', read('direct.js')); put('packs/index.json', '{"packs":[]}'); put('.nojekyll', '');
const ids = [...new Set(read('clips.js').match(/idle-(marsh|tam|pip|keeper)(-\d+)?/g))]; put('faces.js', `// Portraits instead of filmed loops.\nconst FACES = new Set(${JSON.stringify(ids)});\n`);
execFileSync('python3', ['-c', `
import sys
from PIL import Image
game, out, ids = sys.argv[1], sys.argv[2], sys.argv[3].split()
Image.new('RGB', (8, 12)).save(out + '/blasts.jpg')
for i in ids:
    a = Image.open(f"{game}/face-{i.split('-')[1]}.webp").convert('RGB').resize((256, 256), Image.LANCZOS); b = a.copy(); b.paste(tuple(255 - v for v in a.getpixel((0, 0))), (0, 0, 2, 2))
    a.save(f'{out}/faces/{i}.webp', save_all=True, append_images=[b], duration=5000, loop=0, quality=80, minimize_size=False, kmin=1, kmax=1)
`, game, out, ids.join(' ')]);
fs.appendFileSync(path.join(out, 'clips.js'), `
CrewCall.fetch = async () => {};      // this version has no videos: whoever would speak has the words written instead
let writing = 0;
talkers.battle.say = async (who, id, { words, still } = {}) => { if (!words || (still && !still())) return 'late'; const n = ++writing; talkers.battle.onturn(who, id); say(CAST[who].name + ': ' + words); await new Promise(r => setTimeout(r, 5000)); if (n === writing) talkers.battle.onturn(null, null); return 'played'; };
`);
fs.appendFileSync(path.join(out, 'learn.js'), "\nconst talk = { tick() {}, see() {} };      // \"Ask the crew\" is only in the iPad app\n");
let html = page; for (const f of left) html = swap(html, `, '${f}'`, ''); 
put('index.html', dress(html)); console.log(fs.readdirSync(out).length, 'entries');
