// Runs before the game's own scripts, inside the app only.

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

// Health: a few facts about this run, once a minute, for the note that update.rs keeps. Nothing about the player.
(() => {
  const read = code => { try { return (0, eval)(code); } catch { return null; } };
  // Sound: its rate, its state, and how far its clock fell behind in the last minute. Lost time is heard as crackling.
  let clock = null;
  const sound = () => {
    const c = read('ac'); if (!c) return null;
    const was = clock; clock = [c.currentTime, performance.now()];
    return { rate: c.sampleRate, state: c.state, delayMs: Math.round(1e3 * ((c.baseLatency || 0) + (c.outputLatency || 0))), session: navigator.audioSession?.type, lostMs: was && Math.round(clock[1] - was[1] - 1e3 * (clock[0] - was[0])) };
  };
  const said = [], info = console.info, warn = console.warn;
  console.info = (...a) => { if (/^Ask the crew:/.test(a[0]) && said.length < 20) said.push(a[0]); info.apply(console, a); };
  console.warn = (...a) => { if (said.length < 20) said.push(String(a[0]).slice(0, 160)); warn.apply(console, a); };
  let frames = 0, longest = 0, last = 0;
  const count = t => { if (last && !document.hidden) longest = Math.max(longest, t - last); last = t; frames++; requestAnimationFrame(count); };
  requestAnimationFrame(count);
  document.addEventListener('visibilitychange', () => { last = 0; });
  setInterval(() => {
    if (document.hidden) { frames = longest = 0; return; }
    parent.__health = JSON.stringify({
      version: document.getElementById('ver')?.textContent, minutes: Math.round(performance.now() / 6e4),
      graphics: read('onGPU') ? 'WebGPU' : 'WebGL', lost: localStorage.getItem('orbit-gfxlost'),
      fps: Math.round(frames / 60), longestGapMs: Math.round(longest), quality: read('quality'),
      videoDecoder: 'VideoDecoder' in window, faceRetries: read('Decoded.retries'), faceProblem: read('Decoded.why'), clipTrouble: read('CrewCall.trouble'), sound: sound(), speech: 'webkitSpeechRecognition' in window, said,
    });
    frames = longest = 0;
  }, 6e4);
})();
