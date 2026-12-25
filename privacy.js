// The privacy policy, in the start menu. Shown only when the game folder holds privacy.html, which the App Store build adds; the text is shown without its links.
(async () => {
  const text = await fetch('privacy.html').then(r => r.ok ? r.text() : '').catch(() => ''), page = new DOMParser().parseFromString(text, 'text/html'), main = page.querySelector('main');
  if (!/privacy/i.test(main?.querySelector('h1')?.textContent || '')) return;
  const box = $('policy'), close = () => { box.hidden = true; $('private').focus({ preventScroll: true }); };
  $('ptext').append(...[...main.querySelectorAll('h1, h2, p, li')].map(e => Object.assign(document.createElement(e.localName === 'li' ? 'p' : e.localName), { textContent: e.textContent.trim() })));
  $('private').hidden = false; $('private').onclick = () => { box.hidden = false; $('ptext').scrollTop = 0; $('pclose').focus({ preventScroll: true }); };
  $('pclose').onclick = close; box.onclick = e => { if (e.target === box) close(); };
  addEventListener('keydown', e => { if (box.hidden) return; e.stopImmediatePropagation(); if (e.key === 'Escape') close(); }, true);
})();
