// Silent loops without a video player: the browser's own decoder (WebCodecs) hands over the pictures, and a canvas shows them.
// On an iPad every <video> needs a player from the system's media service, which can hang or crash when many are made. Four waiting faces need none this way.
//   const v = Decoded.make(promise of an mp4's bytes)   a canvas that behaves like a muted <video>: play, pause, currentTime, duration, readyState, onended, ontimeupdate, onerror
//   Decoded.able     false where the decoder is missing or has failed; the caller then uses a normal <video>
const Decoded = (() => {
  const api = { able: typeof VideoDecoder === 'function' && typeof EncodedVideoChunk === 'function' };
  function parse(buf) {                    // finds the pictures in a plain mp4 with one H.264 track: where each one is, when it is shown, and whether it stands alone
    const d = new DataView(buf), name = o => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
    const boxes = (o, end) => { const l = {}; while (o + 8 <= end) { let n = d.getUint32(o), head = 8; if (n === 1) { n = Number(d.getBigUint64(o + 8)); head = 16; } else if (!n) n = end - o; if (n < 8) break; (l[name(o + 4)] ||= []).push([o + head, o + n]); o += n; } return l; };
    const moov = boxes(0, buf.byteLength).moov?.[0]; if (!moov) throw new Error('no moov');
    for (const trak of boxes(...moov).trak || []) {
      const mdia = boxes(...boxes(...trak).mdia[0]); if (name(mdia.hdlr[0][0] + 8) !== 'vide') continue;
      const h = mdia.mdhd[0][0], scale = d.getUint32(h + (d.getUint8(h) ? 20 : 12)), st = boxes(...boxes(...mdia.minf[0]).stbl[0]), at = k => st[k]?.[0][0], many = k => st[k] ? d.getUint32(at(k) + 4) : 0;
      const entry = at('stsd') + 8, kind = name(entry + 4); if (kind !== 'avc1' && kind !== 'avc3') throw new Error(kind); const avcC = boxes(entry + 86, entry + d.getUint32(entry)).avcC[0], hex = i => d.getUint8(avcC[0] + i).toString(16).padStart(2, '0');
      const config = { codec: `avc1.${hex(1)}${hex(2)}${hex(3)}`, codedWidth: d.getUint16(entry + 32), codedHeight: d.getUint16(entry + 34), description: buf.slice(...avcC), optimizeForLatency: true };
      const z = at('stsz'), same = d.getUint32(z + 4), n = d.getUint32(z + 8), pics = Array.from({ length: n }, (_, i) => ({ n: same || d.getUint32(z + 12 + i * 4), key: !st.stss }));
      for (let i = 0; i < many('stss'); i++) pics[d.getUint32(at('stss') + 8 + i * 4) - 1].key = true;
      let t = 0, k = 0; for (let i = 0; i < many('stts'); i++) for (let c = d.getUint32(at('stts') + 8 + i * 8); c > 0 && k < n; c--) { pics[k++].t = t; t += d.getUint32(at('stts') + 12 + i * 8); }
      k = 0; for (let i = 0; i < many('ctts'); i++) for (let c = d.getUint32(at('ctts') + 8 + i * 8); c > 0 && k < n; c--) pics[k++].t += d.getInt32(at('ctts') + 12 + i * 8);
      const wide = !!st.co64, o = at(wide ? 'co64' : 'stco') + 8, chunks = many(wide ? 'co64' : 'stco'), runs = many('stsc'), s = at('stsc') + 8; k = 0;
      for (let c = 0, r = 0; c < chunks; c++) { while (r + 1 < runs && d.getUint32(s + (r + 1) * 12) <= c + 1) r++; let p = wide ? Number(d.getBigUint64(o + c * 8)) : d.getUint32(o + c * 4); for (let i = d.getUint32(s + r * 12 + 4); i > 0 && k < n; i--) { pics[k].o = p; p += pics[k++].n; } }
      const first = Math.min(...pics.map(p => p.t)); for (const p of pics) p.t = (p.t - first) / scale; return { config, pics, length: t / scale };
    }
    throw new Error('no picture track');
  }

  const running = new Set(); let last = 0, ticking = false;
  function tick(now) { const dt = Math.min(.25, (now - last) / 1000); last = now; for (const v of running) v.step(dt); ticking = running.size > 0; if (ticking) requestAnimationFrame(tick); }
  const start = () => { if (ticking) return; ticking = true; last = performance.now(); requestAnimationFrame(tick); };

  api.make = source => {
    const v = document.createElement('canvas'), ctx = v.getContext('2d'), calls = []; let clip = null, buf = null, dec = null, at = 0, time = 0, told = 0, frames = [], going = false, over = false, closed = false, run = 0, done = false;
    const fail = e => { if (closed) return; api.able = false; api.why = String(e?.message || e); v.close(); v.onerror?.(); };
    const show = f => { if (v.width !== f.displayWidth) { v.width = f.displayWidth; v.height = f.displayHeight; } ctx.drawImage(f, 0, 0, v.width, v.height); f.close(); v.readyState = 4; for (const c of calls.splice(0)) c(); };
    function feed() {                      // keeps a few pictures ready and no more, because each one holds memory of the decoder
      if (closed || !clip || !dec || dec.state !== 'configured') return; while (at < clip.pics.length && dec.decodeQueueSize + frames.length < 5) { const p = clip.pics[at++]; dec.decode(new EncodedVideoChunk({ type: p.key ? 'key' : 'delta', timestamp: Math.round(p.t * 1e6), data: new Uint8Array(buf, p.o, p.n) })); }
      if (at >= clip.pics.length && !done) { done = true; const mine = run; dec.flush().catch(e => { if (mine === run && !closed && e.name !== 'AbortError') fail(e); }); }
    }
    function rewind() {                    // back to the first picture, which is shown even while the loop stands still
      const mine = ++run; for (const f of frames.splice(0)) f.close(); at = time = told = 0; over = done = false; let fresh = true; if (dec && dec.state !== 'closed') dec.close();
      dec = new VideoDecoder({ output: f => { if (mine !== run || closed) return f.close(); if (fresh) { fresh = false; show(f); } else frames.push(f); feed(); }, error: e => { if (mine === run) fail(e); } }); dec.configure(clip.config); feed();
    }
    v.step = dt => {
      if (!v.readyState) return; if (frames.length || at < clip.pics.length || !done) time += dt; let f = null; while (frames.length && frames[0].timestamp / 1e6 <= time) { f?.close(); f = frames.shift(); } if (f) show(f);
      if (!frames.length && time < clip.length) time = Math.min(time, (at / clip.pics.length) * clip.length + .2); feed();      // the decoder is behind: the clock waits for it
      if (time - told > .2) { told = time; v.ontimeupdate?.(); }
      if (done && !frames.length && time >= clip.length - .06) { over = true; going = false; running.delete(v); v.onended?.(); }
    };
    Object.defineProperties(v, { currentTime: { get: () => time, set: () => { if (clip && !closed && (time > 0 || over)) try { rewind(); } catch (e) { fail(e); } } }, duration: { get: () => clip ? clip.length : NaN }, paused: { get: () => !going }, ended: { get: () => over } });      // it can only go back to the start, which is all a loop needs
    Object.assign(v, { decoded: true, readyState: 0, muted: true, play: async () => { if (closed) return; if (over) v.currentTime = 0; going = true; running.add(v); start(); }, pause: () => { going = false; running.delete(v); }, requestVideoFrameCallback: c => { calls.push(c); }, close: () => { if (closed) return; closed = true; run++; v.pause(); for (const f of frames.splice(0)) f.close(); if (dec && dec.state !== 'closed') dec.close(); buf = clip = null; } });
    v.ready = Promise.resolve(source).then(b => { if (closed) return; buf = b; clip = parse(b); rewind(); return new Promise(ok => v.readyState ? ok() : calls.push(ok)); }).catch(fail); return v;
  };
  return api;
})();
