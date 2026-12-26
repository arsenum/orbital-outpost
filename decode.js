// The listening loops without any video player or video decoder: each loop is a file of ordinary pictures (made by tools/faces.py), and a canvas flips through them.
// On an iPad players and decoders belong to a system service that can hang, or drop them, while the game runs. Pictures need none of that.
//   const v = Decoded.make(() => promise of the file's bytes)   a canvas that behaves like a muted <video>: play, pause, currentTime, duration, readyState, onended, ontimeupdate
// Nothing here gives up: a file that does not load and a picture that does not open are tried again, and the last picture stays on screen meanwhile.
const Decoded = (() => {
  const api = { able: true, why: '', retries: 0 }, AHEAD = 4, wait = ms => new Promise(r => setTimeout(r, ms));
  function parse(buf) {                    // an animated WebP is a list of complete pictures; each one gets its own small file again
    const d = new DataView(buf), pics = [], tag = o => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3)); let ms = 83;
    if (tag(0) !== 'RIFF' || tag(8) !== 'WEBP') throw new Error('not a WebP file');
    for (let o = 12; o + 8 <= buf.byteLength;) { const n = d.getUint32(o + 4, true); if (tag(o) === 'ANMF') { ms = d.getUint8(o + 20) | d.getUint8(o + 21) << 8 | d.getUint8(o + 22) << 16; const head = new DataView(new ArrayBuffer(12)); [0x52494646, 0, 0x57454250].forEach((x, i) => head.setUint32(i * 4, x)); head.setUint32(4, n - 16 + 4, true); pics.push(new Blob([head, new Uint8Array(buf, o + 24, n - 16)], { type: 'image/webp' })); } o += 8 + n + (n & 1); }
    if (!pics.length) throw new Error('no pictures'); return { pics, step: ms / 1000, length: pics.length * ms / 1000 };
  }
  async function open(blob) {              // a plain image first; where a page may not show blobs as images, the other way
    const url = URL.createObjectURL(blob), i = new Image(); try { i.src = url; await i.decode(); return i; } catch (e) { return await createImageBitmap(blob); } finally { URL.revokeObjectURL(url); }
  }
  const drop = p => { p?.close?.(); };

  const running = new Set(); let last = 0, ticking = false;
  function tick(now) { const dt = Math.min(.25, (now - last) / 1000); last = now; ticking = running.size > 0; if (ticking) requestAnimationFrame(tick); for (const v of running) v.step(dt); }
  const start = () => { if (ticking) return; ticking = true; last = performance.now(); requestAnimationFrame(tick); };

  api.make = source => {
    const v = document.createElement('canvas'), ctx = v.getContext('2d', { willReadFrequently: true }), calls = [], have = new Map(), busy = new Set(); let clip = null, time = 0, told = 0, drawn = -1, going = false, over = false, closed = false;
    function draw() {                      // the picture of this moment, with the next one blended in, so twelve pictures a second look smooth
      const x = time / clip.step, i = Math.min(clip.pics.length - 1, Math.floor(x)), a = have.get(i), b = have.get(i + 1); if (!a || Math.abs(x - drawn) < .3) return !!a;
      const w = a.naturalWidth || a.width; if (v.width !== w) { v.width = w; v.height = a.naturalHeight || a.height; } drawn = x; ctx.globalAlpha = 1; ctx.drawImage(a, 0, 0); if (b && x - i > .1) { ctx.globalAlpha = x - i; ctx.drawImage(b, 0, 0); }
      v.readyState = 4; for (const c of calls.splice(0)) c(); return true;
    }
    async function get(i) {
      busy.add(i); for (let n = 1; !closed; n++) try { const p = await open(clip.pics[i]); if (closed) return drop(p); have.set(i, p); break; } catch (e) { api.retries++; api.why = String(e?.message || e); await wait(Math.min(4000, 150 * n)); }
      busy.delete(i); if (!closed && !v.readyState) draw();
    }
    function feed() {                      // a few pictures are opened ahead; the first one always stays, because every loop goes back to it
      const i = Math.floor(time / clip.step); for (const [k, p] of have) if (k && (k < i || k > i + AHEAD)) { drop(p); have.delete(k); }
      for (let k = i; k <= i + AHEAD && k < clip.pics.length; k++) if (!have.has(k) && !busy.has(k)) get(k);
    }
    v.step = dt => {
      if (!clip) return; const i = Math.floor((time + dt) / clip.step); if (i >= clip.pics.length || have.has(i)) time += dt; feed();      // a picture that is not open yet holds the clock
      if (time >= clip.length) { time = clip.length; over = true; going = false; running.delete(v); v.onended?.(); return; }
      draw(); if (time - told > .2) { told = time; v.ontimeupdate?.(); }
    };
    Object.defineProperties(v, { currentTime: { get: () => time, set: () => { if (closed || !clip) return; time = told = 0; drawn = -1; over = false; feed(); draw(); } }, duration: { get: () => clip ? clip.length : NaN }, paused: { get: () => !going }, ended: { get: () => over } });      // it can only go back to the start, which is all a loop needs
    Object.assign(v, { decoded: true, readyState: 0, muted: true, life: new AbortController(), play: async () => { if (closed) return; if (over) v.currentTime = 0; going = true; running.add(v); start(); }, pause: () => { going = false; running.delete(v); }, requestVideoFrameCallback: c => { calls.push(c); }, close: () => { closed = true; v.pause(); v.life.abort(); for (const p of have.values()) drop(p); have.clear(); clip = null; } });
    v.ready = (async () => { for (let n = 1; !closed; n++) try { const c = parse(await source()); if (closed) return; clip = c; break; } catch (e) { api.retries++; api.why = String(e?.message || e); await wait(Math.min(8000, 400 * n)); } if (closed) return; feed(); if (!v.readyState) await new Promise(ok => calls.push(ok)); })(); return v;
  };
  return api;
})();
