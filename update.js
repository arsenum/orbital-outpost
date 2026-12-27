// "Update ready": a site built by tools/pages.js says when it was built, in a meta tag and in version.json. An open page asks for that file every minute and when the player comes back to it.
// Nothing reloads by itself. "Update now" keeps what can be kept, fetches every file anew, past the browser's cache, and loads the page again.
// Elsewhere (claude.ai, the iPad app, the game folder) there is no such tag, and nothing here runs.
(() => {
  const built = +document.querySelector('meta[name="game-built"]')?.content; if (!built || !/^https?:$/.test(location.protocol)) return;
  let ready = 0, later = 0, asked = 0;
  const box = Object.assign(document.createElement('div'), { id: 'update', className: 'panel', hidden: true }), words = document.createElement('p'), now = document.createElement('button'), wait = document.createElement('button');
  box.setAttribute('role', 'status'); now.textContent = 'Update now'; now.className = 'go'; wait.textContent = 'Later'; box.append(words, now, wait); document.body.append(box);
  function text() {                        // what updating would cost right now
    if (mode !== 'play' || g.over) return 'Update ready';
    if (team.on) return team.others ? 'Update ready. You will leave the shared battle and have to ask to join again.' : 'Update ready. Updating ends this shared battle.';
    return tale.on || filmOn || busy(g) ? 'Update ready. You will go back to your last save, before this wave.' : 'Update ready. Your battle is saved first.';
  }
  function show() { box.hidden = !ready || ready <= later; if (!box.hidden) { const t = text(); if (words.textContent !== t) words.textContent = t; } }
  async function check() {
    if (document.hidden || performance.now() - asked < 5000) return; asked = performance.now();
    try { const r = await fetch('version.json?' + Date.now(), { cache: 'no-store' }), v = r.ok && await r.json(); if (v && v.built > built) ready = v.built; } catch {}      // offline: the next time
    show();
  }
  wait.onclick = () => { later = ready; show(); };      // until there is a still newer one
  now.onclick = async () => {
    now.disabled = wait.disabled = true; words.textContent = 'Updating…';
    try {
      if (mode === 'play' && !g.over && !team.on && !tale.on && !filmOn && !busy(g)) store3(pack()); await store.flush();
      const ours = new URL('.', location.href).href, files = new Set([location.href.split('#')[0], ours + 'media.json', ...performance.getEntriesByType('resource').map(e => e.name.split('#')[0]).filter(u => u.startsWith(ours) && /\.(js|css|json|html)$/.test(u.split('?')[0]) && !u.includes('version.json'))]);
      await Promise.race([Promise.all([...files].map(u => fetch(u, { cache: 'reload' }).then(r => r.blob()).catch(() => {}))), new Promise(ok => setTimeout(ok, 15000))]);
    } catch (e) { console.warn('Update: ' + e.message); }
    location.reload();
  };
  setInterval(check, 60000); setInterval(() => { if (!box.hidden) show(); }, 1000); addEventListener('visibilitychange', check); addEventListener('pageshow', check); setTimeout(check, 8000);
})();
