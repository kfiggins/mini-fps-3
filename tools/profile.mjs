// node tools/profile.mjs [sector] : switch render features off one at a time, and log long frames
import { open } from './lib.mjs';
const sec = +(process.argv[2] || 1), g = await open({ width: 1512, height: 945, dpr: 2, vsync: false });
const r = await g.page.evaluate(async (sec) => {
  const { state: S, bus, debug, S: L } = window.__g, out = {}; debug.start('normal'); S.god = true; debug.wave((sec - 1) * 7 + 6);
  const long = [], fr = []; let last = performance.now(), n = 0; const t00 = last; const log = {}; for (const e of ['enemy:spawn', 'explode', 'enemy:killed', 'wave:start', 'hud:banner', 'sfx']) bus.on(e, (d) => { log[e] = (d.type || d.id || '') + '@' + Math.round(performance.now() - t00); });
  const loop = (t) => { if (t - last > 60) long.push([Math.round(t - t00), Math.round(t - last), S.renderer.info.programs.length, JSON.stringify(log)]); fr.push(t - last); last = t; n++; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), meas = async (k) => { await wait(250); fr.length = 0; await wait(1300); const q = [...fr].sort((a, b) => a - b); out[k] = +(q.slice(0, Math.ceil(q.length * 0.9)).reduce((a, b) => a + b, 0) / Math.ceil(q.length * 0.9)).toFixed(2); };
  const types = Object.keys(S.foeDefs).filter((t) => !S.foeDefs[t].boss && !['pylon', 'runner', 'mite'].includes(t)); setInterval(() => { if (S.enemies.alive < 16) bus.emit('enemy:spawn', { type: types[(Math.random() * types.length) | 0], hpMult: 3, dmgMult: 1 }); }, 100);
  await wait(5000); await meas('base'); const p = L.render.post, sh = S.renderer.shadowMap;
  p.useAO = false; await meas('noAO'); p.useAO = true; p.useBloom = false; await meas('noBloom'); p.useBloom = true; sh.autoUpdate = false; await meas('shadowsFrozen'); sh.autoUpdate = true;
  const big = []; S.scene.traverse((o) => { if (o.isMesh && o.visible) big.push(o); }); const by = {}; for (const o of big) { const g = o.geometry, tri = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); const k = o.name || o.material.name || o.material.type; by[k] = Math.round((by[k] || 0) + tri); } out.tris = by;
  for (const nm of ['grass', 'sky', 'water']) { const L2 = big.filter((o) => (o.name || '').includes(nm)); if (L2.length) { L2.forEach((o) => (o.visible = false)); await meas('no-' + nm); L2.forEach((o) => (o.visible = true)); } }
  { const w = big.filter((o) => o.parent !== S.camera); w.forEach((o) => (o.visible = false)); await meas('noScene'); w.forEach((o) => (o.visible = true)); }
  p.rt.samples && (out.samples = p.rt.samples); out.rt = [p.rt.width, p.rt.height]; await meas('base2'); out.long = long; return out; }, sec);
console.log(JSON.stringify(r, null, 1)); await g.close();
