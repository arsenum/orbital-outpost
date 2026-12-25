// Story films: full screen, before or after a mission. The narration and music are part of each video, so the game's own sound stops.
const FILMS = {   // slot: before-<mission>, after-<mission> or ending-<choice>; captions: [second, who, words]
  'five-lights': { slot: 'before-1', title: 'Five lights', record: 'The outpost', captions: [[.7, 'Marsh', 'There were five lights on the Far Line, Captain. Five stations, so that no one out here was ever far from home.'], [9.2, 'Marsh', 'Then, one by one, the others went dark.'], [13.2, 'Marsh', 'We are the last one burning.']] },
};
let filmOn = false, endFilm = null;
const filmFor = slot => Object.keys(FILMS).find(k => FILMS[k].slot === slot), fetchFilm = slot => { const n = filmFor(slot); if (n) CrewCall.fetch(`film-${n}.mp4`).catch(() => {}); };
function playFilm(slot, done) {          // always goes on to `done`: at the end, on skip, or when the video cannot play
  const name = filmFor(slot); if (!name) return done(); const f = FILMS[name], box = document.getElementById('movie'), v = document.createElement('video'), cap = document.getElementById('fcap'), was = document.activeElement; let over = false, slow = 0;
  filmOn = true; v.playsInline = true; v.muted = mute; v.disablePictureInPicture = true; v.setAttribute('aria-label', f.title); cap.textContent = ''; box.classList.add('wait'); box.hidden = false; box.prepend(v); document.getElementById('fskip').focus({ preventScroll: true });
  endFilm = () => { if (over) return; over = true; clearTimeout(slow); endFilm = null; filmOn = false; v.pause(); v.removeAttribute('src'); v.load(); v.remove(); box.hidden = true; was?.focus?.({ preventScroll: true }); done(); };
  const wait = s => { clearTimeout(slow); slow = setTimeout(() => endFilm?.(), s * 1000); };   // never leaves a black screen
  v.onplaying = () => { clearTimeout(slow); box.classList.remove('wait'); }; v.onwaiting = () => wait(6); v.onended = v.onerror = () => endFilm?.();
  v.ontimeupdate = () => { const c = f.captions.filter(c => c[0] <= v.currentTime).at(-1), s = c ? `${c[1]}: ${c[2]}` : ''; if (cap.textContent !== s) cap.textContent = s; };
  wait(12); CrewCall.fetch(`film-${name}.mp4`).then(u => { if (over) return; v.src = u; return v.play(); }).catch(() => { if (over) return; v.muted = true; return v.play(); }).catch(() => { if (!over) endFilm(); });
}
// The archive plays the film that belongs to a record.
const filmOf = i => Object.values(FILMS).find(f => f.record === LORE[i][2]);
document.getElementById('lwatch').onclick = () => { talkers.lore.pause(true); playFilm(filmOf(record).slot, () => talkers.lore.pause(false)); };
document.getElementById('fskip').onclick = () => endFilm?.();
document.addEventListener('visibilitychange', () => { const v = filmOn && document.querySelector('#movie video'); if (v?.src) document.hidden ? v.pause() : v.play().catch(() => {}); });
addEventListener('keydown', e => { if (!filmOn) return; e.stopImmediatePropagation(); if (e.key === 'Escape') endFilm?.(); else if (e.key !== 'Enter' && e.key !== ' ') e.preventDefault(); }, true);
