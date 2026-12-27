// The mixer: layered film-style samples (sounds.js) placed in the scene, with room for voices. Nothing plays all the time, and there is no music: both tracks had a beat (a note every 0.33 s, drums every 0.6 s), and an iPhone ignores the volume a page sets, so they ran at full strength and never stopped (Arsen: "pulsing background sound is annoying", "ongoing banging sounds are annoying").
const MIX = { takes: {}, busy: {}, last: {}, on: 0, heard: new Map(), off: new Set(store.get('nosound', [])) };      // heard: when each sound was last played; off: the ones this player turned off (soundlist.js)
const LOUD = { boomS: .2, boomM: .4, boomL: 1, blaster: .13, zap: .07, missile: .32, pulse: .2, flyby: .3, cryo: .2, ice: .4, freeze: .55, hit: 1, place: .5, upgrade: .5, launch: .26, lay: .22, dig: .05, mend: .34, spark: .1, braam: .75, clear: .42, win: .8, lose: .85 };
// Shots never stop in a battle, so they stay in the background: a quiet, dull channel of their own, fewer at a time, and quieter still the longer the firing goes on (Arsen: "the sound of the fire is distracting").
const ARMS = .5, SHOTS = new Set(['blaster', 'zap', 'spark', 'missile', 'cryo', 'lay', 'boomS']); let tired = 0;
const GAP = { blaster: .2, zap: .26, spark: .3, boomS: .5, boomM: .7, missile: .3, pulse: 2.5, cryo: .12, ice: .1, dig: 9, lay: .12, flyby: 1.1, launch: 1.2 }, MOST = { blaster: 2, zap: 2, boomS: 2, boomM: 2, boomL: 2, spark: 1, flyby: 3 };
function openMix() {                                    // sounds share a compressor, so a big blast pushes the rest down as on a film mix
  if (MIX.out || !ac) return; const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; c.attack.value = .004; c.release.value = .28; c.knee.value = 12;
  MIX.out = ac.createGain(); MIX.fx = ac.createGain(); MIX.out.gain.value = 0;
  MIX.arms = ac.createGain(); const soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2600; soft.Q.value = .3; MIX.arms.gain.value = ARMS; MIX.arms.connect(soft).connect(MIX.fx);
  MIX.fx.connect(c); c.connect(MIX.out); MIX.out.connect(ac.destination);
  (async () => { await window.soundsReady; for (const k in SOUNDS) MIX.takes[k] = SOUNDS[k].map(() => null); for (const k in SOUNDS) for (let i = 0; i < SOUNDS[k].length; i++) { try { MIX.takes[k][i] = await ac.decodeAudioData(Uint8Array.from(atob(SOUNDS[k][i]), c => c.charCodeAt(0)).buffer); } catch (e) { console.warn('sound ' + k, e); } SOUNDS[k][i] = null; } MIX.ready = true; })();
}
// Plays one take. With a place in the scene it is panned, and gets quieter and duller with distance.
function fx(k, o, vol = 1, rate = 1, id = k) {      // id is the sound's name in soundlist.js, because one recording serves for several things
  if (MIX.off.has(id) || mute || mode !== 'play' || !MIX.fx || ac.state !== 'running') return; const n = ac.currentTime, all = MIX.takes[k]?.filter(Boolean); if (!all?.length) return;
  if (n - (MIX.last[k] ?? -9) < (GAP[k] || .05) || (MIX.busy[k] || 0) >= (MOST[k] || 3)) return; MIX.last[k] = n; MIX.heard.set(id, performance.now()); MIX.busy[k] = (MIX.busy[k] || 0) + 1;
  const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = all[Math.random() * all.length | 0]; s.playbackRate.value = rate * (.93 + Math.random() * .14); const shot = SHOTS.has(k); let l = LOUD[k] * vol, end = v; if (shot) { l /= 1 + tired * .16; tired = Math.min(9, tired + (k === 'boomS' ? .5 : 1)); }
  if (o && o.x !== undefined) {
    const d = cam.position.distanceTo(probe.set(o.x, o.y, o.z)) / Math.max(4, eye.d), near = Math.min(1.5, 1 / Math.max(.45, d)); l *= near;
    const f = ac.createBiquadFilter(), p = ac.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = Math.min(19000, 15000 * near * near); p.pan.value = Math.max(-.85, Math.min(.85, tag(o.x, o.y, o.z)[0] / innerWidth * 1.7 - .85)); v.connect(f).connect(p); end = p;
  }
  v.gain.value = l; s.connect(v); end.connect(shot ? MIX.arms : MIX.fx); s.start(); s.onended = () => { MIX.busy[k]--; end.disconnect(); };
}
const slide = (p, to, t = .15) => p.setTargetAtTime(to, ac.currentTime, t);
function mixTick(dt) {                                  // called every frame
  if (!MIX.out) return; tired = Math.max(0, tired - dt * 1.6); const play = mode === 'play' && !filmOn && !document.hidden, talk = play && (!!tale.heard || !!window.clipOn), still = paused || tale.on;
  slide(MIX.out.gain, mute || !play ? 0 : .9, .08); slide(MIX.fx.gain, talk ? .42 : 1, talk ? .06 : .35);
  if (!play || still) return; MIX.on -= dt;             // ships roar by when they come near the camera
  if (MIX.on < 0) { MIX.on = 1.6 + Math.random() * 2.6; let b = null, m = 1e9; for (const f of g.foes) if (!FOES[f.k].rock) { const d = cam.position.distanceTo(probe.set(f.x, f.y, f.z)); if (d < m) { m = d; b = f; } } if (b) fx('flyby', b, film3.on ? 1.3 : .7, b.k === 'boss' ? .5 : b.k === 'tank' || b.k === 'carrier' ? .72 : 1); }
}
// A minimized game makes no sound at all. The mixer above runs with the picture, which stops while the page is hidden, so this is done the moment it is hidden, and undone when it comes back.
{ const held = new Set(), hold = v => { if (!v.paused && !v.ended) { held.add(v); v.pause(); } }, rooms = () => [document, ...[...document.querySelectorAll('div,section,main,aside')].map(o => o.shadowRoot).filter(Boolean)], media = () => rooms().flatMap(o => [...o.querySelectorAll('video,audio')]);      // the video calls live in shadow roots
  const late = e => { if (document.hidden) hold(e.target); }, away = () => { rooms().forEach(o => o.addEventListener('play', late, true)); ac?.suspend?.().catch(() => {}); media().forEach(hold); };
  const back = () => { if (document.hidden) return; if (ac && ac.state !== 'closed') ac.resume().catch(() => {}); for (const v of held) if (v.isConnected && v.paused && !v.ended) v.play().catch(() => {}); held.clear(); };
  document.addEventListener('visibilitychange', () => document.hidden ? away() : back()); addEventListener('pagehide', away); addEventListener('pageshow', back);
}
