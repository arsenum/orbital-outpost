// Good choices: notices what the player decided well, so that the crew can praise exactly that. Each cue is given only when its words are sure to be true,
// only for the player's own idea (never for something the crew asked for), and only when it has videos in MORE. The list for writers is in packs/README.md.
const choices = (() => {
  const GAP = 45; let game = null, seen = null, levels = null, spent = 0, left = 0, spentAt = 0, asked = null, before = 0, changed = false, praised = -1e9, due = null, wave = null;
  const total = () => g.towers.reduce((n, t) => n + t.spent, 0), place = () => g.q === undefined ? 'm' + g.m : g.q, fell = () => store.get(mine('fell'), {});
  const say = id => { cue(id); if (crew.next !== id) return false; crew.wait = 16; praised = crew.t; due = null; return true; };
  const good = id => { if (!MORE[id] || !hasNew(id) || due || crew.t - praised < GAP || !cooled(id)) return false; if (!say(id)) due = { id, until: crew.t + 12 }; return true; };      // something more urgent is waiting: she says it a moment later
  const guards = t => { for (let d = g.len * .82; d < g.len; d += .25) if (TOWERS[t.k].range && dist(at(g, d), t) <= TOWERS[t.k].range) return true; return false; };
  const core3 = () => g.lives + g.spent;      // a cell spent on a rocket is a choice, not a loss
  const begin = () => ({ n: g.wave, lives: core3(), coins: g.coins, trouble: false, back: new Set(g.towers.filter(guards)), saved: false, order: g.order?.who === 'claudia' ? g.order : null, other: false });      // what a wave started with
  const start = () => { game = g; seen = new Set(g.towers); levels = new Map(g.towers.map(t => [t, t.l])); spent = total(); left = g.coins; spentAt = g.wave; asked = null; before = 0; changed = false; praised = -1e9; due = null; wave = begin(); };
  function built(t) {                      // a new tower: does it answer what is coming, and is it in a good place?
    const next = [...(busy(g) ? waveList(g.wave, g.q) : []), ...(waveList(g.wave + 1, g.q) || [])], many = (...ks) => next.filter(w => ks.includes(w[0])).reduce((n, w) => n + w[1], 0), only = g.towers.filter(o => o.k === t.k).length === 1;
    if (t.k === 'laser' && only && many('ice', 'comet', 'tank', 'boss')) return good('goodtool');
    if (t.k === 'missile' && only && (many('rock') || next.some(w => ['scout', 'shard', 'tank'].includes(w[0]) && w[1] >= 8))) return good('goodtool');
    if (t.k === 'cryo' && only && (many('fighter') || many('scout') >= 8)) return good('goodslow');
    if (t.k === 'repair' && only && (many('ice') || g.towers.some(o => o.frozen > 0))) return good('goodrepair');
    if (t.k === 'mine' && only && g.wave <= 2 && g.total - g.wave >= 4) return good('goodmine');
    if (TOWERS[t.k].range && g.towers.length > 1) { const mine = reach(g, t.k, t.rock), other = g.rt.rocks.map((_, i) => i).filter(i => free(g, i)).map(i => reach(g, t.k, i)); if (other.length >= 4 && other.every(n => n <= mine) && good('goodspot')) return true; }
    return new Set(g.towers.map(o => o.k)).size === 4 && only && good('goodmix');
  }
  function raised(t, cost) {               // one upgrade, bought instead of another small tower, on the tower that sees the most
    if (!TOWERS[t.k].range || g.coins + cost < TOWERS.blaster.cost || !g.rt.rocks.some((_, i) => free(g, i))) return false;
    const sees = o => TOWERS[o.k].range ? reach(g, 'blaster', o.rock) : 0; return g.towers.length > 2 && g.towers.every(o => sees(o) <= sees(t)) && good('goodupgrade');
  }
  return {
    look() {                               // about once a second during a battle
      if (game !== g) return start(); if (due && (crew.t > due.until || g.over)) due = null; if (due) say(due.id); if (wave.n !== g.wave) wave = { ...begin(), lives: wave.lives, coins: Math.max(left, wave.coins) };      // core and credits as they were before the wave
      const now = total(), fresh = g.towers.filter(t => !seen.has(t)), up = g.towers.filter(t => seen.has(t) && t.l > levels.get(t)), cost = now - spent; if (g.towers.some(t => t.frozen > 0) || core3() < wave.lives) wave.trouble ||= true;
      if (cost > 0) {
        changed = true; const waited = cost >= 100 && cost > left && g.wave > spentAt, wanted = t => !!asked && asked.k === t.k, own = fresh.filter(t => !wanted(t) || asked.up), ups = up.filter(t => !wanted(t) || !asked.up);
        if (wave.order && fresh.concat(up).some(t => t.k !== wave.order.k)) wave.other = true;
        if (own.length + ups.length) { if (busy(g) && wave.trouble && !wave.saved && cost <= wave.coins) wave.saved = true; own.some(built) || (ups.length === 1 && !fresh.length && raised(ups[0], cost)) || (waited && good('goodwait')); }
        left = g.coins; spentAt = g.wave;
      } else if (!busy(g)) wave.coins = g.coins; if (!busy(g)) wave.lives = core3();
      for (const t of g.towers) { seen.add(t); levels.set(t, t.l); } spent = now; asked = g.order ? { k: g.order.k, up: g.order.up } : null;
    },
    see(e) {                               // the events of the battle
      if (mode !== 'play' || game !== g) return;
      if (e.e === 'pop' && !wave.held && e.d > g.len * .85 && !['shard', 'chunk', 'mini'].includes(e.k)) wave.held = [...wave.back].some(t => dist(e, t) <= TOWERS[t.k].range + .3);
      if (e.e === 'lose') { const f = fell(); f[place()] = g.wave; store.set(mine('fell'), f); }
      if (e.e !== 'clear') return;
      const lost = wave.lives - core3(), clean = lost <= 0, f = fell(), was = f[place()], on = g.wave < g.total, again = was && g.wave >= was; if (again) { delete f[place()]; store.set(mine('fell'), f); }
      if (on) (again && good('goodretry')) || (clean && wave.order && g.order === wave.order && wave.other && good('goodown')) || (before > 0 && clean && changed && good('goodchange')) || (wave.saved && good('goodsave')) || (clean && wave.held && good('goodguard')) || (clean && g.wave >= 3 && waveList(g.wave, g.q).reduce((n, w) => n + w[1], 0) >= 8 && good('goodclean'));
      before = lost; changed = false; wave = begin();
    },
  };
})();
