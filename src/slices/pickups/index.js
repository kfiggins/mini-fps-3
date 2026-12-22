import * as THREE from 'three';
import { Geo } from '../../core/geo.js';
import { patch } from '../../core/gfx.js';
import { rand } from '../../core/constants.js';

// Pickups slice: what robots leave behind. Everything is magnetic, and the
// whole field flies to you when a wave ends.
const KINDS = {
  scrap: (g) => { g.mat('#ffb62e', 0.25, 0.9, 0.9).cyl(0.13, 0.13, 0.06, 0, 0, 0, Math.PI / 2, 0, 0, 8); for (let i = 0; i < 6; i++) { const a = i * 1.047; g.box(0.07, 0.07, 0.055, Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0, 0, 0, a, 0.008); } g.mat('#5a3a10', 0.5, 0.6).cyl(0.05, 0.05, 0.065, 0, 0, 0, Math.PI / 2, 0, 0, 10); },
  health: (g) => g.mat('#f2f5f4', 0.35, 0.1).box(0.42, 0.3, 0.2, 0, 0, 0, 0, 0, 0, 0.05).mat('#2dff8a', 0.3, 0, 3).box(0.2, 0.07, 0.22, 0, 0, 0, 0, 0, 0, 0.01).box(0.07, 0.2, 0.22, 0, 0, 0, 0, 0, 0, 0.01),
  armor: (g) => g.mat('#3aa0ff', 0.25, 0.3, 1.6).prof([[-0.05, -0.2], [0.05, -0.2], [0.05, 0.14], [0, 0.2], [-0.05, 0.14]], 0.26, 0, 0, 0, 0.03).mat('#dff0ff', 0.3, 0.6).box(0.3, 0.05, 0.12, 0, 0.1, 0, 0, 0, 0, 0.01),
  grenade: (g) => g.mat('#4a5a3e', 0.5, 0.3).sph(0.16, 0, 0, 0).mat('#20242a', 0.4, 0.8).cyl(0.06, 0.06, 0.09, 0, 0.17, 0).mat('#ff4a2a', 0.3, 0, 5).torus(0.162, 0.018, 0, 0, 0, Math.PI / 2),
  ammo: (g) => { g.mat('#5a6046', 0.6, 0.3).box(0.42, 0.24, 0.24, 0, 0, 0, 0, 0, 0, 0.03).mat('#ffcf4a', 0.3, 0.2, 2.4).box(0.43, 0.05, 0.25, 0, 0.03, 0, 0, 0, 0, 0.01); },
  core: (g) => g.mat('#c88aff', 0.1, 0.1, 3.4).cyl(0.001, 0.15, 0.2, 0, 0.1, 0, 0, 0, 0, 4).cyl(0.15, 0.001, 0.2, 0, -0.1, 0, 0, 0, 0, 4).mat('#e8edf2', 0.2, 0.9).torus(0.24, 0.018, 0, 0, 0, Math.PI / 2),
};
const MAX = 140;
export function createPickups(state, bus) {
  const P = state.player, list = [], mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true }), { surf: true }), M = {};
  for (const k in KINDS) { const g = new Geo({ extra: ['color', 'aSurf'] }); KINDS[k](g); const m = (M[k] = new THREE.InstancedMesh(g.build(), mat, k === 'scrap' ? MAX : 24)); m.frustumCulled = false; m.count = 0; m.castShadow = k !== 'scrap'; state.scene.add(m); }
  state.pickups = list; const o = new THREE.Object3D(); let vac = 0, chain = 0, chainT = 0;
  function drop(kind, pos, amount = 1, boom = 1) {
    if (list.length >= MAX) { const s = list.find((x) => x.kind === 'scrap'); if (kind === 'scrap' && s) { s.amount += amount; return; } if (s) { if (s.kind === 'scrap') bus.emit('scrap:add', { amount: s.amount }); list.splice(list.indexOf(s), 1); } }
    const a = Math.random() * 6.283, v = rand(1.5, 4) * boom; list.push({ kind, x: pos.x, y: pos.y + 0.5, z: pos.z, vx: Math.cos(a) * v, vy: rand(4, 6.5), vz: Math.sin(a) * v, amount, t: 0, seed: Math.random() * 6, rest: false, life: kind === 'scrap' ? 30 : 45 });
  }
  bus.on('drop', ({ kind, pos, n = 1, amount }) => { for (let i = 0; i < n; i++) drop(kind, pos, amount || 1); });
  bus.on('enemy:killed', ({ enemy: e, source, part }) => {
    if (source === 'self' || source === 'wipe' || source === 'void') { if (source === 'void') bus.emit('scrap:add', { amount: e.cfg.scrap }); return; } const pos = e.center, s = state.stats || {}, exec = source === 'melee' ? 1.3 : 1;
    let left = Math.round(e.cfg.scrap * (e.elite ? 1.8 : 1) * (e.champion ? 5 : 1) * (e.minion ? 0.4 : 1) * exec); const n = Math.min(12, Math.max(1, Math.ceil(left / 8))); for (let i = 0; i < n; i++) { const a = i === n - 1 ? left : Math.round(left / (n - i)); left -= a; if (a > 0) drop('scrap', pos, a, e.boss || e.champion ? 2 : 1); }
    if (e.boss) { for (let i = 0; i < 3; i++) drop('core', pos, 1, 1.6); for (let i = 0; i < 2; i++) drop('health', pos, 1, 1.5); return; } if (e.champion) { drop('core', pos); drop('health', pos); drop('armor', pos); drop('grenade', pos); return; } if (e.type === 'runner') { drop('core', pos); drop('core', pos); }
    const low = 1 - P.hp / P.maxHp, r = Math.random; if (e.type === 'mite') return; if (r() < 0.045 + low * 0.12) drop('health', pos); else if (r() < 0.06) drop('armor', pos); if (r() < 0.045 * (s.grenadeDrop || 1)) drop('grenade', pos); if (r() < 0.035) drop('ammo', pos); if (e.elite && r() < 0.12) drop('core', pos);
  });
  const clear = () => { list.length = 0; }; bus.on('run:start', clear); bus.on('arena:ready', clear); bus.on('wave:cleared', () => { vac = 3; }); bus.on('wave:start', () => { vac = 0; });
  function take(q) {
    if (q.kind === 'scrap') { chain = chainT > 0 ? Math.min(12, chain + 1) : 0; chainT = 0.6; bus.emit('scrap:add', { amount: q.amount * (state.drones?.collector && state.run?.phase === 'active' ? 1.25 : 1) }); bus.emit('sfx', { id: 'pickup_scrap', vol: 0.5 }); return; }
    if (q.kind === 'health') { bus.emit('heal', { amount: 25 }); bus.emit('sfx', { id: 'pickup_health' }); bus.emit('screenflash', { color: '#2dff8a', amount: 0.12 }); } if (q.kind === 'armor') { bus.emit('armor:add', { amount: 18 }); bus.emit('sfx', { id: 'pickup_ammo' }); } if (q.kind === 'core') { if (state.run) state.run.coresFound++; bus.emit('sfx', { id: 'pickup_core' }); bus.emit('hud:feed', { text: '+1 data core', color: '#c88aff' }); } if (q.kind === 'grenade') bus.emit('sfx', { id: 'pickup_grenade' }); if (q.kind === 'ammo') bus.emit('sfx', { id: 'pickup_ammo' }); bus.emit('pickup', { kind: q.kind });
  }
  return {
    drop,
    update(dt) {
      chainT -= dt; vac -= dt; const s = state.stats || {}, R = (q) => (vac > 0 ? 99 : (q.kind === 'scrap' ? 5.2 : 3.2) * (s.magnet || 1)), n = {}; for (const k in M) n[k] = 0; const w = state.world;
      for (let i = list.length - 1; i >= 0; i--) {
        const q = list[i]; q.t += dt; const dx = P.pos.x - q.x, dy = P.pos.y + 0.9 - q.y, dz = P.pos.z - q.z, d = Math.hypot(dx, dy, dz), want = q.kind !== 'health' || P.hp < P.maxHp - 1 || vac > 0;
        if (q.t > 0.35 && want && P.alive && d < R(q)) q.pull = true; if (q.pull && want) { q.sp = Math.min(38, (q.sp || 6) + dt * 60); const m = Math.min(d, q.sp * dt) / (d || 1); q.x += dx * m; q.y += dy * m; q.z += dz * m; if (d < 0.9) { list.splice(i, 1); take(q); continue; } }
        else if (!q.rest) { q.vy -= 18 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y += q.vy * dt; const g = w.col.groundAt(q.x, q.z, q.y + 0.4, 0.05, 0.4) + 0.42; if (q.y < g && q.vy < 0) { q.y = g; if (q.vy > -2.5) q.rest = true; q.vy *= -0.4; q.vx *= 0.5; q.vz *= 0.5; } if (q.y < w.killY || (w.lavaY != null && q.y < w.lavaY + 0.3)) q.pull = true; if (w.col.blocked(q.x, q.y - 0.2, q.z, 0.12, 0.3)) { q.vx *= -0.6; q.vz *= -0.6; q.x += q.vx * dt * 2; q.z += q.vz * dt * 2; } }
        if (q.t > q.life) { if (q.kind === 'scrap') bus.emit('scrap:add', { amount: q.amount }); list.splice(i, 1); continue; } if (q.life - q.t < 5 && Math.sin(q.t * 14) < -0.2) continue;
        const m = M[q.kind], c = n[q.kind]; if (c >= m.instanceMatrix.count) continue; const k = q.kind === 'scrap' ? 0.75 + Math.min(1, q.amount / 30) * 0.6 : 1; o.position.set(q.x, q.y + (q.rest ? Math.sin(state.gameTime * 3 + q.seed) * 0.07 : 0), q.z); o.rotation.set(0, state.gameTime * 2.4 + q.seed, 0); o.scale.setScalar(k * Math.min(1, q.t * 6)); o.updateMatrix(); m.setMatrixAt(c, o.matrix); n[q.kind]++;
      }
      for (const k in M) { M[k].count = n[k]; M[k].visible = n[k] > 0; if (n[k]) M[k].instanceMatrix.needsUpdate = true; }
    },
  };
}
