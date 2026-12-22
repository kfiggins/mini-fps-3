import * as THREE from 'three';
import { U } from '../../core/gfx.js';

// Everything enemies throw: bolts, orbs, shells, missiles, ground waves and
// burning zones. All of it is visible and dodgeable. One instanced draw.

const MAX = 320;
export function createShots(state, bus) {
  const geo = new THREE.InstancedBufferGeometry(), base = new THREE.IcosahedronGeometry(1, 2);
  geo.setAttribute('position', base.attributes.position); geo.setAttribute('normal', base.attributes.normal);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), D = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  for (const a of [A, D, C]) a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aP', A); geo.setAttribute('aD', D); geo.setAttribute('aC', C); geo.instanceCount = 0;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: `attribute vec4 aP, aD; attribute vec3 aC; varying vec3 vC, vN, vV;
      void main(){ vec3 d = aD.xyz, p = position * aP.w; float k = dot(position, d); p += d * k * aP.w * aD.w * (k < 0.0 ? 1.6 : 0.3);
      vec4 m = viewMatrix * vec4(aP.xyz + p, 1.0); vC = aC; vN = normalize(mat3(viewMatrix) * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`,
    fragmentShader: 'varying vec3 vC, vN, vV; void main(){ float f = max(dot(normalize(vN), normalize(vV)), 0.0); float core = smoothstep(0.62, 0.95, f); gl_FragColor = vec4(vC * (0.35 + 1.5 * f * f) + vec3(1.0, 0.95, 0.9) * core * 2.4, 1.0); }',
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 22; state.scene.add(mesh);
  const list = [], waves = [], zones = [], pend = [], col = new THREE.Color(), cache = new Map();
  const rgb = (c) => { let v = cache.get(c); if (!v) { col.set(c); v = [col.r * 2.6, col.g * 2.6, col.b * 2.6]; cache.set(c, v); } return v; };
  const P = state.player;

  // closest approach of the segment a->b to the player's body
  function hitsPlayer(ax, ay, az, bx, by, bz, r) {
    const lo = P.pos.y + 0.25, hi = P.pos.y + (P.sliding ? 0.8 : P.height - 0.2), R = P.radius + r;
    const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz || 1;
    let t = ((P.pos.x - ax) * dx + (Math.min(hi, Math.max(lo, ay)) - ay) * dy + (P.pos.z - az) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const x = ax + dx * t - P.pos.x, y = ay + dy * t, z = az + dz * t - P.pos.z, vy = y < lo ? lo - y : y > hi ? y - hi : 0;
    return x * x + z * z + vy * vy < R * R;
  }

  const api = {
    list, zones, waves,
    clear() { list.length = waves.length = zones.length = pend.length = 0; geo.instanceCount = 0; bus.emit('fx:calm'); },
    // o: {x,y,z, dx,dy,dz (unit), speed, r, dmg, color, src, splash, home, life, grav}
    fire(o) {
      if (list.length >= MAX) list.shift();
      const sp = o.speed * (o.fixed ? 1 : state.run?.diff.shotSpeed || 1);
      list.push({ x: o.x, y: o.y, z: o.z, vx: o.dx * sp, vy: o.dy * sp, vz: o.dz * sp, r: o.r || 0.13, dmg: o.dmg, c: rgb(o.color || '#ff5a3a'), color: o.color || '#ff5a3a', src: o.src, splash: o.splash || 0, home: o.home || 0, life: o.life || 6, grav: o.grav || 0, st: o.stretch ?? 1.6, sp, target: null, zone: o.zone, t: 0 });
    },
    // lobbed shell landing on a marked point after `t` seconds
    lob({ from, to, t, dmg, radius, color = '#ff9a3a', src, zone }) {
      const g = 16, h = { x: from.x, y: from.y, z: from.z };
      bus.emit('fx:telegraph', { pos: to, radius, life: t, color });
      list.push({ x: h.x, y: h.y, z: h.z, vx: (to.x - h.x) / t, vz: (to.z - h.z) / t, vy: (to.y - h.y) / t + 0.5 * g * t, r: 0.28, dmg, c: rgb(color), color, src, splash: radius, home: 0, life: t, grav: g, st: 0.6, sp: 1, lob: to, zone, t: 0 });
      if (list.length > MAX) list.shift();
    },
    // strike a marked circle after t seconds (no projectile: beams, ice, orbital)
    strike({ pos, radius, t, dmg, color, src, zone, sfx = 'explosion_small', kind = 'blast', up = 0 }) {
      bus.emit('fx:telegraph', { pos, radius, life: t, color });
      pend.push({ pos: { x: pos.x, y: pos.y, z: pos.z }, radius, t, dmg, color, src, zone, sfx, kind, up });
    },
    // expanding ground ring: jump it
    wave({ pos, dmg, speed = 13, max = 18, color = '#ffb04a', src }) {
      waves.push({ x: pos.x, y: pos.y, z: pos.z, r: 0.5, speed, max, dmg, src, done: false });
      bus.emit('fx:wave', { pos, speed, max, color });
    },
    zone({ pos, r, dps, t, color = '#ff7a2a', kind = 'fire' }) {
      if (zones.length > 14) zones.shift();
      zones.push({ x: pos.x, y: pos.y, z: pos.z, r, dps, t, cd: 0, kind });
      bus.emit('fx:zone', { pos, radius: r, life: t, color, kind });
    },
    update(dt) {
      const w = state.world.col, bub = state.abilities?.bubble, dec = state.abilities?.decoy;
      let n = 0;
      for (let i = list.length - 1; i >= 0; i--) {
        const s = list[i]; s.life -= dt; s.t += dt;
        let dead = false;
        if (s.home && s.t > 0.3) {
          const tx = (dec ? dec.x : P.pos.x) - s.x, ty = (dec ? dec.y : P.pos.y) + 1 - s.y, tz = (dec ? dec.z : P.pos.z) - s.z, l = Math.hypot(tx, ty, tz) || 1, k = Math.min(1, s.home * dt);
          s.vx += (tx / l * s.sp - s.vx) * k; s.vy += (ty / l * s.sp - s.vy) * k; s.vz += (tz / l * s.sp - s.vz) * k;
          const v = Math.hypot(s.vx, s.vy, s.vz) || 1; s.vx *= s.sp / v; s.vy *= s.sp / v; s.vz *= s.sp / v;
        }
        s.vy -= s.grav * dt;
        const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt, nz = s.z + s.vz * dt, L = Math.hypot(nx - s.x, ny - s.y, nz - s.z) || 1e-4;
        if (s.lob) { if (s.life <= 0) dead = true; }
        else {
          if (bub && !((s.x - bub.x) ** 2 + (s.y - bub.y) ** 2 + (s.z - bub.z) ** 2 < bub.r * bub.r) && (nx - bub.x) ** 2 + (ny - bub.y) ** 2 + (nz - bub.z) ** 2 < bub.r * bub.r) { bus.emit('fx:burst', { pos: { x: nx, y: ny, z: nz }, color: 0x7fd8ff, n: 4, speed: 3, life: 0.25 }); bus.emit('bubble:block', { dmg: s.dmg }); list.splice(i, 1); continue; }
          if (P.alive && hitsPlayer(s.x, s.y, s.z, nx, ny, nz, s.r)) {
            if (s.splash) dead = true;
            else { bus.emit('damage:player', { amount: s.dmg, kind: 'shot', from: { x: s.x - s.vx, y: s.y - s.vy, z: s.z - s.vz }, source: s.src }); if (!(P.invuln > 0)) { list.splice(i, 1); continue; } }
          }
          if (!dead && w.raycast(s.x, s.y, s.z, (nx - s.x) / L, (ny - s.y) / L, (nz - s.z) / L, L + 0.02)) {
            const h = w.hit; s.x = h.x + h.nx * 0.05; s.y = h.y + h.ny * 0.05; s.z = h.z + h.nz * 0.05;
            if (!s.splash) { bus.emit('fx:burst', { pos: s, color: s.color, n: 5, speed: 4, life: 0.25 }); list.splice(i, 1); continue; }
            dead = true;
          } else if (s.life <= 0) { if (!s.splash) { list.splice(i, 1); continue; } dead = true; }
        }
        if (dead) {
          const pos = s.lob || { x: s.x, y: s.y, z: s.z };
          bus.emit('explode', { pos: { x: pos.x, y: pos.y + 0.3, z: pos.z }, radius: s.splash, damage: 0, playerDamage: s.dmg, source: 'enemy', sourceEnemy: s.src, color: s.color, scale: Math.min(1.4, s.splash * 0.28) });
          if (s.zone) api.zone({ pos, ...s.zone });
          list.splice(i, 1); continue;
        }
        s.x = nx; s.y = ny; s.z = nz;
        if (n < MAX) {
          const v = Math.hypot(s.vx, s.vy, s.vz) || 1, a = n * 4;
          A.array[a] = s.x; A.array[a + 1] = s.y; A.array[a + 2] = s.z; A.array[a + 3] = s.r;
          D.array[a] = s.vx / v; D.array[a + 1] = s.vy / v; D.array[a + 2] = s.vz / v; D.array[a + 3] = s.st;
          C.array[n * 3] = s.c[0]; C.array[n * 3 + 1] = s.c[1]; C.array[n * 3 + 2] = s.c[2]; n++;
        }
      }
      geo.instanceCount = n; mesh.visible = n > 0;
      if (n) A.needsUpdate = D.needsUpdate = C.needsUpdate = true;
      for (let i = pend.length - 1; i >= 0; i--) {
        const q = pend[i]; if ((q.t -= dt) > 0) continue; pend.splice(i, 1);
        bus.emit('explode', { pos: { x: q.pos.x, y: q.pos.y + 0.3, z: q.pos.z }, radius: q.radius, damage: 0, playerDamage: q.dmg, source: 'enemy', sourceEnemy: q.src, color: q.color, scale: q.radius * 0.3, quiet: true });
        bus.emit('sfx', { id: q.sfx, pos: q.pos, vol: 0.7 });
        if (q.kind === 'ice') bus.emit('fx:spikes', { pos: q.pos, radius: q.radius });
        if (q.zone) api.zone({ pos: q.pos, ...q.zone });
      }
      for (let i = waves.length - 1; i >= 0; i--) {
        const q = waves[i]; q.r += q.speed * dt;
        const d = Math.hypot(P.pos.x - q.x, P.pos.z - q.z);
        if (!q.done && P.alive && Math.abs(d - q.r) < 0.75 && P.pos.y - q.y < 0.55 && P.pos.y - q.y > -1.5) { q.done = true; if (!(P.invuln > 0)) bus.emit('player:push', { x: (P.pos.x - q.x) / (d || 1) * 7, y: 6, z: (P.pos.z - q.z) / (d || 1) * 7 }); bus.emit('damage:player', { amount: q.dmg, kind: 'shock', from: q, source: q.src }); }
        if (q.r > q.max) waves.splice(i, 1);
      }
      for (let i = zones.length - 1; i >= 0; i--) {
        const z = zones[i]; z.t -= dt; z.cd -= dt;
        if (z.cd <= 0 && P.alive && Math.hypot(P.pos.x - z.x, P.pos.z - z.z) < z.r && Math.abs(P.pos.y - z.y) < 1.1) { z.cd = 0.4; bus.emit('damage:player', { amount: z.dps * 0.4, kind: 'hazard', from: null }); bus.emit('sfx', { id: z.kind === 'fire' ? 'burn' : 'freeze', vol: 0.5 }); }
        if (z.t <= 0) zones.splice(i, 1);
      }
    },
  };
  return api;
}
