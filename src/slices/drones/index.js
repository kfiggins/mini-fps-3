import * as THREE from 'three';
import { Geo } from '../../core/geo.js';
import { patch } from '../../core/gfx.js';
import { damp } from '../../core/constants.js';

// Drones slice: companions that hover at your shoulder. Gunners shoot what you
// can see, the repair drone patches you up, the collector fetches scrap.
export function createDrones(state, bus) {
  const P = state.player, D = (state.drones = { guns: 0, repair: false, collector: false, max: 4 }), mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true }), { surf: true }), list = []; let rep = 0;
  const geo = (c) => { const g = new Geo({ extra: ['color', 'aSurf'] }); g.mat('#e8edf2', 0.3, 0.4).sph(0.13, 0, 0, 0, 1, 0.75, 1.25).mat('#22262e', 0.35, 0.8).torus(0.14, 0.02, 0, 0, 0.02, Math.PI / 2).cyl(0.02, 0.02, 0.2, 0, -0.06, -0.16, Math.PI / 2).mat(c, 0.2, 0, 4).sph(0.045, 0, 0.02, -0.14); for (const s of [-1, 1]) g.mat('#22262e', 0.35, 0.8).box(0.14, 0.02, 0.05, s * 0.17, 0.02, 0, 0, 0, s * 0.2, 0.006).torus(0.07, 0.012, s * 0.25, 0.04, 0, Math.PI / 2).mat(c, 0.2, 0, 2).cyl(0.05, 0.05, 0.004, s * 0.25, 0.04, 0); return g.build(); };
  const G = { gun: geo('#5af0ff'), repair: geo('#3dff8a'), collector: geo('#ffc23a') };
  function sync() { const want = [...Array(D.guns).fill('gun'), ...(D.repair ? ['repair'] : []), ...(D.collector ? ['collector'] : [])]; for (const d of list) state.scene.remove(d.m); list.length = 0; want.forEach((k, i) => { const m = new THREE.Mesh(G[k], mat); m.castShadow = true; m.position.set(P.pos.x, P.pos.y + 3, P.pos.z); state.scene.add(m); list.push({ k, m, cd: Math.random(), i, tg: null, yaw: 0, pitch: 0 }); }); bus.emit('drones:changed'); }
  bus.on('run:start', ({ resume }) => { Object.assign(D, { guns: 0, repair: false, collector: false }, resume?.drones || {}); sync(); }); bus.on('run:collect', ({ data }) => { data.drones = { guns: D.guns, repair: D.repair, collector: D.collector }; }); bus.on('run:end', () => { D.guns = 0; D.repair = D.collector = false; sync(); });
  bus.on('arena:ready', () => { for (const d of list) d.m.position.set(P.pos.x, P.pos.y + 3, P.pos.z); });
  bus.on('shop:buy', ({ item }) => { if (item === 'drone') { D.guns = Math.min(D.max, D.guns + 1); sync(); } if (item === 'repairDrone') { D.repair = true; sync(); } if (item === 'collector') { D.collector = true; sync(); } });
  return { update(dt) {
    const s = state.stats || {}, grow = 1 + ((state.run?.wave || 1) - 1) * 0.09, sy = Math.sin(P.yaw), cy = Math.cos(P.yaw), n = list.length;
    for (const d of list) {
      const a = (d.i - (n - 1) / 2) * 0.75 + Math.PI, r = 1.25, lx = Math.sin(a) * r * 1.2, lz = -Math.cos(a) * r * 0.6, p = d.m.position, tx = P.pos.x + lx * cy + lz * sy, tz = P.pos.z - lx * sy + lz * cy, ty = P.pos.y + (P.inMech ? 3.6 : 2.15) + Math.sin(state.gameTime * 2.2 + d.i * 2) * 0.12, k = damp(6, dt); p.x += (tx - p.x) * k; p.y += (ty - p.y) * k; p.z += (tz - p.z) * k; let yaw = P.yaw, pitch = 0;
      if (d.k === 'gun') { d.cd -= dt * (s.droneRate || 1); if (d.cd <= 0) { if (!d.tg?.alive || Math.random() < 0.3) d.tg = state.enemies.near(p, 24).find((e) => state.world.col.clear(p.x, p.y, p.z, e.center.x, e.center.y, e.center.z)) || null; d.cd = 0.36; const e = d.tg; if (e?.alive && Math.hypot(e.center.x - p.x, e.center.z - p.z) < 27) { bus.emit('fx:tracer', { from: { x: p.x, y: p.y, z: p.z }, to: { ...e.center }, color: 0x7fe8ff, width: 0.8 }); bus.emit('damage:enemy', { enemy: e, amount: 11 * grow * (s.droneMult || 1) * (state.rateBuff > 1 ? 1.5 : 1), source: 'drone', point: e.center, depth: 1 }); bus.emit('sfx', { id: 'drone_shot', pos: p, vol: 0.4 }); } } if (d.tg?.alive) { const dx = d.tg.center.x - p.x, dy = d.tg.center.y - p.y, dz = d.tg.center.z - p.z; yaw = Math.atan2(-dx, -dz); pitch = Math.atan2(dy, Math.hypot(dx, dz)); } }
      if (d.k === 'repair') { rep += dt; if (P.hp < P.maxHp * 0.85 && P.alive) { bus.emit('heal', { amount: 2.4 * grow ** 0.5 * dt }); bus.emit('fx:laser', { from: p, to: { x: P.pos.x + sy * 0.2, y: P.pos.y + 0.9, z: P.pos.z + cy * 0.2 }, color: '#3dff8a', width: 0.015, power: 0.7 }); } }
      d.m.rotation.set(pitch, yaw, Math.sin(state.gameTime * 1.7 + d.i) * 0.08, 'YXZ');
    }
  } };
}
