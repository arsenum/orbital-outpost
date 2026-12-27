// The archive: records of the story being played. Each one opens when a mission is finished: [missions finished, who recorded it, title, what it is, paragraphs].
const loreText = i => LORE[i][4] || FATE[store.get(mine('fate'), 0)] || FATE[0], loreOpen = i => progress.done >= LORE[i][0], loreRead = () => store.get(mine('lore'), []);
const loreNew = () => LORE.reduce((n, _, i) => n + (loreOpen(i) && !loreRead().includes(i)), 0), loreFrom = done => LORE.filter(l => l[0] === done && done).map(l => `"${l[2]}"`).join(' and ');
let SHELF = [], record = 0, toldFrom = null; talkers.lore = dial('lface', { solo: true });
function fillShelf() {                   // one button for each record of this story. Read records are remembered by their place in the list, so new ones go at its end
  SHELF = LORE.map((_, i) => i).sort((a, b) => LORE[a][0] - LORE[b][0]);
  $('shelf').replaceChildren(...SHELF.map(i => { const b = document.createElement('button'), dot = document.createElement('i'), note = document.createElement('small'); b.className = 'quest'; b.id = 'l' + i; b.style.setProperty('--hue', CAST[LORE[i][1]].hue); dot.style.background = 'var(--hue)'; note.id = 'ls' + i; b.append(dot, document.createElement('b'), note); b.onclick = () => openRecord(i); return b; }));
}
function shelf() { const seen = loreRead(); LORE.forEach((l, i) => { const ok = loreOpen(i), b = $('l' + i); b.disabled = !ok; b.querySelector('b').textContent = ok ? l[2] : 'Sealed record'; put('ls' + i, ok ? seen.includes(i) ? '' : 'New' : `Mission ${l[0]}`); }); const n = loreNew(); $('tabl').textContent = n ? `Archive (${n})` : 'Archive'; if (typeof reel === 'function') reel(); }
function openRecord(i) {
  record = i; const [, who, title, kind] = LORE[i], c = CAST[who]; $('lore').style.setProperty('--hue', c.hue); put('ltitle', title); put('lkind', `${kind}. ${c.name}`);
  $('ltext').replaceChildren(...loreText(i).map(t => Object.assign(document.createElement('p'), { textContent: t }))); $('ltext').scrollTop = 0;
  const seen = loreRead(); if (!seen.includes(i)) store.set(mine('lore'), [...seen, i]); shelf(); $('lore').hidden = false; $('lface').hidden = !IDLES[who]; if (IDLES[who]) { talkers.lore.pause(false); talkers.lore.focus(who); } $('lnext').hidden = nextRecord() < 0; $('lwatch').hidden = !filmOf(i); $('lclose').focus({ preventScroll: true });
}
const nextRecord = () => SHELF.slice(SHELF.indexOf(record) + 1).find(loreOpen) ?? -1;
function closeRecord() { if ($('lore').hidden) return; $('lore').hidden = true; talkers.lore.pause(true); (toldFrom || $('l' + record)).focus({ preventScroll: true }); toldFrom = null; }
document.getElementById('lnext').onclick = () => openRecord(nextRecord()); document.getElementById('lclose').onclick = closeRecord;
document.getElementById('lore').onclick = e => { if (e.target.id === 'lore') closeRecord(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !filmOn && !$('lore').hidden) { e.stopImmediatePropagation(); closeRecord(); } }, true);
