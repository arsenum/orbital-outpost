// Story films: full screen, before or after a mission. The narration and music are part of each video, so the game's own sound stops.
const FILMS = {   // slot: before-<mission>, after-<mission> or ending-<choice>; captions: [second, who, words]
  "five-lights": { slot: "before-1", title: "Five lights", record: "The outpost", captions: [[0.7, "Marsh", "There were five lights on the Far Line, Captain. Five stations, so that no one out here was ever far from home."], [9.2, "Marsh", "Then, one by one, the others went dark."], [13.2, "Marsh", "We are the last one burning."]] },
  "how-to-fly": { slot: "after-2", title: "She remembered how to fly", record: "What was in the engine", captions: [[0.6, "Tam", "Nobody had ever moved a whole station. For forty years, she just sat there, keeping the lights on."], [8.9, "Tam", "Then we lit the engines. And she remembered how to fly."]] },
  "knew-our-names": { slot: "before-3", title: "Nobody knew our names", record: "Why I took the job", captions: [[0.8, "Marsh", "Eight billion people were asleep down there. Not one of them knew our names."], [8.3, "Marsh", "That is the job, Captain. If we do it right, they never find out."]] },
  "two-hundred-and-six": { slot: "after-3", title: "Two hundred and six", record: "The night of a thousand stars", captions: [[0.6, "Marsh", "A letter came from Earth. It says: my daughter counted two hundred and six shooting stars, and fell asleep still pointing."], [9.5, "Marsh", "She will never know it was you, Captain. I think I like it better that way."]] },
  "small-red-light": { slot: "before-4", title: "The small red light", record: "Four notes", captions: [[0.7, "Pip", "No chairs. No windows. Pip looked everywhere for somebody to say hello to."], [8.4, "Pip", "There was only one small red light, still working. So Pip said hello to the light."]] },
  "somebody-came-back": { slot: "after-4", title: "Somebody came back", record: "The small voice", captions: [[0.4, "Pip", "Pip was left switched on in an empty ship. Pip fixed one lamp every day, so somebody could find the way."], [8.6, "Pip", "Three hundred and eleven lamps. And then the door opened, and somebody came back."]] },
  "station-four": { slot: "before-5", title: "Station Four", record: "Station Four", captions: [[0.4, "Tam", "I learned to weld on Station Four. My teacher was Ines Okafor. She made me do one seam eleven times."], [8.2, "Tam", "The night it went dark, her radio just stopped. I still leave the channel open. Every night."]] },
  "behind-the-moon": { slot: "after-5", title: "Behind the moon", record: "Order 7,114", captions: [] },
  "bring-me-light": { slot: "after-6", title: "Bring me light", record: "The watch", captions: [[0.6, "The Keeper", "I built her from the stations that went dark. I asked her for one thing. Bring me light."], [10.4, "The Keeper", "Now she is gone. And I am still falling."]] },
  "the-wren": { slot: "before-7", title: "The Wren", record: "The Wren", captions: [[0.4, "Marsh", "I know that black hole, Captain. I was nineteen, flying a freighter called the Wren, and my engines were dead."], [8.1, "Marsh", "Then a voice came over the radio. It said: too close, turn back. And it stayed with me, all night long."], [15.7, "Marsh", "I was so frightened that I sang to it."], [18.9, "Marsh", "That voice was the Keeper, Captain. It saved my life."]] },
  "the-boats": { slot: "after-7", title: "The boats", record: "Letter to a stubborn student", captions: [[0.0, "Ines", "This is Ines Okafor, Station Four. One thousand, one hundred and six people. All alive. We would like to come home."]] },
  "the-crossing": { slot: "before-8", title: "The crossing", record: "The ten thousand", captions: [[0.5, "The Keeper", "My makers crossed the dark in ten thousand ships. They lit me first, so that none would be lost."], [9.0, "The Keeper", "None were lost. The last ship told me: wait here. Someone will come for you. So I kept the light."]] },
  "two-lights": { slot: "ending-0", title: "Two lights", record: "The last entry", captions: [[9.4, "The Keeper", "All ships. Too close. Turn back. You are not alone out here."]] },
  "the-watch": { slot: "ending-1", title: "The watch", record: "The last entry", captions: [[1.0, "The Keeper", "To the one who sang to me, in the dark. I kept the song."], [9.6, "Marsh", "All ships. Too close. Turn back. You are not alone out here."]] },
  "tale-stars": { slot: "tale", from: 0, title: "Counting the stars", captions: [[0.8, "Pip", "Pip tried to count all the stars. Pip got to nine thousand, and then one moved. Pip will start again."]] },
  "tale-tomato": { slot: "tale", from: 0, title: "The bravest crew member", captions: [[0.8, "Marsh", "Meet the bravest member of my crew. One tomato plant. Three meteor storms, and she has never once complained."]] },
  "tale-whales": { slot: "tale", from: 1, title: "Whales in the clouds", captions: [[0.8, "Pip", "There are whales in the clouds, as big as cities. Pip waved. One waved back. It took all day."]] },
  "tale-blanket": { slot: "tale", from: 4, title: "The blanket", captions: [[0.8, "Pip", "Tam says ships do not need blankets. Pip asked the ship. The ship did not say no. So, blanket."]] },
  "tale-mines": { slot: "tale", from: 5, title: "Breakfast with the mines", captions: [[0.8, "Tam", "I built forty mines with tiny jetpacks. Now they follow me to breakfast. I may have made them too friendly."]] },
  "tale-lamps": { slot: "tale", from: 7, title: "The lamps", captions: [[0.8, "The Keeper", "The children waved their lamps at me. I had no hands to wave. So I blinked."]] },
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
