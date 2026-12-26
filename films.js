// Story films: full screen, before or after a mission. The narration and music are part of each video, so the game's own sound stops.
let filmOn = false, endFilm = null;
const filmFor = slot => Object.keys(FILMS).find(k => FILMS[k].slot === slot && FILMS[k].pack === story?.id), fetchFilm = slot => { const n = filmFor(slot); if (n && !FILMS[n].written) CrewCall.fetch(FILMS[n].url).catch(() => {}); };
const playFilm = (slot, done) => showFilm(filmFor(slot), done);
function showFilm(name, done) {          // always goes on to `done`: at the end, on skip, or when the video cannot play
  if (!name) return done(); if (FILMS[name].written) return tellFilm(name, done); const f = FILMS[name], box = document.getElementById('movie'), v = document.createElement('video'), cap = document.getElementById('fcap'), was = document.activeElement; let over = false, slow = 0;
  filmOn = true; v.playsInline = true; v.muted = mute; v.disablePictureInPicture = true; v.setAttribute('aria-label', f.title); cap.textContent = ''; box.classList.add('wait'); box.hidden = false; box.prepend(v); document.getElementById('fskip').focus({ preventScroll: true });
  endFilm = () => { if (over) return; over = true; clearTimeout(slow); endFilm = null; filmOn = false; v.pause(); v.removeAttribute('src'); v.load(); v.remove(); box.hidden = true; was?.focus?.({ preventScroll: true }); done(); };
  const wait = s => { clearTimeout(slow); slow = setTimeout(() => endFilm?.(), s * 1000); };   // never leaves a black screen
  v.onplaying = () => { sawFilm(name); clearTimeout(slow); box.classList.remove('wait'); }; v.onwaiting = () => wait(6); v.onended = v.onerror = () => endFilm?.();
  v.ontimeupdate = () => { const c = f.captions.filter(c => c[0] <= v.currentTime).at(-1), s = c ? `${c[1]}: ${c[2]}` : ''; if (cap.textContent !== s) cap.textContent = s; };
  wait(12); CrewCall.fetch(f.url).then(u => { if (over) return; v.src = u; return v.play(); }).catch(() => { if (over) return; v.muted = true; return v.play(); }).catch(() => { if (!over) endFilm(); });
}
// The web version carries no films, only their words (`written`, set by tools/release.js). They are told as a scene over the real map, and the archive keeps them.
const byName = n => Object.keys(CAST).find(k => CAST[k].name === n || CAST[k].name.split(' ').includes(n)) || 'marsh';
function tellFilm(name, done) { sawFilm(name); playScene(FILMS[name].captions.map((c, i) => [byName(c[1]), c[2], i % 2 ? 'station' : 'world']), done, { end: 'Next', told: true }); }
function openTold(n, from) {
  const f = FILMS[n], c = CAST[byName(f.captions[0][1])]; toldFrom = from; $('lore').style.setProperty('--hue', c.hue); put('ltitle', f.title); put('lkind', `Short story. ${c.name}`); $('ltext').replaceChildren(...f.captions.map(l => Object.assign(document.createElement('p'), { textContent: l[2] }))); $('ltext').scrollTop = 0;
  $('lore').hidden = false; $('lface').hidden = $('lnext').hidden = $('lwatch').hidden = true; $('lclose').focus({ preventScroll: true });
}
// Tales are short films between missions. `from` is how many missions must be finished first. None repeats until all the open ones have been seen.
const filmsSeen = () => store.get('films', []), sawFilm = n => { if (!filmsSeen().includes(n)) store.set('films', [...filmsSeen(), n]); if (FILMS[n].slot === 'tale') store.set('round', [...store.get('round', []).filter(x => x !== n), n]); reel(); };
const doneIn = id => id !== story?.id && STORIES.some(s => s.id === id) ? store.get(keyOf(id, 'tale'), { done: 0 }).done : progress.done;      // a tale waits for its own story; one from a pack without missions counts the story being played
function nextTale() {
  const open = Object.keys(FILMS).filter(n => !FILMS[n].written && FILMS[n].slot === 'tale' && FILMS[n].from <= doneIn(FILMS[n].pack)); let round = store.get('round', []);
  if (open.length && open.every(n => round.includes(n))) store.set('round', round = round.slice(-1));      // a new round, never starting with the one just seen
  const left = open.filter(n => !round.includes(n)), fresh = left.filter(n => !filmsSeen().includes(n)), from = fresh.length ? fresh : left; return from[Math.floor(Math.random() * from.length)];
}
const openerFor = slot => { const story = filmFor(slot); return story && !filmsSeen().includes(story) ? story : nextTale() || story; };
const playOpener = (slot, done) => showFilm(openerFor(slot), done);
// Every film seen so far can be watched again from the archive.
function reel() { const seen = Object.keys(FILMS).filter(n => !(FILMS[n].written && !FILMS[n].captions.length) && (filmsSeen().includes(n) || (FILMS[n].written && FILMS[n].slot === 'tale' && FILMS[n].from <= doneIn(FILMS[n].pack)))), box = document.getElementById('reel'); document.getElementById('reelt').hidden = !seen.length; if (seen.some(n => FILMS[n].written)) document.getElementById('reelt').textContent = 'Short stories'; box.replaceChildren(...seen.map(n => Object.assign(document.createElement('button'), { className: 'quest film', textContent: FILMS[n].title, onclick() { if (FILMS[n].written) return openTold(n, this); showFilm(n, () => [...box.children].find(b => b.textContent === FILMS[n].title)?.focus({ preventScroll: true })); } }))); }
reel();
// The archive plays the film that belongs to a record.
const filmOf = i => { const all = Object.values(FILMS).filter(f => !f.written && f.pack === story.id && f.record === LORE[i][2]); return all.find(f => f.slot === `ending-${store.get(mine('fate'), 0)}`) || all[0]; };   // the last record shows the ending the player chose
document.getElementById('lwatch').onclick = () => { talkers.lore.pause(true); playFilm(filmOf(record).slot, () => talkers.lore.pause(false)); };
document.getElementById('fskip').onclick = () => endFilm?.();
document.addEventListener('visibilitychange', () => { const v = filmOn && document.querySelector('#movie video'); if (v?.src) document.hidden ? v.pause() : v.play().catch(() => {}); });
addEventListener('keydown', e => { if (!filmOn) return; e.stopImmediatePropagation(); if (e.key === 'Escape') endFilm?.(); else if (e.key !== 'Enter' && e.key !== ' ') e.preventDefault(); }, true);
