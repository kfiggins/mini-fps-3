import { createThumbs } from './thumbs.js';
import * as THREE from 'three';
import { raySphere } from '../../core/collide.js';
import { clamp, damp } from '../../core/constants.js';
import { patch } from '../../core/gfx.js';
import { Geo, mat4 } from '../../core/geo.js';
import { WEAPONS, ARMORY, XP, GRENADE } from './defs.js';
import { Viewmodel } from './viewmodel.js';

// Weapons slice: firing, hit detection, damage math, procs, reloads (holstered
// guns reload themselves), weapon levels and evolutions, grenades, melee and
// executions. Publishes state.weapons.

const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), vr = new THREE.Vector3(), vu = new THREE.Vector3(), vm3 = new THREE.Vector3();

export function createWeapons(state, bus) {
  const P = state.player, I = state.input, vm = new Viewmodel(state, WEAPONS);
  const W = (state.weapons = { defs: WEAPONS, armory: ARMORY, xpTable: XP, slots: ['rifle', 'marksman'], cur: 0, id: 'rifle', ammo: {}, level: {}, xp: {}, evolved: {}, ads: 0, scoped: false, reloading: false, reloadP: 0, grenades: 2, grenadeMax: GRENADE.max, cook: 0, charge: 0, shots: 0, hits: 0, heads: 0, spread: 0.01, meleeCd: 0, prismT: 0, target: null });
  let cd = 0, reloadT = 0, ads = 0, bloom = 0, count = 0, shotN = 0, charging = 0, semi = false, cook = -1, beamE = null, beamT = 0, beamSfx = 0, buffered = 0, killed = false;
  const holster = {}, shells = [], blades = [], nades = [], casings = [], wells = [];
  const st = () => state.stats || {}, def = () => WEAPONS[W.id], evo = (id = W.id) => !!W.evolved[id];
  const mag = (id = W.id) => { const w = WEAPONS[id], s = st(); return Math.max(1, Math.round(w.mag * (s.mag || 1) * (s.weaponMag?.[id] || 1) * (evo(id) ? 1.3 : 1))); };
  W.magSize = mag;
  const wave = () => state.run?.wave || 1;

  // ---- shared projectile meshes ----
  const mk = (build, n) => { const g = new Geo({ extra: ['color', 'aSurf'] }); build(g); const m = new THREE.InstancedMesh(g.build(), patch(new THREE.MeshStandardMaterial({ vertexColors: true }), { surf: true }), n); m.count = 0; m.frustumCulled = false; m.castShadow = true; state.scene.add(m); return m; };
  const mShell = mk((g) => g.mat('#4a4032', 0.4, 0.6).cyl(0.07, 0.07, 0.2, 0, 0, 0, Math.PI / 2).mat('#ffb62b', 0.3, 0, 5).sph(0.07, 0, 0, -0.1).sph(0.05, 0, 0, 0.11), 40);
  const mNade = mk((g) => g.mat('#36452f', 0.5, 0.4).sph(0.12, 0, 0, 0).mat('#20242a', 0.4, 0.8).cyl(0.045, 0.045, 0.06, 0, 0.12, 0).mat('#ff4a2a', 0.3, 0, 6).torus(0.121, 0.014, 0, 0, 0, Math.PI / 2), 40);
  const mBlade = mk((g) => { g.mat('#c8d0da', 0.15, 1).cyl(0.2, 0.2, 0.018, 0, 0, 0, 0, 0, 0, 26).mat('#ff9a4a', 0.3, 0.2, 3).torus(0.12, 0.012, 0, 0, 0, Math.PI / 2); g.mat('#e8edf2', 0.15, 1); for (let i = 0; i < 10; i++) { const a = i * 0.628; g.box(0.07, 0.014, 0.05, Math.cos(a) * 0.21, 0, Math.sin(a) * 0.21, 0, -a + 0.6, 0, 0.002); } }, 48);
  const mCase = mk((g) => g.mat('#d8a84a', 0.25, 0.95).cyl(0.011, 0.011, 0.045, 0, 0, 0, Math.PI / 2, 0, 0, 8), 40); mCase.castShadow = false;

  function equip(now) { vm.equip(W.id, evo(), now); }
  W.thumb = createThumbs(state.renderer, vm);
  function resetAmmo() { for (const id in WEAPONS) W.ammo[id] = mag(id); }
  bus.on('run:start', ({ op, resume }) => {
    W.slots = [...(op?.slots || ['rifle', 'marksman'])]; W.cur = 0; W.level = {}; W.xp = {}; W.evolved = {}; const base = state.profile.perks.veteran ? 2 : 1; for (const id in WEAPONS) { W.level[id] = base; W.xp[id] = XP[base - 1]; }
    W.grenades = 2 + (state.profile.perks.grenadier || 0); W.shots = W.hits = W.heads = 0;
    if (resume) { const r = resume.weapons; W.slots = r.slots; W.level = r.level; W.xp = r.xp; W.evolved = r.evolved; W.grenades = r.grenades; W.shots = r.shots; W.hits = r.hits; }
    W.id = W.slots[0]; W.reloading = false; resetAmmo(); charging = cook = -1; charging = 0; ads = 0; cd = 0; shells.length = blades.length = nades.length = wells.length = 0; beamE = null; equip(true);
  });
  bus.on('run:collect', ({ data }) => { data.weapons = { slots: [...W.slots], level: { ...W.level }, xp: { ...W.xp }, evolved: { ...W.evolved }, grenades: W.grenades, shots: W.shots, hits: W.hits }; });
  bus.on('arena:ready', () => { shells.length = blades.length = nades.length = wells.length = 0; });
  bus.on('weapon:give', ({ id, slot = W.cur }) => { if (W.slots.includes(id)) return; W.slots[slot] = id; W.ammo[id] = mag(id); W.cur = slot; W.id = id; W.reloading = false; equip(); bus.emit('sfx', { id: 'weapon_switch' }); bus.emit('build:changed'); });
  function gainXp(id, n) {
    if (!WEAPONS[id] || W.level[id] >= 5) return; W.xp[id] += n * (st().xpMult || 1);
    while (W.level[id] < 5 && W.xp[id] >= XP[W.level[id]]) {
      W.level[id]++; W.ammo[id] = mag(id);
      if (W.level[id] === 5) { W.evolved[id] = true; const e = WEAPONS[id].evo; W.ammo[id] = mag(id); bus.emit('weapon:evolved', { id, name: e.name }); bus.emit('codex', { kind: 'evos', id }); bus.emit('hud:banner', { title: e.name, sub: e.desc, color: e.color, big: true, icon: id }); bus.emit('sfx', { id: 'weapon_evolve' }); bus.emit('hitstop', { dur: 0.25, scale: 0.15 }); bus.emit('screenflash', { color: e.color, amount: 0.4 }); if (id === W.id) { W.reloading = false; equip(); } bus.emit('build:changed'); } else { bus.emit('sfx', { id: 'weapon_level' }); bus.emit('hud:level', { id, level: W.level[id] }); bus.emit('build:changed'); }
    }
  }
  bus.on('weapon:xp', ({ id, amount }) => gainXp(id || W.id, amount));

  function swap(i) { const s = i ?? 1 - W.cur; if (s === W.cur || !W.slots[s] || P.inMech) return; holster[W.id] = state.gameTime; W.cur = s; W.id = W.slots[s]; W.reloading = false; charging = 0; beamE = null; cd = Math.max(0, 0.22 / (st().swapSpeed || 1)); equip(); const g = holster[W.id]; if (g !== undefined && state.gameTime - g > def().reload * 0.8 / (st().reload || 1)) W.ammo[W.id] = mag(); if (st().swapBoost) W.boostT = 2.5; bus.emit('sfx', { id: 'weapon_switch' }); }
  function reload() { if (W.reloading || W.ammo[W.id] >= mag() || P.inMech) return; W.reloading = true; reloadT = 0; charging = 0; beamE = null; bus.emit('sfx', { id: 'reload_start' }); if (st().reloadBlast && W.ammo[W.id] <= mag() * 0.25 && !((W.rbCd || 0) > state.gameTime)) { W.rbCd = state.gameTime + 1.5; bus.emit('explode', { pos: { x: P.pos.x, y: P.pos.y + 0.8, z: P.pos.z }, radius: 5.5, damage: 60 * grow() * st().reloadBlast, source: 'nova', color: 0x7fe0ff, scale: 0.6, knock: 8, stagger: true, status: { shock: 1 } }); } }
  const grow = () => 1 + (wave() - 1) * 0.07;
  bus.on('key', ({ code }) => {
    if (state.mode !== 'playing' || !P.alive) return;
    if (code === 'Mouse0') buffered = 0.16; if (code === 'KeyR') reload(); if (code === 'Digit1') swap(0); if (code === 'Digit2') swap(1); if (code === 'KeyF' || code === 'KeyV') melee();
    if (code === 'KeyG' && W.grenades > 0 && !P.inMech && cook < 0) cook = 0;
  });
  bus.on('wheel', () => { if (state.mode === 'playing') swap(); });
  bus.on('keyup', ({ code }) => { if (code === 'KeyG' && cook >= 0) { const c = cook; cook = -1; if (state.mode === 'playing' && P.alive && W.grenades > 0) throwNade(c); } });

  // ---- damage math ----
  function levelMult(id) { return 1 + (W.level[id] - 1) * 0.1 + (evo(id) ? 0.35 : 0); }
  W.levelMult = levelMult;
  function dmgOf(id, part, dist, e) {
    const w = WEAPONS[id], s = st(), head = part === 'head' || part === 'weak'; let n = head ? w.head * (s.headMult || 1) : w.body * (s.bodyMult || 1);
    n *= levelMult(id) * (s.damage || 1) * (s.tDamage || 1) * (s.weaponMult?.[id] || 1);
    if (dist > 22) n *= s.longMult || 1; if (dist < 8) n *= s.closeMult || 1; if (!P.onGround) n *= s.airMult || 1; if (P.sliding) n *= s.slideDmg || 1;
    if (e) { if (e.boss) n *= s.bossMult || 1; if (w.big && (e.boss || e.elite || e.champion)) n *= w.big; if (P.pos.y - e.pos.y > 1.5) n *= s.highMult || 1; if (e.hp >= e.maxHp * 0.98) n *= s.openerMult || 1; if (e.hp < e.maxHp * 0.35) n *= s.finishMult || 1; }
    if (w.falloff) { const [a, b, m] = w.falloff; if (dist > a) n *= Math.max(m, 1 - (dist - a) / (b - a) * (1 - m)); }
    return n;
  }
  const hits = [];
  function rayFoes(ox, oy, oz, dx, dy, dz, max) {
    hits.length = 0;
    for (const e of state.enemies.list) { if (!e.alive || raySphere(ox, oy, oz, dx, dy, dz, e.center.x, e.center.y, e.center.z, e.bound) < 0) continue; let t = Infinity, part = null; for (const h of e.hit) { if (h.r <= 0) continue; const q = raySphere(ox, oy, oz, dx, dy, dz, h.x, h.y, h.z, h.r); if (q >= 0 && q < t - (h.part === 'head' ? -0.12 : 0)) { t = q; part = h.part; } } if (t < max) hits.push({ e, t, part }); }
    return hits.sort((a, b) => a.t - b.t);
  }
  W.rayFoes = rayFoes;
  const nearest = (p, r, seen) => { for (const e of state.enemies.near(p, r)) if (!seen.has(e)) return e; return null; };

  // everything that rides on a hit scales from the hit's own damage
  function procs(id, e, n, point, head, seen, first) {
    const w = WEAPONS[id], s = st(), ev = evo(id), k = w.pellets ? 0.35 : id === 'prism' ? 0.25 : id === 'arcsmg' ? 0.5 : 1, roll = (c) => c && Math.random() < c * k, A = {};
    if (roll(s.burnChance) || (ev && (id === 'scattergun' || id === 'prism'))) A.burn = Math.max(6 * grow(), n * (id === 'scattergun' ? 0.35 : 0.3)); if (roll(s.cryoChance)) A.cryo = 0.45; if (ev && id === 'prism') A.cryo = 0.07; if (roll(s.shockChance) || (w.shock && Math.random() < w.shock) || (ev && (id === 'rifle' || id === 'arcsmg' || id === 'prism') && Math.random() < 0.35)) A.shock = 1;
    for (const q in A) bus.emit('status:enemy', { enemy: e, kind: q, amount: A[q] });
    const arcs = w.arc ? [ev ? 5 : w.arc[0] + (s.arcChains || 0), ev ? 0.55 : w.arc[1], w.arc[2]] : ev && id === 'rifle' ? [2 + (s.arcChains || 0), 0.4, 8] : null;
    if (arcs && first) { let from = e, set = new Set(seen); set.add(e); for (let i = 0; i < arcs[0]; i++) { const t = nearest(from.center, arcs[2], set); if (!t) break; set.add(t); bus.emit('fx:arc', { from: from.center, to: t.center, color: id === 'arcsmg' && ev ? 0xb08cff : 0x66e0ff, width: 0.03 }); bus.emit('damage:enemy', { enemy: t, amount: n * arcs[1], part: 'body', source: id, point: t.center, depth: 1 }); from = t; } }
    if (s.ricochet && first) { const t = nearest(e.center, 11, seen); if (t) { bus.emit('fx:tracer', { from: point, to: t.center, color: 0xffe08a }); bus.emit('damage:enemy', { enemy: t, amount: n * 0.5 * s.ricochet, part: 'body', source: id, point: t.center, depth: 1 }); } }
    if (ev && id === 'revolver' && first) { const t = nearest(e.center, 14, seen); if (t) { const h = t.hit.find((q) => q.part === 'head') || t.center; bus.emit('fx:tracer', { from: point, to: h, color: 0xffd23a, width: 2 }); bus.emit('damage:enemy', { enemy: t, amount: n * 0.9, part: 'head', source: id, point: h, depth: 1 }); } }
    if (s.explosive && (first || !w.pellets)) bus.emit('explode', { pos: point, radius: 2.7 * (s.blastRadius || 1), damage: n * 0.4 * s.explosive, source: 'explosive', scale: 0.42, color: 0xff9a3a, exclude: e, depth: 1, quiet: Math.random() < 0.5 });
  }
  function hurt(id, e, part, n, point, dir, o = {}) {
    const s = st(), head = part === 'head' || part === 'weak', res = {}; let crit = false; if (s.critChance && Math.random() < s.critChance) { crit = true; n *= 2 + (s.critMult || 0); if (s.critCryo) bus.emit('status:enemy', { enemy: e, kind: 'cryo', amount: 0.3 }); }
    const w = WEAPONS[id]; bus.emit('damage:enemy', { enemy: e, amount: n, part, source: id, point, dir, stagger: w?.stagger || (head && s.headStagger), knock: (w?.knock || 0) * (s.knock || 1), res, crit });
    if (!res.blocked) { tally.any = true; tally.dealt += n; if (head) { tally.head = true; W.heads++; } if (res.killed) tally.kill = true; if (o.procs !== false) procs(id, e, n, point, head, o.seen || new Set([e]), o.first !== false); } else tally.block = true;
    if (res.killed && head && evo('marksman') && id === 'marksman') { W.ammo.marksman = Math.min(mag('marksman'), W.ammo.marksman + 1); bus.emit('explode', { pos: { ...e.center }, radius: 4.6, damage: n * 0.4, source: 'marksman', color: 0xff4a7a, scale: 0.9, depth: 1 }); }
    return res;
  }
  const tally = { any: false, head: false, kill: false, block: false, dealt: 0 }; const clearT = () => { tally.any = tally.head = tally.kill = tally.block = false; tally.dealt = 0; };
  function report(q = 1) { if (tally.any) { W.hits++; bus.emit('shot:result', { ...tally }); if (tally.head && tally.kill) bus.emit('hitstop', { dur: 0.04, scale: 0.15 }); bus.emit('sfx', { id: tally.head ? 'headshot' : 'hit', vol: (tally.head ? 0.9 : 0.55) * q }); } else if (tally.block) bus.emit('shot:result', { ...tally }); }

  function view() { const c = state.camera; c.updateMatrixWorld(true); v0.setFromMatrixPosition(c.matrixWorld); vr.setFromMatrixColumn(c.matrixWorld, 0); vu.setFromMatrixColumn(c.matrixWorld, 1); v1.setFromMatrixColumn(c.matrixWorld, 2).negate(); vm.muzzleWorld(vm3); }
  const rate = () => { const s = st(); return (s.fireRate || 1) * (s.tRate || 1) * (s.weaponRate?.[W.id] || 1) * (state.overclock ? 1.5 : 1); };

  function fire(power = 1) {
    const w = def(), s = st(), ev = evo(), id = W.id; view(); clearT(); count++; shotN++; W.shots++;
    const last = W.ammo[id] <= 1, firstB = W.ammo[id] >= mag(); const free = state.overclock || (s.freeShot && count % s.freeShot === 0); if (!free) W.ammo[id]--;
    let mul = power; if (w.last && last) mul *= ev ? 10 : w.last; if (last && s.lastBullet) mul *= s.lastBullet; if (firstB && s.firstBullet) mul *= s.firstBullet; if (W.boostT > 0) { mul *= 1 + s.swapBoost; }
    const rk = (1 - ads * 0.35) * (s.recoil || 1); bus.emit('recoil', { pitch: w.recoil[0] * rk, yaw: (Math.random() - 0.5) * 2 * w.recoil[1] * rk }); vm.fire(0.45 + w.recoil[0] * 14, ev ? 1.2 : 1);
    bus.emit('sfx', { id: w.sound, level: W.level[id] }); bus.emit('light', { pos: vm3, color: ev ? w.evo.color : w.tracer || 0xffb060, intensity: 11, dist: 9, life: 0.07 }); if (w.recoil[0] > 0.03) bus.emit('shake', 0.13); if (w.casing) eject(w.casing);
    state.shotsLoud = state.gameTime;
    if (w.shell) { shell(ev, mul); return; } if (w.blade) { const n = (ev ? 3 : 1) + (s.multishot && Math.random() < s.multishot ? 1 : 0); for (let i = 0; i < n; i++) blade((i - (n - 1) / 2) * 0.13, mul); return; }
    const moving = Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 8), hip = w.spread + w.move * moving + bloom + (P.onGround ? 0 : 0.012), sp = (ads > 0.5 ? (w.adsSpread ?? w.spread * 0.12) + bloom * 0.25 : hip) * (s.spread || 1) * (w.pellets && s.choke ? s.choke : 1); bloom = Math.min(0.028, bloom + w.spread * 0.3);
    const col = state.world.col, pierce = (w.pierce || 0) + (s.pierce || 0) + (ev && id === 'marksman' ? 3 : 0) + (ev && id === 'rifle' ? 1 : 0), seen = new Set(), n = (w.pellets || 1) + (s.multishot && Math.random() < s.multishot ? Math.ceil((w.pellets || 1) * 0.5) : 0); let wall = null, end = null;
    for (let k = 0; k < n; k++) {
      let dx = v1.x, dy = v1.y, dz = v1.z; const q = sp + (k >= 1 && !w.pellets ? 0.02 : 0); if (q > 0) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * q, ca = Math.cos(a) * r, sa = Math.sin(a) * r; dx += vr.x * ca + vu.x * sa; dy += vr.y * ca + vu.y * sa; dz += vr.z * ca + vu.z * sa; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; }
      let max = 180, h = null; if (col.raycast(v0.x, v0.y, v0.z, dx, dy, dz, 180)) { h = { ...col.hit }; max = h.t; }
      let T = max, left = pierce, dir = { x: dx, y: dy, z: dz };
      for (const f of [...rayFoes(v0.x, v0.y, v0.z, dx, dy, dz, max)]) {
        const pt = { x: v0.x + dx * f.t, y: v0.y + dy * f.t, z: v0.z + dz * f.t }, a = dmgOf(id, f.part, f.t, f.e) * mul, first = !seen.has(f.e); seen.add(f.e); hurt(id, f.e, f.part, a, pt, dir, { seen, first });
        if (f.part === 'shield' && left < 90) { T = f.t; break; } if (left-- <= 0) { T = f.t; break; }
      }
      end = { x: v0.x + dx * T, y: v0.y + dy * T, z: v0.z + dz * T };
      if (h && T === max) { const surf = h.c ? h.c.tag : state.world.surface(null); if (h.c?.barrel) bus.emit('barrel:hit', { c: h.c }); else { bus.emit('fx:impact', { pos: { x: h.x, y: h.y, z: h.z }, normal: { x: h.nx, y: h.ny, z: h.nz }, surface: surf, small: !!w.pellets, color: ev ? w.evo.color : 0xffc070 }); if (k === 0 && Math.random() < 0.4) bus.emit('sfx', { id: 'impact', pos: h, surface: surf, vol: 0.4 }); } if (!wall) wall = { x: h.x + h.nx * 0.1, y: h.y + h.ny * 0.1, z: h.z + h.nz * 0.1 }; }
      if (w.beam) bus.emit('fx:beam', { from: { x: vm3.x, y: vm3.y, z: vm3.z }, to: end, color: ev ? w.evo.color : w.tracer, width: 0.12 * Math.sqrt(power), life: 0.35 }); else if (k % 2 === 0) bus.emit('fx:tracer', { from: { x: vm3.x, y: vm3.y, z: vm3.z }, to: end, color: ev ? w.evo.color : w.tracer, width: (id === 'marksman' ? 2.2 : 1) * (ev ? 1.4 : 1) });
    }
    if (s.explosive && !tally.any && wall) bus.emit('explode', { pos: wall, radius: 2.7 * (s.blastRadius || 1), damage: dmgOf(id, 'body', 10) * 0.4 * s.explosive, source: 'explosive', color: 0xff9a3a, scale: 0.4, depth: 1, quiet: true });
    if (ev && id === 'rail') { const f = 4; wells.push({ pos: { x: end.x - v1.x * 0.6, y: Math.max(end.y - v1.y * 0.6, P.pos.y + 0.2), z: end.z - v1.z * 0.6 }, t: 1.1, dmg: 150 * grow() * (s.damage || 1), r: f }); bus.emit('sfx', { id: 'vortex', pos: end, vol: 0.7 }); }
    report();
  }
  function eject(k) { if (casings.length > 36) casings.shift(); const s = [0, 0.6, 0.85, 0.9][k] || 0.6, a = 3 + Math.random(); casings.push({ x: vm3.x - v1.x * 0.2 + vr.x * 0.05, y: vm3.y - v1.y * 0.2, z: vm3.z - v1.z * 0.2 + vr.z * 0.05, vx: vr.x * a + P.vel.x, vy: 2.2 + Math.random(), vz: vr.z * a + P.vel.z, r: Math.random() * 6, w: 14 + Math.random() * 14, t: 0.8, s }); }
  function shell(ev, mul) { const w = def(), n = 1 + (st().multishot && Math.random() < st().multishot ? 1 : 0); for (let i = 0; i < n; i++) shells.push({ x: v0.x + v1.x * 0.6 + vr.x * 0.12, y: v0.y + v1.y * 0.6 - 0.12, z: v0.z + v1.z * 0.6 + vr.z * 0.12, vx: v1.x * w.shell.speed + vr.x * i * 4, vy: v1.y * w.shell.speed + 2, vz: v1.z * w.shell.speed + vr.z * i * 4, t: 4, g: w.shell.grav, dmg: dmgOf('launcher', 'body', 10) * mul, r: w.shell.radius, split: ev ? 0.22 : 0, src: 'launcher' }); }
  function blade(off, mul) { const c = Math.cos(off), s = Math.sin(off), w = def().blade, dx = v1.x * c + vr.x * s, dz = v1.z * c + vr.z * s; if (blades.length > 44) blades.shift(); blades.push({ x: v0.x + dx * 0.5, y: v0.y - 0.1 + v1.y * 0.5, z: v0.z + dz * 0.5, vx: dx * w.speed, vy: v1.y * w.speed, vz: dz * w.speed, b: w.bounce + (st().bounce || 0), t: w.life, mul, cd: new Map(), home: evo() ? 5 : 0, spin: 0 }); }
  bus.on('homing:fire', ({ pos, n = 4, damage = 60, radius = 2.6, color }) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283; shells.push({ x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * 7, vy: 8 + Math.random() * 3, vz: Math.sin(a) * 7, t: 4, g: 0, dmg: damage, r: radius, home: 7, src: 'homing', delay: 0.18, color }); } });

  function throwNade(c) { view(); W.grenades--; vm.throwT = 0; const v = 15 + Math.min(1, c / 0.8) * 13; nades.push({ x: v0.x + v1.x * 0.4, y: v0.y + v1.y * 0.4, z: v0.z + v1.z * 0.4, vx: v1.x * v + P.vel.x * 0.4, vy: v1.y * v + 3, vz: v1.z * v + P.vel.z * 0.4, t: GRENADE.fuse, main: true, s: 1 }); bus.emit('sfx', { id: 'grenade_throw' }); }
  function boom(g) {
    const s = st(), m = (s.grenadeDmg || 1) * grow() * (s.damage || 1), status = s.grenadeStatus ? { [s.grenadeStatus]: s.grenadeStatus === 'burn' ? 40 * grow() : 1.1 } : undefined;
    bus.emit('explode', { pos: { x: g.x, y: g.y, z: g.z }, radius: (g.main ? GRENADE.radius : 3.6) * (s.blastRadius || 1), damage: (g.main ? GRENADE.damage : 60) * m, source: 'grenade', color: s.grenadeStatus === 'cryo' ? 0x8fe8ff : 0xffa03a, scale: g.main ? 1.4 : 0.7, stagger: true, knock: 9, status });
    if (g.main && s.cluster) for (let i = 0; i < s.cluster; i++) { const a = i / s.cluster * 6.283; nades.push({ x: g.x, y: g.y + 0.3, z: g.z, vx: Math.cos(a) * 6, vy: 5 + Math.random() * 3, vz: Math.sin(a) * 6, t: 0.75 + Math.random() * 0.3, main: false, s: 0.7 }); }
    if (g.main && s.grenadePull) wells.push({ pos: { x: g.x, y: g.y + 0.5, z: g.z }, t: 1, dmg: 60 * m, r: 5 });
  }

  // ---- melee and executions ----
  function melee() {
    if (W.meleeCd > 0 || P.inMech) return; const s = st(); view(); vm.melee = 0; W.reloading = false; charging = 0;
    let best = null, bs = 1e9; for (const e of state.enemies.near(P.eye, 5.4 + (s.meleeRange || 0))) { const dx = e.center.x - P.eye.x, dy = e.center.y - P.eye.y, dz = e.center.z - P.eye.z, d = Math.hypot(dx, dy, dz) || 1, dot = (dx * v1.x + dy * v1.y + dz * v1.z) / d; if (dot < (d < 2 ? 0.1 : 0.72)) continue; const reach = e.broken ? 5.4 : 3.6; if (d - e.radius > reach + (s.meleeRange || 0) || !state.world.col.clear(P.eye.x, P.eye.y, P.eye.z, e.center.x, e.center.y, e.center.z)) continue; const q = d - dot * 3 - (e.broken ? 4 : 0); if (q < bs) { bs = q; best = e; } }
    W.meleeCd = 0.62 / (s.meleeSpeed || 1); bus.emit('sfx', { id: 'melee' }); if (!best) { bus.emit('melee', { executed: false }); return; }
    const e = best, dx = e.center.x - P.pos.x, dz = e.center.z - P.pos.z, d = Math.hypot(dx, dz) || 1, gap = d - e.radius - 1.1, dir = { x: dx / d, y: 0.25, z: dz / d }; if (gap > 0) bus.emit('player:push', { x: dx / d * Math.min(22, gap * 8), y: P.onGround ? 1.5 : 0, z: dz / d * Math.min(22, gap * 8), set: true });
    clearT(); const exec = e.broken && !e.boss; const res = {};
    if (exec) {
      bus.emit('damage:enemy', { enemy: e, amount: e.hp + 50, part: 'body', source: 'melee', point: e.center, dir, res, exec: true }); const heal = 15 + (state.profile.perks.mender || 0) * 6 + (s.meleeHeal || 0);
      bus.emit('heal', { amount: heal, over: true }); for (const id of W.slots) W.ammo[id] = Math.min(mag(id), W.ammo[id] + Math.ceil(mag(id) * 0.35)); bus.emit('player:invuln', { t: 0.45 }); bus.emit('hitstop', { dur: 0.1, scale: 0.08 }); bus.emit('shake', 0.35); bus.emit('sfx', { id: 'execute' }); W.meleeCd = 0.24; state.run && (state.run.stats.executions = (state.run.stats.executions || 0) + 1); bus.emit('hud:exec', { heal }); if (s.execDash) P.dashes = Math.min(P.maxDashes, P.dashes + 1); if (s.execBlast) bus.emit('explode', { pos: { ...e.center }, radius: 5, damage: 90 * grow() * (s.meleeMult || 1), source: 'melee', color: 0xffd36b, scale: 0.8, stagger: true, knock: 8, depth: 1 });
    } else { bus.emit('damage:enemy', { enemy: e, amount: 72 * grow() * (s.meleeMult || 1) * (s.damage || 1) * (s.tDamage || 1), part: e.shieldUp ? 'shield' : 'body', source: 'melee', point: e.center, dir, res, stagger: true, knock: 8 }); bus.emit('sfx', { id: 'melee_hit' }); bus.emit('hitstop', { dur: 0.05, scale: 0.1 }); bus.emit('shake', 0.2); if (s.meleeStatus) bus.emit('status:enemy', { enemy: e, kind: s.meleeStatus, amount: s.meleeStatus === 'burn' ? 30 * grow() : 1 }); }
    if (s.meleeSweep) for (const q of state.enemies.near(P.eye, 4.5)) if (q !== e) bus.emit('damage:enemy', { enemy: q, amount: 60 * grow() * (s.meleeMult || 1), part: 'body', source: 'melee', point: q.center, stagger: true, knock: 6, dir, depth: 1 });
    if (res.killed) tally.kill = true; tally.any = true; bus.emit('shot:result', { ...tally, melee: true }); bus.emit('melee', { executed: exec });
  }

  bus.on('enemy:killed', ({ enemy: e, source, part }) => {
    const s = st(), id = WEAPONS[source] ? source : null, v = e.boss ? 14 : e.champion ? 6 : e.elite ? 2.5 : e.type === 'mite' ? 0.35 : e.radius > 0.65 ? 1.6 : 1; if (id) gainXp(id, v); else if (source === 'explosive' || source === 'burn' || source === 'reaction' || source === 'shatter' || source === 'chain') gainXp(W.id, v * 0.7);
    if (s.killAmmo) W.ammo[W.id] = Math.min(mag(), W.ammo[W.id] + Math.max(1, Math.round(mag() * s.killAmmo))); if (s.headRefund && (part === 'head' || part === 'weak')) W.ammo[W.id] = Math.min(mag(), W.ammo[W.id] + s.headRefund);
  });
  bus.on('pickup', ({ kind }) => { if (kind === 'ammo') { for (const id of W.slots) W.ammo[id] = mag(id); W.reloading = false; } if (kind === 'grenade') W.grenades = Math.min(W.grenadeMax, W.grenades + 1); });
  bus.on('wave:cleared', () => { for (const id of W.slots) W.ammo[id] = mag(id); W.reloading = false; W.grenades = Math.min(W.grenadeMax, W.grenades + 1); });
  bus.on('shop:buy', ({ item }) => { if (item === 'grenades') W.grenades = W.grenadeMax; });
  bus.on('build:changed', () => { for (const id of W.slots) if (W.ammo[id] > mag(id)) W.ammo[id] = mag(id); W.grenadeMax = GRENADE.max + (state.profile.perks.grenadier || 0) + (st().grenadeMax || 0); });

  // ---- prism beam ----
  function beam(dt) {
    const w = def(), s = st(), ev = evo(); view(); if ((beamSfx -= dt) <= 0) { beamSfx = 0.09; bus.emit('sfx', { id: 'prism', pitch: 1 + Math.min(1, W.prismT / 2.5) * 0.5 }); }
    let max = w.range * (s.longMult ? 1.15 : 1), h = null; if (state.world.col.raycast(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, max)) { h = { ...state.world.col.hit }; max = h.t; } const f = rayFoes(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, max)[0]; let aim = f; if (!f) { let b = 0.9945; for (const e of state.enemies.near(P.eye, 24)) { const dx = e.center.x - v0.x, dy = e.center.y - v0.y, dz = e.center.z - v0.z, l = Math.hypot(dx, dy, dz) || 1, q = (dx * v1.x + dy * v1.y + dz * v1.z) / l; if (q > b && l < max && state.world.col.clear(v0.x, v0.y, v0.z, e.center.x, e.center.y, e.center.z)) { b = q; aim = { e, t: l, part: 'body', c: true }; } } }
    const e = aim?.e || null; if (e !== beamE) { beamE = e; W.prismT = e ? W.prismT * 0.4 : 0; } if (e) W.prismT = Math.min(2.5, W.prismT + dt); const pow = 1 + W.prismT / 2.5 * 1.6, t = aim ? aim.t : max, end = aim?.c ? { ...e.center } : { x: v0.x + v1.x * t, y: v0.y + v1.y * t, z: v0.z + v1.z * t }, color = ev ? '#fff2a0' : '#ff7ae0', m = { x: vm3.x, y: vm3.y, z: vm3.z };
    bus.emit('fx:laser', { from: m, to: end, color, width: 0.035 + W.prismT * 0.022, power: 1.4 + W.prismT * 0.5 }); vm.flash = Math.max(vm.flash, 0.5); vm.spinV = 30; const extra = []; if (ev && e) { const seen = new Set([e]); for (let i = 0; i < 2; i++) { const q = nearest(e.center, 9, seen); if (!q) break; seen.add(q); extra.push(q); bus.emit('fx:laser', { from: end, to: q.center, color: i ? '#8affd0' : '#8ad0ff', width: 0.04, power: 1.4 }); } }
    beamT -= dt; if (beamT > 0) return; beamT = w.interval / rate(); const free = state.overclock || (s.freeShot && ++count % s.freeShot === 0); if (!free) W.ammo[W.id]--; W.shots++; clearT(); bus.emit('light', { pos: end, color, intensity: 5, dist: 5, life: 0.12 });
    if (e) { hurt('prism', e, aim.part, dmgOf('prism', aim.part, t, e) * pow, end, { x: v1.x, y: v1.y, z: v1.z }); for (const q of extra) hurt('prism', q, 'body', dmgOf('prism', 'body', t, q) * pow * 0.7, q.center, { x: v1.x, y: v1.y, z: v1.z }, { procs: true, first: false }); report(0.35); bus.emit('fx:burst', { pos: end, color, n: 2, speed: 5, life: 0.25 }); } else if (h) { if (h.c?.barrel) bus.emit('barrel:hit', { c: h.c }); bus.emit('fx:burst', { pos: h, color, n: 2, speed: 3, life: 0.2 }); }
  }

  const q3 = new THREE.Quaternion(), e3 = new THREE.Euler(), m4 = new THREE.Matrix4(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
  const put = (m, i, x, y, z, rx, ry, rz, s) => m.setMatrixAt(i, m4.compose(p3.set(x, y, z), q3.setFromEuler(e3.set(rx, ry, rz)), s3.setScalar(s)));
  function projectiles(dt) {
    const col = state.world.col, s = st();
    for (let i = shells.length - 1; i >= 0; i--) {
      const b = shells[i]; b.t -= dt; b.age = (b.age || 0) + dt; if (b.home && b.age > (b.delay || 0)) { if (!b.tg?.alive) b.tg = state.enemies.near(b, 40)[0]; if (b.tg) { const dx = b.tg.center.x - b.x, dy = b.tg.center.y - b.y, dz = b.tg.center.z - b.z, l = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * b.home), v = 26; b.vx += (dx / l * v - b.vx) * k; b.vy += (dy / l * v - b.vy) * k; b.vz += (dz / l * v - b.vz) * k; } } b.vy -= b.g * dt;
      if (b.split && b.age > b.split) { shells.splice(i, 1); for (let k = 0; k < 3; k++) { const a = k * 2.094; shells.push({ x: b.x, y: b.y, z: b.z, vx: b.vx * 0.7 + Math.cos(a) * 9, vy: b.vy * 0.7 + 3 + Math.sin(a) * 6, vz: b.vz * 0.7 + Math.sin(a) * 9, t: 3.5, g: 0, dmg: b.dmg * 0.6, r: b.r * 0.85, home: 8, src: 'launcher', color: 0xff3a2a }); } bus.emit('fx:burst', { pos: b, color: 0xff5a3a, n: 12, speed: 6, life: 0.3 }); continue; }
      const L = Math.hypot(b.vx, b.vy, b.vz) * dt || 1e-4, dx = b.vx * dt / L, dy = b.vy * dt / L, dz = b.vz * dt / L; let t = L, hit = null, wall = false; if (col.raycast(b.x, b.y, b.z, dx, dy, dz, L)) { t = col.hit.t; wall = true; } const f = rayFoes(b.x, b.y, b.z, dx, dy, dz, t + 0.2)[0]; if (f) { t = Math.min(t, f.t); hit = f; }
      if (hit || wall || b.t <= 0) { const p = { x: b.x + dx * Math.max(0, t - 0.1), y: b.y + dy * Math.max(0, t - 0.1), z: b.z + dz * Math.max(0, t - 0.1) }; clearT(); if (hit) { hurt(b.src, hit.e, hit.part === 'shield' ? 'shield' : 'body', b.dmg * 0.5, p, { x: dx, y: dy, z: dz }, { procs: b.src === 'launcher' }); report(0.8); } bus.emit('explode', { pos: p, radius: b.r * (s.blastRadius || 1), damage: b.dmg, source: b.src, color: b.color || 0xffaa33, scale: b.r * 0.27, knock: 6, stagger: b.src === 'launcher' }); shells.splice(i, 1); continue; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < state.world.killY) { shells.splice(i, 1); continue; } if (Math.random() < 0.7) bus.emit('fx:burst', { pos: b, color: b.color || 0xffa040, n: 1, speed: 0.6, life: 0.35, size: 0.06 });
    }
    for (let i = blades.length - 1; i >= 0; i--) {
      const b = blades[i]; b.t -= dt; b.spin += dt * 40; if (b.t <= 0) { bus.emit('fx:burst', { pos: b, color: 0xffb070, n: 6, speed: 4, life: 0.3 }); blades.splice(i, 1); continue; }
      if (b.home) { const g = state.enemies.near(b, 9).find((e) => !(b.cd.get(e) > state.gameTime)); if (g) { const v = Math.hypot(b.vx, b.vy, b.vz), dx = g.center.x - b.x, dy = g.center.y - b.y, dz = g.center.z - b.z, l = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * b.home); b.vx += (dx / l * v - b.vx) * k; b.vy += (dy / l * v - b.vy) * k; b.vz += (dz / l * v - b.vz) * k; const n = v / (Math.hypot(b.vx, b.vy, b.vz) || 1); b.vx *= n; b.vy *= n; b.vz *= n; } }
      const V = Math.hypot(b.vx, b.vy, b.vz), L = V * dt || 1e-4, dx = b.vx / V, dy = b.vy / V, dz = b.vz / V; let max = L, h = null; if (col.raycast(b.x, b.y, b.z, dx, dy, dz, L + 0.12)) { h = { ...col.hit }; max = h.t; }
      clearT(); for (const f of [...rayFoes(b.x, b.y, b.z, dx, dy, dz, max + 0.25)]) { if (b.cd.get(f.e) > state.gameTime) continue; b.cd.set(f.e, state.gameTime + 0.3); const pt = { x: b.x + dx * f.t, y: b.y + dy * f.t, z: b.z + dz * f.t }; hurt('ripsaw', f.e, f.part, dmgOf('ripsaw', f.part, 10, f.e) * b.mul, pt, { x: dx, y: dy, z: dz }); if (f.part === 'shield') { h = { nx: -dx, ny: 0, nz: -dz, x: pt.x, y: pt.y, z: pt.z }; break; } } report(0.7);
      if (h) { if (h.c?.barrel) bus.emit('barrel:hit', { c: h.c }); if (b.b-- <= 0) { bus.emit('fx:burst', { pos: h, color: 0xffb070, n: 8, speed: 5, life: 0.3 }); blades.splice(i, 1); continue; } const d = b.vx * h.nx + b.vy * h.ny + b.vz * h.nz; b.vx -= 2 * d * h.nx; b.vy -= 2 * d * h.ny; b.vz -= 2 * d * h.nz; b.x = h.x + h.nx * 0.14; b.y = h.y + h.ny * 0.14; b.z = h.z + h.nz * 0.14; bus.emit('fx:burst', { pos: h, color: 0xffd080, n: 7, speed: 6, life: 0.25 }); bus.emit('sfx', { id: 'shield_hit', pos: h, vol: 0.35, pitch: 1.6 }); } else { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; }
    }
    for (let i = nades.length - 1; i >= 0; i--) {
      const g = nades[i]; g.t -= dt; g.vy -= 22 * dt; const L = Math.hypot(g.vx, g.vy, g.vz) * dt || 1e-4; if (col.raycast(g.x, g.y, g.z, g.vx * dt / L, g.vy * dt / L, g.vz * dt / L, L + 0.12)) { const h = col.hit, d = g.vx * h.nx + g.vy * h.ny + g.vz * h.nz; if (Math.abs(d) > 2) bus.emit('sfx', { id: 'grenade_bounce', pos: g, vol: 0.6 }); g.vx = (g.vx - 1.45 * d * h.nx) * 0.72; g.vy = (g.vy - 1.45 * d * h.ny) * 0.72; g.vz = (g.vz - 1.45 * d * h.nz) * 0.72; g.x = h.x + h.nx * 0.13; g.y = h.y + h.ny * 0.13; g.z = h.z + h.nz * 0.13; } else { g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; }
      if (g.t <= 0 || (g.main && g.t < GRENADE.fuse - 0.12 && state.enemies.near(g, 0.35)[0])) { nades.splice(i, 1); boom(g); }
    }
    for (let i = wells.length - 1; i >= 0; i--) { const w = wells[i]; w.t -= dt; bus.emit('enemies:pull', { pos: w.pos, radius: w.r + 4, force: 62, dt }); if (Math.random() < 0.8) bus.emit('fx:charge', { pos: w.pos, color: 0xb06aff, t: 0.3 }); if (w.t <= 0) { wells.splice(i, 1); bus.emit('explode', { pos: w.pos, radius: w.r, damage: w.dmg, source: 'rail', color: 0xc06aff, scale: 1.1, depth: 1 }); } }
    for (let i = casings.length - 1; i >= 0; i--) { const c = casings[i]; if ((c.t -= dt) <= 0) { casings.splice(i, 1); continue; } c.vy -= 16 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.w * dt; }
    shells.forEach((b, i) => { if (i < 40) put(mShell, i, b.x, b.y, b.z, Math.asin(clamp(b.vy / (Math.hypot(b.vx, b.vy, b.vz) || 1), -1, 1)), Math.atan2(-b.vx, -b.vz), 0, b.src === 'homing' ? 0.7 : 1); }); blades.forEach((b, i) => put(mBlade, i, b.x, b.y, b.z, 0.12, b.spin, 0, 1)); nades.forEach((g, i) => { if (i < 40) put(mNade, i, g.x, g.y, g.z, g.t * 9, g.t * 5, 0, g.s); }); casings.forEach((c, i) => put(mCase, i, c.x, c.y, c.z, c.r, c.r * 0.7, 0, c.s));
    for (const [m, n] of [[mShell, shells.length], [mBlade, blades.length], [mNade, nades.length], [mCase, casings.length]]) { m.count = Math.min(n, m.instanceMatrix.count); m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; }
  }

  return {
    vm, fire, thumb: W.thumb, warm() { for (const id in WEAPONS) { vm.build(id, false); vm.build(id, true); } },
    update(dt) {
      if (!P.alive) return; const w = def(), s = st(), id = W.id; cd -= dt; buffered -= dt; W.meleeCd -= dt; bloom = Math.max(0, bloom - dt * 0.09); if (W.boostT > 0) W.boostT -= dt; if (cook >= 0) cook += dt; W.cook = Math.max(0, cook);
      const wantAds = I.ads && !P.inMech && !s.noAds && !(W.reloading && w.scope); ads += ((wantAds ? 1 : 0) - ads) * damp(16 * (s.adsSpeed || 1), dt); if (ads < 0.002) ads = 0; W.ads = ads; W.scoped = !!w.scope && ads > 0.85; state.fovScale = P.inMech ? 1 : 1 + (w.zoom - 1) * ads;
      if (state.overclock) { W.ammo[id] = Math.max(W.ammo[id], mag()); W.reloading = false; }
      if (W.reloading) { reloadT += dt * (s.reload || 1) * (s.tReload || 1); W.reloadP = reloadT / w.reload; if (reloadT >= w.reload) { W.reloading = false; W.ammo[id] = mag(); W.reloadP = 0; if (s.reloadRate) { state.buff = state.buff || {}; bus.emit('buff', { id: 'reload', t: 3 }); } bus.emit('sfx', { id: 'reload_end' }); } } vm.reloadP = W.reloading ? W.reloadP : -1;
      const canFire = !P.inMech && !W.reloading && cd <= 0 && vm.drop < 0.5 && W.meleeCd < 0.3, trig = I.fire || buffered > 0; if (!I.fire) semi = false;
      if (trig && canFire && W.ammo[id] <= 0) { if (!semi) bus.emit('sfx', { id: 'dry' }); semi = true; reload(); } else if (!P.inMech && W.ammo[id] <= 0 && !W.reloading && cd < -0.12) reload();
      const auto = w.auto || (evo() && id === 'scattergun') || s.autoAll;
      if (w.ray) { if (I.fire && canFire && W.ammo[id] > 0) beam(dt); else { beamE = null; W.prismT = Math.max(0, W.prismT - dt * 3); } }
      else if (w.charge) { const full = w.charge / rate() / (s.railCharge || 1); if (I.fire && canFire && W.ammo[id] > 0) { if (charging === 0) bus.emit('sfx', { id: 'rail_charge', pitch: 0.6 / full }); charging = Math.min(1, charging + dt / full); } else if (charging > 0) { if (charging > 0.25 && canFire && W.ammo[id] > 0) { const c = charging; charging = 0; cd = w.interval; fire(c >= 1 ? 1 : 0.25 + c * 0.5); } charging = 0; } W.charge = vm.charge = charging; if (charging >= 1 && I.fire) { charging = 0; cd = w.interval; fire(1); } }
      else { vm.charge = W.charge = 0; if (trig && canFire && W.ammo[id] > 0 && (auto || !semi)) { semi = true; buffered = 0; let n = 0; do { cd += w.interval / rate(); if (cd < -0.05) cd = 0; fire(); n++; } while (auto && cd < 0 && n < 2 && W.ammo[id] > 0); if (cd < 0) cd = 0; } }
      const mv = Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 8); W.spread = (w.spread + w.move * mv + bloom + (P.onGround ? 0 : 0.012)) * (1 - ads); if (cd < 0 && !I.fire) cd = Math.max(cd, -1);
      projectiles(dt); vm.update(dt, W, ads);
    },
  };
}
