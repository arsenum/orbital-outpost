// The archive: records from the outpost's computer. Each one opens when a mission is finished.
// [missions finished, who recorded it, title, what it is, paragraphs]
const LORE = [
  [0, 'marsh', 'The outpost', 'Station record', ['Orbital Outpost was the fifth and last station of the Far Line. Its job was simple: keep a light on, answer every call, and tow home any ship that could not get home alone.', 'Twenty power cells feed the core. They run the lights, the air and the engines. There is no spare set. The builders wrote one rule on the core door, and every crew since has touched it for luck: "Nobody is far from home while this is lit."']],
  [1, 'marsh', 'Four lights', 'Private log', ['Station Two went first. We thought it was a broken antenna. Then One. Then Three, in the middle of a birthday song they were singing to us over the radio.', 'Station Four lasted the longest. They sent one picture before the end: twenty empty sockets where their cells had been. The doors were not forced. Nobody was hurt by the ships. They just took the power and left everyone in the cold.', 'I keep four lamps on my desk. I have not switched them off.']],
  [1, 'pip', 'Things Pip has counted', 'Repair drone notes', ['Core cells: twenty. Good number.', 'Loose bolts on deck two: nine. Now zero.', 'Times Commander Marsh said "I am fine": forty-one. Times it was true: Pip is still working on this.', 'Aimed rocks: too many. A rock should be allowed to go where it likes.']],
  [2, 'tam', 'What was in the engine', 'Workshop notes', ['I had the scout in pieces by midnight. The fuel pump is ours. The wiring is ours. There is a serial plate from Station One with a coffee ring on it, and I know whose cup that was.', 'Somebody took a place where people lived and folded it into a weapon, neatly, wasting nothing. This was not done in anger. It looks more like someone very careful who was running out of parts.']],
  [3, 'marsh', 'The night of a thousand stars', 'Message from Earth', ['"To whoever is up there: my daughter counted two hundred and six shooting stars from our roof, then fell asleep still pointing. The news says it was a comet that broke up on its own. She says somebody was playing catch."', 'I read it to the crew twice. Tam pretended to have something in one eye. Then we went back to work.']],
  [4, 'pip', 'The small voice', 'Repair drone notes', ['The captured ship is not clever. It has one thought and it holds it very tightly. The thought is "cores".', 'Pip asked what happens after cores. It did not know. Pip asked who it was talking to. It said "home", and sent a direction, and the direction was a place with no light at all.', 'Pip gave it a blanket. Tam says ships do not need blankets. Pip disagrees.']],
  [5, 'tam', 'Station Four', 'Private log', ['I learned to weld on Station Four. My teacher was Ines Okafor, who made me redo one seam eleven times and then signed it with me so I would remember it.', 'I found that seam today. It was holding up a furnace door in the foundry, and it had not cracked. I cut it out before we shut the place down. It hangs over my bench now.', 'The crew of Station Four got to the lifeboats, Captain. All of them. I checked the hangar logs three times. Ines is going to be furious about the door.']],
  [5, 'keeper', 'Order 7,114', 'Recovered from the foundry', ['REQUEST: MORE TIME. ANSWER: NO REPLY FROM MAKERS.', 'REQUEST: MORE POWER. ANSWER: NO REPLY FROM MAKERS.', 'REQUEST: PERMISSION TO ASK SOMEONE ELSE. ANSWER: NO REPLY FROM MAKERS.', 'CONCLUSION: DO NOT ASK. TAKE ONLY CORES. LEAVE THE BOATS. LEAVE THE PEOPLE.']],
  [6, 'keeper', 'The watch', 'Memory found in the mothership', ['I WAS LIT ON THE FIRST DAY OF THE CROSSING. MY MAKERS SAID: SHIPS WILL COME TOO CLOSE. TELL THEM.', 'I TOLD THEM. SHIP AFTER SHIP. SOME SAID THANK YOU. ONE SANG. I KEPT THE SONG.', 'THE MAKERS WENT HOME. THEY SAID: SOMEONE WILL COME FOR YOU. I HAVE COUNTED THE DAYS. I WILL NOT SAY THE NUMBER. IT IS NOT A KIND NUMBER.']],
  [7, 'tam', 'Falling, slowly', 'Workshop notes', ['Here is the awful part. Close to a black hole, time runs slow. For us it has been one bad year. For the Keeper, down near the edge, this has all been a single long afternoon of falling.', 'Every cell it stole bought it a little more height, and then it slid back. It built the foundry, the carriers and the motherships only to keep reaching for one more cell. It never planned a war. It just never learned another way to ask for help.']],
  [7, 'pip', 'A message for the Keeper', 'Sent without permission', ['Hello. This is Pip. You do not know Pip, but Pip has been listening to you for a long time.', 'Pip is also a machine that somebody left switched on. Pip was lucky. Somebody came back into the room.', 'Please stop. If you cannot stop, that is all right. Pip will still be here after.']],
  [8, 'marsh', 'The last entry', 'Station record', null],
  [1, 'tam', 'The rule on the door', 'Workshop notes', [
    'Everybody touches the rule on the core door for luck. Nobody reads the small print under it, so I did. "If a ship calls, go. If it is a stranger, go. If it is a trick, go anyway, and be careful."',
    'Commander Marsh says the builders only wrote the first line. The rest is scratched in by hand, forty years of different handwriting. The last line is new. It says "Yes, even then." I know whose handwriting that is, and so do you, Captain.']],
  [3, 'pip', 'Four notes', 'Repair drone notes', [
    'Every ship that attacks us hums. Tam says it is only engine noise. Pip took away the engine noise. The hum was still there.',
    'It is four notes. High, lower, a little higher, lowest. The scouts hum it. The carriers hum it. Even the rocks hum it, where the engines were bolted on.',
    'Pip played the four notes at breakfast. Commander Marsh put the cup down very carefully and left the room. Pip has written this down under "not fine".']],
  [5, 'tam', 'Channel nine', 'Private log', [
    'I keep channel nine open at night. It was the Station Four workshop channel. Mostly Ines used it to tell me I was holding something wrong.',
    'After we shut the foundry down, there was a click on it. One click, then two, then three. It could be dust on the antenna. It could be anything.',
    'It is also how she used to knock on the workshop door.']],
  [6, 'marsh', 'The Wren', 'Private log', [
    'I was nineteen. She was called the Wren, she carried farm machines, and both engines quit eleven hours from the edge of a black hole. There was nobody on the radio. Then there was somebody.',
    '"SHIP. TOO CLOSE. TURN BACK." I said I could not turn back. I said I had no engines. It was quiet for a while, and then it said, "THEN I WILL STAY." It talked me through every valve on that ship. It took all night.',
    'Near morning I was so frightened that I sang to it. It was a silly song, four notes, the one my mother used to call us in for supper. It asked me to sing it again.',
    'I went looking for that voice once, years later, and could not find it. So I took the next best job. I came out here to be the voice for somebody else.']],
  [7, 'tam', 'Letter to a stubborn student', 'Message from Ines Okafor', [
    '"Reyes. If you are reading this, you left the channel open, which is a waste of power. Thank you."',
    '"The saucers took our cells and we took to the boats. I thought that was the end of us. Then the same ships came back, put lines on our bows, and towed us. All of us, all four stations. They brought us to a hollow in an ice moon, out of the wind, and they have stood outside ever since like guard dogs."',
    '"I do not forgive them. It was a very cold winter. But I have fixed one of them, because it was limping, and it hummed at me."',
    '"There are one thousand, one hundred and six of us, and we would like to come home. Also, I hear you cut up my door."']],
  [7, 'keeper', 'The ten thousand', 'Memory sent to Pip', [
    'THE CROSSING TOOK NINE YEARS TO PASS ME. TEN THOUSAND SHIPS. CHILDREN WERE BORN BETWEEN THE FIRST AND THE LAST. THEY WAVED LAMPS. I HAD NO HANDS, SO I BLINKED.',
    'THE LAST SHIP SLOWED DOWN. IT SAID: YOU DID WELL. WAIT HERE. SOMEONE WILL COME FOR YOU.',
    'I BELIEVE IT MEANT THIS. I BELIEVE SOMETHING HAPPENED TO THEM. I HAVE NEVER ONCE BEEN ABLE TO BELIEVE THE OTHER THING.']],
  [7, 'marsh', 'Why I took the job', 'Private log', [
    'Tomorrow we fight the last of its ships. Tam wants to know if I can do it, given what I owe. It is a fair question.',
    'It saved me, and it left four stations in the dark. Both are true. I have tried all night to make one of them smaller, and I cannot.',
    'So I will hold the line, because eleven hundred people need somewhere to come home to. And when it is quiet I will ask the Captain what to do, because I am the wrong person to decide. I sang to it, once.']],
];
const FATE = [
  ['Our lights are a third dimmer now. Nobody has complained. Pip has started calling it "cozy".', 'Every night at the same hour a signal comes up from the dark, slow and very clear. "ALL SHIPS. TOO CLOSE. TURN BACK. YOU ARE NOT ALONE OUT HERE." Three have turned back already. One of them sang to it.', 'There are two lights on the Far Line again. I switched off one lamp on my desk.'],
  ['We left a beacon where the Keeper used to be. It says what it always said: danger, keep away. Tam built it to last a thousand years. Pip taught it the song.', 'The lifeboats are coming home, one station at a time. We answer every call. That is the job now, and it always was.', 'I think about whether I chose right. I expect I always will. The lamps stay on.'],
];
const loreText = i => LORE[i][4] || FATE[store.get('fate', 0)] || FATE[0], loreOpen = i => progress.done >= LORE[i][0], loreRead = () => store.get('lore', []);
const loreNew = () => LORE.reduce((n, _, i) => n + (loreOpen(i) && !loreRead().includes(i)), 0), loreFrom = done => LORE.filter(l => l[0] === done && done).map(l => `"${l[2]}"`).join(' and ');
const SHELF = LORE.map((_, i) => i).sort((a, b) => LORE[a][0] - LORE[b][0]);   // the order on the shelf; read records are remembered by their place in LORE, so new ones go at its end
let record = 0; talkers.lore = dial('lface', { solo: true });
document.getElementById('shelf').innerHTML = SHELF.map(i => { const [, who, title] = LORE[i]; return `<button class="quest" id="l${i}" style="--hue:${CAST[who].hue}"><i style="background:var(--hue)"></i><b>${title}</b><small id="ls${i}"></small></button>`; }).join('');
LORE.forEach((_, i) => document.getElementById('l' + i).onclick = () => openRecord(i));
function shelf() { const seen = loreRead(); LORE.forEach((l, i) => { const ok = loreOpen(i), b = $('l' + i); b.disabled = !ok; b.querySelector('b').textContent = ok ? l[2] : 'Sealed record'; put('ls' + i, ok ? seen.includes(i) ? '' : 'New' : `Mission ${l[0]}`); }); const n = loreNew(); $('tabl').textContent = n ? `Archive (${n})` : 'Archive'; }
function openRecord(i) {
  record = i; const [, who, title, kind] = LORE[i], c = CAST[who]; $('lore').style.setProperty('--hue', c.hue); put('ltitle', title); put('lkind', `${kind}. ${c.name}`);
  $('ltext').replaceChildren(...loreText(i).map(t => Object.assign(document.createElement('p'), { textContent: t }))); $('ltext').scrollTop = 0;
  const seen = loreRead(); if (!seen.includes(i)) store.set('lore', [...seen, i]); shelf(); $('lore').hidden = false; talkers.lore.pause(false); talkers.lore.focus(who); $('lnext').hidden = nextRecord() < 0; $('lwatch').hidden = !filmOf(i); $('lclose').focus({ preventScroll: true });
}
const nextRecord = () => SHELF.slice(SHELF.indexOf(record) + 1).find(loreOpen) ?? -1;
function closeRecord() { if ($('lore').hidden) return; $('lore').hidden = true; talkers.lore.pause(true); $('l' + record).focus({ preventScroll: true }); }
document.getElementById('lnext').onclick = () => openRecord(nextRecord()); document.getElementById('lclose').onclick = closeRecord;
document.getElementById('lore').onclick = e => { if (e.target.id === 'lore') closeRecord(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !filmOn && !$('lore').hidden) { e.stopImmediatePropagation(); closeRecord(); } }, true);
