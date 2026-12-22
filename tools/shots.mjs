// node tools/shots.mjs <arena> : tour an arena from fixed cameras
import { open } from './lib.mjs';
const CAMS = {
  verdant: [['spawn', 0, 0, 16, 0, 0.05], ['temple', -20, 0, 12, -0.7, 0.12], ['top', 4, 6, -4, 2.6, -0.15], ['gallery', -24, 4, -37, -1.9, -0.05], ['tower', 32, 4, 4, 0.2, 0.1], ['tree', -14, 3.4, -3, 1.4, 0.15], ['canal', 12, 0, 30, 0.9, -0.1], ['tunnel', 0, 0, 3, 0, 0.02]],
  ember: [['spawn', 0, 0, 30, 0, 0.05], ['crucible', 6, 2.5, 6, 0.8, 0], ['hall', -24, 0, -27, 0.6, 0.12], ['catwalk', -26, 4.2, 10, 0, -0.08], ['tanks', 14, 0, -18, -0.8, 0.12], ['crane', 26, 6.2, 33, 0.7, -0.15], ['yard', 36, 0, 24, 2.6, 0.08], ['moat', -17, 0, 17, -0.7, -0.1]],
  frost: [['spawn', 0, 0, 27, 0, 0.08], ['rig', 5, 4.5, 5, 0.9, 0.02], ['under', 9, 0, 9, 0.8, 0.05], ['base', -4, 0, -20, 0.5, 0.05], ['inside', -9, 0, -33, 1.5, 0], ['ridge', -34, 3, 8, -1.5, 0.08], ['hangar', 24, 0, 8, -1.5, 0.05], ['shuttle', 8, 0, 28, 1, 0.02]],
  neon: [['spawn', 0, 0, 12, 0, 0.06], ['plaza', -12, 0, 4, -1.1, 0.06], ['east', 33, 5, 11, 0.6, -0.05], ['tower', 33, 9.4, -4, 1.4, -0.12], ['north', 0, 3, -28, 0, 0.12], ['west', -30, -3, 11, 0.5, 0.15], ['south', 8, 0, 29, 0.3, 0.05], ['corner', -34, 1, 38, -0.7, 0]],
  citadel: [['spawn', 0, 0, 30, 0, 0.06], ['dais', 5, 2.4, 6, 0.7, 0.05], ['ring', 22, 0, 12, 1.1, 0.05], ['bastion', 29, 5, 29, 0.8, -0.1], ['plate', 14, 9.5, 14, 0.8, -0.35], ['dock', 0, -0.6, 42, 0, 0.1], ['planet', -20, 0, -14, 0.5, 0.12], ['out', -27, 5, -27, -2.4, -0.1]],
};
const id = process.argv[2] || 'verdant', only = process.argv[3];
const g = await open({ width: 1280, height: 720 });
await g.page.evaluate((a) => { window.__g.bus.emit('arena:load', { id: a }); document.getElementById('ui').style.display = 'none'; document.getElementById('hud').style.display = 'none'; }, id);
await g.sleep(300);
console.log(id, JSON.stringify(await g.page.evaluate(() => { const w = window.__g.state.world, n = window.__g.state.nav?.graph; return { ...w.buildMs, nodes: n?.N, links: n?.links, colliders: w.col.all.length }; })));
for (const c of CAMS[id]) {
  if (only && c[0] !== only) continue;
  await g.page.evaluate((c) => window.__g.debug.look(c[1], c[2], c[3], c[4], c[5]), c);
  await g.sleep(420);
  await g.shot(`${id}-${c[0]}`);
}
console.log(JSON.stringify(await g.page.evaluate(() => { const r = window.__g.state.renderer.info; return { tris: r.render.triangles, calls: r.render.calls, tex: r.memory.textures, geo: r.memory.geometries, perf: window.__g.state.perf }; })));
await g.close();
