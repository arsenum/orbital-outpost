// Turns a sentence into 384 numbers, so that sentences that mean the same end up close together: "how do I freeze them" is near "what does the cryo pod do".
// It is the small language model all-MiniLM-L6-v2 (Apache 2.0) in plain JavaScript. It runs on the device, sends nothing anywhere and writes nothing: it only compares.
//   const m = Meaning(arrayBuffer of meaning.bin);  m.read('how do I win') -> Float32Array(384), length 1;  Meaning.like(a, b) -> how alike, up to 1
const Meaning = (() => {
  const D = 384, HEADS = 12, H = D / HEADS;
  const make = buf => {
    const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), at = 4 + n, t = {}, ids = new Map(head.words.map((w, i) => [w, i]));
    for (const [name, shape, from, small] of head.tensors) {
      const [r, c = 1] = shape; if (!small) { t[name] = new Float32Array(buf.slice(at + from, at + from + r * c * 4)); continue; }
      const scale = new Float32Array(buf.slice(at + from, at + from + r * 4)), b = new Int8Array(buf, at + from + r * 4, r * c); if (name === 'word') { t.word = { scale, b }; continue; }
      const a = t[name] = new Float32Array(r * c); for (let i = 0, k = 0; i < r; i++) for (let j = 0; j < c; j++, k++) a[k] = b[k] * scale[i];
    }
    function pieces(s) {                   // a word that is not in the list is spelled from parts, longest first
      const out = [ids.get('[CLS]')]; for (const w of s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+|'/g) || []) {
        const part = []; for (let i = 0; i < w.length;) { let j = w.length, id; while (j > i && (id = ids.get((i ? '##' : '') + w.slice(i, j))) === undefined) j--; if (j === i) { part.length = 0; part.push(ids.get('[UNK]')); break; } part.push(id); i = j; } out.push(...part);
      } return [...out.slice(0, 46), ids.get('[SEP]')];
    }
    const layer = (x, n, w, b, out) => {   // out = x * w + b, for n words
      const o = new Float32Array(n * out), c = x.length / n; for (let i = 0; i < n; i++) for (let r = 0; r < out; r++) { let s = b[r]; const xi = i * c, wi = r * c; for (let k = 0; k < c; k += 4) s += x[xi + k] * w[wi + k] + x[xi + k + 1] * w[wi + k + 1] + x[xi + k + 2] * w[wi + k + 2] + x[xi + k + 3] * w[wi + k + 3]; o[i * out + r] = s; } return o;
    };
    const even = (x, n, w, b) => { for (let i = 0; i < n; i++) { let m = 0, v = 0; const o = i * D; for (let k = 0; k < D; k++) m += x[o + k]; m /= D; for (let k = 0; k < D; k++) v += (x[o + k] - m) ** 2; v = Math.sqrt(v / D + 1e-12); for (let k = 0; k < D; k++) x[o + k] = (x[o + k] - m) / v * w[k] + b[k]; } return x; };
    const erf = x => { const a = Math.abs(x), u = 1 / (1 + .3275911 * a), y = 1 - ((((1.061405429 * u - 1.453152027) * u + 1.421413741) * u - .284496736) * u + .254829592) * u * Math.exp(-a * a); return x < 0 ? -y : y; };
    function read(s) {
      const p = pieces(s), n = p.length; let x = new Float32Array(n * D); for (let i = 0; i < n; i++) for (let k = 0; k < D; k++) x[i * D + k] = t.word.b[p[i] * D + k] * t.word.scale[p[i]] + t.place[i * D + k]; even(x, n, t['n.w'], t['n.b']);
      for (let l = 0; l < 6; l++) {
        const q = layer(x, n, t[l + 'q.w'], t[l + 'q.b'], D), key = layer(x, n, t[l + 'k.w'], t[l + 'k.b'], D), v = layer(x, n, t[l + 'v.w'], t[l + 'v.b'], D), z = new Float32Array(n * D), a = new Float32Array(n);
        for (let h = 0; h < HEADS; h++) for (let i = 0; i < n; i++) {
          let top = -Infinity, sum = 0; for (let j = 0; j < n; j++) { let d = 0; for (let k = 0; k < H; k++) d += q[i * D + h * H + k] * key[j * D + h * H + k]; a[j] = d / Math.sqrt(H); top = Math.max(top, a[j]); }
          for (let j = 0; j < n; j++) sum += a[j] = Math.exp(a[j] - top); for (let j = 0; j < n; j++) { const g = a[j] / sum; for (let k = 0; k < H; k++) z[i * D + h * H + k] += g * v[j * D + h * H + k]; }
        }
        const o = layer(z, n, t[l + 'o.w'], t[l + 'o.b'], D); for (let k = 0; k < o.length; k++) o[k] += x[k]; even(o, n, t[l + 'a.w'], t[l + 'a.b']);
        const u = layer(o, n, t[l + 'u.w'], t[l + 'u.b'], D * 4); for (let k = 0; k < u.length; k++) u[k] = u[k] * .5 * (1 + erf(u[k] * Math.SQRT1_2)); x = layer(u, n, t[l + 'd.w'], t[l + 'd.b'], D); for (let k = 0; k < x.length; k++) x[k] += o[k]; even(x, n, t[l + 'f.w'], t[l + 'f.b']);
      }
      const e = new Float32Array(D); let size = 0; for (let i = 0; i < n; i++) for (let k = 0; k < D; k++) e[k] += x[i * D + k]; for (const v of e) size += v * v; size = Math.sqrt(size); for (let k = 0; k < D; k++) e[k] /= size; return e;
    }
    return { read, pieces };
  };
  make.like = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  return make;
})();
if (typeof module !== 'undefined') module.exports = Meaning;
