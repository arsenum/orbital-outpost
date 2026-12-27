// Keeps downloaded videos and surface pictures in the browser's file storage (OPFS), in a folder of their own beside the saves, so that they are fetched once.
//   vault.bytes(path)     a file of the game, as bytes: from the folder, or from the network and then kept
//   vault.ahead(paths)    fetches these in the background, one at a time and in this order, while vault.quiet() says the line is free
// media.json (made by tools/media-list.js) gives each file's size and fingerprint. A changed file gets a new fingerprint, so the old copy is deleted and the new one fetched.
// Only files that match the list are kept. Without the list, or without OPFS (the iPad app, an older browser), everything loads from the network as before.
// When space runs low the files used longest ago go, which are those of old missions. The saves are in another folder and are never touched.
const vault = (() => {
  const DIR = 'orbital-outpost-files', USED = 'used.json', SPARE = 80e6, MOST = 40e6;      // SPARE: room always left free; MOST: the most fetched ahead at one asking
  const able = location.href !== 'about:srcdoc' && location.protocol !== 'file:' && isSecureContext && !!navigator.storage?.getDirectory && !!self.FileSystemFileHandle?.prototype.createWritable && !!self.crypto?.subtle;
  const api = { quiet: () => true, kept: 0, read: 0 }, pending = new Map(), wait = ms => new Promise(r => setTimeout(r, ms));
  let dir = null, list = {}, used = {}, writing = Promise.resolve(), queue = [], running = false, asked = false, noted = 0;
  const has = path => Object.prototype.hasOwnProperty.call(list, path), nameOf = path => encodeURIComponent(path) + '@' + list[path][1];
  async function open() {
    const r = await fetch('media.json', { cache: 'no-cache' }); if (!r.ok) return; list = (await r.json()).files;
    const root = await navigator.storage.getDirectory(), d = await root.getDirectoryHandle(DIR, { create: true });
    try { used = JSON.parse(await (await (await d.getFileHandle(USED)).getFile()).text()) || {}; } catch {}
    const good = new Set(Object.keys(list).map(nameOf)), old = []; for await (const name of d.keys()) if (name !== USED && !good.has(name)) old.push(name);
    for (const name of old) { await d.removeEntry(name).catch(() => {}); delete used[name]; } dir = d;
  }
  const ready = able ? Promise.race([open().catch(e => console.warn('Files are not kept: ' + e.message)), wait(4000)]) : Promise.resolve();      // a storage that hangs must not hold up the game
  function note() {                        // when each file was last used, written a little later, many at once
    clearTimeout(noted); noted = setTimeout(async () => { try { const w = await (await dir.getFileHandle(USED, { create: true })).createWritable(); await w.write(JSON.stringify(used)); await w.close(); } catch {} }, 2000);
  }
  const touch = path => { used[nameOf(path)] = Date.now(); note(); };
  async function stored(path) { try { const f = await (await dir.getFileHandle(nameOf(path))).getFile(); return f.size === list[path][0] ? f : null; } catch { return null; } }
  async function fromNet(path, fresh) { const r = await fetch(path, fresh ? { cache: 'no-cache' } : undefined); if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }
  async function room(size) {
    const e = await navigator.storage.estimate?.().catch(() => null); if (!e?.quota) return true;
    let over = size + Math.min(SPARE, e.quota * .2) - (e.quota - e.usage); if (over <= 0) return true;
    const names = []; for await (const name of dir.keys()) if (name !== USED) names.push(name); names.sort((a, b) => (used[a] || 0) - (used[b] || 0));
    for (const name of names) { if (over <= 0) break; try { const n = (await (await dir.getFileHandle(name)).getFile()).size; await dir.removeEntry(name); over -= n; delete used[name]; } catch {} }
    note(); return over <= 0;
  }
  async function put(path, buf) {
    const [size, print] = list[path]; if (buf.byteLength !== size) return;
    const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join(''); if (sum !== print) return;      // an old copy from the browser's own cache is not kept
    if (!asked) { asked = true; navigator.storage.persisted?.().then(p => p || navigator.storage.persist()).catch(() => {}); }      // asks the browser not to clear the storage by itself
    if (!await room(size)) return;
    const name = nameOf(path), w = await (await dir.getFileHandle(name, { create: true })).createWritable();
    try { await w.write(buf); await w.close(); api.kept++; touch(path); } catch (e) { await w.abort?.().catch(() => {}); await dir.removeEntry(name).catch(() => {}); }
  }
  api.bytes = async path => {
    await ready; if (!dir || !has(path)) return fromNet(path);
    let p = pending.get(path); if (p) return p;
    p = (async () => {
      const f = await stored(path); if (f) try { const b = await f.arrayBuffer(); api.read++; touch(path); return b; } catch {}
      const b = await fromNet(path, true); writing = writing.then(() => put(path, b)).catch(() => {}); return b;      // it is used at once and written while it plays
    })(); pending.set(path, p); p.finally(() => pending.delete(path)).catch(() => {}); return p;
  };
  async function run() {
    if (running) return; running = true; await ready; await window.picturesIn;
    while (dir && queue.length) {
      if (!api.quiet()) { await wait(3000); continue; }
      const path = queue.shift(); if (await stored(path)) { touch(path); continue; }
      try { await api.bytes(path); await writing; } catch {}
    }
    running = false;
  }
  api.ahead = async paths => {             // a new asking replaces what was still waiting
    if (navigator.connection?.saveData) return; await ready; if (!dir) return;
    let n = 0; queue = [...new Set(paths)].filter(p => has(p) && (n += list[p][0]) <= MOST); run();
  };
  return api;
})();
