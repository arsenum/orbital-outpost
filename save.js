// Saved games and settings. They live in the browser's own file storage (OPFS), one small file for each name, in the folder orbital-outpost.
// store.get and store.set work at once, on a copy in memory. A new value first goes into local storage, so closing the page can't lose it, then into its file,
// and then the local copy is removed. What is still in local storage at the next start (an unfinished write, or a save from before there were files) is newer, so it wins and moves over.
// Without OPFS (old browsers, some private windows, the iPad app with its own profiles) everything stays in local storage, as before.
const store = (() => {
  const PRE = 'orbit-', MOVED = 'orbital-opfs', mem = new Map(), dirty = new Set(), local = (f, d) => { try { return f(localStorage) } catch { return d } };
  let dir = null, broken = false, working = null; const news = window.BroadcastChannel ? new BroadcastChannel('orbital-outpost') : null;
  const file = k => encodeURIComponent(k) + '.json', isJson = s => { try { JSON.parse(s); return true } catch { return false } };
  if (news) news.onmessage = e => { if (dir && Array.isArray(e.data)) mem.set(e.data[0], e.data[1]); };      // another tab saved something
  async function put(k) { const text = mem.get(k), w = await (await dir.getFileHandle(file(k), { create: true })).createWritable(); await w.write(text); await w.close(); if (mem.get(k) !== text) return false; local(l => { if (l.getItem(PRE + k) === text) l.removeItem(PRE + k); }); return true; }
  async function work() { while (dirty.size) { const k = [...dirty][0]; dirty.delete(k); try { if (!await put(k)) dirty.add(k); } catch (e) { console.warn('Save file: ' + e.message); } } working = null; }      // a value that can't be written stays in local storage
  const flush = () => working ||= work();
  async function open() {
    if (location.href === 'about:srcdoc' || !window.isSecureContext || !navigator.storage?.getDirectory || !window.FileSystemFileHandle?.prototype.createWritable) throw new Error('no file storage here');
    const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('orbital-outpost', { create: true }), all = [];
    for await (const [name, h] of d.entries()) if (name.endsWith('.json')) all.push(h.getFile().then(f => f.text()).then(text => { if (isJson(text)) mem.set(decodeURIComponent(name.slice(0, -5)), text); }));
    await Promise.all(all); return d;
  }
  const ready = (async () => {
    local(l => { for (const key of Object.keys(l)) if (key.startsWith(PRE) && !isJson(l.getItem(key))) l.setItem(key, JSON.stringify(l.getItem(key))); });      // older versions wrote the graphics choice as plain text
    const before = local(l => l.getItem(MOVED));
    try { const d = await Promise.race([open(), new Promise((_, no) => setTimeout(() => no(new Error('file storage does not answer')), before ? 1e4 : 3e3))]); dir = d; }
    catch (e) { console.warn('Saves: ' + e.message); mem.clear(); broken = !!before; return; }      // broken: there are saves in files, but they can't be read now. Then nothing is written, so they are not replaced
    local(l => { for (const key of Object.keys(l)) if (key.startsWith(PRE)) { const k = key.slice(PRE.length); mem.set(k, l.getItem(key)); dirty.add(k); } });
    if (dirty.size) await Promise.race([flush(), new Promise(ok => setTimeout(ok, 3e3))]);
    local(l => l.setItem(MOVED, '1'));
  })();
  return {
    ready, flush: () => working || Promise.resolve(), get where() { return dir ? 'files' : broken ? 'memory' : 'local storage'; },
    get(k, d) { try { return JSON.parse(dir || broken ? mem.get(k) ?? null : localStorage.getItem(PRE + k)) ?? d } catch { return d } },
    set(k, v) {
      const text = JSON.stringify(v); if (text === undefined) return; if (dir || broken) { if (mem.get(k) === text) return; mem.set(k, text); } if (broken) return;
      local(l => l.setItem(PRE + k, text)); if (dir) { news?.postMessage([k, text]); dirty.add(k); flush(); }
    },
  };
})();
