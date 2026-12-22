import { GRAVITY, EYE, PLAYER_R, PLAYER_H, STEP, clamp, damp } from '../../core/constants.js';

// Player slice: movement and incoming damage.
//
// Movement is momentum-based. Dash (Shift), slide (C), slam (C in the air),
// mantle and slide-jumps are always available; speed above running pace is
// kept in the air and bleeds slowly, so chaining moves is how you go fast.
//
// Damage order: invulnerable? -> difficulty -> mech -> resistances -> armor -> hp

const RUN = 8.4, JUMP = 9.1, LOOK = 0.0021;
const G_ACC = 95, A_ACC = 34, FRICTION = 11;
const COYOTE = 0.11, BUFFER = 0.13;
const DASH_V = 25, DASH_T = 0.15, DASH_CD = 1.7;
const SLIDE_V = 13.5, SLIDE_H = 0.95;

export function createPlayer(state, bus) {
  const p = state.player, cam = state.camera;
  let coyote = 0, buffer = 0, airJumps = 0, padCd = 0, dashT = 0, dashX = 0, dashZ = 0, slideT = 0, slam = null, mantle = null, stepD = 0;
  let recoilP = 0, recoilY = 0, bobT = 0, bob = 0, dip = 0, dipV = 0, tilt = 0, jetSfx = 0, wind = false, revived = false, safe = { x: 0, y: 0, z: 0 }, safeT = 0, regenAcc = 0, killT = 0;
  const stats = () => state.stats || {};
  const diff = () => state.run?.diff || {};

  function place() {
    const s = state.world.playerSpawn;
    Object.assign(p.pos, { x: s.x, y: s.y, z: s.z }); Object.assign(p.vel, { x: 0, y: 0, z: 0 });
    p.yaw = s.yaw; p.pitch = 0; p.onGround = true; p.airT = 0; slam = mantle = null; dashT = 0; p.sliding = false; p.eyeH = p.inMech ? p.mechEye : EYE; safe = { ...p.pos };
  }
  const maxHp = () => Math.max(10, Math.round((100 + (stats().maxHp || 0)) * (diff().playerHp || 1)));

  bus.on('run:start', ({ resume }) => {
    p.jet = { owned: false, fuel: 0, max: 1.4, thrust: 40 };
    p.armor = 0; p.maxArmor = 100; p.inMech = false; p.alive = true; p.invuln = 0; p.sinceHit = 99;
    p.radius = PLAYER_R; p.height = PLAYER_H; wind = revived = false; killT = 0;
    p.maxHp = maxHp(); p.hp = p.maxHp; p.dashes = p.maxDashes = 1 + (stats().dashes || 0);
    if (resume) { Object.assign(p.jet, resume.player.jet); p.armor = resume.player.armor; wind = resume.player.wind; revived = resume.player.revived; }
    if (state.world) place();
  });
  bus.on('arena:ready', place);
  bus.on('run:collect', ({ data }) => { data.player = { jet: { ...p.jet }, armor: p.armor, wind, revived }; });
  bus.on('player:invuln', ({ t }) => { p.invuln = Math.max(p.invuln, t); });
  bus.on('sector:start', () => { if (stats().windPerSector) wind = false; });
  bus.on('recoil', ({ pitch, yaw }) => { // part of the kick stays, part springs back
    p.pitch = Math.min(1.53, p.pitch + pitch * 0.4); p.yaw += yaw * 0.4; recoilP += pitch * 0.6; recoilY += yaw * 0.6;
  });
  bus.on('player:push', ({ x = 0, y = 0, z = 0, set }) => {
    if (p.inMech && !set) return;
    if (!set && stats().noKnock) return;
    if (set) Object.assign(p.vel, { x, y, z }); else { p.vel.x += x; p.vel.y = Math.max(p.vel.y, 0) + y; p.vel.z += z; }
    if (y > 0) { p.onGround = false; coyote = 0; }
    p.sliding = false; dashT = 0;
  });
  bus.on('heal', ({ amount, over }) => {
    const cap = over && stats().overheal ? p.maxHp * 1.4 : p.maxHp;
    if (p.alive && p.hp < cap) p.hp = Math.min(cap, p.hp + amount * (stats().healMult || 1));
  });
  bus.on('wave:cleared', () => { if (p.alive) p.hp = Math.max(p.hp, Math.min(p.maxHp, p.hp + p.maxHp * (diff().waveHeal ?? 0.5))); });
  bus.on('sector:transition', () => { p.hp = Math.max(p.hp, p.maxHp); });
  bus.on('shop:buy', ({ item }) => {
    if (item === 'jetpack') { p.jet.owned = true; p.jet.fuel = p.jet.max; }
    if (item === 'jetFuel') p.jet.max += 0.7;
    if (item === 'armor') p.armor = Math.min(p.maxArmor, p.armor + 25);
    if (item === 'medkit') p.hp = p.maxHp;
  });
  bus.on('armor:add', ({ amount }) => { p.armor = Math.min(p.maxArmor, p.armor + amount); });
  bus.on('mech:enter', (m) => { p.inMech = true; p.mechEye = m.eye; p.radius = m.radius; p.height = m.height; p.sliding = false; });
  bus.on('mech:exit', () => { p.inMech = false; p.radius = PLAYER_R; p.height = PLAYER_H; p.invuln = Math.max(p.invuln, 1.8); });
  bus.on('enemy:killed', () => { killT = 3; });

  bus.on('key', ({ code }) => {
    if (state.mode !== 'playing' || !p.alive) return;
    if (code === 'Space') buffer = BUFFER;
    if (code === 'ShiftLeft' || code === 'ShiftRight') dash();
    if (code === 'KeyC' || code === 'Mouse4') crouch();
  });

  function wish() {
    const k = state.input.keys, f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), x = -sy * f + cy * s, z = -cy * f - sy * s, l = Math.hypot(x, z);
    return l > 0 ? [x / l, z / l, f, s] : [0, 0, 0, 0];
  }
  function dash() {
    if (p.inMech || p.dashes < 1 || dashT > 0 || mantle) return;
    let [x, z] = wish();
    if (!x && !z) { x = -Math.sin(p.yaw); z = -Math.cos(p.yaw); }
    p.dashes--; dashT = DASH_T; dashX = x; dashZ = z; slam = null; p.sliding = false;
    p.invuln = Math.max(p.invuln, 0.2 + (stats().dashInvuln || 0));
    state.fovKick = 9;
    bus.emit('sfx', { id: 'dash' }); bus.emit('player:dash', { x, z });
    bus.emit('fx:dash', { pos: p.pos, x, z });
  }
  function crouch() {
    if (p.inMech) return;
    if (!p.onGround) {
      const drop = p.pos.y - Math.max(state.world.killY, state.world.col.groundAt(p.pos.x, p.pos.z, p.pos.y, 0.3, 0.2));
      if (drop > 1.6 && !slam) { slam = { y: p.pos.y }; p.vel.y = -34; p.vel.x *= 0.35; p.vel.z *= 0.35; dashT = 0; }
      return;
    }
    startSlide();
  }
  function startSlide() {
    if (p.sliding) return;
    let [x, z] = wish(); const sp = Math.hypot(p.vel.x, p.vel.z);
    if (!x && !z) { if (sp < 3) return; x = p.vel.x / sp; z = p.vel.z / sp; }
    const v = Math.max(sp, slideT > 0 ? Math.min(sp + 1, SLIDE_V) : SLIDE_V) * (stats().slideMult || 1);
    p.sliding = true; slideT = 0.75; p.vel.x = x * v; p.vel.z = z * v; state.fovKick = Math.max(state.fovKick, 5);
    bus.emit('sfx', { id: 'slide' }); bus.emit('player:slide');
  }
  function landSlam() {
    const h = clamp(slam.y - p.pos.y, 1.5, 16), s = stats(); slam = null;
    const r = 4.6 + h * 0.16 + (s.slamRadius || 0), dmg = (46 + h * 11) * (1 + (state.run.wave - 1) * 0.07) * (s.slamMult || 1) * (s.damage || 1);
    bus.emit('explode', { pos: { x: p.pos.x, y: p.pos.y + 0.4, z: p.pos.z }, radius: r, damage: dmg, source: 'slam', color: 0x8fd8ff, scale: 0, stagger: true, knock: 9, status: s.slamStatus });
    bus.emit('fx:ring', { pos: p.pos, radius: r, color: 0x9fe0ff }); bus.emit('fx:burst', { pos: p.pos, color: 0xb8c4cc, n: 26, speed: 7, life: 0.5, up: 2, smoke: true });
    bus.emit('sfx', { id: 'slam' }); bus.emit('shake', 0.5); bus.emit('hitstop', { dur: 0.05, scale: 0.1 }); dipV -= 3;
  }

  // ---- incoming damage ----
  bus.on('damage:player', (d) => {
    if (!p.alive || state.mode !== 'playing' || state.god) return;
    if (p.invuln > 0 && d.kind !== 'fall') { if (d.kind === 'melee' || d.kind === 'shot') bus.emit('player:dodge', d); return; }
    const s = stats();
    let n = d.amount * (diff().enemyDmg ?? 1);
    if (d.kind === 'fall' || d.kind === 'hazard') n = d.amount * Math.min(1, (diff().enemyDmg ?? 1) + 0.2);
    if (p.inMech) { bus.emit('mech:hurt', { amount: n }); bus.emit('shake', 0.15); return; }
    if (d.kind === 'shock' && s.shockImmune) return;
    n *= (1 - (s.dr || 0)) * (s.taken || 1) * (state.bastion ? 0.15 : 1) * (p.sliding ? s.slideDr || 1 : 1);
    n = Math.max(1, Math.round(n));
    let ab = 0;
    if (p.armor > 0) { ab = Math.min(p.armor, n); p.armor -= ab; n -= ab; if (p.armor <= 0) bus.emit('sfx', { id: 'armor_break' }); }
    p.sinceHit = 0;
    const heavy = d.kind !== 'shot' || d.amount > 20;
    bus.emit('shake', heavy ? 0.42 : 0.1 + (n + ab) / 100);
    bus.emit('player:hurt', { amount: n, absorbed: ab, kind: d.kind, from: d.from, source: d.source });
    if (n <= 0) return;
    bus.emit('sfx', { id: heavy ? 'hurt_heavy' : 'hurt' });
    p.hp -= n;
    if (p.hp > 0) return;
    if ((s.secondWind && !wind) || (state.profile.perks.revive && !revived)) {
      const perk = !(s.secondWind && !wind);
      if (perk) revived = true; else wind = true;
      p.hp = Math.round(p.maxHp * (perk ? 0.4 : 0.6)); p.invuln = 2.5;
      bus.emit('hud:banner', { title: perk ? 'BACKUP BODY' : 'SECOND WIND', sub: 'NOT TODAY', color: '#ffd36b' });
      bus.emit('explode', { pos: { ...p.eye }, radius: 9, damage: 150 * (1 + state.run.wave * 0.1), source: 'secondwind', color: 0xffd36b, scale: 2, stagger: true, knock: 14 });
      bus.emit('sfx', { id: 'second_wind' }); bus.emit('hitstop', { dur: 0.35, scale: 0.12 });
      return;
    }
    p.hp = 0; p.alive = false; bus.emit('sfx', { id: 'death' }); bus.emit('player:died', { by: d.source?.cfg?.name || { fall: 'the drop', hazard: 'the arena', laser: 'the arena' }[d.kind] || 'the machines' });
  });
  bus.on('explode', (e) => {
    if (!e.playerDamage || !p.alive) return;
    const dx = p.pos.x - e.pos.x, dy = p.pos.y + 0.9 - e.pos.y, dz = p.pos.z - e.pos.z, d = Math.hypot(dx, dy, dz);
    if (d > e.radius) return;
    const f = 1 - 0.55 * (d / e.radius);
    bus.emit('damage:player', { amount: e.playerDamage * f, kind: 'blast', from: e.pos, source: e.sourceEnemy });
    if (!p.inMech && !stats().noKnock) { const k = (6 * f) / (d || 1); p.vel.x += dx * k; p.vel.z += dz * k; p.vel.y += 3.5 * f; if (f > 0.4) p.onGround = false; }
  });

  function speed() {
    const s = stats();
    return (p.inMech ? 7 : RUN) * (s.speed || 1) * (s.tSpeed || 1) * (1 - (state.weapons?.ads || 0) * (s.adsSlow ?? 0.32)) * (diff().playerSpeed || 1);
  }

  return {
    look() {
      const I = state.input;
      if (state.mode === 'playing' && p.alive) {
        const k = LOOK * state.settings.sensitivity * Math.max(0.22, state.fovScale || 1);
        p.yaw -= I.lookX * k; p.pitch = clamp(p.pitch - I.lookY * k, -1.54, 1.54);
      }
      I.dx = I.lookX; I.dy = I.lookY; I.lookX = I.lookY = 0;
    },
    update(dt) {
      const w = state.world; if (!w || !p.alive) return;
      const col = w.col, s = stats(), k = state.input.keys, pos = p.pos, v = p.vel;
      const m = maxHp(); if (m !== p.maxHp) { if (m > p.maxHp) p.hp += m - p.maxHp; p.maxHp = m; p.hp = Math.min(p.hp, m * (s.overheal ? 1.4 : 1)); }
      p.invuln = Math.max(0, p.invuln - dt); p.sinceHit += dt; padCd -= dt; killT -= dt;
      p.maxDashes = 1 + (s.dashes || 0);
      if (p.dashes < p.maxDashes) p.dashes = Math.min(p.maxDashes, p.dashes + (dt / DASH_CD) * (s.dashRate || 1));
      if (!s.noRegen && p.sinceHit > (s.regenDelay ?? 5) * (diff().regenDelay || 1) && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + (s.regen ?? 5) * (diff().regen || 1) * dt);
      if (p.hp > p.maxHp) p.hp = Math.max(p.maxHp, p.hp - dt * 2.5);
      regenAcc -= dt; if (p.hp < p.maxHp * 0.3 && regenAcc <= 0) { regenAcc = 0.85; bus.emit('sfx', { id: 'low_hp', vol: 0.6 }); }

      if (mantle) { // short scripted climb
        mantle.t += dt / mantle.d; const t = Math.min(1, mantle.t), e = t * t * (3 - 2 * t);
        pos.y = mantle.y0 + (mantle.y1 - mantle.y0) * Math.min(1, e * 1.35); const f = Math.max(0, (t - 0.45) / 0.55); pos.x = mantle.x0 + (mantle.x1 - mantle.x0) * f; pos.z = mantle.z0 + (mantle.z1 - mantle.z0) * f;
        if (t >= 1) { p.onGround = true; v.x = mantle.vx; v.z = mantle.vz; v.y = 0; mantle = null; airJumps = 0; }
        eye(); return;
      }

      const [wx, wz, fwd] = wish(), sp = speed(), hs = Math.hypot(v.x, v.z), ice = w.onIce(pos.x, pos.y, pos.z) && p.onGround;
      p.moving = hs > 1.2;
      if (dashT > 0) {
        dashT -= dt; const dv = DASH_V * (s.dashDist || 1); v.x = dashX * dv; v.z = dashZ * dv; v.y = Math.max(v.y, 0) * 0.2;
        if (dashT <= 0) { const keep = Math.max(sp * 1.25, 11); v.x = dashX * keep; v.z = dashZ * keep; if (k.KeyC && p.onGround) startSlide(); }
      } else if (p.sliding) {
        slideT -= dt; const fr = (ice ? 0.6 : slideT > 0 ? 1.6 : 9) * dt, down = groundSlope(col);
        v.x += wx * 9 * dt; v.z += wz * 9 * dt; let n = Math.hypot(v.x, v.z); const want = Math.max(0, n - fr + down * dt * 14); if (n > 0) { v.x *= want / n; v.z *= want / n; n = want; }
        if (!k.KeyC && slideT < 0.45 || n < 4.5) { p.sliding = false; }
      } else {
        const acc = (p.onGround ? (ice ? 16 : G_ACC) : A_ACC) * dt;
        if (p.onGround) {
          let dx = wx * sp - v.x, dz = wz * sp - v.z; const dl = Math.hypot(dx, dz), lim = wx || wz ? acc : (ice ? 0.12 : 1) * (FRICTION * Math.max(hs, 4)) * dt;
          if (dl > lim) { dx *= lim / dl; dz *= lim / dl; } v.x += dx; v.z += dz;
        } else if (wx || wz) { // air: steer freely up to run speed, never lose launch momentum
          v.x += wx * acc; v.z += wz * acc; const n = Math.hypot(v.x, v.z), cap = Math.max(hs, sp); if (n > cap) { v.x *= cap / n; v.z *= cap / n; }
          if (hs > sp) { const d = 1 - dt * 0.35; v.x *= d; v.z *= d; }
        }
      }
      if (w.wind && !p.inMech && w.col.ceilAt(pos.x, pos.z, pos.y + 1.9, 0.3) === Infinity) { v.x += w.wind.x * dt * (p.onGround ? 1.6 : 1); v.z += w.wind.z * dt * (p.onGround ? 1.6 : 1); }

      // move in substeps so dashes can't tunnel through thin walls
      const steps = Math.max(1, Math.ceil((Math.hypot(v.x, v.z) * dt) / 0.3)), h = p.sliding ? SLIDE_H : p.height, stepH = p.inMech ? 0.9 : STEP; let hit = false;
      for (let i = 0; i < steps; i++) { pos.x += (v.x * dt) / steps; pos.z += (v.z * dt) / steps; if (col.collide(pos, p.radius, h, p.onGround ? stepH : 0.25)) hit = true; }
      if (hit) { const d = v.x * col.px + v.z * col.pz; if (d < 0) { v.x -= col.px * d; v.z -= col.pz * d; } if (!p.onGround && !p.inMech && !slam && fwd > 0) tryMantle(col, -col.px, -col.pz); }

      // vertical
      coyote = p.onGround ? COYOTE : coyote - dt; buffer -= dt;
      const lg = (w.gravity || 1) * (state.run?.mutator === 'lowgrav' ? 0.55 : 1);
      if (buffer > 0 && (coyote > 0 || (airJumps < (s.airJumps || 0) && !p.inMech))) {
        const ground = coyote > 0; buffer = 0; coyote = 0;
        v.y = JUMP * (ground ? 1 : 0.97) * Math.sqrt(s.jump || 1) * (p.inMech ? 0.9 : 1); p.onGround = false; slam = null;
        if (p.sliding) { p.sliding = false; v.y *= 1.04; const n = Math.hypot(v.x, v.z), b = Math.min(1.12, 17 / Math.max(1, n)); if (b > 1) { v.x *= b; v.z *= b; } }
        if (!ground) { airJumps++; if (wx || wz) { const n = Math.max(Math.hypot(v.x, v.z), sp); v.x = v.x * 0.35 + wx * n * 0.65; v.z = v.z * 0.35 + wz * n * 0.65; } bus.emit('fx:burst', { pos, color: 0x9fd8ff, n: 14, speed: 4, life: 0.3 }); }
        bus.emit('sfx', { id: ground ? 'jump' : 'double_jump' }); bus.emit('player:jump', { air: !ground });
      }
      const j = p.jet; p.jetting = false;
      if (j.owned && k.Space && !p.onGround && coyote <= 0 && j.fuel > 0 && !p.inMech && v.y < 6 && !slam) {
        v.y = Math.min(v.y + j.thrust * dt, 9); j.fuel = Math.max(0, j.fuel - dt); p.jetting = true; jetSfx -= dt; if (jetSfx <= 0) { jetSfx = 0.1; bus.emit('sfx', { id: 'jetpack', vol: 0.7 }); bus.emit('fx:jet', { pos }); }
      } else if (p.onGround) j.fuel = Math.min(j.max, j.fuel + dt * 1.3);
      if (!p.onGround || v.y > 0) v.y -= GRAVITY * lg * (slam ? 2 : 1) * dt;
      v.y = Math.max(v.y, -48);
      const y0 = pos.y; pos.y += v.y * dt;
      if (v.y > 0) { const c = col.ceilAt(pos.x, pos.z, y0 + h * 0.6, p.radius); if (pos.y + h > c) { pos.y = c - h; v.y = 0; } }
      const g = col.groundAt(pos.x, pos.z, Math.max(y0, pos.y), p.radius, p.onGround ? stepH : 0.1);
      if (pos.y <= g + 0.001 && v.y <= 0.01) {
        const vy = v.y; pos.y = g; v.y = 0;
        if (!p.onGround) { p.onGround = true; airJumps = 0; land(vy); }
      } else if (p.onGround && v.y <= 0 && pos.y - g < stepH + 0.1) { pos.y = g; v.y = 0; } // hug stairs downward
      else p.onGround = false;
      p.airT = p.onGround ? 0 : p.airT + dt;

      if (p.onGround && padCd <= 0) for (const q of w.pads) if ((q.x - pos.x) ** 2 + (q.z - pos.z) ** 2 < 1.6 && Math.abs(q.y - pos.y) < 0.6) { launch(q, lg); break; }
      // remember solid footing for falls into the void
      safeT -= dt; if (p.onGround && safeT <= 0 && !hit) { safeT = 0.4; if (!w.train || Math.abs(pos.z - w.train.z) > 4) safe = { x: pos.x - v.x * 0.12, y: pos.y, z: pos.z - v.z * 0.12 }; }
      if (pos.y < w.killY) {
        const n = state.nav?.nearest(safe.x, safe.y, safe.z) ?? -1; if (n >= 0) state.nav.pos(n, pos); else Object.assign(pos, safe);
        v.x = v.y = v.z = 0; slam = null; bus.emit('screenflash', { color: '#8fb8ff', amount: 0.5 }); bus.emit('damage:player', { amount: 22, kind: 'fall', from: null }); p.invuln = Math.max(p.invuln, 1.2);
      }
      if (p.onGround && p.moving && !p.sliding) { stepD += hs * dt; if (stepD > (p.inMech ? 3.4 : 2.5)) { stepD = 0; bus.emit('sfx', p.inMech ? { id: 'mech_step' } : { id: 'footstep', surface: w.surface(col.gc) }); if (p.inMech) bus.emit('shake', 0.13); } }
      eye();
    },
    updateCamera(dt) {
      const eh = p.inMech ? p.mechEye : p.sliding ? 0.82 : EYE; p.eyeH += (eh - p.eyeH) * damp(16, dt);
      const hs = Math.hypot(p.vel.x, p.vel.z), on = p.onGround && !p.sliding && state.mode === 'playing' ? 1 : 0;
      bob += (Math.min(1, hs / 8) * on - bob) * damp(9, dt); bobT += dt * Math.min(hs, 11) * 1.28; p.bobT = bobT; p.bob = bob;
      dipV += (-dip * 170 - dipV * 17) * dt; dip += dipV * dt;
      const kk = damp(11, dt); recoilP -= recoilP * kk; recoilY -= recoilY * kk;
      const side = (p.vel.x * Math.cos(p.yaw) - p.vel.z * Math.sin(p.yaw)) / 10;
      tilt += (clamp(-side * 0.02 - (p.sliding ? 0.045 : 0), -0.09, 0.09) - tilt) * damp(9, dt);
      state.fovKick = Math.max(0, (state.fovKick || 0) - dt * 30); if (p.sliding || hs > 12) state.fovKick = Math.max(state.fovKick, 4);
      if (!p.alive) { p.eyeH += (0.35 - p.eyeH) * damp(3, dt); tilt += (0.7 - tilt) * damp(2, dt); }
      cam.position.set(p.pos.x + Math.cos(p.yaw) * Math.sin(bobT) * 0.018 * bob, p.pos.y + p.eyeH + Math.abs(Math.cos(bobT)) * 0.032 * bob + dip * 0.12, p.pos.z - Math.sin(p.yaw) * Math.sin(bobT) * 0.018 * bob);
      cam.rotation.set(clamp(p.pitch + recoilP, -1.56, 1.56), p.yaw + recoilY, tilt);
      const cp = Math.cos(cam.rotation.x), f = p.fwd; f.x = -Math.sin(cam.rotation.y) * cp; f.y = Math.sin(cam.rotation.x); f.z = -Math.cos(cam.rotation.y) * cp;
    },
  };
  function eye() { p.eye.x = p.pos.x; p.eye.y = p.pos.y + p.eyeH; p.eye.z = p.pos.z; }
  function groundSlope(col) { const c = col.gc; if (!c || c.type !== 2) return 0; const k = (c.y1 - c.y0) / (2 * c.hz), n = Math.hypot(p.vel.x, p.vel.z) || 1; return -k * (p.vel.x * c.sin + p.vel.z * c.cos) / n; }
  function land(vy) {
    if (slam) { landSlam(); } else if (vy < -5) { dipV += vy * 0.13; bus.emit('sfx', { id: 'land', vol: clamp(-vy / 20, 0.2, 1) }); }
    bus.emit('player:land', { vy }); if (state.input.keys.KeyC && !p.inMech) startSlide();
  }
  function launch(q, lg) {
    padCd = 0.7; const g = GRAVITY * lg, dx = q.tx - p.pos.x, dz = q.tz - p.pos.z, up = Math.max(q.ty - p.pos.y, 0) + 2.1, vy = Math.sqrt(2 * g * up), t = vy / g + Math.sqrt((2 * Math.max(0.1, p.pos.y + up - q.ty)) / g);
    p.vel.x = dx / t; p.vel.z = dz / t; p.vel.y = vy; p.onGround = false; coyote = 0; p.sliding = false; dashT = 0; airJumps = 0;
    bus.emit('sfx', { id: 'pad' }); bus.emit('fx:ring', { pos: q, radius: 2.4, color: 0x66e0ff });
  }
  function tryMantle(col, dx, dz) {
    if (p.vel.y < -14) return;
    const x = p.pos.x + dx * 0.75, z = p.pos.z + dz * 0.75, top = col.groundAt(x, z, p.pos.y + 1.75, 0.2, 0);
    const rise = top - p.pos.y; if (rise < 0.4 || rise > 1.75 || col.gc?.shot === false || col.blocked(x, top, z, 0.34, 1.1, 0.1) || col.ceilAt(p.pos.x, p.pos.z, p.pos.y + 1, 0.3) < top + 1.2) return;
    mantle = { t: 0, d: 0.13 + rise * 0.07, x0: p.pos.x, z0: p.pos.z, y0: p.pos.y, x1: x, z1: z, y1: top, vx: dx * 6, vz: dz * 6 }; dipV -= 1.2; bus.emit('sfx', { id: 'mantle' }); bus.emit('player:mantle');
  }
}
