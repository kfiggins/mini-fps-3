// node tools/collector.mjs : is the collector drone worth buying? Same drops far from the player, with and without it.
import { open } from './lib.mjs';
const g = await open({ width: 960, height: 540 }); let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, JSON.stringify(x)); };
const run = (own, hurt) => g.page.evaluate((own, hurt) => {
  const { state: S, bus, S: L, debug } = window.__g, P = S.player; S.frozen = true; debug.start('normal'); S.god = false; debug.wave(2); let n = 0; while (S.run.phase !== 'active' && n++ < 1200) debug.simulate(1 / 60, false);
  if (own) bus.emit('shop:buy', { item: 'collector' }); S.pickups.length = 0; P.hp = hurt ? P.maxHp * 0.4 : P.maxHp; const hp0 = P.hp, s0 = S.run.scrap; let got = 0; const away = [];
  for (let i = 0; i < 12; i++) { const a = i * 0.52, r = 9 + (i % 4) * 4; L.pickups.drop('scrap', { x: P.pos.x + Math.cos(a) * r, y: P.pos.y + 1, z: P.pos.z + Math.sin(a) * r }, 20); } L.pickups.drop('health', { x: P.pos.x + 16, y: P.pos.y + 1, z: P.pos.z }, 1);
  const pos = { ...P.pos }; for (let i = 0; i < 60 * 12; i++) { Object.assign(P.pos, pos); P.invuln = 1; for (const e of S.enemies.list) if (e.alive) e.cd = 9; debug.simulate(1 / 60, false); if (S.run.phase !== 'active') break; }
  S.frozen = false; return { scrap: S.run.scrap - s0, healed: Math.round(P.hp - hp0), left: S.pickups.map((q) => [q.kind, +(q.x - P.pos.x).toFixed(0), +(q.y - P.pos.y).toFixed(0), +(q.z - P.pos.z).toFixed(0), !!q.pull]), phase: S.run.phase };
}, own, hurt);
const no = await run(false, true), yes = await run(true, true), full = await run(true, false);
ok('without it, far drops stay put', no.scrap < 120, no); ok('with it, scrap arrives mid-fight with the bonus', yes.scrap > 12 * 20 * 0.9 && yes.scrap > no.scrap * 3, yes); ok('it brings health when you are hurt', no.left.some((q) => q[0] === 'health') && !yes.left.some((q) => q[0] === 'health'), [no.left.length, yes.left.length]); ok('it leaves health for later when you are not', full.left.some((q) => q[0] === 'health'), full);
await g.page.evaluate(() => { const { state: S, bus, S: L } = window.__g, P = S.player; for (let i = 0; i < 6; i++) L.pickups.drop('scrap', { x: P.pos.x + P.fwd.x * 8 + i - 3, y: P.pos.y + 1, z: P.pos.z + P.fwd.z * 8 }, 20); }); await g.sleep(900); await g.shot('collector');
process.exitCode = (await g.close()) || bad ? 1 : 0;
