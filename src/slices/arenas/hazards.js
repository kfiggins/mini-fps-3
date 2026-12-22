import * as THREE from 'three';
import { Geo } from '../../core/geo.js';
import { patch, U } from '../../core/gfx.js';

// One signature hazard per world. All follow the same rule: loud warning
// first, then danger, and robots suffer from it too, so good players turn the
// arena into a weapon. Hazards only run while a wave is live.

export function createHazards(state, bus) {
  let w = null, group = null, t = 0, phase = 'idle', lava = null, train = null, beams = null, hitCd = 0, angle = 0, gustDir = 0;
  const warn = (text) => bus.emit('hud:warn', { text });

  function reset(world, g) {
    w = world; group = g; phase = 'idle'; t = 42; hitCd = 0; lava = train = beams = null;
    w.surge = 0; w.wind = null; w.lavaNow = w.lavaY;
    if (w.hazard === 'lava') lava = group.children.find((m) => m.isMesh && m.material.isShaderMaterial && !m.material.transparent && !m.isInstancedMesh);
    if (w.hazard === 'train') buildTrain();
    if (w.hazard === 'beams') buildBeams();
  }
  const foes = (fn) => { for (const e of state.enemies.list) if (e.alive && !(e.spawnT > 0)) fn(e); };
  const hurtFoe = (e, frac, flat = 0) => bus.emit('damage:enemy', { enemy: e, amount: Math.round((e.boss ? e.maxHp * frac * 0.06 : e.maxHp * frac) + flat), part: 'body', source: 'hazard', point: e.center, depth: 2 });

  function buildTrain() {
    const g = new Geo({ extra: ['color', 'aSurf'] });
    for (let i = 0; i < 4; i++) {
      const x = i * 13.2;
      g.mat('#c9ced8', 0.25, 0.8).prof([[-2.1, 0], [2.1, 0], [2.3, 1.2], [1.7, 3.2], [-1.7, 3.2], [-2.3, 1.2]], 12.8, 0, 0.35, x, 0.12, 0, 0);
      g.mat('#7fe8ff', 0.2, 0, 4).box(4.62, 0.7, 11, 0, 2.2, x).mat('#ff3a6a', 0.3, 0, 5).box(4.75, 0.12, 12.6, 0, 1.1, x);
    }
    g.mat('#ffffff', 0.2, 0, 12).box(2.6, 0.5, 0.2, 0, 1.4, 46.2);
    const m = new THREE.Mesh(g.build(), patch(new THREE.MeshStandardMaterial({ vertexColors: true }), { surf: true }));
    m.rotation.y = Math.PI / 2; m.visible = false; m.castShadow = true;
    m.position.set(-400, w.train.y, w.train.z); m.frustumCulled = false;
    group.add(m);
    train = { m, x: -400, v: 95 };
  }
  function buildBeams() {
    const geo = new THREE.CylinderGeometry(0.16, 0.16, 1, 10, 1, true).rotateZ(Math.PI / 2).translate(0.5, 0, 0);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...U, uP: { value: 0 } },
      vertexShader: 'varying vec3 vN, vV; varying float vX; uniform float uP; void main(){ vX = position.x; vec3 p = position; p.yz *= mix(0.15, 1.0, uP); vec4 m = modelViewMatrix * vec4(p, 1.0); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec3 vN, vV; varying float vX; uniform float uP, uTime; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); float a = pow(f, 1.5) * (0.8 + 0.2 * sin(vX * 160.0 - uTime * 40.0)); gl_FragColor = vec4(mix(vec3(1.0, 0.35, 0.1), vec3(6.0, 4.0, 2.4), f * uP) * a * mix(0.35, 1.0, uP), a); }',
    });
    beams = { mat, arms: [0, Math.PI].map(() => { const m = new THREE.Mesh(geo, mat); m.scale.set(21, 1, 1); m.visible = false; m.renderOrder = 21; m.frustumCulled = false; group.add(m); return m; }) };
  }

  return {
    reset,
    update(dt) {
      if (!w) return;
      const p = state.player, live = state.mode === 'playing' && state.run?.phase === 'active';
      hitCd -= dt;
      // standing lava: burn and bounce back out
      if (w.lavaY != null) {
        const y = w.lavaNow;
        if (state.mode === 'playing' && p.alive && p.pos.y < y + 0.12 && hitCd <= 0 && !p.inMech) {
          hitCd = 0.5;
          bus.emit('damage:player', { amount: 10, kind: 'hazard', from: null }); bus.emit('sfx', { id: 'burn' });
          if (p.pos.y < -0.6) bus.emit('player:push', { x: p.vel.x * 0.2, y: 13, z: p.vel.z * 0.2, set: true });
          bus.emit('fx:burst', { pos: p.pos, color: 0xff7a22, n: 26, speed: 6, life: 0.6, up: 4 });
        }
        foes((e) => { if (!e.cfg.fly && e.pos.y < y + 0.1) { e.lavaT = (e.lavaT || 0) - dt; if (e.lavaT <= 0) { e.lavaT = 0.4; hurtFoe(e, w.surge > 0 && e.pos.y > -0.5 ? 0.045 : 0.3); bus.emit('fx:burst', { pos: e.pos, color: 0xff7a22, n: 8, speed: 4, life: 0.5, up: 3 }); if (e.pos.y < -0.6) { e.vy = 12; e.air = true; } } } });
      }
      if (!live) { if (phase !== 'idle') end(); if (train && train.m.visible) stepTrain(dt); return; }
      t -= dt;
      if (!w.hazard) return;
      if (phase === 'idle' && t <= 0) {
        phase = 'warn'; t = { lava: 5, blizzard: 3, train: 3.4, beams: 3.2 }[w.hazard];
        warn({ lava: 'LAVA SURGE — GET TO HIGH GROUND', blizzard: 'BLIZZARD INCOMING', train: 'MAGLEV INBOUND — CLEAR THE TRACK', beams: 'CORE DISCHARGE — JUMP THE BEAMS' }[w.hazard]);
        bus.emit('sfx', { id: { lava: 'lava_rise', blizzard: 'blizzard', train: 'train', beams: 'laser_grid' }[w.hazard] });
        if (beams) { angle = Math.random() * 6.28; beams.arms.forEach((m) => { m.visible = true; }); }
        gustDir = Math.random() * 6.283;
      } else if (phase === 'warn' && t <= 0) {
        phase = 'on'; t = { lava: 9, blizzard: 13, train: 4, beams: 13 }[w.hazard];
        if (train) { train.x = -190; train.m.visible = true; }
      } else if (phase === 'on' && t <= 0) end();

      if (lava) {
        w.surge += ((phase === 'on' ? 1 : phase === 'warn' ? 0.62 : 0) - w.surge) * Math.min(1, dt * 0.9);
        w.lavaNow = w.lavaY + w.surge * 1.55;
        lava.position.y = w.lavaNow;
      }
      if (w.hazard === 'blizzard') {
        if (phase === 'on') {
          const k = Math.min(1, t) * 5.5; w.wind = { x: Math.sin(gustDir) * k, z: Math.cos(gustDir) * k };
          U.uFogP.value.x += (0.05 - U.uFogP.value.x) * dt * 1.2;
        } else { w.wind = null; if (state.run?.mutator !== 'fog') U.uFogP.value.x += (w.env.fog.density - U.uFogP.value.x) * dt * 0.8; }
      }
      if (train) stepTrain(dt);
      if (beams && phase !== 'idle') {
        const on = phase === 'on', spin = on ? Math.min(1, (13 - t) / 2) * 0.62 : 0.12;
        angle += spin * dt; beams.mat.uniforms.uP.value = on ? 1 : 0;
        beams.arms.forEach((m, i) => { const a = angle + i * Math.PI; m.rotation.y = a; m.position.set(Math.cos(a) * 12, 0.75, -Math.sin(a) * 12); });
        if (on) {
          const test = (q, y, h) => { const r = Math.hypot(q.x, q.z); if (r < 12 || r > 33.5 || y > 0.9 || y + h < 0.6) return false; const a = Math.atan2(-q.z, q.x); let d = Math.abs(((a - angle) % Math.PI + Math.PI * 1.5) % Math.PI - Math.PI / 2); return d * r < 0.55; };
          if (p.alive && hitCd <= 0 && test(p.pos, p.pos.y, p.height)) { hitCd = 0.8; bus.emit('damage:player', { amount: 26, kind: 'laser', from: { x: 0, y: 1, z: 0 } }); bus.emit('player:push', { x: 0, y: 7, z: 0 }); }
          foes((e) => { if (!e.cfg.fly && state.time > (e.beamCd || 0) && test(e.pos, e.pos.y, e.height)) { e.beamCd = state.time + 0.7; hurtFoe(e, 0.35); } });
        }
      }
    },
  };
  function stepTrain(dt) {
    if (!train.m.visible) return;
    train.x += train.v * dt; train.m.position.x = train.x;
    if (train.x > 260) { train.m.visible = false; train.x = -400; return; }
    const x0 = train.x - 7, x1 = train.x + 47, z = w.train.z, hw = w.train.hw, p = state.player;
    if (train.x > -80 && train.x < 60) bus.emit('shake', dt * 2.2);
    if (state.mode === 'playing' && p.alive && hitCd <= 0 && p.pos.x > x0 && p.pos.x < x1 && Math.abs(p.pos.z - z) < hw + p.radius && p.pos.y < 3.4 && p.pos.y > -2) {
      hitCd = 1; bus.emit('damage:player', { amount: 60, kind: 'hazard', from: { x: p.pos.x - 5, y: 1, z } }); bus.emit('player:push', { x: 14, y: 11, z: p.pos.z > z ? 13 : -13, set: true });
    }
    foes((e) => { if (e.pos.x > x0 && e.pos.x < x1 && Math.abs(e.pos.z - z) < hw + e.radius && e.pos.y < 3.4 && e.pos.y > -2 && state.time > (e.trainCd || 0)) { e.trainCd = state.time + 1; hurtFoe(e, 3); } });
  }
  function end() { phase = 'idle'; t = 48 + Math.random() * 24; if (beams) beams.arms.forEach((m) => { m.visible = false; }); if (w.wind) w.wind = null; }
}
