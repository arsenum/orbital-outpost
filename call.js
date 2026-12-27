// The crew video call: one tile per character, an idle loop while they listen, and one speaker at a time.
//   const call = CrewCall(element, { base: 'crew/', cast: { marsh: { name, hue, poster } }, live: ['marsh', 'tam', 'pip'] });
//   call.say(who, clipId, { urgent, weight, words, ttl, still }) -> promise: 'played', 'cut', 'late', 'dropped' or 'failed'
//   with `then: [{ who, id, words }]` the others answer: the clips follow each other, unless something more urgent waits or `going()` says no
//   with `join: true` the clips in `then` that have the same speaker follow without a gap: the next one starts under the end of the last. They have to begin and end on the same picture
//   call.idle(who)    bring someone onto the call          call.leave(who)   and take them off
//   call.focus(who)  solo only: show this person listening, for a line that has no video yet
//   call.note(name, text)   a line that has no video: written under the tiles. call.note() clears it.  call.cut()  stop the current clip
//   call.hold(on)     someone else has the floor (a radio line, a scene): nobody new starts
//   call.mute(on) / call.pause(on) / call.stop() / call.busy / call.onturn = (who, clipId) => {}   (who is null when it goes quiet)
// With { solo: true } only the current speaker is shown, filling the element's width: for story scenes.
// No posters: a tile appears when its loop has drawn its first picture. After that it stays, whatever happens to a video player.
// Files: <base><clipId>.mp4 for lines and <base>idle-<who>.mp4 for loops. All of a character's clips begin on the frame their idle loop begins and ends on.
const CrewCall = (() => {
  const CSS = `
    :host{display:block}
    #row{display:flex;flex-wrap:wrap;gap:6px;align-items:flex-start}
    figure{position:relative;margin:0;flex:none;width:var(--small,72px);aspect-ratio:1;border-radius:6px;overflow:hidden;background:#0a0d12 center/cover;outline:1px solid color-mix(in srgb,var(--hue) 45%,transparent);transition:width .28s cubic-bezier(.2,.8,.2,1),opacity .28s,filter .28s;filter:brightness(.72)}
    figure.on{width:var(--big,168px);outline:2px solid var(--hue);filter:none}
    figure.wait{display:none}
    figure.off{width:0;opacity:0;outline:0;margin-left:-6px}
    #row.solo{display:block}#row.solo figure{width:100%;margin:0;transition:none;filter:none}#row.solo figure:not(.on){display:none}#row.solo figcaption{display:none}
    video,canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0}
    video{opacity:.001}      /* not quite hidden: an iPad may not count a fully hidden video's pictures as drawn */
    video.up,canvas.up{opacity:1}
    figcaption{position:absolute;left:0;right:0;bottom:0;padding:10px 6px 3px;font:600 11px/1.2 system-ui,sans-serif;color:#fff;background:linear-gradient(transparent,#000b);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #words{margin:6px 0 0;max-width:calc(var(--big,168px) + 3*var(--small,72px) + 18px);font:500 14px/1.35 system-ui,sans-serif;color:#eef3fa;text-shadow:0 1px 3px #000;background:#080c12b8;padding:6px 10px;border-radius:5px}
    #words:empty{display:none}
    @media (prefers-reduced-motion:reduce){figure{transition:none}}`;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const KEEP = 30, reels = new Map(), report = why => { CrewCall.trouble = why; CrewCall.ontrouble?.(why); };
  function tidy() {                                        // lets go of the clips used longest ago, but never of one that a video still holds
    for (const [url, p] of reels) { if (reels.size < KEEP) return; if (performance.now() - p.at < 90e3 || (p.users = p.users.filter(r => r.deref()?.src === p.src)).length) continue; reels.delete(url); p.then(u => u.startsWith('blob:') && URL.revokeObjectURL(u)); }
  }
  const fetched = url => typeof vault !== 'undefined' ? vault.bytes(url) : fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });      // vault.js keeps what was fetched once
  const rolls = new Map();                                 // "file.mp4#start-size" is one clip out of a file that holds many, see tools/release.js. The last few such files are kept
  async function cut(url) {
    const [file, part] = url.split('#'), [from, size] = part.split('-').map(Number); let p = rolls.get(file);
    if (!p) { p = fetched(file); rolls.set(file, p); p.catch(() => rolls.delete(file)); if (rolls.size > 2) rolls.delete(rolls.keys().next().value); }
    return (await p).slice(from, from + size);
  }
  const loops = new Map(), bytes = url => {                // the waiting loops stay in memory: they are small, and they come back all the time
    let p = loops.get(url); if (p) return p; p = url.includes('#') ? cut(url) : fetched(url); loops.set(url, p); p.catch(() => loops.delete(url)); return p;
  };
  function reel(url) {                                     // the whole clip is fetched first, so it starts at once and plays where a page may not stream video
    if (location.protocol === 'file:') return Promise.resolve(url);
    const old = reels.get(url); if (old) { reels.delete(url); reels.set(url, old); old.at = performance.now(); return old; } tidy();
    const p = (async () => {
      for (let i = 0; i < 3; i++) try { if (url.includes('#')) return URL.createObjectURL(new Blob([await cut(url)], { type: 'video/mp4' })); return URL.createObjectURL(new Blob([await fetched(url)], { type: 'video/mp4' })); } catch (e) { if (i === 2) report(`${url} did not load (${e.message})`); await wait(400 * (i + 1)); }
      reels.delete(url); return url.includes('#') ? 'data:,' : url;
    })(); p.at = performance.now(); p.users = []; p.then(u => { p.src = u; }); reels.set(url, p); return p;
  }
  // Video players are few and used again, and only one loads at a time: on an iPad the system's media service can hang when a page makes and drops many of them.
  const spare = [], waiting = []; let loading = null;
  // An iPhone opens a video player for sound when it is touched by a tap once. So every tap opens the spare players, which are then used for all later clips.
  const hushed = new Map(), held3 = new Map(), player = () => Object.assign(document.createElement('video'), { playsInline: true, preload: 'auto', disablePictureInPicture: true });
  function opened() {
    for (const [v, go] of held3) if (v.use) go(); held3.clear(); for (const [v, go] of hushed) if (v.use) { const was = !v.paused; go(); if (was && v.paused && !v.ended) v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); } hushed.clear();
    while (spare.length < 5) spare.push(player()); for (const v of spare) if (!v.opened) { v.opened = true; v.load(); }
  }
  for (const k of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, opened, { capture: true, passive: true });
  function pump() {
    if (loading || !waiting.length) return; const { v, u, use, ok } = waiting.shift(); if (v.use !== use) { ok(); return pump(); }
    const mine = loading = {}, go = () => { if (loading !== mine) return; loading = null; clearTimeout(t); pump(); }, t = setTimeout(go, 1500), o = { once: true };
    v.addEventListener('loadeddata', go, o); v.addEventListener('error', go, o); v.src = u; ok();
  }
  const load = (v, url, first) => { const use = v.use, p = reel(url); p.users?.push(new WeakRef(v)); return p.then(u => new Promise(ok => { waiting[first ? 'unshift' : 'push']({ v, u, use, ok }); pump(); })); };   // a clip with speech goes ahead of the listening loops
  function take(url, first) {
    const v = spare.pop() || player(); v.use = {}; v.life = new AbortController(); v.ready = load(v, url, first); return v;
  }
  function free(v) {
    if (v.decoded) { v.onerror = v.onended = v.ontimeupdate = null; v.close(); return v.remove(); }
    if (!v.use) return; v.use = null; v.life.abort(); v.onerror = v.onended = v.ontimeupdate = null; v.pause(); v.remove(); for (const a of v.getAnimations()) a.cancel(); v.className = ''; v.removeAttribute('id'); v.removeAttribute('src'); v.load(); v.loop = v.muted = false; v.volume = 1;
    if (spare.length < 5) spare.push(v);
  }
  const FADE = 150, GAP = 260, EARLY = .16;                            // ms: picture blend between clips, and the breath between two speakers

  const peek = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); peek.canvas.width = peek.canvas.height = 8;
  const black = v => { try { peek.fillRect(0, 0, 8, 8); peek.drawImage(v, 0, 0, 8, 8); const d = peek.getImageData(0, 0, 8, 8).data; for (let i = 0; i < d.length; i++) if (i % 4 < 3 && d[i] > 14) return false; return true; } catch (e) { return false; } };

  const make = (host, opts = {}) => {
    const { base = '', url: at = id => `${base}${id}.mp4`, cast = {}, live = [], cutIn = 5, solo = false, lively = false, idles = {} } = opts;   // lively: listeners keep moving while the call is paused
    const root = host.shadowRoot || host.attachShadow({ mode: 'open' }); root.innerHTML = `<style>${CSS}</style><div id="row"></div><p id="words" aria-live="polite"></p>`;
    const row = root.getElementById('row'), words = root.getElementById('words'), tiles = new Map(); if (solo) row.className = 'solo';
    let queue = [], now = null, muted = false, paused = false, held = false, stopped = false, quietAt = 0, order = 0, timer = 0;
    const api = { onturn: null, get busy() { return !!now || queue.length > 0; }, get speaker() { return now?.who ?? null; } };

    const drop = (l, how = 'dropped') => { free(l.v); for (const p of l.then) free(p.v); l.done(how); };
    // Some devices let a video play only after a tap. Then it plays silently, or, where even that is refused, it waits for the next tap (see "opened" above).
    const play = v => v.play().catch(e => { if (e.name !== 'NotAllowedError' || v.muted) throw e; v.muted = true; hushed.set(v, () => { if (!muted) v.muted = false; }); return v.play(); }).catch(e => {
      if (e.name !== 'NotAllowedError' || v.loop) throw e; hushed.delete(v); v.muted = muted; return new Promise((ok, no) => { const t = setTimeout(() => { held3.delete(v); no(e); }, 15000); held3.set(v, () => { clearTimeout(t); v.play().then(ok, no); }); });
    });
    const drawn = v => new Promise((ok, no) => {          // resolves when the video's first new frame is really on screen
      const t = setTimeout(() => v.readyState > 1 ? ok() : no(new Error('slow')), 7000); v.addEventListener('error', () => { clearTimeout(t); no(new Error('video')); }, { once: true, signal: v.life.signal });
      v.requestVideoFrameCallback?.(() => { clearTimeout(t); ok(); });      // some tablets never call this for a video that is still hidden: the clock moving counts too, or the speaker is only heard
      v.addEventListener('timeupdate', () => { if (v.currentTime > .15) { clearTimeout(t); ok(); } }, { signal: v.life.signal });
    });

    function tile(who) {
      if (tiles.has(who)) return tiles.get(who);
      const c = cast[who] || {}, f = document.createElement('figure'), cap = document.createElement('figcaption'), t = { who, f, noIdle: false };
      f.className = 'off wait'; f.style.setProperty('--hue', c.hue || '#7fb4ff'); cap.textContent = c.name || who;
      t.rest = loop(t, pickIdle(who)); f.append(t.rest, cap); row.append(f); tiles.set(who, t); return t;
    }
    const pickIdle = (who, not) => { const all = idles[who] || [`idle-${who}`], a = all.length > 1 ? all.filter(i => i !== not) : all; return a[Math.floor(Math.random() * a.length)]; };
    function loop(t, id, plain = typeof FACES === 'undefined' || !FACES.has(id)) {                                 // one listening clip; with several, each one hands over to another when it ends
      const url = plain ? at(id) : `faces/${id}.webp`, v = plain ? take(url) : Decoded.make(() => bytes(url)), many = (idles[t.who]?.length || 1) > 1; v.muted = true; v.loop = !many; v.id = id;
      if (plain) v.onerror = () => { if (!v.src || t.rest !== v) { if (t.next === v) t.next = null; return; } t.noIdle = true; t.f.classList.add('wait'); report(`${id} did not play (${v.error?.code ?? 0})`); setTimeout(() => { if (stopped || t.rest !== v) return; reels.delete(url); t.noIdle = false; v.ready = load(v, url); if (!t.f.classList.contains('off')) begin(t); }, 5000); };
      v.ontimeupdate = () => { if (t.rest !== v || !(v.currentTime > 0)) return; t.f.classList.remove('wait'); if (many && !t.next && v.currentTime > v.duration - 3.5) t.next = loop(t, pickIdle(t.who, id)); };   // loaded shortly before this one ends
      v.onended = async () => {
        const n = t.next; if (t.rest !== v || (now?.t === t && now.begun)) return; if (!n || n.readyState < 3) { v.currentTime = 0; return begin(t); }
        t.f.insertBefore(n, v); n.classList.add('up'); t.rest = n; t.next = null; const seen = drawn(n); begin(t); await seen.catch(() => {}); free(v);   // the new one waits underneath until it has drawn a frame
      };
      if (!plain) v.ready.then(() => { if (t.rest === v) t.f.classList.remove('wait'); });
      return v;
    }
    const begin = t => rest(t);
    function rest(t, from) {                               // back to listening
      if (t.noIdle) return; if (from !== undefined) t.rest.currentTime = from;
      t.rest.classList.add('up'); if ((!paused || lively) && !stopped) t.rest.ready.then(() => { if ((!paused || lively) && !stopped && !(now?.t === t && now.begun)) return play(t.rest); }).catch(e => { if (e.name !== 'AbortError') report(`${t.who}'s loop was stopped (${e.name})`); });
    }
    async function blend(top, ms) {                        // fades a video in over whatever is under it; the first frames match, so there is nothing to see
      const a = top.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'linear' }); if (paused) a.finish(); await a.finished.catch(() => {}); top.classList.add('up');
    }
    function fadeOut(v, ms) { const from = v.volume, t0 = performance.now(); return new Promise(done => { const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); v.volume = from * (1 - k); k < 1 ? setTimeout(step, 16) : done(); }; step(); }); }

    async function turn(line) {
      now = line; const t = tile(line.who); t.f.classList.remove('off'); t.f.classList.add('on'); rest(t);
      if (solo) spot(t); const v = line.v; v.muted = muted; v.volume = 1; t.f.insertBefore(v, t.f.lastChild); line.t = t;
      let how = 'played';
      try {
        const gone = new Promise(r => { line.cut = () => { line.gone = true; r('cut'); }; });      // a line can be cut while its video is still loading
        const o = { once: true, signal: v.life.signal }, ended = new Promise(r => { v.addEventListener('ended', () => r('played'), o); v.addEventListener('error', () => r('failed'), o); });
        const near = !line.join || line.then[0]?.who !== line.who ? new Promise(() => {}) : new Promise(r => { const look = () => { if (!v.use || line.gone) return; if (v.duration - v.currentTime <= EARLY) return r('near'); setTimeout(look, 16); }; look(); });
        const shown = line.joined ? Promise.resolve() : (async () => { await v.ready; if (line.gone) return; const seen = drawn(v); seen.catch(() => {}); if (!paused) await play(v); await seen; })(); shown.catch(() => {}); await Promise.race([shown, gone]);
        if (line.gone) how = 'cut'; else { t.f.classList.remove('wait'); words.textContent = line.words || ''; api.onturn?.(line.who, line.id); line.begun = true;
        if (!line.joined) await blend(v, FADE); if (!t.noIdle) { t.rest.pause(); t.rest.currentTime = 0; }                                  // the loop waits on its first frame, under the speech
        how = await Promise.race([ended, gone, near]);
        if (how === 'near') {                              // hand over to the next clip while this one sits still at its end
          const [p, ...then] = line.then, n = p.v, fits = () => !line.gone && !stopped && !held && !paused && (!line.going || line.going());
          if (fits() && n.readyState > 2) try {
            n.muted = muted; n.volume = 1; t.f.insertBefore(n, t.f.lastChild); const seen = drawn(n); seen.catch(() => {}); await play(n); await Promise.race([seen, gone]);
            if (fits()) { await blend(n, 120); free(v); line.done('played'); if (!line.gone) return turn({ ...line, id: p.id, words: p.words || '', v: n, then, done() {}, joined: true, begun: false, gone: false, cut: null }); free(n); line.then = then; how = 'cut'; }
          } catch (e) { report(`${p.id} did not join (${e.name})`); }
          if (how === 'near') { n.pause(); n.currentTime = 0; how = await Promise.race([ended, gone]); }
        }
        if (how === 'cut') await fadeOut(v, 90); }
      } catch (e) { how = 'failed'; report(`${line.id} did not play (${e.name} ${e.message})`); }
      line.begun = false; words.textContent = ''; if (t.noIdle) t.f.classList.add('wait'); else { rest(t, 0); const a = v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE * 1.4, fill: 'forwards' }); await Promise.race([a.finished.catch(() => {}), wait(FADE * 2)]); }
      free(v); if (!solo) t.f.classList.remove('on'); if (!t.stay && !solo) { t.f.classList.add('off'); t.rest.pause(); }
      if (how === 'played' && line.then.length) {          // an exchange: the next one answers after a short breath, and the call counts as busy until the last has spoken
        await wait(90); while (paused && !stopped) await wait(100); const [p, ...then] = line.then;
        if (!stopped && !held && !queue.some(l => l.weight > line.weight) && (!line.going || line.going())) { line.done(how); return turn({ ...line, who: p.who, id: p.id, words: p.words || '', v: p.v, then, done() {}, begun: false, gone: false, cut: null }); }
      }
      for (const p of line.then) free(p.v);
      now = null; quietAt = performance.now() + (how === 'cut' ? 60 : GAP); line.done(how);
      if (!queue.length) api.onturn?.(null, null); next();
    }
    function next() {
      clearTimeout(timer); if (stopped || paused || now) return; const at = performance.now();
      queue = queue.filter(l => { if (at > l.until || (l.still && !l.still())) { drop(l, 'late'); return false; } return true; });       // the moment has passed, so say nothing
      if (!queue.length) return; if (held || at < quietAt) { timer = setTimeout(next, held ? 200 : quietAt - at + 5); return; }
      queue.sort((a, b) => b.weight - a.weight || a.n - b.n); turn(queue.shift());
    }

    api.say = (who, id, { urgent = false, weight = urgent ? cutIn : 1, words = '', ttl = urgent ? 9 : 4, still = null, then = [], going = null, join = false } = {}) => new Promise(done => {
      if (stopped || now?.id === id || queue.some(l => l.id === id)) return done('dropped');
      const line = { who, id, weight, words, still, done, going, join, scene: then.length > 0, then: then.map(p => ({ ...p, v: take(at(p.id)) })), n: order++, until: performance.now() + ttl * 1000, v: take(at(id), true) };
      queue.push(line); if (queue.length > 3) { const w = queue.reduce((a, b) => b.weight < a.weight || (b.weight === a.weight && b.n > a.n) ? b : a); queue = queue.filter(l => l !== w); drop(w); }
      const left = now?.v.duration - now?.v.currentTime;
      if (now?.begun && !now.scene && queue.includes(line) && weight >= cutIn && now.weight < weight && !(left < 1)) now.cut();          // urgent news interrupts, unless the speaker is on the last word
      next();
    });
    function spot(t) { for (const o of tiles.values()) if (o !== t) { o.f.classList.remove('on'); o.rest.pause(); } t.f.classList.remove('off'); t.f.classList.add('on'); }
    api.focus = who => { const t = tile(who); spot(t); rest(t); };
    api.idle = who => { const t = tile(who); t.stay = true; t.f.classList.remove('off'); rest(t); };
    api.leave = who => { const t = tiles.get(who); if (!t) return; t.stay = false; queue = queue.filter(l => l.who !== who || (drop(l), false)); if (now?.who !== who) { t.f.classList.add('off'); t.rest.pause(); } };
    api.note = (name, text) => { words.textContent = name ? `${name}: ${text}` : ''; };      // a line without a video is written, never shown over a still face
    api.cut = () => { if (solo) { for (const l of queue) drop(l); queue = []; } now?.cut?.(); };      // in a scene the next line replaces everything that was waiting
    Object.defineProperty(api, 'length', { get: () => now?.begun && isFinite(now.v.duration) ? now.v.duration : 0 });
    api.hold = on => { held = !!on; next(); };
    api.mute = on => { muted = !!on; if (now) now.v.muted = muted; };
    api.pause = on => {
      on = !!on; if (on === paused) return; paused = on; const shift = performance.now();
      if (on) { api.frozen = shift; now?.v.pause(); if (!lively) for (const t of tiles.values()) t.rest.pause(); return; }
      for (const l of queue) l.until += shift - api.frozen; if (now && !now.v.ended) play(now.v).catch(() => now?.cut?.());
      for (const t of tiles.values()) if (t.f.classList.contains(solo ? 'on' : 'off') === solo && !(now?.t === t && now.begun)) rest(t); next();
    };
    api.stop = () => { stopped = true; clearTimeout(timer); for (const l of queue) drop(l); queue = []; now?.cut?.(); for (const t of tiles.values()) t.rest.pause(); host.hidden = true; for (const t of tiles.values()) if (t.next) { free(t.next); t.next = null; } };
    api.start = () => { stopped = false; host.hidden = false; for (const t of tiles.values()) if (t.stay) rest(t); };
    addEventListener('pointerdown', () => { for (const t of tiles.values()) if (t.rest.paused && t.f.classList.contains(solo ? 'on' : 'off') === solo && !(now?.t === t && now.begun)) rest(t); });   // a tap lets a blocked loop start
    setInterval(() => {                                    // looks after everybody once a second
      if (stopped || document.hidden) return;
      for (const t of tiles.values()) {
        const talks = now?.t === t && now.begun, v = talks ? now.v : t.rest, there = t.f.classList.contains(solo ? 'on' : 'off') === solo, still = !v.paused && !v.ended && v === t.seen && v.currentTime === t.time;
        if (there && !talks && (v.paused || v.ended) && (!paused || lively)) rest(t);                   // a listener who stopped for any reason moves again
        t.still = still && !paused ? (t.still || 0) + 1 : 0; t.seen = v; t.time = v.currentTime;
        if (talks && !v.paused && black(v)) { if (++t.black > 1) { report(`${now.id} went black`); now.cut?.(); } } else t.black = 0;      // a player the system has dropped shows black: the listening loop is better
        if (talks && t.still === 3) now.cut?.();           // a speaker who is stuck gives up the turn, and the listening loop under it shows again
        else if (!talks && !v.decoded) { if (t.still === 2) t.f.classList.add('wait'); else if (!t.still && v.currentTime > 0) t.f.classList.remove('wait'); }
      }
    }, 1000);
    for (const who of live) api.idle(who);
    return api;
  };
  make.fetch = reel; return make;
})();
