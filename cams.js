// Players' own cameras in a shared battle: each one is a tile beside the crew, in the same look, and grows while that player speaks, as the crew's do.
// Off until the player presses Camera. Picture and sound go straight to the players in this battle (direct.js) and to nobody else, and stop when the player leaves it.
// team.js says who is in the battle; whether somebody's camera is on stands in their presence as `cam`: 1 with sound, 2 without.
const cams = (() => {
  const LOUD = .02, HOLD = 1200, tiles = new Map(), theirs = new Map(), sent = new Set();
  let link = null, mine = null, muted = false, busy = false, tell = null, seen = '', ears = null, timer = 0;
  function sync(o) {                      // at every picture: o has link, me, tell and all = [{ peer, name, hue, cam }]
    if (o.link !== link) { link = o.link; theirs.clear(); link?.onStream((peer, stream) => { theirs.set(peer, stream); seen = ''; }); } tell = o.tell;
    if (mine) { for (const p of o.all) if (p.peer !== o.me && !sent.has(p.peer)) { sent.add(p.peer); link.send(mine, p.peer); } for (const id of sent) if (!o.all.some(p => p.peer === id)) { sent.delete(id); link.stop(mine, id); } }
    const key = JSON.stringify([o.all, !!link, !!mine, muted, busy, [...theirs].map(([k, s]) => [k, s.id])]); if (key === seen) return; seen = key;
    const now = o.all.flatMap(p => { const s = p.peer === o.me ? mine : p.cam ? theirs.get(p.peer) : null; return s ? [{ ...p, own: p.peer === o.me, quiet: p.peer === o.me ? muted : p.cam === 2, s }] : []; });
    for (const [id, t] of tiles) if (!now.some(p => p.peer === id)) drop(id, t); for (const p of now) show(p);
    buttons(); clearInterval(timer); timer = tiles.size ? setInterval(listen, 120) : 0;
  }
  function show(p) {
    let t = tiles.get(p.peer); if (!t) { const f = document.createElement('figure'), v = document.createElement('video'), c = document.createElement('figcaption'); v.playsInline = v.autoplay = true; v.disablePictureInPicture = true; v.muted = p.own; f.classList.toggle('own', p.own); f.append(v, c); t = { f, v, c, loud: 0 }; tiles.set(p.peer, t); $('cams').append(f); }
    if (t.s !== p.s) { t.s = p.s; t.v.srcObject = p.s; start(t.v); t.ear?.disconnect(); t.ear = t.level = null; }
    t.f.style.setProperty('--hue', p.hue); t.c.textContent = (p.own ? 'You' : p.name) + (p.quiet ? ', muted' : '');
  }
  const start = v => v.play().catch(() => {});      // refused until the first tap in some browsers: see below
  addEventListener('pointerup', () => { ears?.resume?.().catch(() => {}); for (const t of tiles.values()) if (t.v.paused) start(t.v); }, { passive: true });
  function drop(id, t) { t.ear?.disconnect(); t.v.srcObject = null; t.f.remove(); tiles.delete(id); }
  function listen() {                     // who is speaking
    const T = performance.now(); for (const t of tiles.values()) {
      if (!t.ear && t.s.getAudioTracks().length) try { ears ||= new AudioContext(); t.ear = ears.createMediaStreamSource(t.s); t.level = ears.createAnalyser(); t.level.fftSize = 512; t.wave = new Float32Array(512); t.ear.connect(t.level); } catch { t.ear = { disconnect() {} }; }
      if (t.level) { t.level.getFloatTimeDomainData(t.wave); let sum = 0; for (const x of t.wave) sum += x * x; if (Math.sqrt(sum / 512) > LOUD) t.loud = T; } t.f.classList.toggle('on', t.loud > 0 && T - t.loud < HOLD);
    }
  }
  function buttons() { const b = $('camb'), m = $('micb'); b.hidden = !link; b.disabled = busy; b.textContent = mine ? 'Stop camera' : 'Camera'; b.setAttribute('aria-pressed', !!mine); m.hidden = !mine; m.textContent = muted ? 'Unmute' : 'Mute'; }
  async function on() {
    if (busy || mine || !link) return; busy = true; const mark = link; let s;
    try { if (!navigator.mediaDevices) throw new Error('none'); s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 480 }, height: { ideal: 480 }, frameRate: { max: 24 }, facingMode: 'user' }, audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (e) { say(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow camera and microphone for this page in your browser.' : e.name === 'NotFoundError' ? 'No camera and microphone found on this device.' : e.name === 'NotReadableError' ? 'Another program is using the camera.' : 'The camera could not start.'); console.warn('Camera: ' + (e.message || e.name)); }
    busy = false; seen = ''; if (!s) return; if (link !== mark) return s.getTracks().forEach(t => t.stop());      // the battle ended while the browser was asking
    mine = s; muted = false; s.getTracks().forEach(t => { t.onended = off; }); tell({ cam: 1 }); say('Camera on. Everybody in this battle can see and hear you.');
  }
  function off() { if (!mine) return; for (const id of sent) link?.stop(mine, id); sent.clear(); for (const t of mine.getTracks()) { t.onended = null; t.stop(); } mine = null; muted = false; seen = ''; tell?.({ cam: null }); }
  function leave() { off(); link = tell = null; for (const [id, t] of tiles) drop(id, t); clearInterval(timer); timer = 0; seen = ''; buttons(); }
  $('camb').onclick = () => mine ? off() : on(); $('micb').onclick = () => { muted = !muted; for (const t of mine?.getAudioTracks() || []) t.enabled = !muted; seen = ''; tell({ cam: muted ? 2 : 1 }); };
  return { sync, leave, get on() { return !!mine; } };
})();
