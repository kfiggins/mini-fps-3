import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CARDS, SYNERGIES, TIERS, freshStats } from '../src/slices/upgrades/defs.js';
import { SECTORS, DIFFS, THREATS, OPERATORS, MUTATORS, REWARDS, OBJECTIVES, applyThreat } from '../src/slices/director/defs.js';
import { WEAPONS, ARMORY, XP } from '../src/slices/weapons/defs.js';
import { ABILITIES } from '../src/slices/abilities/defs.js';
import { TYPES } from '../src/slices/enemies/types.js';
import { PERKS } from '../src/slices/meta/index.js';
import { createBus } from '../src/core/bus.js';
import { CollisionWorld } from '../src/core/collide.js';
import { Ring, quad } from '../src/slices/fx/ring.js';

const root = path.resolve(import.meta.dirname, '..');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));

test('slices never import each other, and core imports no slice', () => {
  for (const f of walk(path.join(root, 'src'))) {
    if (f.endsWith('src/main.js')) continue;
    const slice = /slices\/([^/]+)/.exec(f)?.[1];
    for (const [, p] of fs.readFileSync(f, 'utf8').matchAll(/from '(\.[^']+)'/g)) {
      const other = /slices\/([^/]+)/.exec(path.resolve(path.dirname(f), p))?.[1];
      assert.ok(!other || other === slice, `${path.relative(root, f)} imports ${p}`);
    }
  }
});
test('cards: unique ids, known tiers, finite stats, stackable without breaking', () => {
  assert.equal(new Set(CARDS.map((c) => c.id)).size, CARDS.length);
  for (const c of CARDS) {
    assert.ok(TIERS[c.tier], c.id); assert.ok(c.name && c.desc && c.icon, c.id);
    const s = freshStats(); for (let i = 0; i < 5; i++) c.apply(s);
    for (const k in s) if (typeof s[k] === 'number') assert.ok(Number.isFinite(s[k]), `${c.id}.${k}`);
    assert.ok(s.dr < 1, `${c.id} makes the player immune`);
  }
});
test('synergies only need things that exist', () => {
  const ids = new Set(CARDS.map((c) => c.id));
  for (const y of SYNERGIES) for (const n of y.needs) assert.ok(n.startsWith('gun:') ? WEAPONS[n.slice(4)] : n.startsWith('ab:') ? ABILITIES[n.slice(3)] : ids.has(n), `${y.id} needs ${n}`);
});
test('weapon cards, armory and operators point at real guns and gadgets', () => {
  for (const c of CARDS) if (c.weapon) assert.ok(WEAPONS[c.weapon], c.id);
  assert.deepEqual([...ARMORY].sort(), Object.keys(WEAPONS).sort());
  for (const w of Object.values(WEAPONS)) assert.ok(w.evo?.name && w.evo.desc, w.name);
  for (const o of Object.values(OPERATORS)) { o.slots.forEach((s) => assert.ok(WEAPONS[s], s)); assert.ok(ABILITIES[o.ability]); }
  for (let i = 1; i < XP.length; i++) assert.ok(XP[i] > XP[i - 1]);
});
test('sectors use real robots and have a boss', () => {
  assert.equal(SECTORS.length, 5);
  for (const s of SECTORS) { for (const t of [...Object.keys(s.pool), ...s.intro, ...s.boss]) assert.ok(TYPES[t], t); s.boss.forEach((b) => assert.ok(TYPES[b].boss, b)); }
});
test('threat levels only ever make it harder, and do not touch the base', () => {
  const base = JSON.stringify(DIFFS.normal); let last = DIFFS.normal;
  for (let n = 1; n <= THREATS.length; n++) { const d = applyThreat(DIFFS.normal, n); for (const k of ['enemyDmg', 'enemyHp', 'rate', 'count', 'elite', 'lead']) assert.ok(d[k] >= last[k], `${n} ${k}`); last = d; }
  assert.equal(JSON.stringify(DIFFS.normal), base);
});
test('contracts and perks are complete', () => {
  for (const o of [MUTATORS, REWARDS]) for (const x of Object.values(o)) assert.ok(x.name && x.icon);
  for (const o of Object.values(OBJECTIVES)) assert.ok(o.name);
  for (const p of PERKS) for (let i = 1; i < p.costs.length; i++) assert.ok(p.costs[i] > p.costs[i - 1], p.id);
});
test('bus delivers in order and survives emitting inside a handler', () => {
  const b = createBus(), got = []; b.on('a', () => { got.push(1); b.emit('b'); }); b.on('a', () => got.push(3)); b.on('b', () => got.push(2)); b.emit('a'); b.emit('nobody');
  assert.deepEqual(got, [1, 2, 3]);
});
test('collision world: rays miss an empty world and stop at the floor', () => {
  const w = new CollisionWorld(20, 0); assert.ok(!w.raycast(0, 2, 0, 1, 0, 0, 10)); assert.ok(w.raycast(0, 2, 0, 0, -1, 0, 10)); assert.ok(Math.abs(w.hit.t - 2) < 0.01);
});

test('cleared effects are dead by the shader rule (age / life >= 1)', () => {
  const r = new Ring({ add() {} }, quad(), { aP: 3, aT: 2 }, 8, undefined);
  const live = (now) => { let n = 0; for (let i = 0; i < 8; i++) { const t = now - r.a.aT.getX(i), k = t / r.a.aT.getY(i); if (!(t < 0 || k >= 1)) n++; } return n; };
  assert.equal(live(5), 0, 'fresh pool');
  for (let i = 0; i < 3; i++) r.a.aT.array.set([5, 2], r.next(5, 2) * 2);
  assert.equal(live(6), 3); assert.equal(live(7.5), 0, 'expired');
  r.clear(); assert.equal(live(6), 0, 'cleared');
});
