import * as THREE from 'three';
import { GRAVITY, STEP, clamp, rand, pick } from '../../core/constants.js';
import { U } from '../../core/gfx.js';
import { TYPES, AFFIXES } from './types.js';
import { createBatch } from './batch.js';
import { M, pose, shatter, stepDebris } from './pose.js';
import { createShots } from './shots.js';
import { createBrains } from './brains.js';
import { createBosses } from './bosses.js';

// Enemies slice: owns every robot. Spawning, movement, damage and statuses,
// deaths, elites. Publishes state.enemies.{list,alive,bosses} and state.foeDefs.
//
// Listens  enemy:spawn, damage:enemy, status:enemy, explode, enemies:*
// Emits    enemy:hit, enemy:killed, damage:player (through shots and brains)

const TMP = new THREE.Color(), LIN = new Map();
const lin = (c) => { let v = LIN.get(c); if (!v) { TMP.set(c); LIN.set(c, (v = [TMP.r, TMP.g, TMP.b])); } return v; };

export function createEnemies(state, bus) {
  const E = state.enemies, P = state.player, list = E.list, batch = createBatch(state.scene), shots = createShots(state, bus);
  state.foeDefs = TYPES; state.affixDefs = AFFIXES; E.shots = shots.list; E.zones = shots.zones;
  const stats = () => state.stats || {};
  let uid = 0, losN = 0;
  const api = { leap, occupied, selfDestruct, escape, bossThink: (e) => bosses.think(e) };
  const brain = createBrains(state, bus, shots, api), bosses = createBosses(state, bus, shots, brain, api);

  // ---- energy shells: elite barriers, weaver links, bulwark plates ----
  const shellMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: 'varying vec3 vN, vV, vC, vP; void main(){ vC = instanceColor; vP = position; vec4 m = viewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(viewMatrix) * mat3(instanceMatrix) * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 vN, vV, vC, vP; uniform float uTime;
      float hex(vec2 p){ p.x *= 1.1547; p.y += mod(floor(p.x), 2.0) * 0.5; p = abs(fract(p) - 0.5); return abs(max(p.x * 1.5 + p.y, p.y * 2.0) - 1.0); }
      void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); float h = smoothstep(0.12, 0.0, hex(vec2(atan(vP.x, vP.z) * 3.2, vP.y * 4.5))); float s = smoothstep(0.9, 1.0, sin(vP.y * 5.0 - uTime * 4.0)); gl_FragColor = vec4(vC * (f * 1.5 + h * 0.35 + s * 0.3 + 0.07), 1.0); }`,
  });
  const mk = (g) => { const m = new THREE.InstancedMesh(g, shellMat, 64); m.setColorAt(0, TMP.set('#fff')); m.frustumCulled = false; m.count = 0; m.renderOrder = 23; state.scene.add(m); return m; };
  const balls = mk(new THREE.SphereGeometry(1, 24, 16)), plates = mk(new THREE.CylinderGeometry(0.95, 0.95, 1.75, 18, 1, true, Math.PI - 0.85, 1.7).translate(0, 0.98, 0.18));
  const mtx = new THREE.Matrix4();

  // ---- spawning ----
  function findSpawn(cfg) {
    const S = state.world.spawns; let best = S[0], bs = -1e9;
    for (const s of S) {
      const d = Math.hypot(s.x - P.pos.x, s.z - P.pos.z), seen = d < 60 && state.world.col.clear(P.eye.x, P.eye.y, P.eye.z, s.x, s.y + 1.2, s.z);
      const v = Math.random() * 16 - (d < 13 ? 60 : 0) - Math.abs(d - 27) * 0.35 - (seen ? 5 : 0) - list.reduce((a, e) => a + (e.spawnT > 0 && Math.hypot(e.pos.x - s.x, e.pos.z - s.z) < 2.5 ? 9 : 0), 0);
      if (v > bs) { bs = v; best = s; }
    }
    return { x: best.x + rand(-1, 1), y: best.y + (cfg.fly ? 3.5 : 0), z: best.z + rand(-1, 1) };
  }
  function slotFor() {
    let s = batch.alloc(); if (s >= 0) return s;
    const i = list.findIndex((e) => !e.alive); if (i < 0) return -1; // recycle the oldest wreck
    batch.release(list[i].slot); list.splice(i, 1); return batch.alloc();
  }
  function spawn(o) {
    const cfg = TYPES[o.type], slot = slotFor(); if (!cfg || slot < 0) return null;
    const k = batch.kind(o.type), md = k.model, D = state.run?.diff || {}, champ = o.champion, el = o.elite ? [].concat(o.elite) : [];
    const big = champ ? 1.4 : el.includes('titanic') ? 1.28 : el.length ? 1.1 : 1, s = cfg.scale * big, at = o.at || findSpawn(cfg);
    const hp = Math.round(cfg.hp * (o.hpMult || 1) * (champ ? 5.5 : el.length ? 1.9 : 1) * (el.includes('titanic') ? 1.6 : 1) * (stats().enemyHpMult || 1));
    const e = {
      id: ++uid, type: o.type, cfg, name: champ ? `${cfg.name} CHAMPION` : cfg.name, model: md, kind: k, slot, boss: !!cfg.boss, champion: !!champ, elite: el.length ? el : null, minion: !!o.minion, objective: !!o.objective,
      pos: { x: at.x, y: at.y, z: at.z }, center: { x: at.x, y: at.y + 1, z: at.z }, muzzle: { x: 0, y: 0, z: 0 }, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, wx: 0, wy: 0, wz: 0, lvx: 0, lvz: 0,
      yaw: Math.atan2(-(P.pos.x - at.x), -(P.pos.z - at.z)), pitch: 0, hp, maxHp: hp, dmg: (o.dmgMult || 1) * (champ ? 1.25 : 1), minionHp: o.minionHp || o.hpMult || 1,
      speed: cfg.speed * (D.enemySpeed || 1) * (el.includes('swift') ? 1.4 : 1) * (champ ? 1.08 : 1) * rand(0.93, 1.07) * (o.speedMult || 1), radius: cfg.radius * big, height: md.height * s, scale: s, alive: true, spawnT: cfg.boss ? 1.6 : 0.8, spawnD: cfg.boss ? 1.6 : 0.8,
      hit: md.hit.map((h) => ({ x: 0, y: -99, z: 0, r: h[4] * s, part: h[5] })), bound: 0, seed: Math.random() * 6.28, side: Math.random() < 0.5 ? 1 : -1, dt: 0, dist: 99, los: false, losT: Math.random() * 0.2,
      phase: Math.random() * 6, gait: 0, animT: Math.random() * 9, airK: 0, staggerK: 0, swing: 0, kick: 0, aimK: 0, aimK2: 0, crouchK: 0, crouch: 0, cast: 0, turretP: 0, turretY: 0, gallop: o.type === 'ripper', glowK: 1, flash: 0, fade: 0, cloak: 0, cloakK: 0,
      act: null, actT: 0, cd: rand(0.5, 1.8), navT: 0, navC: Infinity, spotT: 0, perchT: rand(0, 0.4), blind: 0, pickT: 0, beepT: 0, air: false, stuckT: 0, moveCd: {}, stage: 1, stagger: 0, stag2: 0, stagSum: 0, exposed: 0, guard: 0,
      burn: 0, burnT: 0, burnTick: 0, cryo: 0, frozen: 0, freezeCd: 0, shock: 0, reactT: 0, linked: 0, barrier: el.includes('shielded') || champ ? hp * 0.4 : 0, broken: false, floorY: at.y, shieldUp: false, plate: 0, shieldDown: 0,
    };
    e.maxBarrier = e.barrier; if (e.boss) { e.phase = 1; e.walkPh = 0; }
    if (o.type === 'bulwark') { e.plate = e.maxPlate = hp * 1.1; e.shieldUp = true; for (let i = 0; i < 2; i++) e.hit.push({ x: 0, y: -99, z: 0, r: 0.66 * s, part: 'shield' }); }
    if (cfg.boss) { if (cfg.fly) e.pos.y = Math.max(e.pos.y, at.y + cfg.hover); E.bosses.push(e); e.cd = 1.4; }
    let b = 0; for (const h of md.hit) b = Math.max(b, h[4]); e.bound = Math.max(e.height * 0.75, 0.9 * s) + b * s * 0.5;
    list.push(e); E.alive++;
    bus.emit('fx:spawn', { pos: { x: at.x, y: cfg.fly ? at.y - 0.6 : at.y, z: at.z }, color: cfg.glow, scale: s * (cfg.boss ? 1.6 : 1) }); bus.emit('sfx', { id: 'enemy_spawn', pos: at, vol: cfg.boss ? 1 : 0.5 });
    if (!state.profile.codex.foes[o.type]) bus.emit('foe:new', { type: o.type }); bus.emit('codex', { kind: 'foes', id: o.type });
    return e;
  }
  bus.on('enemy:spawn', spawn);

  // ---- movement helpers ----
  function leap(e, x, y, z, hop) {
    const dy = y - e.pos.y, up = Math.max(dy, 0) + hop, vy = Math.sqrt(2 * GRAVITY * up), t = vy / GRAVITY + Math.sqrt((2 * Math.max(0.05, up - dy)) / GRAVITY);
    e.vx = (x - e.pos.x) / t; e.vz = (z - e.pos.z) / t; e.vy = vy; e.air = true; e.leapT = t; e.leapTo = { x, y, z };
    e.yaw = Math.atan2(-e.vx, -e.vz); bus.emit('fx:burst', { pos: e.pos, color: 0x8fc8ff, n: 8, speed: 3, life: 0.3 });
  }
  function occupied(a, me) { for (const q of list) if (q !== me && q.alive && ((q.pos.x - a.x) ** 2 + (q.pos.z - a.z) ** 2 < 6 || (q.leapTo && (q.leapTo.x - a.x) ** 2 + (q.leapTo.z - a.z) ** 2 < 6))) return true; return false; }
  function selfDestruct(e, dmg, r) {
    if (!e.alive) return; const pos = { ...e.center };
    kill(e, { source: 'self', part: 'body', amount: 0, silent: true });
    bus.emit('explode', { pos, radius: r, damage: 30 * (state.run ? 1 + state.run.wave * 0.05 : 1), playerDamage: dmg * e.dmg, source: 'mite', sourceEnemy: e, color: e.cfg.glow, scale: 0.9 });
  }
  function escape(e) { if (!e.alive) return; e.alive = false; e.gone = true; E.alive--; e.deadT = 9; brain.cancel(e); bus.emit('fx:spawn', { pos: e.pos, color: e.cfg.glow, scale: 1 }); bus.emit('sfx', { id: 'blink', pos: e.pos }); bus.emit('enemy:escaped', { enemy: e }); }

  // ---- damage ----
  function flash(e, r = 1, g = 1, b = 1) { e.flash = 1; e.fr = r; e.fg = g; e.fb = b; }
  function damage(d) {
    const e = d.enemy; if (!e || !e.alive || e.spawnT > e.spawnD * 0.6) return;
    const s = stats(), res = d.res, depth = d.depth || 0; let n = d.amount, part = d.part || 'body', tint = null;
    if (part === 'shield') { // bulwark plate soaks it until it breaks
      const pw = d.source === 'melee' || d.source === 'slam' ? 4 : 1; e.plate -= n * pw; bus.emit('sfx', { id: 'shield_hit', pos: d.point || e.center, vol: 0.6 });
      if (e.plate <= 0) breakPlate(e); bus.emit('enemy:hit', { enemy: e, amount: Math.round(n), part, source: d.source, point: d.point, depth }); if (res) res.blocked = true; return;
    }
    if (e.guard > 0) n *= 0.1;
    if (e.frozen > 0) n *= 1.35 * (s.frozenDmg || 1);
    if (e.shock > 0) n *= 1.2 + (s.shockDmg || 0);
    if (e.burn > 0 && s.burnDmg) n *= 1 + s.burnDmg;
    if (e.cryo > 0.1 && s.chillDmg) n *= 1 + s.chillDmg;
    if (e.exposed > 0) { n *= 1.5; tint = 'exposed'; }
    if (e.linked > 0) n *= 0.4;
    if (e.type === 'pylon' && depth > 0) n *= 0.6;
    n = Math.max(1, Math.round(n));
    if (e.barrier > 0) { const a = Math.min(e.barrier, n); e.barrier -= a; bus.emit('sfx', { id: 'shield_hit', pos: e.center, vol: 0.5 }); if (e.barrier <= 0) { bus.emit('sfx', { id: 'armor_break', pos: e.center }); bus.emit('fx:burst', { pos: e.center, color: 0x4fc3ff, n: 24, speed: 7, life: 0.4 }); } n -= a; bus.emit('enemy:hit', { enemy: e, amount: a, part: 'shield', source: d.source, point: d.point, depth }); if (n <= 0) return; }
    if (s.executeAt && !e.boss && !e.champion && !e.cfg.fixed && e.hp - n < e.maxHp * s.executeAt && depth < 2) n = Math.max(n, Math.ceil(e.hp));
    e.hp -= n; e.lastHit = state.gameTime; if (res) { res.dealt = (res.dealt || 0) + n; }
    if (!d.quiet) flash(e, part === 'head' || part === 'weak' ? 1.6 : 1, part === 'head' || part === 'weak' ? 1.2 : 1, part === 'head' || part === 'weak' ? 0.4 : 1);
    if (d.knock && d.dir && !e.boss && !e.cfg.fixed) { const k = d.knock / (0.6 + e.radius * 1.4); e.kx += d.dir.x * k; e.kz += d.dir.z * k; if (d.dir.y * k > 1.5 && !e.cfg.fly) { e.vy = Math.max(e.vy, d.dir.y * k); e.air = true; } }
    bus.emit('enemy:hit', { enemy: e, amount: n, part, source: d.source, point: d.point, depth, tint, dot: d.dot, crit: d.crit });
    if (d.status) for (const k in d.status) status({ enemy: e, kind: k, amount: d.status[k] });
    if (e.hp <= 0) { kill(e, { ...d, amount: n, part }); if (res) res.killed = true; return; }
    if (!e.boss) {
      if ((d.stagger || (n > e.maxHp * 0.42 && !d.dot)) && !e.cfg.fixed && !(e.champion && !d.stagger)) stagger(e, e.radius > 0.65 ? 0.4 : 0.65);
      if (!e.broken && !e.champion && !e.cfg.fixed && e.hp < e.maxHp * (0.25 + (s.executeRange || 0)) && e.maxHp > 35) { e.broken = true; bus.emit('fx:burst', { pos: e.center, color: 0xffc04a, n: 10, speed: 5, life: 0.4 }); }
    } else {
      e.stagSum += n * (part === 'weak' || part === 'head' ? 1.3 : 0.8) * (d.stagger ? 1.6 : 1);
      if (e.stagSum > e.maxHp * 0.17 && !(e.guard > 0) && e.exposed <= 0 && !e.air) { e.stagSum = 0; brain.cancel(e); e.noTurn = false; e.cast = 0; e.fade = 0; e.stagger = 2.4; e.exposed = 2.6; bus.emit('sfx', { id: 'boss_stagger', pos: e.center }); bus.emit('hud:warn', { text: `${e.cfg.name} STAGGERED`, good: true }); bus.emit('fx:burst', { pos: e.center, color: e.cfg.glow, n: 40, speed: 9, life: 0.6 }); }
      bosses.phase(e);
    }
  }
  function breakPlate(e) { e.shieldUp = false; e.shieldDown = 7; e.plate = e.maxPlate; bus.emit('sfx', { id: 'armor_break', pos: e.center }); bus.emit('fx:burst', { pos: e.center, color: 0x4fa8ff, n: 30, speed: 8, life: 0.5 }); stagger(e, 1.3); }
  function stagger(e, t) { if ((e.stagCd || 0) > state.gameTime) return; e.stagCd = state.gameTime + t + 1.1; e.stagger = Math.max(e.stagger, t); brain.cancel(e); if (e.cfg.fly) e.free = false; }
  bus.on('damage:enemy', damage);

  function status({ enemy: e, kind, amount = 1 }) {
    if (!e || !e.alive || e.cfg.fixed) return; const s = stats();
    if (kind === 'burn') { if (e.burn <= 0) bus.emit('sfx', { id: 'burn', pos: e.center, vol: 0.4 }); e.burn = Math.min(e.burn + amount * (s.burnMult || 1), 900 * (1 + (state.run?.wave || 1) * 0.15)); e.burnT = 3.2 * (s.burnTime || 1); react(e, 'burn'); }
    if (kind === 'shock') { if (e.shock <= 0) bus.emit('sfx', { id: 'zap', pos: e.center, vol: 0.4 }); e.shock = Math.max(e.shock, 2.5 * amount); react(e, 'shock'); }
    if (kind === 'cryo') { if (e.frozen > 0) return; e.cryo = Math.min(e.boss ? 0.6 : 1, e.cryo + amount * (s.cryoMult || 1) * (e.boss || e.champion ? 0.3 : e.radius > 0.65 ? 0.6 : 1)); e.cryoT = 2.5; if (e.cryo >= 1 && e.freezeCd <= 0) freeze(e, 2 * (s.freezeTime || 1)); react(e, 'cryo'); }
  }
  function freeze(e, t) { if (e.boss || !e.alive || e.cfg.fixed) { if (e.boss) e.cryo = 0.6; return; } e.frozen = t; e.cryo = 0; e.freezeCd = t + 2.5; brain.cancel(e); bus.emit('sfx', { id: 'freeze', pos: e.center, vol: 0.7 }); bus.emit('fx:burst', { pos: e.center, color: 0xbfefff, n: 18, speed: 4, life: 0.5 }); }
  // two different elements on one robot react
  function react(e, kind) {
    if (e.reactT > state.gameTime) return; const b = e.burn > 0, c = e.cryo > 0.15 || e.frozen > 0, z = e.shock > 0, w = 1 + (state.run?.wave || 1) * 0.07, k = stats().reactMult || 1;
    let r = null;
    if (b && c) { r = 'THERMAL SHOCK'; e.cryo = e.frozen = 0; e.burn *= 0.5; bus.emit('explode', { pos: { ...e.center }, radius: 3.6, damage: 85 * w * k, source: 'reaction', color: 0xbfe8ff, scale: 0.8, depth: 2 }); }
    else if (b && z) { r = 'OVERLOAD'; e.shock = 0; bus.emit('explode', { pos: { ...e.center }, radius: 4.4, damage: 60 * w * k, source: 'reaction', color: 0xffa04a, scale: 1, depth: 2, stagger: true, knock: 7 }); }
    else if (c && z) { r = 'SUPERCONDUCTOR'; let n = 0; for (const q of near(e.center, 9, e)) { if (n++ > 3) break; bus.emit('fx:arc', { from: e.center, to: q.center, color: 0x9fe8ff }); damage({ enemy: q, amount: 45 * w * k, part: 'body', source: 'reaction', point: q.center, depth: 2 }); q.cryo = Math.min(q.boss ? 0.6 : 0.8, q.cryo + 0.3); q.cryoT = 2; } }
    if (r) { e.reactT = state.gameTime + 1.6; bus.emit('reaction', { name: r, enemy: e, kind }); }
  }
  bus.on('status:enemy', status);
  function near(p, r, not) { const out = []; for (const e of list) if (e.alive && e !== not) { const d = (e.center.x - p.x) ** 2 + (e.center.y - p.y) ** 2 + (e.center.z - p.z) ** 2; if (d < (r + e.radius) ** 2) { e._d = d; out.push(e); } } return out.sort((a, b) => a._d - b._d); }
  E.near = near;

  function kill(e, d) {
    if (!e.alive) return; e.alive = false; E.alive--; e.hp = 0; e.deadT = 0; brain.cancel(e);
    const dir = d.dir || (() => { const x = e.center.x - P.pos.x, z = e.center.z - P.pos.z, l = Math.hypot(x, z) || 1; return { x: x / l, y: 0.15, z: z / l }; })();
    pose(e); const g = state.world.col.groundAt(e.pos.x, e.pos.z, e.pos.y + 0.4, 0.2, 0.5); e.floorY = g < -1e6 ? -1e6 : g;
    e.wasFrozen = e.frozen > 0; shatter(e, dir.x, dir.y, dir.z, clamp(2 + (d.amount || 0) / e.maxHp * 4, 2, 8) * (d.source === 'melee' ? 1.4 : 1));
    if (!d.silent) {
      bus.emit('fx:death', { pos: e.center, color: e.cfg.glow, scale: e.scale * (e.boss ? 2.2 : 1), boss: e.boss, big: e.radius > 0.65, frozen: e.wasFrozen });
      bus.emit('sfx', { id: e.boss ? 'boss_death' : e.wasFrozen ? 'shatter' : 'enemy_death', pos: e.boss ? undefined : e.center });
    }
    if (e.boss) {
      E.bosses.splice(E.bosses.indexOf(e), 1); bus.emit('hitstop', { dur: 0.5, scale: 0.1 }); bus.emit('shake', 1); bus.emit('screenflash', { color: '#ffffff', amount: 0.5 });
      for (const q of E.bosses) bosses.enrage(q); if (!E.bosses.length) shots.clear();
    }
    const w = 1 + (state.run?.wave || 1) * 0.07, dep = (d.depth || 0) + 1;
    if (d.source !== 'void') {
      if (e.type === 'mite' && d.source !== 'self' && dep < 6) bus.emit('explode', { pos: { ...e.center }, radius: 3, damage: 42 * w, playerDamage: 0, source: 'mite', color: e.cfg.glow, scale: 0.7, depth: dep });
      if (e.elite?.includes('volatile')) shots.strike({ pos: { x: e.pos.x, y: e.floorY > -1e5 ? e.floorY : e.pos.y, z: e.pos.z }, radius: 4.2, t: 0.9, dmg: 26 * e.dmg, color: '#ff6a1a', src: e });
      if (e.elite?.includes('splitting')) for (let i = 0; i < 3; i++) spawn({ type: 'mite', at: { x: e.pos.x + rand(-1, 1), y: e.pos.y, z: e.pos.z + rand(-1, 1) }, minion: true, hpMult: w, dmgMult: e.dmg });
      if (e.wasFrozen && dep < 4) bus.emit('explode', { pos: { ...e.center }, radius: 3.4 * (stats().shatterRadius || 1), damage: 38 * w * (stats().shatterMult || 1), source: 'shatter', color: 0xbfefff, scale: 0.5, depth: dep + 1, status: { cryo: 0.25 } });
    }
    bus.emit('enemy:killed', { enemy: e, amount: d.amount, part: d.part, source: d.source, depth: d.depth || 0, dir, point: d.point });
  }

  bus.on('explode', (x) => {
    if (!x.damage && !x.knock) return; const dep = (x.depth || 0) + 1; if (dep > 7) return;
    for (const e of near(x.pos, x.radius)) {
      if (e === x.exclude || !e.alive) continue; const d = Math.max(0, Math.sqrt(e._d) - e.radius), f = 1 - 0.5 * Math.min(1, d / x.radius), l = Math.sqrt(e._d) || 1;
      const dir = { x: (e.center.x - x.pos.x) / l, y: 0.5, z: (e.center.z - x.pos.z) / l };
      if (e.shieldUp && x.damage > 30) { const fwd = -Math.sin(e.yaw) * -dir.x + -Math.cos(e.yaw) * -dir.z; if (fwd > 0.3) { e.plate -= x.damage * f * 2; if (e.plate <= 0) breakPlate(e); continue; } }
      damage({ enemy: e, amount: x.damage * f, part: 'body', source: x.source || 'explosion', point: e.center, dir, knock: x.knock ?? (x.damage > 60 ? 5 : 0), stagger: x.stagger || x.damage * f > e.maxHp * 0.4, status: x.status, depth: dep });
    }
  });
  bus.on('enemies:freeze', ({ pos, radius = 999, t = 2 }) => { for (const e of near(pos, radius)) if (e.boss) { e.cryo = 0.6; e.cryoT = t * 1.5; } else { e.freezeCd = 0; freeze(e, t * (stats().freezeTime || 1)); } });
  bus.on('enemies:pull', ({ pos, radius, force, dt }) => { for (const e of near(pos, radius)) { if (e.boss || e.cfg.fixed) continue; const dx = pos.x - e.center.x, dy = pos.y - e.center.y, dz = pos.z - e.center.z, l = Math.hypot(dx, dy, dz) || 1, k = force * dt / (0.5 + e.radius); if (l < 0.8) continue; e.kx += dx / l * k; e.kz += dz / l * k; if (e.cfg.fly) e.vy += dy / l * k; } });
  bus.on('enemies:wipe', ({ minions } = {}) => { for (const e of [...list]) if (e.alive && (!minions || !e.boss)) kill(e, { source: 'wipe', part: 'body', amount: e.maxHp * 0.3, depth: 9 }); shots.clear(); });
  const clear = () => { for (const e of list) { brain.cancel(e); batch.release(e.slot); } list.length = 0; E.alive = 0; E.bosses.length = 0; shots.clear(); brain.reset(); batch.begin(); batch.end(); balls.count = plates.count = 0; };
  bus.on('enemies:clear', clear); bus.on('run:start', clear); bus.on('arena:ready', clear);
  bus.on('shots:clear', ({ pos, radius }) => { for (let i = shots.list.length - 1; i >= 0; i--) { const s = shots.list[i]; if (!s.lob && (s.x - pos.x) ** 2 + (s.y - pos.y) ** 2 + (s.z - pos.z) ** 2 < radius * radius) { bus.emit('fx:burst', { pos: s, color: s.color, n: 3, speed: 3, life: 0.25 }); shots.list.splice(i, 1); } } });
  bus.on('shots:strike', (o) => shots.strike(o));
  // stragglers: bring anything hiding back to the fight
  function recall(e) { const i = state.nav.randomNear(P.pos.x, P.pos.y, P.pos.z, 11, 20, null, 20); if (i < 0) return; const q = state.nav.pos(i, {}); brain.cancel(e); bus.emit('fx:burst', { pos: e.center, color: e.cfg.glow, n: 16, speed: 5, life: 0.4 }); Object.assign(e.pos, q); if (e.cfg.fly) e.pos.y += e.cfg.hover || 3; e.vx = e.vy = e.vz = e.kx = e.kz = 0; e.air = false; e.leapTo = null; bus.emit('fx:spawn', { pos: q, color: e.cfg.glow, scale: e.scale }); }
  bus.on('enemies:recall', () => { for (const e of list) if (e.alive && !e.cfg.fixed && (e.dist > 26 || !e.los)) recall(e); });

  // ---- per-frame ----
  function move(e, dt) {
    const w = state.world, col = w.col, cfg = e.cfg, slow = (e.boss ? 1 - (1 - (stats().enemySlow || 1)) * 0.4 : stats().enemySlow || 1) * (1 - e.cryo * 0.55), stop = e.frozen > 0 || e.stagger > 0 || e.stag2 >= 1 || e.spawnT > 0;
    if (stop || (e.hold && !e.free)) { e.wx = e.wz = e.wy = 0; }
    const p = e.pos, kd = Math.exp(-5 * dt); e.kx *= kd; e.kz *= kd;
    if (cfg.fixed) return;
    if (cfg.fly) {
      if (!e.free || stop) { const a = Math.min(1, dt * 3.6); e.vx += (e.wx * slow - e.vx) * a; e.vz += (e.wz * slow - e.vz) * a; e.vy += ((e.stagger > 0 && !e.boss ? -3 : e.frozen > 0 ? -9 : e.wy * slow) - e.vy) * a; }
      sep(e, dt); p.x += (e.vx + e.kx) * dt; p.z += (e.vz + e.kz) * dt; p.y += e.vy * dt;
      const hit = col.collide(p, e.radius, 0.7, 0.05); e.bumped = hit; if (hit && !e.free) e.vy += dt * 22;
      const g = col.groundAt(p.x, p.z, p.y + 0.4, e.radius * 0.7, 0.4) + (e.boss ? 1.2 : 0.55); if (p.y < g) { p.y = g; if (e.vy < 0) e.vy = 0; if (e.free) e.bumped = true; }
      const c = col.ceilAt(p.x, p.z, p.y, e.radius * 0.6); if (p.y + 0.6 > c) p.y = c - 0.6; const H = w.half - 1; p.x = clamp(p.x, -H, H); p.z = clamp(p.z, -H, H); if (p.y > 17) p.y = 17;
      const cy = Math.cos(e.yaw), sy = Math.sin(e.yaw); e.lvx += (e.vx * cy - e.vz * sy - e.lvx) * Math.min(1, dt * 6); e.lvz += (e.vx * sy + e.vz * cy - e.lvz) * Math.min(1, dt * 6); return;
    }
    const ice = w.onIce(p.x, p.y, p.z) ? 0.35 : 1;
    if (e.leapTo) { // scripted jump: ballistic, ignores walls, always lands on target
      e.leapT -= dt; e.vy -= GRAVITY * dt; p.x += e.vx * dt; p.y += e.vy * dt; p.z += e.vz * dt;
      if (e.leapT <= 0) { Object.assign(p, e.leapTo); e.leapTo = null; e.air = false; e.vy = 0; e.vx *= 0.3; e.vz *= 0.3; e.crouchK = 0.8; }
      return;
    }
    if (!e.free) { const a = Math.min(1, dt * (e.air ? 1.2 : 9 * ice)); e.vx += (e.wx * slow - e.vx) * a; e.vz += (e.wz * slow - e.vz) * a; }
    sep(e, dt);
    let mx = (e.vx + e.kx) * dt, mz = (e.vz + e.kz) * dt; const sp = Math.hypot(mx, mz);
    // don't walk off ledges unless the route says so
    if (!e.air && !e.free && !e.link && Math.abs(e.kx) + Math.abs(e.kz) < 2 && sp > 1e-4) { const q = 0.55 + e.radius * 0.4, gx = p.x + mx / sp * q, gz = p.z + mz / sp * q, g = col.groundAt(gx, gz, p.y + STEP, 0.1, 0.1), lava = w.lavaY != null && g < w.lavaY + 0.2; if (p.y - g > 1.5 || lava) { if (e.navC < Infinity && e.wayK !== 1) { mx = mz = 0; e.vx *= 0.3; e.vz *= 0.3; e.spotT = 0; } } }
    const x0 = p.x, z0 = p.z; p.x += mx; p.z += mz; e.bumped = false;
    if (col.collide(p, e.radius, e.height * 0.9, e.air ? 0.2 : STEP + (e.boss ? 0.4 : 0))) { const into = -(mx * col.px + mz * col.pz) / (sp || 1); if (into > 0.45) e.bumped = true; }
    const y0 = p.y;
    if (e.air || e.vy > 0) { e.vy -= GRAVITY * dt; p.y += e.vy * dt; }
    const g = col.groundAt(p.x, p.z, Math.max(y0, p.y), e.radius * 0.5, e.air ? 0.15 : STEP + 0.05);
    if (e.air) { if (p.y <= g && e.vy <= 0) { p.y = g; e.air = false; e.vy = 0; } }
    else if (p.y - g > 0.7) { e.air = true; e.vy = 0; } else p.y += (g - p.y) * Math.min(1, dt * 18);
    if (p.y < w.killY + 0.5) { if (e.boss || e.objective) recall(e); else kill(e, { source: 'void', part: 'body', amount: 0, silent: true }); return; }
    const mv = Math.hypot(p.x - x0, p.z - z0) / dt, want = Math.hypot(e.wx, e.wz); e.mv = (e.mv || 0) + (mv - (e.mv || 0)) * Math.min(1, dt * 10);
    if (want > 1 && mv < want * slow * 0.2 && !e.air && !stop) { e.stuckT += dt; if (e.stuckT > 1.1) { e.stuckT = 0; e.stuckN = (e.stuckN || 0) + 1; e.spotT = 0; const i = state.nav.randomNear(p.x, p.y, p.z, 2, 5, null, 8); if (i >= 0) { const q = state.nav.pos(i, {}); leap(e, q.x, q.y, q.z, 1.2); } if (e.stuckN > 4) { e.stuckN = 0; recall(e); } } } else e.stuckT = Math.max(0, e.stuckT - dt * 0.5);
  }
  function sep(e, dt) {
    if (e.free) return; const k = dt * 7;
    for (let i = 0; i < list.length; i++) { const q = list[i]; if (q === e || !q.alive) continue; const dx = e.pos.x - q.pos.x, dz = e.pos.z - q.pos.z, r = (e.radius + q.radius) * 1.15 + 0.15, d2 = dx * dx + dz * dz; if (d2 > r * r || Math.abs(e.pos.y - q.pos.y) > 1.8) continue; const d = Math.sqrt(d2) || 0.01, f = (r - d) / d * k * (q.radius > e.radius ? 1.4 : 0.8); e.pos.x += dx * f; e.pos.z += dz * f; }
    const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz) || 0.01, r = e.radius + P.radius; if (d < r && Math.abs(e.pos.y - P.pos.y) < 1.6) { e.pos.x += dx / d * (r - d); e.pos.z += dz / d * (r - d); }
  }

  function tick(e, dt) {
    e.dt = dt; e.dist = Math.hypot(brain.T.x - e.pos.x, brain.T.z - e.pos.z);
    if (e.spawnT > 0) { e.spawnT -= dt; e.animT += dt; move(e, dt); return; }
    if ((e.losT -= dt) <= 0 && losN < 10) { losN++; e.losT = 0.16 + Math.random() * 0.08; const h = e.cfg.fly ? 0.1 : e.height * 0.72; e.los = state.world.col.clear(e.pos.x, e.pos.y + h, e.pos.z, brain.T.x, brain.T.y + 0.2, brain.T.z); }
    if (!e.boss || !e.act) e.cd -= dt;
    e.freezeCd -= dt; e.linked -= dt; e.guard -= dt; e.exposed -= dt; e.shock -= dt; if (e.shieldDown > 0) e.shieldDown -= dt;
    if (e.elite?.includes('regen') && state.gameTime - (e.lastHit || 0) > 2) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.06 * dt);
    if (e.burn > 0) { e.burnTick -= dt; if (e.burnTick <= 0) { e.burnTick = 0.4; bus.emit('fx:burst', { pos: e.center, color: 0xff8a2a, n: 3, speed: 1.5, life: 0.5, up: 2 }); damage({ enemy: e, amount: e.burn * 0.4, part: 'body', source: 'burn', point: e.center, depth: 3, dot: true, quiet: true }); if (!e.alive) return; } if ((e.burnT -= dt) <= 0) e.burn = 0; }
    if (e.cryo > 0 && (e.cryoT -= dt) <= 0) e.cryo = Math.max(0, e.cryo - dt * 0.5);
    if (e.frozen > 0) { e.frozen -= dt; move(e, dt); return; }
    e.animT += dt; if (e.stagger > 0) e.stagger -= dt; else brain.think(e);
    if (!e.alive) return; move(e, dt);
  }
  const ease = (e, k, to, r) => { e[k] += (to - e[k]) * Math.min(1, r * e.dt); };

  function paint(e, dt) {
    const c = lin(e.elite ? AFFIXES[e.elite[0]].color : e.champion ? '#ffd36b' : e.cfg.glow), g = e.glowK * (1.9 + (e.broken ? Math.sin(state.gameTime * 22) * 1.4 : 0)) + (e.exposed > 0 ? 3 + Math.sin(state.gameTime * 16) * 2 : 0);
    e.flash = Math.max(0, e.flash - dt * 9); const f = e.flash * e.flash * 0.75; let fr = f * (e.fr || 1), fg = f * (e.fg || 1), fb = f * (e.fb || 1), tr = 0, tg = 0, tb = 0, ta = 0, dis = 0;
    if (e.burn > 0) { const q = 0.16 + Math.sin(state.gameTime * 18 + e.seed) * 0.06; fr += q; fg += q * 0.35; }
    if (e.shock > 0 && Math.random() < 0.3) { fr += 0.1; fg += 0.3; fb += 0.45; }
    if (e.frozen > 0) { tr = 0.45; tg = 0.75; tb = 1; ta = 0.75; fb += 0.12; fg += 0.07; } else if (e.cryo > 0.05) { tr = 0.45; tg = 0.75; tb = 1; ta = e.cryo * 0.5; }
    if (e.elite && ta === 0) { tr = c[0]; tg = c[1]; tb = c[2]; ta = 0.24; }
    if (e.champion && ta === 0) { tr = 0.75; tg = 0.5; tb = 0.12; ta = 0.5; }
    ease(e, 'cloakK', e.cloak && e.stagger <= 0 && !(e.burn > 0) ? 0.72 : 0, 6); dis = Math.max(e.cloakK, e.fade, e.spawnT > 0 ? e.spawnT / e.spawnD : 0);
    if (!e.alive) dis = clamp((e.deadT - 0.5) / 1.1, 0, 1);
    if (e.guard > 0) { fr += 0.12; fg += 0.12; fb += 0.2; }
    batch.fx(e.slot, fr, fg, fb, dis, c[0], c[1], c[2], e.alive ? g : Math.max(0, 1.4 - e.deadT * 2), tr, tg, tb, ta);
  }

  return {
    batch, spawn, bosses, brain, damage, kill,
    update(dt) {
      if (dt <= 0) return; losN = 0; brain.aimTarget(); batch.begin(); let nb = 0, np = 0;
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        if (e.alive) {
          tick(e, dt);
          const sp = e.cfg.fly ? 0 : e.mv || 0, stride = e.model.kind === 'quad' ? 2.3 : 1.75, stopA = e.frozen > 0;
          if (!stopA) {
            const ph = e.boss ? 'walkPh' : 'phase'; e[ph] = (e[ph] || 0) + sp * dt * stride / e.scale; ease(e, 'gait', Math.min(1.1, sp / 4.2), 9); ease(e, 'aimK', e.aimK2, 9); ease(e, 'staggerK', e.stagger > 0 || e.stag2 > 0 ? 1 : 0, 10); ease(e, 'crouchK', e.crouch, 12); ease(e, 'airK', e.air ? 1 : 0, 9); e.kick = Math.max(0, e.kick - dt * 9);
          }
        } else { e.dt = dt; e.deadT += dt; if (e.debris) stepDebris(e, dt, GRAVITY * 0.8); if (e.deadT > 1.65 || e.gone) { batch.release(e.slot); list.splice(i, 1); continue; } }
        if (e.alive) { if (e.boss) { const k = e.phase; e.phase = e.walkPh; pose(e); e.phase = k; } else pose(e); }
        const o = (e.slot * 52) * 4, src = e.alive ? M : e.debris?.m, n = e.model.bones.length * 12; if (src) for (let q = 0; q < n; q++) batch.data[o + q] = src[q];
        paint(e, dt); batch.draw(e.kind, e.slot);
        if (e.alive && e.spawnT <= 0) {
          if ((e.barrier > 0 || e.linked > 0) && nb < 64) { const r = Math.max(e.height * 0.62, e.radius * 1.5); mtx.makeScale(r * 0.9, r, r * 0.9).setPosition(e.center.x, e.center.y, e.center.z); balls.setMatrixAt(nb, mtx); balls.setColorAt(nb++, TMP.set(e.linked > 0 ? '#a070ff' : '#3fb0ff')); }
          if (e.shieldUp && np < 64) { mtx.makeRotationY(e.yaw).scale({ x: e.scale, y: e.scale, z: e.scale }).setPosition(e.pos.x, e.pos.y, e.pos.z); plates.setMatrixAt(np, mtx); plates.setColorAt(np++, TMP.set('#3f9aff').multiplyScalar(1.4 + e.flash)); }
          const H = e.model.hit.length; if (e.plate) e.hit[H].r = e.hit[H + 1].r = e.shieldUp ? 0.66 * e.scale : 0;
        }
      }
      batch.end(); for (const [m, n] of [[balls, nb], [plates, np]]) { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
      shots.update(dt);
    },
  };
}
export { TYPES, AFFIXES, pick };
