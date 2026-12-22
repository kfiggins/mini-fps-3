// node tools/lineup.mjs [arena] : every robot, standing still for its portrait
import { open } from './lib.mjs';
const g = await open({ width: 1400, height: 700 });
const T = [['trooper', 'ripper', 'brute', 'longshot'], ['bulwark', 'scorcher', 'howitzer', 'stalker'], ['wasp', 'mender', 'weaver', 'mite', 'runner'], ['pylon', 'colossus'], ['vulcan', 'boreas'], ['castor', 'pollux', 'architect']];
await g.page.evaluate((a) => { const G = window.__g; G.debug.start('normal'); G.bus.emit('arena:load', { id: a }); G.state.god = true; G.state.run.countdown = 999; document.getElementById('hud').style.display = 'none'; G.state.weapons.scoped = true; G.S.weapons.vm.root.scale.setScalar(0.0001); }, process.argv[2] || 'citadel');
for (let i = 0; i < T.length; i++) {
  await g.page.evaluate((t, big) => { const { state: S, bus } = window.__g; bus.emit('enemies:clear'); S.run.countdown = 999; const w = S.world.playerSpawn; Object.assign(S.player.pos, { x: 0, y: 0, z: 36 }); S.player.yaw = 0.0; S.player.pitch = big ? 0.12 : -0.02; t.forEach((k, j) => { const x = (j - (t.length - 1) / 2) * (big ? 5 : 2.3); bus.emit('enemy:spawn', { type: k, at: { x, y: 0, z: 36 - (big ? 8.5 : 5) } }); const e = S.enemies.list.at(-1); e.cd = 99; e.spawnT = 0.01; e.speed = 0; if (e.cfg.fly) e.pos.y = big ? 2.2 : 1.4; e.hold = true; }); clearInterval(window.__h); window.__h = setInterval(() => { for (const e of S.enemies.list) { e.cd = 99; e.hold = true; e.act = null; e.vx = e.vz = 0; e.perchT = 9; e.yaw = Math.PI + 0.45; e.cloak = 0; } }, 5); }, T[i], i > 2);
  await g.sleep(1300); await g.shot(`line-${i}`);
}
console.log(JSON.stringify(await g.page.evaluate(() => { const o = {}; for (const t in window.__g.state.foeDefs) o[t] = Math.round(window.__g.S.enemies.batch.kind(t).tris); return o; })));
await g.close();
