// node tools/stale.mjs [tag] : effects from before a sector load must never come back. Counts what is
// alive on a freshly loaded arena after one new number + one new ring, with and without a busy fight before the load.
import { open } from './lib.mjs';
const tag = process.argv[2] || 'stale', g = await open({ width: 1280, height: 720 });
await g.page.evaluate(() => { const G = window.__g; G.debug.start('normal'); G.state.god = true; });
await g.sleep(1500);
const run = (busy) => g.page.evaluate(async (busy) => {
  const G = window.__g, S = G.state, P = S.player, wait = (n) => new Promise((r) => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); });
  const at = (d, x) => ({ x: P.eye.x + P.fwd.x * d + P.fwd.z * x, y: P.eye.y, z: P.eye.z + P.fwd.z * d - P.fwd.x * x });
  if (busy) for (let i = 0; i < 60; i++) { const p = at(5 + (i % 6), (i % 9) - 4); p.y += (i % 5) * 0.4 - 0.6; G.S.fx.number(p, 100 + i, '#ffffff', 1); if (i < 20) G.bus.emit('fx:telegraph', { pos: { ...p, y: P.pos.y }, radius: 1, life: 0.45, color: 0xc05aff }); }
  await wait(3); G.S.arenas.load('verdant'); await wait(5);
  // count live instances the way the shaders do
  G.S.fx.number(at(6, 0), 7, '#ffffff', 1); G.bus.emit('fx:ring', { pos: { ...at(6, 0), y: P.pos.y }, radius: 1, color: 0xc05aff }); await wait(3);
  const out = {}; let n = 0;
  S.scene.traverse((o) => { const a = o.geometry?.attributes, T = a?.aT; if (!T || !o.visible || !a.aK) return; let live = 0; for (let i = 0; i < T.count; i++) { const t = G.U.uTime.value - T.getX(i), k = t / T.getY(i); if (!(t < 0 || k >= 1) && a.aK.getX(i) + a.aK.getZ(i) !== 0) live++; } out[`pool${n++}:${T.count}`] = live; });
  return out;
}, busy);
const quiet = await run(false); const busy = await run(true); await g.shot(tag);
console.log('live after load, quiet before:', JSON.stringify(quiet)); console.log('live after load, busy before: ', JSON.stringify(busy));
const calm = await g.page.evaluate(async () => {
  const G = window.__g, P = G.state.player, wait = (n) => new Promise((r) => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); }), pos = { ...P.pos };
  let m; G.state.scene.traverse((o) => { if (o.geometry?.attributes.aT?.count === 90 && o.geometry.attributes.aK.itemSize === 3) m = o.geometry.attributes; });
  const live = () => { let n = 0; for (let i = 0; i < 90; i++) { const t = G.U.uTime.value - m.aT.getX(i); if (t >= 0 && t / m.aT.getY(i) < 1 && m.aK.getY(i) > 0) n++; } return n; };
  await wait(60); G.bus.emit('fx:zone', { pos, radius: 3, life: 9, color: '#3dff9a', kind: 'heal' }); G.bus.emit('fx:zone', { pos, radius: 3, life: 9, color: '#ff7a2a', kind: 'fire' });
  for (let i = 0; i < 4; i++) G.bus.emit('shots:strike', { pos, radius: 3, t: 5, dmg: 1, color: '#b98cff' });
  await wait(3); const before = live(); G.bus.emit('enemies:wipe', {}); await wait(3); return [before, live()];
});
console.log('markers before and after attacks are cancelled (healing circle stays):', calm.join(' -> '));
const bad = Object.entries(busy).filter(([k, v]) => /:(500|90)$/.test(k) && v > 12); if (calm[0] !== 6 || calm[1] !== 1) bad.push(['calm', calm]);
console.log(bad.length ? 'FAIL stale effects came back: ' + JSON.stringify(bad) : 'ok'); process.exitCode = (await g.close()) || bad.length ? 1 : 0;
