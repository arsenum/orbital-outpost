// Story films: full screen, before or after a mission. The narration and music are part of each video, so the game's own sound stops.
const FILMS = {   // slot: before-<mission>, after-<mission> or ending-<choice>; captions: [second, who, words]
  "five-lights": { slot: "before-1", title: "Five lights", record: "The outpost", captions: [[0.7, "Marsh", "There were five lights on the Far Line, Captain. Five stations, so that no one out here was ever far from home."], [9.2, "Marsh", "Then, one by one, the others went dark."], [13.2, "Marsh", "We are the last one burning."]] },
  "two-hundred-and-six": { slot: "after-3", title: "Two hundred and six", record: "The night of a thousand stars", captions: [[0.6, "Marsh", "A letter came from Earth. It says: my daughter counted two hundred and six shooting stars, and fell asleep still pointing."], [9.5, "Marsh", "She will never know it was you, Captain. I think I like it better that way."]] },
  "somebody-came-back": { slot: "after-4", title: "Somebody came back", record: "The small voice", captions: [[0.4, "Pip", "Pip was left switched on in an empty ship. Pip fixed one lamp every day, so somebody could find the way."], [8.6, "Pip", "Three hundred and eleven lamps. And then the door opened, and somebody came back."]] },
  "station-four": { slot: "before-5", title: "Station Four", record: "Station Four", captions: [[0.4, "Tam", "I learned to weld on Station Four. My teacher was Ines Okafor. She made me do one seam eleven times."], [8.2, "Tam", "The night it went dark, her radio just stopped. I still leave the channel open. Every night."]] },
  "behind-the-moon": { slot: "after-5", title: "Behind the moon", record: "Order 7,114", captions: [] },
  "the-wren": { slot: "before-7", title: "The Wren", record: "The Wren", captions: [[0.4, "Marsh", "I know that black hole, Captain. I was nineteen, flying a freighter called the Wren, and my engines were dead."], [8.1, "Marsh", "Then a voice came over the radio. It said: too close, turn back. And it stayed with me, all night long."], [15.7, "Marsh", "I was so frightened that I sang to it."], [18.9, "Marsh", "That voice was the Keeper, Captain. It saved my life."]] },
  "the-boats": { slot: "after-7", title: "The boats", record: "Letter to a stubborn student", captions: [[0.0, "Ines", "This is Ines Okafor, Station Four. One thousand, one hundred and six people. All alive. We would like to come home."]] },
  "the-crossing": { slot: "before-8", title: "The crossing", record: "The ten thousand", captions: [[0.5, "The Keeper", "My makers crossed the dark in ten thousand ships. They lit me first, so that none would be lost."], [9.0, "The Keeper", "None were lost. The last ship told me: wait here. Someone will come for you. So I kept the light."]] },
  "two-lights": { slot: "ending-0", title: "Two lights", record: "The last entry", captions: [[9.4, "The Keeper", "All ships. Too close. Turn back. You are not alone out here."]] },
  "the-watch": { slot: "ending-1", title: "The watch", record: "The last entry", captions: [[1.0, "The Keeper", "To the one who sang to me, in the dark. I kept the song."], [9.6, "Marsh", "All ships. Too close. Turn back. You are not alone out here."]] },
};
let filmOn = false, endFilm = null;
const filmFor = slot => Object.keys(FILMS).find(k => FILMS[k].slot === slot), fetchFilm = slot => { const n = filmFor(slot); if (n) CrewCall.fetch(`film-${n}.mp4`).catch(() => {}); };
const playFilm = (slot, done) => showFilm(filmFor(slot), done);
function showFilm(name, done) {          // always goes on to `done`: at the end, on skip, or when the video cannot play
  if (!name) return done(); const f = FILMS[name], box = document.getElementById('movie'), v = document.createElement('video'), cap = document.getElementById('fcap'), was = document.activeElement; let over = false, slow = 0;
  filmOn = true; v.playsInline = true; v.muted = mute; v.disablePictureInPicture = true; v.setAttribute('aria-label', f.title); cap.textContent = ''; box.classList.add('wait'); box.hidden = false; box.prepend(v); document.getElementById('fskip').focus({ preventScroll: true });
  endFilm = () => { if (over) return; over = true; clearTimeout(slow); endFilm = null; filmOn = false; v.pause(); v.removeAttribute('src'); v.load(); v.remove(); box.hidden = true; was?.focus?.({ preventScroll: true }); done(); };
  const wait = s => { clearTimeout(slow); slow = setTimeout(() => endFilm?.(), s * 1000); };   // never leaves a black screen
  v.onplaying = () => { sawFilm(name); clearTimeout(slow); box.classList.remove('wait'); }; v.onwaiting = () => wait(6); v.onended = v.onerror = () => endFilm?.();
  v.ontimeupdate = () => { const c = f.captions.filter(c => c[0] <= v.currentTime).at(-1), s = c ? `${c[1]}: ${c[2]}` : ''; if (cap.textContent !== s) cap.textContent = s; };
  wait(12); CrewCall.fetch(`film-${name}.mp4`).then(u => { if (over) return; v.src = u; return v.play(); }).catch(() => { if (over) return; v.muted = true; return v.play(); }).catch(() => { if (!over) endFilm(); });
}
// Tales are short films between missions. `from` is how many missions must be finished first. None repeats until all the open ones have been seen.
const filmsSeen = () => store.get('films', []), sawFilm = n => { if (!filmsSeen().includes(n)) store.set('films', [...filmsSeen(), n]); if (FILMS[n].slot === 'tale') store.set('round', [...store.get('round', []).filter(x => x !== n), n]); reel(); };
function nextTale() {
  const open = Object.keys(FILMS).filter(n => FILMS[n].slot === 'tale' && FILMS[n].from <= progress.done); let round = store.get('round', []);
  if (open.length && open.every(n => round.includes(n))) store.set('round', round = round.slice(-1));      // a new round, never starting with the one just seen
  const left = open.filter(n => !round.includes(n)), fresh = left.filter(n => !filmsSeen().includes(n)), from = fresh.length ? fresh : left; return from[Math.floor(Math.random() * from.length)];
}
const openerFor = slot => { const story = filmFor(slot); return story && !filmsSeen().includes(story) ? story : nextTale() || story; };
const playOpener = (slot, done) => showFilm(openerFor(slot), done);
// Every film seen so far can be watched again from the archive.
function reel() { const seen = Object.keys(FILMS).filter(n => filmsSeen().includes(n)), box = document.getElementById('reel'); document.getElementById('reelt').hidden = !seen.length; box.replaceChildren(...seen.map(n => Object.assign(document.createElement('button'), { className: 'quest film', textContent: FILMS[n].title, onclick() { showFilm(n, () => [...box.children].find(b => b.textContent === FILMS[n].title)?.focus({ preventScroll: true })); } }))); }
reel();
// The archive plays the film that belongs to a record.
const filmOf = i => { const all = Object.values(FILMS).filter(f => f.record === LORE[i][2]); return all.find(f => f.slot === `ending-${store.get('fate', 0)}`) || all[0]; };   // the last record shows the ending the player chose
document.getElementById('lwatch').onclick = () => { talkers.lore.pause(true); playFilm(filmOf(record).slot, () => talkers.lore.pause(false)); };
document.getElementById('fskip').onclick = () => endFilm?.();
document.addEventListener('visibilitychange', () => { const v = filmOn && document.querySelector('#movie video'); if (v?.src) document.hidden ? v.pause() : v.play().catch(() => {}); });
addEventListener('keydown', e => { if (!filmOn) return; e.stopImmediatePropagation(); if (e.key === 'Escape') endFilm?.(); else if (e.key !== 'Enter' && e.key !== ' ') e.preventDefault(); }, true);
