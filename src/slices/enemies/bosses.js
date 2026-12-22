import { clamp, rand } from '../../core/constants.js';

// Boss scripts. A boss is a list of moves per phase; it never repeats a move
// back to back, and every big move ends in a window where its core is exposed.

export function createBosses(state, bus, shots, brain, api) {
  const P = state.player, { T, bolt, sfx, start, melee, go, look, facing } = brain;
  const rate = (e) => (e.enraged ? 1.3 : 1) * (state.run?.diff.rate || 1);
  const warn = (text) => bus.emit('hud:warn', { text });
  const expose = (e, t) => { e.exposed = Math.max(e.exposed, t); bus.emit('sfx', { id: 'crit_ready', pos: e.center, vol: 0.8 }); };
  const summon = (types, e) => { for (const t of types) if (state.enemies.alive < 16) bus.emit('enemy:spawn', { type: t, minion: true, hpMult: e.minionHp, dmgMult: e.dmg }); };
  const gy = (x, z, y = P.pos.y) => brain.groundUnder(x, y, z);
  function ring(e, n, opt, spin = 0) { const m = e.muzzle; for (let i = 0; i < n; i++) { const a = spin + (i / n) * 6.283; shots.fire({ x: m.x, y: Math.max(m.y, e.pos.y + 0.9), z: m.z, dx: Math.cos(a), dy: opt.dy || 0, dz: Math.sin(a), speed: opt.speed, r: opt.r || 0.3, dmg: opt.dmg * e.dmg, color: e.cfg.glow, src: e, life: opt.life || 5, stretch: 0.3 }); } sfx('enemy_heavy', e); }
  // sweeping beam from the muzzle; angle from a0 to a1 around the boss
  function* sweep(e, arc, time, dmg, height = 0.9, n = 1) {
    e.hold = e.noTurn = true; const base = Math.atan2(T.x - e.pos.x, T.z - e.pos.z), dir = Math.random() < 0.5 ? 1 : -1; let cd = 0;
    const run = (t, hot) => { for (let i = 0; i < n; i++) { const a = base + dir * arc * (t - 0.5) + (i / n) * 6.283, from = e.muzzle, far = { x: from.x + Math.sin(a) * 40, y: P.onGround || t > 0.95 ? from.y - (from.y - (e.lockY + height)) * 2.4 : from.y - (from.y - (e.lockY + height)) * 2.4, z: from.z + Math.cos(a) * 40 }; const h = brain.ray(from, far, 46); bus.emit('fx:laser', { from, to: h, color: hot ? e.cfg.glow : '#ffffff', width: hot ? 0.22 : 0.025, power: hot ? 2.4 : 0.6 }); if (hot) { if (Math.random() < 0.5) bus.emit('fx:burst', { pos: h, color: e.cfg.glow, n: 2, speed: 5, life: 0.3 }); if (h.player && cd <= 0) { cd = 0.45; bus.emit('damage:player', { amount: dmg * e.dmg, kind: 'laser', from: e.center, source: e }); } } } };
    e.lockY = P.pos.y; sfx('boss_laser', e); for (let t = 0; t < 0.9; t += e.dt) { run(0, false); e.glowK = 1 + t * 3; yield; }
    for (let t = 0; t < time; t += e.dt) { cd -= e.dt; run(t / time, true); bus.emit('shake', e.dt * 0.6); yield; }
    e.glowK = 1; e.noTurn = e.hold = false;
  }

  const MOVES = {
    // ---------------- Colossus ----------------
    charge: { w: 3, min: 7, *run(e) {
      e.hold = true; warn('COLOSSUS IS CHARGING'); sfx('boss_charge', e); e.crouch = 1; e.gait = 2.2;
      for (let t = 0; t < 0.95; t += e.dt) { facing(e, P.pos.x + P.vel.x * 0.2, P.pos.z + P.vel.z * 0.2, 5); const f = { x: -Math.sin(e.yaw), z: -Math.cos(e.yaw) }; bus.emit('fx:laser', { from: { x: e.pos.x, y: e.pos.y + 0.25, z: e.pos.z }, to: { x: e.pos.x + f.x * 26, y: e.pos.y + 0.25, z: e.pos.z + f.z * 26 }, color: '#ff4a3a', width: 0.12, power: 0.6 }); yield; }
      e.crouch = 0; e.noTurn = true; e.free = true; const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw); let hit = false; e.bumped = false;
      for (let t = 0; t < 1.7; t += e.dt) {
        const v = 21; e.vx = fx * v; e.vz = fz * v; e.gait = 1.4; bus.emit('shake', e.dt * 1.4); if (Math.random() < 0.6) bus.emit('fx:burst', { pos: e.pos, color: 0x9a8a72, n: 3, speed: 3, life: 0.6, up: 1, smoke: true });
        if (!hit && melee(e, 34, 1.2)) { hit = true; bus.emit('player:push', { x: fx * 15, y: 8, z: fz * 15, set: true }); }
        if (e.bumped && t > 0.12) { sfx('boss_slam', e); bus.emit('shake', 0.7); bus.emit('fx:burst', { pos: e.center, color: 0xb0a890, n: 40, speed: 8, life: 0.8, up: 3, smoke: true }); e.vx = e.vz = 0; e.free = false; e.stag2 = 1; warn('STUNNED — HIT THE CORE'); expose(e, 4); yield 3.6; e.stag2 = 0; e.noTurn = false; return; }
        yield;
      }
      e.free = e.noTurn = false; e.vx = e.vz = 0; expose(e, 1.6); yield 1;
    } },
    cannons: { w: 3, *run(e) { e.turretP = 0; for (let i = 0; i < (e.phase2 ? 8 : 5); i++) { const m = e.muzzle; bolt(e, { m: { x: m.x + Math.cos(e.yaw) * (i % 2 ? -1.2 : 0), y: m.y, z: m.z - Math.sin(e.yaw) * (i % 2 ? -1.2 : 0) }, speed: 24, dmg: 15, r: 0.26, splash: 2.6, spread: 0.06, sound: 'enemy_heavy', stretch: 0.8 }); yield 0.26; } yield 0.5; } },
    stomp: { w: 4, max: 9, *run(e) { yield* brain.A.stomp(e, 28, 17); if (e.phase2) { yield 0.35; e.crouch = 1; shots.wave({ pos: e.pos, dmg: 26 * e.dmg, speed: 14, max: 20, color: e.cfg.glow, src: e }); sfx('boss_slam', e); yield 0.5; e.crouch = 0; } expose(e, 1.8); yield 0.8; } },
    leapSlam: { w: 3, p2: true, *run(e) {
      e.hold = true; e.crouch = 1; yield 0.5; e.crouch = 0; const g = gy(T.x, T.z); if (g === null) return; const to = { x: T.x, y: g, z: T.z };
      bus.emit('fx:telegraph', { pos: to, radius: 5, life: 1.35, color: e.cfg.glow }); api.leap(e, to.x, to.y, to.z, 6); sfx('boss_charge', e);
      while (e.air) yield; bus.emit('explode', { pos: { ...e.pos }, radius: 5, damage: 0, playerDamage: 34 * e.dmg, source: 'enemy', sourceEnemy: e, color: e.cfg.glow, scale: 1.6 }); shots.wave({ pos: e.pos, dmg: 24 * e.dmg, speed: 13, max: 18, color: e.cfg.glow, src: e }); bus.emit('shake', 0.8); sfx('boss_slam', e); expose(e, 2.6); yield 2.2;
    } },
    packCall: { w: 1.6, cd: 16, *run(e) { e.hold = true; sfx('boss_roar', e); yield 0.7; summon(e.phase2 ? ['ripper', 'ripper', 'ripper', 'mite', 'mite'] : ['ripper', 'ripper', 'mite'], e); yield 0.6; } },
    // ---------------- Vulcan ----------------
    minigun: { w: 4, *run(e) {
      e.aimK2 = 1; sfx('boss_warning', e, 0.4); bus.emit('fx:charge', { pos: e.muzzle, color: e.cfg.glow, t: 0.9 }); for (let t = 0; t < 0.9; t += e.dt) { e.glowK = 1 + t * 2; yield; }
      const n = e.phase2 ? 52 : 38; e.dual = false; for (let i = 0; i < n; i++) { e.aimK2 = 1; bolt(e, { speed: 33, dmg: 6.5, r: 0.12, spread: 0.1, lead: 0.5, sound: i % 2 ? null : 'enemy_shot' }); yield 0.06; }
      e.hold = true; e.glowK = 0.4; e.stag2 = 0.6; warn('OVERHEATED — GET BEHIND IT'); expose(e, 3.4); bus.emit('fx:burst', { pos: e.center, color: 0xdddddd, n: 30, speed: 4, life: 1.2, up: 4, smoke: true }); yield 3; e.stag2 = 0; e.glowK = 1;
    } },
    rockets: { w: 3, *run(e) { e.hold = true; warn('ROCKET BARRAGE'); sfx('missile', e); for (let i = 0; i < (e.phase2 ? 11 : 7); i++) { const a = Math.random() * 6.28, r = i % 3 ? rand(2, 8) : 0, x = T.x + T.vx * 0.5 + Math.cos(a) * r, z = T.z + T.vz * 0.5 + Math.sin(a) * r, g = gy(x, z); if (g !== null) shots.lob({ from: { x: e.center.x, y: e.pos.y + e.height, z: e.center.z }, to: { x, y: g, z }, t: 1.7, dmg: 24 * e.dmg, radius: 3.2, color: '#ff7a2a', src: e, zone: e.phase2 && i % 2 ? { r: 2.4, dps: 16, t: 5 } : null }); if (i % 2) sfx('missile', e, 0.6); yield 0.17; } yield 0.6; } },
    flameSpin: { w: 3, max: 11, *run(e) { warn('FLAME CYCLONE'); e.hold = e.noTurn = true; sfx('flame', e); let tick = 0, s = 0; for (let t = 0; t < 3; t += e.dt) { e.yaw += e.dt * (2.2 + t * 0.7); for (const k of [0, Math.PI]) { const dx = -Math.sin(e.yaw + k), dz = -Math.cos(e.yaw + k); bus.emit('fx:flame', { pos: { x: e.center.x + dx, y: e.pos.y + 1.1, z: e.center.z + dz }, x: dx, y: -0.02, z: dz, dt: e.dt, color: '#ff8a2a', big: true }); if (tick <= 0) { const px = P.pos.x - e.pos.x, pz = P.pos.z - e.pos.z, d = Math.hypot(px, pz); if (d < 12 && (px * dx + pz * dz) / (d || 1) > 0.93 && P.pos.y - e.pos.y < 2.2) { bus.emit('damage:player', { amount: 9 * e.dmg, kind: 'shot', from: e.center, source: e }); } } } if (tick <= 0) tick = 0.15; tick -= e.dt; if ((s -= e.dt) <= 0) { s = 0.5; sfx('flame', e); } yield; } e.noTurn = false; expose(e, 2); yield 1.4; } },
    magnet: { w: 2, min: 7, cd: 14, *run(e) { e.hold = true; warn('MAGNETIC PULL — DASH OUT'); sfx('boss_roar', e); for (let t = 0; t < 1.5; t += e.dt) { const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz) || 1; if (d > 3) { P.vel.x += dx / d * 46 * e.dt; P.vel.z += dz / d * 46 * e.dt; } bus.emit('fx:laser', { from: e.center, to: { x: P.pos.x, y: P.pos.y + 1, z: P.pos.z }, color: '#ff7a2a', width: 0.04, power: 0.7 }); yield; } yield* brain.A.stomp(e, 32, 12); expose(e, 1.8); yield 0.8; } },
    forgeCall: { w: 1.4, cd: 18, *run(e) { e.hold = true; sfx('boss_roar', e); yield 0.6; summon(e.phase2 ? ['scorcher', 'wasp', 'wasp', 'mite', 'mite', 'mite'] : ['wasp', 'wasp', 'mite', 'mite'], e); yield 0.5; } },
    // ---------------- Boreas ----------------
    shards: { w: 4, *run(e) { for (let k = 0; k < (e.phase2 ? 4 : 3); k++) { e.cast = 1; yield 0.3; for (let i = -3; i <= 3; i++) bolt(e, { off: i * 0.11, speed: 23, dmg: 12, r: 0.17, spread: 0, lead: k % 2, stretch: 2.4, sound: i ? null : 'enemy_heavy' }); e.cast = 0; yield 0.3; } yield 0.4; } },
    pillars: { w: 4, *run(e) { e.cast = 1; warn('ICE ERUPTION — KEEP MOVING'); for (let i = 0; i < (e.phase2 ? 10 : 7); i++) { const x = T.x + T.vx * (i % 3 === 2 ? 0.7 : 0.05), z = T.z + T.vz * (i % 3 === 2 ? 0.7 : 0.05), g = gy(x, z); if (g !== null) shots.strike({ pos: { x, y: g, z }, radius: 2.3, t: 0.8, dmg: 25 * e.dmg, color: '#8fe8ff', src: e, sfx: 'shatter', kind: 'ice' }); yield 0.34; } e.cast = 0; yield 0.8; } },
    deepFreeze: { w: 2, cd: 15, *run(e) { e.hold = true; e.cast = 1; warn('DEEP FREEZE — BREAK LINE OF SIGHT'); sfx('boss_laser', e); for (let t = 0; t < 2.3; t += e.dt) { e.glowK = 1 + t * 3; bus.emit('fx:laser', { from: e.muzzle, to: { x: P.pos.x, y: P.pos.y + 1, z: P.pos.z }, color: '#8fe8ff', width: 0.03 + t * 0.03, power: 0.4 + t * 0.6 }); yield; } sfx('freeze', e); bus.emit('fx:ring', { pos: e.pos, radius: 24, color: 0x8fe8ff }); if (state.world.col.clear(e.muzzle.x, e.muzzle.y, e.muzzle.z, P.pos.x, P.pos.y + 1.2, P.pos.z)) { bus.emit('damage:player', { amount: 42 * e.dmg, kind: 'blast', from: e.center, source: e }); bus.emit('frost', 1); } e.glowK = 1; e.cast = 0; expose(e, 3.2); yield 2.6; } },
    blizzRing: { w: 3, *run(e) { e.hold = true; e.cast = 1; const n = e.phase2 ? 5 : 3; for (let k = 0; k < n; k++) { ring(e, 18, { speed: 9.5, dmg: 15, r: 0.32, dy: -0.06 }, k * 0.17); yield 0.55; } e.cast = 0; expose(e, 1.6); yield 0.7; } },
    blink: { w: 2, *run(e) { yield* blinkTo(e, 12, 19); } },
    spiral: { w: 3, p2: true, *run(e) { e.hold = true; e.cast = 1; for (let i = 0; i < 46; i++) { for (const k of [0, Math.PI]) { const a = i * 0.23 + k, m = e.muzzle; shots.fire({ x: m.x, y: m.y, z: m.z, dx: Math.cos(a), dy: (P.pos.y + 1 - m.y) / 14, dz: Math.sin(a), speed: 13, r: 0.24, dmg: 13 * e.dmg, color: e.cfg.glow, src: e, life: 4 }); } if (i % 4 === 0) sfx('enemy_shot', e); yield 0.07; } e.cast = 0; expose(e, 2.6); yield 2; } },
    frostCall: { w: 1.3, cd: 18, *run(e) { e.hold = true; sfx('boss_roar', e); yield 0.6; summon(e.phase2 ? ['stalker', 'longshot', 'ripper', 'ripper'] : ['ripper', 'ripper', 'longshot'], e); yield 0.5; } },
    // ---------------- Castor & Pollux ----------------
    dashSlash: { w: 5, *run(e) { const n = e.enraged ? 4 : e.phase2 ? 3 : 2; for (let k = 0; k < n; k++) { e.hold = true; const to = { x: T.x + T.vx * 0.15, z: T.z + T.vz * 0.15 }; for (let t = 0; t < 0.42; t += e.dt) { e.swing = t / 0.42; facing(e, to.x, to.z, 14); bus.emit('fx:laser', { from: e.center, to: { x: to.x, y: P.pos.y + 0.8, z: to.z }, color: e.cfg.glow, width: 0.05, power: 0.9 }); yield; } sfx('dash', e); const dx = to.x - e.pos.x, dz = to.z - e.pos.z, d = Math.hypot(dx, dz) || 1, v = 36, T0 = clamp((d + 3) / v, 0.1, 0.7); e.free = true; e.bumped = false; let hit = false; for (let t = 0; t < T0 && !e.bumped; t += e.dt) { e.vx = dx / d * v; e.vz = dz / d * v; if (P.pos.y - e.pos.y > 1.4 && !e.air) { e.vy = 9; e.air = true; } if (!hit && melee(e, 22, 1.3)) { hit = true; sfx('enemy_melee', e); } bus.emit('fx:burst', { pos: e.center, color: e.cfg.glow, n: 2, speed: 1, life: 0.4 }); yield; } e.free = false; e.vx = e.vz = 0; e.swing = 0; yield 0.22; } expose(e, 1.8); yield 1.1; } },
    fan: { w: 2.5, *run(e) { e.aimK2 = 1; for (let k = 0; k < 3; k++) { for (let i = -2; i <= 2; i++) bolt(e, { off: i * 0.13, speed: 26, dmg: 9, spread: 0, sound: i ? null : 'enemy_shot' }); yield 0.28; } yield 0.4; } },
    railShot: { w: 5, *run(e) { for (let k = 0; k < (e.enraged ? 3 : e.phase2 ? 2 : 1); k++) yield* brain.A.snipe(e, 32, 0.95, 0.05); expose(e, 1.6); yield 0.7; } },
    railSweep: { w: 3, *run(e) { warn('BEAM SWEEP'); yield* sweep(e, 2.4, e.enraged ? 1.5 : 2.1, 28, 0.9); expose(e, 2.4); yield 1.6; } },
    homers: { w: 3, *run(e) { sfx('missile', e); for (let i = 0; i < (e.phase2 ? 7 : 5); i++) { bolt(e, { m: { x: e.center.x, y: e.pos.y + e.height * 0.9, z: e.center.z }, off: (i - 2) * 0.5, offY: 0.5, speed: 13.5, home: 2.1, dmg: 15, r: 0.22, splash: 2, life: 5, spread: 0, sound: i % 2 ? null : 'missile' }); yield 0.14; } yield 0.6; } },
    vault: { w: 1.5, *run(e) { let best = null, bs = -1e9; for (const a of state.world.anchors) { const d = Math.hypot(a.x - T.x, a.z - T.z); if (d < 12 || d > 36) continue; const s = Math.random() * 10 + a.y; if (s > bs) { bs = s; best = a; } } if (best) { api.leap(e, best.x, best.y, best.z, 3); while (e.air) yield; } } },
    // ---------------- The Architect ----------------
    halo: { w: 3, *run(e) { e.cast = 1; for (let k = 0; k < 3 + e.phase; k++) { ring(e, 14 + e.phase * 4, { speed: 10 + (k % 2) * 3, dmg: 16, r: 0.32, dy: -0.05 }, k * 0.21); yield 0.48; } e.cast = 0; expose(e, 1.6); yield 0.6; } },
    lances: { w: 3, *run(e) { e.cast = 1; warn('LIGHT LANCES'); for (let k = 0; k < 3 + e.phase; k++) { const a = Math.random() * 3.14, cx = T.x + T.vx * 0.3, cz = T.z + T.vz * 0.3; for (let i = -3; i <= 3; i++) { const x = cx + Math.cos(a) * i * 3.6, z = cz + Math.sin(a) * i * 3.6, g = gy(x, z); if (g !== null) shots.strike({ pos: { x, y: g, z }, radius: 1.9, t: 0.95, dmg: 26 * e.dmg, color: '#ffd36b', src: e, sfx: i ? 'zap' : 'explosion_small' }); } yield 0.62; } e.cast = 0; yield 0.8; } },
    prismBeam: { w: 3, *run(e) { warn('PRISM SWEEP — JUMP OR HIDE'); yield* sweep(e, e.phase > 1 ? 3.4 : 2.6, 2.5, 30, 0.7, e.phase > 2 ? 2 : 1); expose(e, 3); yield 2; } },
    gravity: { w: 2, cd: 14, *run(e) { e.hold = true; e.cast = 1; warn('GRAVITY WELL'); const x = T.x, z = T.z, g = gy(x, z) ?? P.pos.y; bus.emit('fx:telegraph', { pos: { x, y: g, z }, radius: 5, life: 2.4, color: '#b98cff' }); sfx('vortex', { x, y: g, z }); for (let t = 0; t < 2.3; t += e.dt) { const dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz) || 1; if (d < 15 && d > 0.6) { P.vel.x += dx / d * 40 * e.dt; P.vel.z += dz / d * 40 * e.dt; } yield; } bus.emit('explode', { pos: { x, y: g + 0.5, z }, radius: 5, damage: 0, playerDamage: 44 * e.dmg, source: 'enemy', sourceEnemy: e, color: '#b98cff', scale: 2 }); e.cast = 0; expose(e, 2); yield 1; } },
    seekers: { w: 3, *run(e) { for (let i = 0; i < 4 + e.phase * 2; i++) { bolt(e, { off: rand(-1.4, 1.4), offY: 0.4, speed: 14, home: 1.9, dmg: 15, r: 0.24, life: 5.5, spread: 0, sound: 'enemy_shot', stretch: 0.8 }); yield 0.12; } yield 0.5; } },
    legion: { w: 1.5, cd: 17, *run(e) { e.hold = true; sfx('boss_roar', e); yield 0.7; summon(e.phase === 1 ? ['trooper', 'trooper', 'ripper', 'ripper', 'wasp'] : e.phase === 2 ? ['brute', 'stalker', 'wasp', 'wasp', 'mender'] : ['stalker', 'ripper', 'ripper', 'mite', 'mite', 'mite', 'weaver'], e); yield 0.5; } },
    storm: { w: 3, p3: true, *run(e) { e.hold = true; e.cast = 1; warn('FINAL PATTERN'); for (let i = 0; i < 60; i++) { for (let k = 0; k < 3; k++) { const a = i * 0.17 * (i > 30 ? -1 : 1) + k * 2.094, m = e.muzzle; shots.fire({ x: m.x, y: m.y, z: m.z, dx: Math.cos(a), dy: (P.pos.y + 1 - m.y) / 14, dz: Math.sin(a), speed: 12.5, r: 0.25, dmg: 14 * e.dmg, color: k ? '#ffd36b' : '#ff6a9a', src: e, life: 4.2 }); } if (i % 4 === 0) sfx('enemy_shot', e); yield 0.075; } e.cast = 0; expose(e, 3.6); yield 3; } },
  };
  function* blinkTo(e, r0, r1) { e.hold = true; sfx('blink', e); bus.emit('fx:burst', { pos: e.center, color: e.cfg.glow, n: 40, speed: 8, life: 0.5 }); for (let t = 0; t < 0.25; t += e.dt) { e.fade = t / 0.25; yield; } const i = state.nav.randomNear(T.x, P.pos.y, T.z, r0, r1, null, 10); if (i >= 0) { const q = state.nav.pos(i, {}); e.pos.x = q.x; e.pos.z = q.z; e.pos.y = q.y + (e.cfg.hover || 0); e.vx = e.vz = 0; } for (let t = 0; t < 0.25; t += e.dt) { e.fade = 1 - t / 0.25; yield; } e.fade = 0; bus.emit('fx:burst', { pos: e.center, color: e.cfg.glow, n: 40, speed: 8, life: 0.5 }); }

  const KIT = {
    colossus: ['charge', 'cannons', 'stomp', 'leapSlam', 'packCall'],
    vulcan: ['minigun', 'rockets', 'flameSpin', 'magnet', 'forgeCall'],
    boreas: ['shards', 'pillars', 'deepFreeze', 'blizzRing', 'blink', 'spiral', 'frostCall'],
    castor: ['dashSlash', 'fan', 'dashSlash'],
    pollux: ['railShot', 'railSweep', 'homers', 'vault'],
    architect: ['halo', 'lances', 'prismBeam', 'gravity', 'seekers', 'legion', 'blink', 'storm'],
  };

  return {
    // phase changes: a roar, brief invulnerability, new moves
    phase(e) {
      const f = e.hp / e.maxHp, n = e.type === 'architect' ? (f < 0.33 ? 3 : f < 0.67 ? 2 : 1) : f < 0.5 ? 2 : 1;
      if (n <= e.phase) return; e.phase = n; e.phase2 = n > 1; brain.cancel(e); e.exposed = 0; e.guard = 1.7; e.stagger = 0; e.stag2 = 0; e.noTurn = false; e.cast = 0; e.fade = 0;
      start(e, (function* () { e.hold = true; sfx('boss_enrage', e); bus.emit('hud:banner', { title: `${e.cfg.name} — PHASE ${n}`, sub: e.type === 'architect' && n === 3 ? 'IT STOPS HOLDING BACK' : 'IT ADAPTS', color: e.cfg.glow }); bus.emit('fx:ring', { pos: e.pos, radius: 14, color: e.cfg.glow }); bus.emit('shake', 0.7); bus.emit('player:push', { x: (P.pos.x - e.pos.x) * 0.5, y: 5, z: (P.pos.z - e.pos.z) * 0.5 }); bus.emit('drop', { kind: 'health', pos: e.pos, n: 2 }); bus.emit('drop', { kind: 'ammo', pos: e.pos, n: 2 }); for (let t = 0; t < 1.5; t += e.dt) { e.glowK = 4; e.cast = 1; yield; } e.glowK = 1; e.cast = 0; e.cd = 0.3; })());
    },
    enrage(e) { e.enraged = true; e.speed *= 1.25; sfx('boss_enrage', e); bus.emit('hud:banner', { title: `${e.cfg.name} IS ENRAGED`, sub: 'THE BOND IS BROKEN', color: e.cfg.glow }); },
    think(e) {
      const [r0, r1] = e.cfg.range;
      if (e.cfg.fly) {
        const g = Math.max(state.world.col.groundAt(e.pos.x, e.pos.z, e.pos.y + 0.5, 0.6, 0.6), P.pos.y - 3), a = Math.atan2(e.pos.z - T.z, e.pos.x - T.x) + 0.35 * e.side, r = clamp(e.dist, r0, r1);
        brain.hover(e, T.x + Math.cos(a) * r, Math.max(g, state.world.killY + 2) + e.cfg.hover, T.z + Math.sin(a) * r, e.act ? 0.45 : 0.9); if ((e.spotT -= e.dt) <= 0) { e.spotT = rand(3, 6); e.side *= -1; }
      } else if (e.dist > r1 || !e.los) go(e, e.act ? 0.5 : 1); else if (e.dist > r0) { if (e.type === 'pollux') brain.strafe(e, r0, r1, 0.7); else go(e, e.act ? 0.3 : 0.7); } else if (e.dist < r0 * 0.5 && e.type === 'pollux') brain.retreat(e);
      if (!e.noTurn) look(e, 4); e.aimK2 = 0.8;
      if (e.act || e.cd > 0 || e.air) return;
      const kit = KIT[e.type]; let sum = 0; const opts = [];
      for (const id of kit) { const m = MOVES[id]; if (id === e.lastMove || (m.p2 && !e.phase2) || (m.p3 && e.phase < 3) || (m.min && e.dist < m.min) || (m.max && e.dist > m.max) || (e.moveCd[id] || 0) > state.gameTime) continue; opts.push(id); sum += m.w; }
      let r = Math.random() * sum; for (const id of opts) { r -= MOVES[id].w; if (r <= 0) { e.lastMove = id; const m = MOVES[id]; if (m.cd) e.moveCd[id] = state.gameTime + m.cd; start(e, m.run(e)); e.cd = rand(0.7, 1.4) / rate(e); return; } }
      e.lastMove = null; e.cd = 0.4;
    },
    kits: KIT,
  };
}
