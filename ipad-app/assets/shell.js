// Runs before the game's own scripts, inside the app only. main.rs puts slots.js in front of it.

// Profiles: the game reads and writes its usual names, and each profile gets its own copy of them.
(() => {
  const { slot = '', name = null } = window.__player || {};
  if (slot) for (const f of ['getItem', 'setItem', 'removeItem']) {
    const plain = Storage.prototype[f];
    Storage.prototype[f] = function (key, ...rest) { return plain.call(this, this === localStorage ? slotKey(slot, String(key)) : key, ...rest); };
  }
  if (name) try {                                        // the crew calls the player by the profile's name
    const known = JSON.parse(localStorage.getItem('orbit-players') || '[]');
    if (!known.includes(name)) localStorage.setItem('orbit-players', JSON.stringify([...known, name]));
    localStorage.setItem('orbit-player', JSON.stringify(name));
  } catch (e) { console.warn('profile name', e); }
  // The menu's own list of names gives way to the profiles. Without a sign-in in this build there is no list to open, and the menu stays as it is.
  document.addEventListener('DOMContentLoaded', () => {
    const own = document.getElementById('who'); if (!own || !parent.document.getElementById('open-profiles')) return;
    const b = document.createElement('button'); b.id = 'profile'; b.style.cssText = 'width:100%;margin-bottom:12px;text-align:left';
    b.textContent = name ? `Playing as ${name}` : 'Sign in or choose a profile';
    b.onclick = () => parent.document.getElementById('open-profiles')?.click();
    own.hidden = true; own.before(b);
  });
})();

// Music: play each track from memory, because the app's file loader cannot serve parts of a file.
(() => {
  const Sound = window.Audio;
  window.Audio = function (src) {
    const a = new Sound();
    if (src) fetch(src).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then(b => { a.src = URL.createObjectURL(b); })
      .catch(e => console.warn('music ' + src, e));
    return a;
  };
  window.Audio.prototype = Sound.prototype;
})();

// Lets the game open its page in the iPad's Settings, for a microphone that was refused.
window.openSettings = () => parent.document.getElementById('open-settings')?.click();

// In the background the game draws no frames, so it can't turn its own sound down. Silence everything here, and go on where it was.
(() => {
  const used = new Set(), play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { used.add(this); return play.call(this); };
  let resting = null, held = [];
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      try { resting = (0, eval)('ac'); } catch {}
      if (resting?.state !== 'running') resting = null;
      resting?.suspend().catch(() => {});
      for (const m of document.querySelectorAll('video,audio')) used.add(m);
      held = [...used].filter(m => !m.paused); used.clear();
      for (const m of held) m.pause();
    } else {
      resting?.resume().catch(() => {});
      for (const m of held) m.play().catch(() => {});
      resting = null; held = [];
    }
  });
})();

// Listening switches the iPad's sound to its call mode, and WebKit stays there for as long as anything plays. So ask for
// that mode only while the player speaks, and rest the game's mixer meanwhile, so that it starts cleanly afterwards.
let spoken = 0;
for (const name of ['SpeechRecognition', 'webkitSpeechRecognition']) {
  const Listener = window[name]; if (!Listener) continue;
  const mixer = () => { try { return (0, eval)('ac'); } catch { return null; } };
  const mode = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) { console.warn('sound mode ' + type, e); } };
  window[name] = class extends Listener {
    constructor() {
      super();
      const done = () => { if (!this.busy) return; this.busy = false; mode('playback'); if (this.rested) mixer()?.resume().catch(() => {}); };
      this.done = done; this.addEventListener('end', done); this.addEventListener('error', done);
    }
    start() {
      this.busy = true; spoken++; mode('play-and-record');
      this.rested = mixer()?.state === 'running'; if (this.rested) mixer().suspend().catch(() => {});
      try { super.start(); } catch (e) { this.done(); throw e; }
    }
  };
}

// Health: a few facts about this run, once a minute, for the note that update.rs keeps. Nothing about the player.
(() => {
  const read = code => { try { return (0, eval)(code); } catch { return null; } };
  // Sound: its rate, its state, and how far its clock fell behind in the last minute. Lost time is heard as crackling.
  let clock = null, heard = null, pauses = 0;
  const sound = () => {
    const c = read('ac'); if (!c) return null;
    if (heard !== c) { heard = c; c.addEventListener('statechange', () => { clock = null; pauses++; }); }      // a pause is not lost time
    const was = clock; clock = [c.currentTime, performance.now()];
    return { rate: c.sampleRate, state: c.state, delayMs: Math.round(1e3 * ((c.baseLatency || 0) + (c.outputLatency || 0))), session: navigator.audioSession?.type, spoken, pauses, lostMs: was && Math.round(clock[1] - was[1] - 1e3 * (clock[0] - was[0])) };
  };
  const said = [], info = console.info, warn = console.warn;
  console.info = (...a) => { if (/^Ask the crew:/.test(a[0]) && said.length < 20) said.push(a[0]); info.apply(console, a); };
  console.warn = (...a) => { if (said.length < 20) said.push(String(a[0]).slice(0, 160)); warn.apply(console, a); };
  // How long the game itself computes for each picture. Near the whole frame time, the processor is the limit; far below it, the graphics are.
  // And about once a second, how long the graphics chip needs to finish a picture (WebGPU only). It shows the load even at a full 60 pictures a second.
  let busy = 0, waits = [], probed = 0; const ask = window.requestAnimationFrame;
  const probe = () => {
    const now = performance.now(); if (now - probed < 1e3) return; probed = now;
    try { read('gl.backend.device')?.queue.onSubmittedWorkDone().then(() => waits.push(performance.now() - now), () => {}); } catch {}
  };
  window.requestAnimationFrame = f => ask.call(window, t => { const t0 = performance.now(); try { f(t); } finally { busy += performance.now() - t0; if (f !== count) probe(); } });
  let frames = 0, longest = 0, last = 0;
  const count = t => { if (last && !document.hidden) longest = Math.max(longest, t - last); last = t; frames++; requestAnimationFrame(count); };
  requestAnimationFrame(count);
  document.addEventListener('visibilitychange', () => { last = 0; });
  let since = performance.now();
  // One line for each minute played. It is kept outside the game's page, so it survives when the game reloads itself.
  const table = parent.__minutes ||= [];
  const note = () => {
    const now = performance.now(), seconds = (now - since) / 1e3; since = now;
    if (document.hidden) { frames = longest = busy = 0; waits = []; clock = null; return; }
    const fps = Math.round(frames / seconds), longestGapMs = Math.round(longest), workMs = +(busy / Math.max(1, frames)).toFixed(1), quality = read('quality'), scene = window.sceneNote, share = k => waits.length ? +waits[Math.floor((waits.length - 1) * k)].toFixed(1) : null;
    waits.sort((a, b) => a - b); const gpuMs = share(.5), gpuSlowMs = share(.95); waits = [];      // the middle one, and what one picture in twenty exceeds
    table.push([Math.round(now / 6e4), fps, longestGapMs, workMs, gpuMs, gpuSlowMs, quality, scene]); if (table.length > 90) table.shift();
    parent.__health = JSON.stringify({
      version: document.getElementById('ver')?.textContent, minutes: Math.round(performance.now() / 6e4),
      graphics: read('onGPU') ? 'WebGPU' : 'WebGL', lost: localStorage.getItem('orbit-gfxlost'), chosen: localStorage.getItem('orbit-gfx'), notStarted: localStorage.getItem('orbit-gfxwhy'),
      fps, longestGapMs, workMs, gpuMs, gpuSlowMs, quality, detail: read('gl.getPixelRatio()'), scene,
      videoDecoder: 'VideoDecoder' in window, faceRetries: read('Decoded.retries'), faceProblem: read('Decoded.why'), clipTrouble: read('CrewCall.trouble'), sound: sound(), speech: 'webkitSpeechRecognition' in window, said,
      table: { columns: 'minute, fps, longestGapMs, workMs, gpuMs, gpuSlowMs, quality, scene', rows: table },
    });
    frames = longest = busy = 0;
  };
  // Early, so that a start shows; then each minute; and when the game goes to the background, where iPadOS soon freezes it.
  setTimeout(note, 1e4);
  setInterval(note, 6e4);
  document.addEventListener('visibilitychange', () => {
    const last = JSON.parse(parent.__health || '{}');
    parent.__health = JSON.stringify({ version: document.getElementById('ver')?.textContent, ...last, background: document.hidden });
  });
})();
