// Only used when the app is launched with ORBITAL_DIAG=1 (see src/main.rs).
// Passes the game's messages, script errors, failed files, speed and open media to the app, which prints them.
(() => {
  const out = m => { try { (parent.__diag ||= []).push(m); } catch {} };
  for (const k of ['log', 'info', 'warn', 'error']) {
    const old = console[k];
    console[k] = (...a) => { out(k + ': ' + a.map(x => x && x.stack ? x + ' ' + x.stack : String(x)).join(' ')); old.apply(console, a); };
  }
  addEventListener('error', e => {
    const t = e.target;
    if (t && t !== window) out('FILE FAILED: ' + t.tagName + ' ' + (t.currentSrc || t.src || t.href) + (t.error ? ' code ' + t.error.code + ' ' + t.error.message : ''));
    else out('JS ERROR: ' + e.message + ' at ' + e.filename + ':' + e.lineno);
  }, true);
  addEventListener('unhandledrejection', e => out('REJECTION: ' + (e.reason && e.reason.stack || e.reason)));

  // Every video and sound the game makes, so that the open ones can be counted.
  const media = new Set(), make = document.createElement, Sound = window.Audio;
  const keep = m => { media.add(new WeakRef(m)); m.addEventListener('error', () => { if (m.src) out('MEDIA FAILED: ' + m.tagName + ' code ' + m.error?.code + ' ' + m.error?.message); }); return m; };
  document.createElement = function (name, ...rest) { const m = make.call(this, name, ...rest); return /^(video|audio)$/i.test(name) ? keep(m) : m; };
  window.Audio = function (...a) { return keep(new Sound(...a)); };
  window.Audio.prototype = Sound.prototype;
  const open = () => {
    let videos = 0, sounds = 0, playing = 0;
    for (const r of media) { const m = r.deref(); if (!m) { media.delete(r); continue; } if (!m.src) continue; m.tagName === 'VIDEO' ? videos++ : sounds++; if (!m.paused) playing++; }
    return videos + ' videos and ' + sounds + ' sounds open, ' + playing + ' playing';
  };

  out('page start, base ' + document.baseURI + ', window.name "' + window.name + '"');
  const read = code => { try { return (0, eval)(code); } catch { return '?'; } };
  let ticks = 0, gap = 0, prev = performance.now(), before = 0;
  const beat = n => { ticks++; gap = Math.max(gap, n - prev); prev = n; requestAnimationFrame(beat); };
  requestAnimationFrame(beat);
  setInterval(() => {
    const d = read('drawn');
    out('speed: page ' + (ticks / 5).toFixed(1) + ' fps, game ' + ((d - before) / 5).toFixed(1) + ' fps, longest gap ' + gap.toFixed(0) + ' ms, quality ' + read('quality') + ', mode ' + read('mode') + ', film ' + read('filmOn') + ', view ' + innerWidth + 'x' + innerHeight + ', ' + open());
    before = d; ticks = gap = 0;
  }, 5000);
})();
