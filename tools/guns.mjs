// node tools/guns.mjs : close-ups of every gun (hip, aimed, evolved)
import { open } from './lib.mjs';
const g = await open({ width: 900, height: 560 }); const only = process.argv[2];
await g.page.evaluate(() => { const G = window.__g; G.debug.start('normal'); G.state.god = true; G.state.run.countdown = 999; document.getElementById('hud').style.display = 'none'; });
const ids = await g.page.evaluate(() => Object.keys(window.__g.state.weapons.defs)); const out = [];
for (const id of ids) { if (only && !only.split(',').includes(id)) continue; for (const m of ['hip', 'ads', 'evo']) { await g.page.evaluate((id, m) => { const { state: S, bus } = window.__g, W = S.weapons; W.evolved[id] = m === 'evo'; const other = id === 'rifle' ? 'marksman' : 'rifle'; W.slots[0] = other; W.slots[1] = ['rifle', 'marksman', 'revolver'].find((x) => x !== id && x !== other); bus.emit('weapon:give', { id, slot: 0 }); S.input.ads = m === 'ads'; S.run.countdown = 999; S.player.yaw = 0.35; S.player.pitch = 0; }, id, m); await g.sleep(700); await g.shot(`gun-${id}-${m}`); out.push(`gun-${id}-${m}`); } }
await g.close(); console.log(out.join(' '));
