// Playing together over an open link: browsers connect to each other directly (WebRTC). Only for pages that allow it, such as GitHub Pages; claude.ai blocks it, so there team.js uses the page's own `room`.
// Trystero (trystero.min.js) brings the browsers together: it leaves an encrypted note at public Nostr relays, the other browser finds it, and from then on nothing goes through a relay.
// This file offers what team.js expects of a room: join(name), presence(patch), peers(), connected(). The lobby, where open battles are listed, is one Trystero room and every battle is another, named by its code.
// So a friend's code leads to the friend even when the lobby is too full to show everybody. Players' cameras (cams.js) go through the battle's room only.
// Nothing connects before the Together menu is open, because players who connect directly can see each other's internet address.
// Everything that comes in was written by a stranger's browser: sizes are limited here, and team.js checks each value before it uses it.
// Not on a claude.ai page, which blocks it (window.claude is there), not over another connection already set up (tools/team-test.js), and not from a file or inside the iPad app: there the game has no Together tab.
if (!window.orbitRoom && !window.claude && /^https?:$/.test(location.protocol)) window.orbitRoom = async () => {
  const APP = 'k3w8-orbit-7f2c91', MOST = 4096, PEERS = 60, EVERY = 40, copy = v => JSON.parse(JSON.stringify(v)), rooms = new Map(), gone = new Map();
  let lib = null, sockets = () => ({});
  function make(name) {
    let net = null, act = null, me = '', mine = {}, sent = '', timer = 0, list = null, self = null, open = true, starting = null, seen = null; const here = new Set(), others = new Map(), early = [];
    const post = (v, target) => { if (target.length) act?.send({ v }, { target }).catch(() => {}); };      // somebody who left meanwhile
    const push = () => { timer = 0; const j = JSON.stringify(mine); if (!open || !act || j === sent) return; sent = j; post(mine, [...here]); };
    const r = {
      name, connected: () => name ? navigator.onLine : Object.values(sockets()).some(s => s.readyState === 1) || here.size > 0,
      peers: () => list ||= me ? [self ||= { peer: me, kind: 'viewer', isMe: true, sameTab: true, presence: copy(mine) }, ...others.values()] : [],
      presence: async patch => { const next = { ...mine }; for (const k in patch) patch[k] === null ? delete next[k] : next[k] = patch[k]; if (JSON.stringify(next).length > MOST) throw new Error('too much to send'); mine = next; list = self = null; timer ||= setTimeout(push, EVERY); },
      leave: async () => { if (!open) return; open = false; clearTimeout(timer); rooms.delete(name); const end = Promise.resolve(net?.leave()).catch(() => {}); gone.set(name, end); await end; },
      media: {                            // pictures and sound from players' cameras
        send: (s, to) => net?.addStream(s, { target: to })?.catch?.(() => {}), stop: (s, to) => { try { net?.removeStream(s, { target: to }); } catch {} }, onStream: f => { seen = f; for (const q of early.splice(0)) f(...q); },
      },
      wake: () => starting ||= (async () => {
        lib ||= await import(new URL('trystero.min.js', document.baseURI)); sockets = lib.getRelaySockets; await gone.get(name); if (!open) return;
        net = lib.joinRoom({ appId: APP, identity: 'none', relayConfig: { warnOnRelayFailure: false, ...(window.orbitRelays ? { urls: window.orbitRelays } : {}) } }, name ? 'battle-' + name : 'lobby');
        act = net.makeAction('p'); act.onReceive?.(({ byteLength }) => byteLength <= MOST * 2);
        act.onMessage((m, { peerId }) => { if (!here.has(peerId) || !m || !m.v || typeof m.v !== 'object' || Array.isArray(m.v)) return; others.set(peerId, { peer: peerId, kind: 'viewer', isMe: false, sameTab: false, presence: m.v }); list = null; });
        net.onPeerJoin(({ peerId }) => { if (here.size >= PEERS) return; here.add(peerId); post(mine, [peerId]); }, { replay: true });
        net.onPeerLeave(({ peerId }) => { here.delete(peerId); others.delete(peerId); list = null; });
        net.onPeerStream((s, { peerId }) => { if (seen) seen(peerId, s); else early.push([peerId, s]); });
        me = (await net.getSelf()).peerId; list = self = null;
      })().catch(e => { starting = null; console.warn('Playing together: ' + e.message); }),
      get ready() { return !!me; }, end: () => net?.leave(),
    };
    rooms.set(name, r); return r;
  }
  const lobby = make('');
  lobby.direct = true; lobby.join = async name => { const r = rooms.get(name) || make(name); await r.wake(); if (!r.ready) { rooms.delete(name); throw new Error('not connected'); } return r; };
  addEventListener('pagehide', () => { for (const r of rooms.values()) r.end(); }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });      // the others see at once that this player is gone
  return lobby;
};
