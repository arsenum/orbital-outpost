// Makes the folder for GitHub Pages: free play and playing together over an open link, with a direct connection (direct.js) in place of the claude.ai one.
// It holds no videos and nothing made from them: the crew are still portraits whose words are written, and the explosions do without the filmed fire. No packs, so no names and no stories.
// Usage: node tools/pages.js <new empty folder>     Needs Python with Pillow for the portraits.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), game = path.join(__dirname, '..'), out = path.resolve(process.argv[2]), read = f => fs.readFileSync(path.join(game, f), 'utf8'), put = (f, s) => fs.writeFileSync(path.join(out, f), s);
if (fs.existsSync(out) && fs.readdirSync(out).filter(f => f !== '.git').length) throw new Error(out + ' is not empty'); fs.mkdirSync(path.join(out, 'faces'), { recursive: true }); fs.mkdirSync(path.join(out, 'packs'));
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('not found once: ' + a); return s.replace(a, () => b); };
const page = read('index.html'), list = page.match(/for \(const f of \[(.*?)\]\) \{ await load/)[1], left = ['meaning.js', 'talk.js', 'soundlist.js', 'privacy.js'], files = [...new Set([...list.matchAll(/'([\w.]+\.js)'/g)].map(m => m[1]))].filter(f => !left.includes(f));
for (const f of [...files, 'style.css']) put(f, read(f).replace(/ ?\([^()]*\bArsen\b[^()]*\)/g, '').replace(/,? as Arsen asked/g, '').replace(/ Arsen wants [^,\n]*,/g, '').replace(/Arsen, [\d-]+: "[^"]*",? ?/g, ''));      // remarks about who asked for what stay at home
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
let html = page; for (const f of left) html = swap(html, `, '${f}'`, ''); html = swap(html, "'team.js'", "'direct.js', 'team.js'");
html = html.replace(/<title>.*?<\/title>/, '<title>Orbital Outpost Together</title>\n<meta name="description" content="A 3D tower defense game in open space for one to four players. Open the link, start a battle and defend one space station together.">\n<link rel="icon" href="icon-blaster.webp">').replace(/<meta name="claude:search".*?>\n?/, '').replace(/(<div id="ver">)[^<]*/, '$1' + (process.argv[3] || 'Together')).replace('</section>\n<div id="lore"', () => '</section>\n<script>try { localStorage.getItem(\'orbit-tab\') || localStorage.setItem(\'orbit-tab\', \'"team"\') } catch {}</script>\n<div id="lore"');
put('index.html', html); console.log(fs.readdirSync(out).length, 'entries');
