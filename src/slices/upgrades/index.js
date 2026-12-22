import { CARDS, SYNERGIES, TIERS, freshStats } from './defs.js';

// Upgrades slice: owns state.stats and state.build. Rebuilds the stat block
// from the owned cards whenever the build changes, rolls offers, and runs the
// timed buffs (adrenaline, frenzy, berserk, momentum...).
//
// Listens offer:open, offer:reroll, card:pick, run:start, build:changed
// Emits   offer:ready, synergy, build:changed

export function createUpgrades(state, bus) {
  const byId = new Map(CARDS.map((x) => [x.id, x])), B = state.build, P = state.player;
  Object.assign(state, { cardDefs: CARDS, synergyDefs: SYNERGIES, tierDefs: TIERS }); state.stats = freshStats();
  let adr = 0, adrT = 0, fr = 0, frT = 0, surgeT = 0, rel = 0, offer = null;
  const wave = () => state.run?.wave || 1;

  const has = (k) => (k.startsWith('gun:') ? !!state.weapons?.slots.includes(k.slice(4)) : k.startsWith('ab:') ? !!state.abilities?.slots?.includes(k.slice(3)) : B.owned.has(k));
  function rebuild(announce = true) {
    const s = freshStats(), pk = state.profile.perks, op = state.run?.op;
    s.maxHp += (pk.vitality || 0) * 10; s.damage *= 1 + (pk.munitions || 0) * 0.04; s.scrap *= 1 + (pk.salvage || 0) * 0.12; s.speed *= 1 + (pk.fleet || 0) * 0.03; s.ultRate *= 1 + (pk.charge || 0) * 0.12; s.luck += (pk.luck || 0) * 1.4; s.dashes += pk.dash || 0;
    op?.apply?.(s);
    for (const [id, n] of B.owned) { const c = byId.get(id); if (c) for (let i = 0; i < n; i++) c.apply(s); }
    for (const y of SYNERGIES) { const on = y.needs.every(has); if (on) y.apply(s); if (on && !B.synergies.has(y.id)) { B.synergies.add(y.id); if (announce) { bus.emit('synergy', y); bus.emit('codex', { kind: 'synergies', id: y.id }); bus.emit('sfx', { id: 'synergy' }); } } else if (!on) B.synergies.delete(y.id); }
    s.healMult *= state.run?.diff?.healCut || 1;
    state.stats = s;
  }
  bus.on('run:start', ({ resume }) => { B.owned = new Map(resume?.cards || []); B.synergies = new Set(resume?.synergies || []); B.rerolls = 0; adr = fr = surgeT = rel = 0; offer = null; rebuild(false); });
  bus.on('build:changed', () => rebuild());
  bus.on('run:collect', ({ data }) => { data.cards = [...B.owned]; data.synergies = [...B.synergies]; });
  bus.on('card:add', ({ id }) => { const c = byId.get(id); if (!c) return; B.owned.set(id, (B.owned.get(id) || 0) + 1); bus.emit('codex', { kind: 'cards', id }); if (c.grant === 'drone') bus.emit('shop:buy', { item: 'drone', free: true }); bus.emit('build:changed'); });

  // ---- offers ----
  function can(c, taken) { const n = B.owned.get(c.id) || 0; if (taken.has(c.id) || (c.unique && n) || (c.max && n >= c.max)) return false; if (c.weapon && !has(`gun:${c.weapon}`)) return false; if (c.id === 'x-chip' && has('gun:marksman')) return false; return true; }
  function roll(luck, taken, floor) {
    const w = Math.min(wave(), 30) + luck * 3.2, T = { common: Math.max(12, 60 - w * 1.7), uncommon: 27 + w * 0.55, rare: 9 + w * 0.75, legendary: 2 + w * 0.32 }; if (floor) { T.common = 0; if (floor > 1) T.uncommon = 0; }
    for (let i = 0; i < 40; i++) {
      let r = Math.random() * (T.common + T.uncommon + T.rare + T.legendary), tier = 'legendary'; for (const k in T) { r -= T[k]; if (r <= 0) { tier = k; break; } }
      const pool = CARDS.filter((c) => c.tier === tier && can(c, taken)); if (!pool.length) continue;
      // nudge toward cards that finish a synergy or belong to a gun you carry
      const wt = pool.map((c) => 1 + (c.weapon ? 0.8 : 0) + (completes(c.id) ? 2.2 : 0)); let q = Math.random() * wt.reduce((a, b) => a + b, 0); for (let k = 0; k < pool.length; k++) if ((q -= wt[k]) <= 0) return pool[k]; return pool[0];
    }
    return CARDS[0];
  }
  const completes = (id) => SYNERGIES.find((y) => !B.synergies.has(y.id) && y.needs.includes(id) && y.needs.every((n) => n === id || has(n)));
  const hints = (id) => SYNERGIES.filter((y) => !B.synergies.has(y.id) && y.needs.includes(id) && y.needs.some((n) => n !== id && has(n)));
  function make(o) {
    const s = state.stats, taken = new Set(), n = Math.min(5, s.offers), cards = [], luck = s.luck + (o.luck || 0);
    for (let i = 0; i < n; i++) { const c = roll(luck, taken, i === 0 && o.floor ? o.floor : 0); taken.add(c.id); cards.push(c); }
    if (wave() >= 5 && !o.boss && Math.random() < 0.24) { const pool = CARDS.filter((c) => c.tier === 'cursed' && can(c, taken)); if (pool.length) cards[cards.length - 1] = pool[(Math.random() * pool.length) | 0]; }
    offer = { ...o, cards: cards.map((c) => ({ ...c, owned: B.owned.get(c.id) || 0, syn: completes(c.id) || null, hint: hints(c.id)[0] || null })), rerollCost: B.free ? 0 : 20 + B.rerolls * 15 };
    state.offer = offer; bus.emit('offer:ready', offer);
  }
  bus.on('offer:open', (o) => { B.rerolls = 0; B.free = !!state.profile.perks.reroll; offer = { picks: o.picks || 1 }; make({ ...o, picks: o.picks || 1 }); });
  bus.on('offer:reroll', () => { if (!offer) return; if (B.free) B.free = false; else { const cost = 20 + B.rerolls * 15; if ((state.run?.scrap || 0) < cost) { bus.emit('sfx', { id: 'denied' }); return; } bus.emit('scrap:spend', { amount: cost }); B.rerolls++; } bus.emit('sfx', { id: 'reroll' }); make(offer); });
  bus.on('card:pick', ({ index }) => { const c = offer?.cards[index]; if (!c) return; bus.emit('sfx', { id: c.tier === 'legendary' || c.tier === 'cursed' ? 'card_legendary' : 'card_pick' }); bus.emit('card:add', { id: c.id }); if (--offer.picks > 0) make(offer); else { const o = offer; offer = null; bus.emit('offer:picked', { offer: o }); } });
  bus.on('offer:more', () => { if (offer) { offer.picks++; bus.emit('offer:ready', offer); } });
  bus.on('offer:skip', () => { if (!offer) return; offer = null; bus.emit('scrap:add', { amount: 40 }); bus.emit('offer:picked', {}); });

  // ---- timed effects ----
  bus.on('enemy:killed', ({ enemy: e, depth }) => {
    const s = state.stats; if (s.adrenaline) { adr = Math.min(5, adr + 1); adrT = 3; } if (s.frenzy) { fr = Math.min(6, fr + 1); frT = 3; }
    if (s.killHeal) bus.emit('heal', { amount: s.killHeal * (s.bloodRage && P.hp < P.maxHp * 0.5 ? 2 : 1), over: true }); if (s.killArmor) bus.emit('armor:add', { amount: s.killArmor });
    if (s.burnSpread && e.burn > 0) for (const q of state.enemies.near(e.center, 5).slice(0, 4)) bus.emit('status:enemy', { enemy: q, kind: 'burn', amount: Math.max(12, e.burn * 0.7) });
    if (s.chain && depth < 4) { const t = state.enemies.near(e.center, 10).slice(0, s.chainN); for (const q of t) { bus.emit('fx:arc', { from: e.center, to: q.center, color: 0x8fd8ff }); bus.emit('damage:enemy', { enemy: q, amount: Math.min(e.maxHp, 2500) * s.chain, part: 'body', source: 'chain', point: q.center, depth: depth + 1 }); } if (t.length) bus.emit('sfx', { id: 'arc', pos: e.center, vol: 0.6 }); }
  });
  bus.on('player:hurt', ({ kind, source }) => { const s = state.stats; if (s.surge) surgeT = 4; if (s.thorns && kind === 'melee' && source?.alive) bus.emit('damage:enemy', { enemy: source, amount: source.maxHp * 0.2, source: 'thorns', point: source.center, depth: 1 }); });
  bus.on('player:dash', () => { const s = state.stats; if (s.dashBlast) bus.emit('explode', { pos: { x: P.pos.x, y: P.pos.y + 0.7, z: P.pos.z }, radius: 4.2, damage: 48 * (1 + wave() * 0.07) * s.dashBlast, source: 'dash', color: 0xff8a3a, scale: 0.6, status: { burn: 16 * (1 + wave() * 0.07) }, knock: 5, depth: 1 }); });
  bus.on('buff', ({ id, t }) => { if (id === 'reload') rel = t; });

  return {
    rebuild, make, byId,
    update(dt) {
      const s = state.stats; if ((adrT -= dt) <= 0) adr = 0; if ((frT -= dt) <= 0) fr = 0; surgeT -= dt; rel -= dt;
      const low = s.berserk ? Math.max(0, Math.min(1, (1 - P.hp / P.maxHp) / 0.75)) : 0, v = Math.hypot(P.vel.x, P.vel.z);
      s.tDamage = (1 + (surgeT > 0 ? s.surge : 0)) * (1 + low * 0.8) * (1 + s.momentum * Math.max(0, Math.min(1, (v - 5) / 10))) * (P.armor > 0 ? 1 + s.armorDmg : 1) * (state.dmgBuff || 1) * (state.run?.mutator === 'brittle' ? 1.6 : 1);
      s.tRate = (1 + fr * 0.07 * s.frenzy) * (state.rateBuff || 1) * (rel > 0 ? 1 + (s.reloadRate || 0) : 1); s.tSpeed = (1 + adr * 0.08 * s.adrenaline) * (1 + low * 0.25) * (state.speedBuff || 1);
      state.buffs = { adr, fr, surge: surgeT > 0 ? surgeT : 0, low };
    },
  };
}
