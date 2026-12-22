// node tools/reach.mjs : for every arena, how much is reachable on foot, and is there anywhere to get trapped
import { open } from './lib.mjs';
const g = await open({ width: 320, height: 200 });
for (const id of ['verdant', 'ember', 'frost', 'neon', 'citadel']) console.log(id, JSON.stringify(await g.page.evaluate((id) => { const { bus, state: S } = window.__g; bus.emit('arena:load', { id }); const G = S.nav.graph; let foot = 0, robot = 0, trap = 0, high = 0; const T = []; for (let i = 0; i < G.N; i++) { if (G.foot[i]) foot++; if (S.nav.reachable(i)) robot++; if (S.nav.reachable(i) && !G.foot[i]) high++; if (G.out[i] && !G.home[i]) { trap++; if (T.length < 400) T.push([G.X[i], +G.Y[i].toFixed(1), G.Z[i]].map(Math.round).join(',')); } } return { nodes: G.N, foot, robot, robotOnly: high, trap, where: T.filter((_, i) => i % Math.ceil(T.length / 8) === 0) }; }, id)));
await g.close();
