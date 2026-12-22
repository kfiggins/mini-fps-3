import { clamp, rand, pick, angDiff } from '../../core/constants.js';

// Robot behaviour. Movement runs every frame; attacks are generators that
// `yield` seconds to wait (or nothing for "next frame"), so a wind-up, volley
// and recovery read top to bottom like a script.

export function createBrains(state, bus, shots, api) {
  const P = state.player, way = { x: 0, y: 0, z: 0, type: 0 };
  const tokens = { ranged: 0, melee: 0 };
  const diff = () => state.run?.diff || {};
  const sfx = (id, e, vol = 1, pitch) => bus.emit('sfx', { id, pos: e.center || e, vol, pitch });
  const T = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, decoy: false }; // what robots shoot at

  function aimTarget() {
    const d = state.abilities?.decoy;
    if (d) Object.assign(T, { x: d.x, y: d.y + 1.1, z: d.z, vx: 0, vy: 0, vz: 0, decoy: true });
    else Object.assign(T, { x: P.pos.x, y: P.pos.y + (P.sliding ? 0.55 : P.eyeH - 0.45), z: P.pos.z, vx: P.vel.x, vy: P.onGround ? 0 : P.vel.y * 0.4, vz: P.vel.z, decoy: false });
  }
  // ---- helpers ----
  function facing(e, x, z, rate = 7) { const want = Math.atan2(-(x - e.pos.x), -(z - e.pos.z)), d = angDiff(want, e.yaw); e.yaw += clamp(d, -rate * e.dt, rate * e.dt); return Math.abs(d); }
  function look(e, rate) { const a = facing(e, T.x, T.z, rate); const dy = T.y - (e.pos.y + e.height * 0.7); e.pitch += (clamp(Math.atan2(dy, e.dist), -1, 1) - e.pitch) * Math.min(1, e.dt * 8); return a; }
  function go(e, mul = 1) { // follow the flow field toward the player
    if ((e.navT -= e.dt) <= 0) { e.navT = 0.1 + Math.random() * 0.06; e.navC = state.nav.steer(e.pos, e.radius > 0.75, way); if (e.navC < Infinity) { e.wayX = way.x; e.wayY = way.y; e.wayZ = way.z; e.wayK = way.type; } }
    if (e.navC === Infinity) { walk(e, T.x, T.z, mul); return; }
    if (e.wayK >= 2 && !e.air && Math.hypot(e.wayX - e.pos.x, e.wayZ - e.pos.z) < (e.wayK === 3 ? 60 : 7)) { api.leap(e, e.wayX, e.wayY, e.wayZ, e.wayK === 3 ? 2.2 : 0.9); e.navT = 0; return; }
    walk(e, e.wayX, e.wayZ, mul); e.link = e.wayK === 1;
  }
  function walk(e, x, z, mul = 1) { const dx = x - e.pos.x, dz = z - e.pos.z, d = Math.hypot(dx, dz); if (d < 0.15) { e.wx = e.wz = 0; return true; } const v = e.speed * mul; e.wx = dx / d * v; e.wz = dz / d * v; e.link = false; return d < 0.6; }
  function strafe(e, r0, r1, mul = 0.8) { // drift between firing spots that can see you
    if (e.spotT > 0 && e.spot) { e.spotT -= e.dt; if (walk(e, e.spot.x, e.spot.z, mul)) e.spotT = Math.min(e.spotT, 0.25); return; }
    e.spotT = rand(1, 2.4);
    const i = state.nav.randomNear(e.pos.x, e.pos.y, e.pos.z, 2.5, 7, (x, y, z) => { const d = Math.hypot(x - T.x, z - T.z); return d > r0 && d < r1 && Math.abs(y - e.pos.y) < 0.6; }, 6);
    e.spot = i >= 0 ? state.nav.pos(i, e.spot || {}) : null;
  }
  function retreat(e, mul = 1) { const dx = e.pos.x - T.x, dz = e.pos.z - T.z, d = Math.hypot(dx, dz) || 1, s = Math.sin(e.seed + e.animT * 0.4) * 0.7; walk(e, e.pos.x + (dx - dz * s) / d * 3, e.pos.z + (dz + dx * s) / d * 3, mul); e.back = true; }
  const cap = () => Math.round((diff().shooters || 6) + (state.run?.wave || 1) * 0.09);
  const token = (e, k = 'ranged', n = 1) => { if (e.token) return true; if (e.boss || e.champion) return true; if (tokens[k] + n > (k === 'melee' ? 5 : cap())) return false; tokens[k] += n; e.token = [k, n]; return true; };
  const drop = (e) => { if (e.token) { tokens[e.token[0]] -= e.token[1]; e.token = null; } };
  // direction from a muzzle to the target, leading by `lead` and scattered
  function dirTo(m, speed, lead, spread, out) {
    const d = Math.hypot(T.x - m.x, T.y - m.y, T.z - m.z), t = (d / speed) * lead * (diff().lead ?? 0.6);
    const s = spread / (diff().accuracy || 1);
    let x = T.x + T.vx * t - m.x + (Math.random() - 0.5) * d * s, y = T.y + T.vy * t - m.y + (Math.random() - 0.5) * d * s * 0.6, z = T.z + T.vz * t - m.z + (Math.random() - 0.5) * d * s;
    const l = Math.hypot(x, y, z) || 1; out.dx = x / l; out.dy = y / l; out.dz = z / l; return out;
  }
  const o = {};
  function bolt(e, { m = e.muzzle, speed = 30, lead = 1, spread = 0.07, dmg = 8, r = 0.12, splash = 0, home = 0, color = e.cfg.glow, off = 0, offY = 0, life, sound = 'enemy_shot', grav = 0, stretch, zone } = {}) {
    dirTo(m, speed, lead, spread, o);
    if (off) { const c = Math.cos(off), s = Math.sin(off), x = o.dx; o.dx = x * c + o.dz * s; o.dz = o.dz * c - x * s; }
    if (offY) o.dy += offY;
    shots.fire({ x: m.x, y: m.y, z: m.z, dx: o.dx, dy: o.dy, dz: o.dz, speed, r, dmg: dmg * e.dmg, color, src: e, splash, home, life, grav, stretch, zone });
    e.kick = 1; bus.emit('light', { pos: m, color, intensity: 7, dist: 6, life: 0.06 });
    if (sound) sfx(sound, e, 0.75);
  }
  const melee = (e, dmg, range) => { if (Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z) < range + e.radius && Math.abs(P.pos.y - e.pos.y) < 2.2 + e.height * 0.3) { bus.emit('damage:player', { amount: dmg * e.dmg, kind: 'melee', from: e.center, source: e }); return true; } return false; };
  const chest = () => ({ x: P.pos.x, y: P.pos.y + 1, z: P.pos.z });
  const groundUnder = (x, y, z) => { const g = state.world.col.groundAt(x, z, y + 0.5, 0.2, 0.5); return g > state.world.killY + 1 ? g : null; };

  // ---- attacks ----
  const A = {
    *burst(e, n, opt) { e.aimK2 = 1; yield 0.28; for (let i = 0; i < n; i++) { bolt(e, opt); yield opt.gap || 0.13; } yield 0.2; e.cd = rand(1.5, 2.7) / (diff().rate || 1); },
    *pounce(e) {
      e.crouch = 1; e.hold = true; sfx('enemy_melee', e, 0.4, 1.5); yield 0.34;
      e.crouch = 0; e.hold = false;
      const lead = 0.25, x = P.pos.x + P.vel.x * lead, z = P.pos.z + P.vel.z * lead, dx = x - e.pos.x, dz = z - e.pos.z, d = Math.hypot(dx, dz) || 1, v = clamp(d * 1.9, 9, 17);
      e.vx = dx / d * v; e.vz = dz / d * v; e.vy = 5.4 + clamp(P.pos.y - e.pos.y, 0, 3) * 2; e.air = true; e.free = true; let hit = false;
      for (let t = 0; t < 0.8 && e.air; t += e.dt) { e.swing = 1; if (!hit && melee(e, e.cfg.melee || 13, 1.05)) { hit = true; sfx('enemy_melee', e); } yield; }
      e.free = false; yield hit ? 0.5 : 0.75; e.cd = rand(0.6, 1.4);
    },
    *slash(e, dmg, range, wind = 0.28) { e.hold = true; for (let t = 0; t < wind; t += e.dt) { e.swing = Math.min(1, t / wind); yield; } sfx('enemy_melee', e); melee(e, dmg, range); for (let t = 0; t < 0.2; t += e.dt) { e.swing = 1 - t / 0.2; yield; } e.swing = 0; e.hold = false; yield 0.35; e.cd = rand(0.5, 1); },
    *cannon(e) { e.aimK2 = 1; bus.emit('fx:charge', { pos: e.muzzle, color: e.cfg.glow, t: 0.5 }); yield 0.5; bolt(e, { speed: 21, dmg: 20, r: 0.24, splash: 3, spread: 0.04, sound: 'enemy_heavy', stretch: 0.8 }); e.kick = 1.6; yield 0.5; e.cd = rand(2, 3.2) / (diff().rate || 1); },
    *stomp(e, dmg = 24, max = 8) { e.hold = true; for (let t = 0; t < 0.55; t += e.dt) { e.swing = t / 0.55; e.crouch = 0; yield; } e.swing = 0; e.crouch = 1; shots.wave({ pos: e.pos, dmg: dmg * e.dmg, speed: 11, max, color: e.cfg.glow, src: e }); sfx('boss_slam', e, 0.7); bus.emit('shake', 0.25); yield 0.5; e.crouch = 0; e.hold = false; e.cd = rand(2.2, 3.4); },
    *snipe(e, dmg = 30, aim = 1.15, width = 0.02) {
      e.hold = true; e.aimK2 = 1; sfx('sniper_aim', e, 0.8);
      const tx = { x: T.x, y: T.y, z: T.z }; aim /= diff().rate || 1;
      for (let t = 0; t < aim; t += e.dt) { // the laser tracks, then locks for the last 0.28s
        const k = Math.min(1, e.dt * 9), lock = t > aim - 0.28;
        if (!lock) { tx.x += (T.x - tx.x) * k; tx.y += (T.y - tx.y) * k; tx.z += (T.z - tx.z) * k; }
        laser(e, e.muzzle, tx, lock ? '#ffffff' : e.cfg.glow, lock ? width * 2 : width, lock ? 1.6 : 0.5 + t * 0.4); e.glowK = 1 + t * 1.6;
        if (!e.los && t < aim * 0.5) { e.hold = false; e.glowK = 1; e.cd = 0.8; return; }
        yield;
      }
      const end = ray(sight(e), tx, 90), hit = end.player;
      bus.emit('fx:beam', { from: { ...e.muzzle }, to: end, color: e.cfg.glow, width: 0.09, life: 0.3 }); sfx('sniper_fire', e); e.kick = 2;
      if (hit) bus.emit('damage:player', { amount: dmg * e.dmg, kind: 'shot', from: e.center, source: e });
      e.glowK = 1; yield 0.4; e.hold = false; e.cd = rand(2.6, 4);
    },
    *dive(e) {
      e.hold = true; e.glowK = 3; sfx('dive', e); yield 0.55; const tx = P.pos.x + P.vel.x * 0.25, ty = P.pos.y + 0.8, tz = P.pos.z + P.vel.z * 0.25;
      let dx = tx - e.pos.x, dy = ty - e.pos.y, dz = tz - e.pos.z; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; e.free = true;
      for (let t = 0; t < 1.4; t += e.dt) {
        e.vx = dx * 21; e.vy = dy * 21; e.vz = dz * 21; const d = Math.hypot(P.pos.x - e.pos.x, P.pos.y + 0.9 - e.pos.y, P.pos.z - e.pos.z);
        if (d < 1.5 || e.bumped) { api.selfDestruct(e, 26, 3); return; }
        yield;
      }
      e.free = false; e.hold = false; e.glowK = 1; e.cd = rand(2, 3.5);
    },
    *fuse(e) { e.hold = true; for (let i = 0; i < 3; i++) { e.glowK = 5; sfx('mite_beep', e, 0.8, 1 + i * 0.25); yield 0.09; e.glowK = 1; yield 0.07; } api.selfDestruct(e, e.cfg.blast, 3.1); },
    *flame(e) {
      sfx('flame', e); e.aimK2 = 1; let tick = 0, s = 0; const color = e.boss ? '#ff9a4a' : '#ff8a2a';
      for (let t = 0; t < 2.2; t += e.dt) {
        const m = e.muzzle, dx = -Math.sin(e.yaw) * Math.cos(e.pitch), dy = Math.sin(e.pitch), dz = -Math.cos(e.yaw) * Math.cos(e.pitch), R = 8.5;
        bus.emit('fx:flame', { pos: m, x: dx, y: dy, z: dz, dt: e.dt, color }); if ((s -= e.dt) <= 0) { s = 0.5; if (t > 0.3) sfx('flame', e, 0.7); }
        if ((tick -= e.dt) <= 0) { tick = 0.15; const px = P.pos.x - m.x, py = P.pos.y + 0.9 - m.y, pz = P.pos.z - m.z, d = Math.hypot(px, py, pz); if (d < R && (px * dx + py * dy + pz * dz) / (d || 1) > 0.88 && e.los) bus.emit('damage:player', { amount: 3.6 * e.dmg, kind: 'shot', from: e.center, source: e }); }
        yield;
      }
      e.cd = rand(1.2, 2);
    },
    *lob(e, n = 1) {
      e.hold = true; e.aimK2 = 1; e.turretP = 0.1; yield 0.35;
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = i ? rand(1.5, 4.5) : 0, t = 1.55, x = T.x + T.vx * 0.55 + Math.cos(a) * r, z = T.z + T.vz * 0.55 + Math.sin(a) * r, g = groundUnder(x, P.pos.y, z); if (g !== null) { shots.lob({ from: e.muzzle, to: { x, y: g, z }, t, dmg: 23 * e.dmg, radius: 3.3, color: e.cfg.glow, src: e, zone: e.elite ? { r: 2.2, dps: 14, t: 4, color: '#ff7a2a' } : null }); sfx('mortar_fire', e); e.kick = 1.5; } yield 0.32; }
      e.hold = false; e.cd = rand(3, 4.6) / (diff().rate || 1);
    },
    *blinkStrike(e) {
      e.hold = true; const a = P.yaw + rand(-0.9, 0.9), r = 1.9, i = state.nav.nearest(P.pos.x + Math.sin(a) * r, P.pos.y, P.pos.z + Math.cos(a) * r, 2);
      if (i < 0 || !P.onGround) { e.hold = false; e.cd = 1; return; }
      const q = state.nav.pos(i, {}); bus.emit('fx:telegraph', { pos: q, radius: 1, life: 0.45, color: e.cfg.glow }); sfx('blink', q, 1); yield 0.45;
      bus.emit('fx:burst', { pos: e.center, color: e.cfg.glow, n: 18, speed: 5, life: 0.35 }); Object.assign(e.pos, q); e.vy = 0; e.air = false; e.cloak = 0; bus.emit('fx:burst', { pos: q, color: e.cfg.glow, n: 18, speed: 5, life: 0.35, up: 2 });
      e.yaw = Math.atan2(-(P.pos.x - q.x), -(P.pos.z - q.z)); yield 0.12; yield* A.slash(e, e.cfg.melee, 2.6, 0.32);
      yield 0.9; e.hold = false; e.flee = 2.4; e.cd = rand(2.6, 4);
    },
  };
  const beamAim = { x: 0, y: 0, z: 0 };
  // shots are traced from where line of sight is tested, so a perch cannot block its own gun
  const sight = (e) => ({ x: e.pos.x, y: e.pos.y + e.height * 0.72, z: e.pos.z });
  function laser(e, a, b, color, width, power) { const r = ray(e.type === 'longshot' ? sight(e) : a, b, 90); bus.emit('fx:laser', { from: a, to: r, color, width, power }); return r; }
  // world + player ray from a toward b
  function ray(a, b, max) {
    let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let t = max;
    if (state.world.col.raycast(a.x, a.y, a.z, dx, dy, dz, max)) t = state.world.col.hit.t;
    let player = false; const lo = P.pos.y + 0.2, hi = P.pos.y + (P.sliding ? 0.8 : P.height); const px = P.pos.x - a.x, pz = P.pos.z - a.z, hh = dx * dx + dz * dz;
    if (hh > 1e-5) { const k = (px * dx + pz * dz) / hh; const y = a.y + dy * k; if (k > 0 && k < t && y > lo - 0.1 && y < hi + 0.1 && Math.hypot(a.x + dx * k - P.pos.x, a.z + dz * k - P.pos.z) < P.radius + 0.12) { player = true; t = k; } }
    const bub = state.abilities?.bubble; if (bub) { const ox = a.x - bub.x, oy = a.y - bub.y, oz = a.z - bub.z, b2 = ox * dx + oy * dy + oz * dz, c = ox * ox + oy * oy + oz * oz - bub.r * bub.r, q = b2 * b2 - c; if (c > 0 && q > 0) { const h = -b2 - Math.sqrt(q); if (h > 0 && h < t) { t = h; player = false; } } }
    return { x: a.x + dx * t, y: a.y + dy * t, z: a.z + dz * t, player };
  }
  const start = (e, g) => { e.act = g; e.actT = 0; };
  function hover(e, x, y, z, mul = 1) { const dx = x - e.pos.x, dy = y - e.pos.y, dz = z - e.pos.z, d = Math.hypot(dx, dy, dz) || 1, v = Math.min(e.speed * mul, d * 2.2); e.wx = dx / d * v; e.wy = dy / d * v; e.wz = dz / d * v; }

  // ---- brains: one per ai id. Called when no attack owns the robot's legs ----
  const B = {
    skirmish(e) {
      const [r0, r1] = e.cfg.range;
      if (e.dist > r1 || !e.los) go(e); else if (e.dist < r0 * 0.7) retreat(e, 0.8); else strafe(e, r0, r1);
      if (e.los) look(e);
      if (!e.act && e.cd <= 0 && e.los && e.dist < r1 + 6 && token(e)) start(e, A.burst(e, e.elite ? 5 : 3, { dmg: 8, speed: 31, spread: 0.055, gap: 0.12 }));
    },
    rush(e) { go(e); if (!e.act && e.cd <= 0 && e.dist < 7.5 && e.dist > 1.6 && e.los && !e.air && token(e, 'melee')) start(e, A.pounce(e)); else if (!e.act && e.cd <= 0 && e.dist < 1.7) start(e, A.slash(e, e.cfg.melee, 1.3, 0.22)); },
    mite(e) { go(e); if (!e.act && e.dist < 2.3 && Math.abs(P.pos.y - e.pos.y) < 1.8) start(e, A.fuse(e)); },
    brute(e) {
      const [r0, r1] = e.cfg.range; if (e.dist > r1 * 0.6 || !e.los) go(e); else if (e.dist > r0) { go(e, 0.55); } else { e.wx = e.wz = 0; }
      if (e.los) look(e, 3.4);
      if (e.act || e.cd > 0) return;
      if (e.dist < 5.5 && Math.abs(P.pos.y - e.pos.y) < 1.5) start(e, A.stomp(e)); else if (e.los && e.dist < r1 && token(e, 'ranged', 2)) start(e, A.cannon(e));
    },
    sniper(e) {
      e.wx = e.wz = 0;
      if ((e.perchT -= e.dt) <= 0 && !e.act && !e.air) {
        e.perchT = rand(9, 14);
        let best = null, bs = -1e9; for (const a of state.world.anchors) { const d = Math.hypot(a.x - T.x, a.z - T.z); if (d < 13 || d > 52 || api.occupied(a, e)) continue; const s = a.y * 2.2 - Math.abs(d - 26) * 0.4 + Math.random() * 9 + (state.world.col.clear(a.x, a.y + 1.5, a.z, T.x, T.y, T.z) ? 9 : 0); if (s > bs) { bs = s; best = a; } }
        if (best && Math.hypot(best.x - e.pos.x, best.z - e.pos.z) > 2) { api.leap(e, best.x, best.y, best.z, 3.5); return; }
      }
      if (e.dist < 9) { retreat(e); e.perchT -= e.dt * 4; } else if (!e.los && !e.act) { if ((e.blind += e.dt) > 3) { go(e); if (e.blind > 6) { e.blind = 0; e.perchT = 0; } } } else e.blind = 0;
      look(e, 6); if (!e.act && e.cd <= 0 && e.los && !e.air && e.dist > 7 && token(e, 'ranged', 2)) start(e, A.snipe(e));
    },
    wasp(e) {
      const a = e.seed + e.animT * 0.55 * e.side, r = 9 + Math.sin(e.seed * 3 + e.animT * 0.4) * 3, g = Math.max(P.pos.y, state.world.col.groundAt(e.pos.x, e.pos.z, e.pos.y, 0.4, 0.4)); hover(e, T.x + Math.cos(a) * r, Math.max(g, P.pos.y) + 4 + Math.sin(e.animT + e.seed) * 1.2, T.z + Math.sin(a) * r); look(e, 9);
      if (e.act || e.cd > 0 || !e.los) return;
      if (Math.random() < 0.45 && token(e, 'melee')) start(e, A.dive(e)); else if (token(e)) start(e, A.burst(e, 2, { dmg: 6, speed: 25, spread: 0.06, gap: 0.15 })); else e.cd = 0.4;
    },
    bulwark(e) {
      const [r0, r1] = e.cfg.range; if (e.dist > r1 || !e.los) go(e); else if (e.dist > r0) go(e, 0.6); else { e.wx = e.wz = 0; }
      look(e, 2.6); if (!e.act) e.shieldUp = !(e.shieldDown > 0);
      if (!e.act && e.cd <= 0 && e.los && e.dist < r1 + 4 && token(e)) start(e, (function* () { e.shieldUp = false; e.aimK2 = 1; yield 0.4; for (let i = 0; i < 6; i++) { bolt(e, { dmg: 7, speed: 30, spread: 0.07 }); yield 0.1; } yield 0.7; e.shieldUp = true; e.cd = rand(2.6, 3.8); })());
    },
    mender(e) {
      if ((e.pickT -= e.dt) <= 0) { e.pickT = 0.4; let b = null, bs = 0; for (const q of state.enemies.list) { if (!q.alive || q === e || q.type === 'mender' || q.cfg.fixed) continue; const d = Math.hypot(q.pos.x - e.pos.x, q.pos.z - e.pos.z), s = (1.05 - q.hp / q.maxHp) * (q.boss ? 0.5 : 1) * 30 - d * 0.3 + 12; if (s > bs) { bs = s; b = q; } } e.ally = b; }
      const q = e.ally; if (!q || !q.alive) { e.ally = null; const g = state.world.col.groundAt(e.pos.x, e.pos.z, e.pos.y, 0.4, 0.4); const dx = e.pos.x - T.x, dz = e.pos.z - T.z, d = Math.hypot(dx, dz) || 1; hover(e, T.x + dx / d * 15, Math.max(g, P.pos.y) + 3, T.z + dz / d * 15, 0.7); look(e); if (!e.act && e.cd <= 0 && e.los && token(e)) start(e, A.burst(e, 2, { dmg: 6, speed: 22, gap: 0.2 })); return; }
      const dx = q.pos.x - T.x, dz = q.pos.z - T.z, d = Math.hypot(dx, dz) || 1; hover(e, q.pos.x + dx / d * 2.4, q.pos.y + q.height + 1, q.pos.z + dz / d * 2.4); facing(e, q.pos.x, q.pos.z);
      if (q.hp < q.maxHp && Math.hypot(q.center.x - e.pos.x, q.center.y - e.pos.y, q.center.z - e.pos.z) < 11) { q.hp = Math.min(q.maxHp, q.hp + (q.boss ? q.maxHp * 0.006 : q.maxHp * 0.13) * e.dt); bus.emit('fx:laser', { from: e.pos, to: q.center, color: '#3dff8a', width: 0.05, power: 1 }); if ((e.beepT -= e.dt) <= 0) { e.beepT = 0.6; sfx('heal_beam', e, 0.5); } }
    },
    scorcher(e) { go(e, e.dist < 5 && e.los ? 0.4 : 1); if (e.los && e.dist < 14) look(e, e.act ? 2.5 : 5); if (!e.act && e.cd <= 0 && e.los && e.dist < 7) start(e, A.flame(e)); },
    howitzer(e) { const [r0, r1] = e.cfg.range; if (e.dist > r1) go(e); else if (e.dist < r0 * 0.6) retreat(e); else strafe(e, r0, r1, 0.6); look(e, 2.5); if (!e.act && e.cd <= 0 && e.dist < r1 + 8 && token(e)) start(e, A.lob(e, e.elite ? 4 : 2)); },
    stalker(e) {
      if (e.flee > 0) { e.flee -= e.dt; retreat(e, 1.1); e.cloak = 1; return; }
      e.cloak = e.dist > 4 ? 1 : 0; if (e.dist > 9 || !e.los) go(e); else strafe(e, 6, 13, 0.9); look(e);
      if (!e.act && e.cd <= 0 && e.dist < 15 && token(e, 'melee')) start(e, A.blinkStrike(e)); else if (!e.act && e.cd <= 0.5 && e.dist < 2) start(e, A.slash(e, e.cfg.melee, 1.8, 0.35));
    },
    weaver(e) {
      if ((e.pickT -= e.dt) <= 0) { e.pickT = 0.5; e.links = state.enemies.list.filter((q) => q.alive && q !== e && !q.boss && q.type !== 'weaver' && q.type !== 'mite' && !q.cfg.fixed && Math.hypot(q.pos.x - e.pos.x, q.pos.z - e.pos.z) < 15).sort((a, b) => b.cfg.cost - a.cfg.cost).slice(0, 3); }
      const dx = e.pos.x - T.x, dz = e.pos.z - T.z, d = Math.hypot(dx, dz) || 1, a = Math.atan2(dz, dx) + 0.3 * e.side, g = state.world.col.groundAt(e.pos.x, e.pos.z, e.pos.y, 0.4, 0.4); hover(e, T.x + Math.cos(a) * 17, Math.max(g, P.pos.y) + 2.6, T.z + Math.sin(a) * 17); look(e);
      for (const q of e.links || []) if (q.alive) { q.linked = 0.15; bus.emit('fx:laser', { from: e.muzzle, to: q.center, color: '#b98cff', width: 0.035, power: 0.8 }); }
      if (!e.act && e.cd <= 0 && e.los && token(e)) start(e, (function* () { e.glowK = 2.5; yield 0.5; for (const k of [-0.22, 0, 0.22]) bolt(e, { off: k, speed: 11, dmg: 15, r: 0.34, home: 0.7, life: 5, spread: 0, sound: k ? null : 'enemy_heavy', stretch: 0.3 }); e.glowK = 1; e.cd = rand(3, 4.5); })());
    },
    runner(e) {
      e.leave = (e.leave ?? 32) - e.dt;
      if ((e.spotT -= e.dt) <= 0 || !e.spot || Math.hypot(e.spot.x - e.pos.x, e.spot.z - e.pos.z) < 1 || e.stuckT > 0.7) { e.spotT = 3; let b = null, bs = -1; for (let i = 0; i < 6; i++) { const n = state.nav.randomNear(e.pos.x, e.pos.y, e.pos.z, 5, 16, null, 3); if (n < 0) continue; const q = state.nav.pos(n, {}), s = Math.hypot(q.x - T.x, q.z - T.z) + Math.random() * 12 - (Math.abs(q.y - e.pos.y) > 1 ? 4 : 0); if (s > bs) { bs = s; b = q; } } e.spot = b; e.stuckT = 0; if (b && !e.air && (Math.random() < 0.4 || Math.abs(b.y - e.pos.y) > 0.6)) { api.leap(e, b.x, b.y, b.z, 1.6); } }
      if (e.spot) walk(e, e.spot.x, e.spot.z, e.dist < 14 ? 1 : 0.6);
      if (e.leave <= 0) api.escape(e);
    },
    pylon(e) { e.glowK = 1 + Math.sin(e.animT * 4) * 0.4; },
    boss(e) { api.bossThink(e); },
  };

  return {
    tokens, T, A, bolt, melee, laser, ray, look, facing, go, walk, strafe, retreat, hover, start, drop, dirTo, groundUnder, chest, sfx, beamAim, aimTarget,
    reset() { tokens.ranged = tokens.melee = 0; },
    think(e) {
      e.wx = e.wz = 0; e.wy = 0; e.back = false; e.link = false; e.aimK2 = e.los && e.cfg.range ? 0.85 : 0;
      if (e.act) {
        if ((e.actT -= e.dt) <= 0) for (let i = 0; i < 20 && e.act; i++) { const g = e.act, r = g.next(); if (e.act !== g) break; if (r.done || !e.alive) { e.act = null; drop(e); e.hold = false; e.free = false; e.crouch = 0; e.turretP = 0; break; } if (!r.value) { e.actT = 0; break; } e.actT += r.value; if (e.actT > 0) break; }
        if (!e.alive) return;
      }
      if (e.act && e.hold) { if (!e.free) { if (e.cfg.ai !== 'boss' || !e.noTurn) look(e, 4); } return; }
      B[e.cfg.ai](e);
    },
    cancel(e) { e.act = null; drop(e); e.hold = e.free = false; e.crouch = 0; e.swing = 0; e.turretP = 0; e.glowK = 1; e.cd = Math.max(e.cd, 0.8); },
    pick,
  };
}
