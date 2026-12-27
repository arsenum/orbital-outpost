// Writes media.json into a folder that goes live: size and fingerprint of every video and surface picture, so that vault.js can keep them and knows when one changed.
// Usage: node media-list.js <folder>      release.js runs it by itself; any other way of building the site runs it on its output, last.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const KEPT = f => /\.mp4$/.test(f) || /^faces\/.*\.webp$/.test(f) || /^(skin-.*|blasts)\.jpg$/.test(f);
function list(folder) {
  const files = {}, walk = sub => { for (const e of fs.readdirSync(path.join(folder, sub), { withFileTypes: true })) { const f = sub ? `${sub}/${e.name}` : e.name; if (e.isDirectory()) walk(f); else if (KEPT(f)) { const b = fs.readFileSync(path.join(folder, f)); files[f] = [b.length, crypto.createHash('sha256').update(b).digest('hex').slice(0, 16)]; } } };
  walk(''); fs.writeFileSync(path.join(folder, 'media.json'), JSON.stringify({ files })); return Object.keys(files).length;
}
module.exports = list; if (require.main === module) console.log(list(process.argv[2]), 'files listed');
