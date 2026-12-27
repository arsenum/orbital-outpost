// Playing together over an open link: browsers connect to each other directly (WebRTC). Only for pages that allow it, such as GitHub Pages; claude.ai blocks it, so there team.js uses the page's own `room`.
// Trystero (trystero.min.js) brings the browsers together: it leaves an encrypted note at public Nostr relays, the other browser finds it, and from then on nothing goes through a relay.
// This file offers what team.js expects of a room: join(name), presence(patch), peers(), connected(). Everybody on the page is in one Trystero room (the lobby); a battle is a name inside it, and only its players get its messages.
// Nothing connects before the Together menu is open, because players who connect directly can see each other's internet address.
// Everything that comes in was written by a stranger's browser: sizes are limited here, and team.js checks each value before it uses it.
window.orbitRoom = async () => {
  const APP = 'k3w8-orbit-7f2c91', MOST = 4096, PEERS = 60, EVERY = 40, copy = v => JSON.parse(JSON.stringify(v));
  let net = null, act = null, me = '', starting = null, sockets = () => ({}); const rooms = new Map(), here = new Set();
  const post = (n, v, target) => act?.send({ n, v }, { target }).catch(() => {});      // somebody who left meanwhile
  function make(name) {
    let mine = {}, sent = '', timer = 0, list = null, self = null, open = true; const others = new Map();
    const push = () => { timer = 0; const j = JSON.stringify(mine); if (!open || j === sent) return; sent = j; const to = name ? [...others.keys()] : [...here]; if (to.length) post(name, mine, to); };
    const r = {
      name, connected: () => name ? navigator.onLine : Object.values(sockets()).some(s => s.readyState === 1) || here.size > 0,
      peers: () => list ||= me ? [self ||= { peer: me, kind: 'viewer', isMe: true, sameTab: true, presence: copy(mine) }, ...others.values()] : [],
      presence: async patch => { const next = { ...mine }; for (const k in patch) patch[k] === null ? delete next[k] : next[k] = patch[k]; if (JSON.stringify(next).length > MOST) throw new Error('too much to send'); mine = next; list = self = null; timer ||= setTimeout(push, EVERY); },
      leave: async () => { if (!open) return; open = false; clearTimeout(timer); rooms.delete(name); if (others.size) post(name, null, [...others.keys()]); },
      hello: to => post(name, mine, to),
      take(peer, v) { const known = others.has(peer); if (!v) others.delete(peer); else others.set(peer, { peer, kind: 'viewer', isMe: false, sameTab: false, presence: v }); list = null; if (v && !known && name) r.hello([peer]); }      // a newcomer in this battle gets an answer
    };
    rooms.set(name, r); return r;
  }
  const lobby = make('');
  lobby.direct = true;
  let seen = () => {}; const early = [];      // pictures and sound from other players' cameras, see cams.js
  lobby.media = { send: (s, to) => net?.addStream(s, { target: to })?.catch?.(() => {}), stop: (s, to) => { try { net?.removeStream(s, { target: to }); } catch {} }, onStream: f => { seen = f; for (const q of early.splice(0)) f(...q); } };
  lobby.wake = () => starting ||= (async () => {
    const lib = await import(new URL('trystero.min.js', document.baseURI)); sockets = lib.getRelaySockets;
    net = lib.joinRoom({ appId: APP, identity: 'none', relayConfig: { warnOnRelayFailure: false, ...(window.orbitRelays ? { urls: window.orbitRelays } : {}) } }, 'lobby');
    act = net.makeAction('p'); act.onReceive?.(({ byteLength }) => byteLength <= MOST * 2);
    act.onMessage((m, { peerId }) => { if (!here.has(peerId) || !m || typeof m.n !== 'string' || (m.v !== null && (typeof m.v !== 'object' || Array.isArray(m.v)))) return; rooms.get(m.n)?.take(peerId, m.v); });
    net.onPeerJoin(({ peerId }) => { if (here.size >= PEERS) return; here.add(peerId); for (const r of rooms.values()) r.hello([peerId]); }, { replay: true });
    net.onPeerLeave(({ peerId }) => { here.delete(peerId); for (const r of rooms.values()) r.take(peerId, null); });
    net.onPeerStream((s, { peerId }) => { if (seen.length) seen(peerId, s); else early.push([peerId, s]); });
    me = (await net.getSelf()).peerId; for (const r of rooms.values()) r.presence({});
  })().catch(e => { starting = null; console.warn('Playing together: ' + e.message); });
  lobby.join = async name => { await lobby.wake(); if (!me) throw new Error('not connected'); if (rooms.has(name)) return rooms.get(name); const r = make(name); if (here.size) r.hello([...here]); return r; };
  addEventListener('pagehide', () => { net?.leave(); }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });      // the others see at once that this player is gone
  return lobby;
};
