// Procedural animation: turns an enemy's state into bone matrices (rows of
// 3x4, world space), hit spheres and muzzle points. No keyframes anywhere.

export const M = new Float32Array(16 * 12); // scratch: the robot being posed
const PI2 = Math.PI * 2;

// M[b] = parent * T(x,y,z) * Ry * Rx * Rz * scale
function bone(b, pa, x, y, z, rx, ry, rz, s = 1) {
  const o = b * 12, p = pa * 12;
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  const a00 = (cy * cz + sy * sx * sz) * s, a01 = (-cy * sz + sy * sx * cz) * s, a02 = sy * cx * s;
  const a10 = cx * sz * s, a11 = cx * cz * s, a12 = -sx * s;
  const a20 = (-sy * cz + cy * sx * sz) * s, a21 = (sy * sz + cy * sx * cz) * s, a22 = cy * cx * s;
  if (pa < 0) { M[o] = a00; M[o + 1] = a01; M[o + 2] = a02; M[o + 3] = x; M[o + 4] = a10; M[o + 5] = a11; M[o + 6] = a12; M[o + 7] = y; M[o + 8] = a20; M[o + 9] = a21; M[o + 10] = a22; M[o + 11] = z; return; }
  for (let r = 0; r < 12; r += 4) {
    const p0 = M[p + r], p1 = M[p + r + 1], p2 = M[p + r + 2];
    M[o + r] = p0 * a00 + p1 * a10 + p2 * a20; M[o + r + 1] = p0 * a01 + p1 * a11 + p2 * a21; M[o + r + 2] = p0 * a02 + p1 * a12 + p2 * a22;
    M[o + r + 3] = p0 * x + p1 * y + p2 * z + M[p + r + 3];
  }
}
export function point(b, x, y, z, out) {
  const o = b * 12;
  out.x = M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 3];
  out.y = M[o + 4] * x + M[o + 5] * y + M[o + 6] * z + M[o + 7];
  out.z = M[o + 8] * x + M[o + 9] * y + M[o + 10] * z + M[o + 11];
  return out;
}

const POSE = {
  biped(e, B) {
    const t = e.animT, ph = e.phase, m = e.gait, run = Math.min(1, m), air = e.airK, s = e.scale;
    const st = e.staggerK, sw = e.swing, kick = e.kick, aim = e.aimK, cr = e.crouchK;
    const bobY = Math.abs(Math.sin(ph)) * 0.06 * run - 0.03 * run - cr * 0.28 - st * 0.1 + Math.sin(t * 2) * 0.006;
    const lean = -0.16 * run * (e.back ? -0.6 : 1) + st * 0.5 - cr * 0.3 - air * 0.15;
    bone(0, -1, e.pos.x, e.pos.y + (B[0][2] + bobY) * s, e.pos.z, lean * 0.5, e.yaw, Math.sin(ph) * 0.04 * run, s);
    const twist = Math.sin(ph) * 0.12 * run + sw * 0.9 - (sw > 0 ? 0.4 : 0);
    bone(1, 0, B[1][1], B[1][2], B[1][3], lean * 0.6 + e.pitch * 0.35 + Math.sin(t * 2.1) * 0.012, twist, st * 0.25);
    bone(2, 1, B[2][1], B[2][2], B[2][3], -lean * 0.8 + e.pitch * 0.5 - st * 0.5, -twist * 0.8 + Math.sin(t * 0.7 + e.seed) * 0.15 * (1 - aim), 0);
    const up = Math.PI / 2 + e.pitch * 0.45 - lean, sA = Math.sin(ph) * 0.6 * run;
    // right arm holds the gun (or blade): blend from swing to raised
    const g = Math.max(aim, sw), blade = e.cfg.melee ? 1 : 0;
    bone(5, 1, B[5][1], B[5][2], B[5][3] + kick * 0.05, blade ? sA + sw * 2.6 - 0.1 : (0.42 - kick * 0.25) * g + (0.15 + sA * 0.4) * (1 - g), 0, -0.12 - (blade ? sw * 0.6 : 0));
    bone(6, 5, B[6][1], B[6][2], B[6][3], blade ? 0.5 + sw * 0.4 : (up - 0.42 + kick * 0.18) * g + 0.7 * (1 - g), 0, 0.1);
    const dual = e.dual ? g : 0;
    bone(3, 1, B[3][1], B[3][2], B[3][3], blade ? -sA + sw * 1.9 : dual ? 0.42 * g : 0.55 * aim - sA * (1 - aim) - sw * 0.5, 0, 0.12 + (blade ? sw * 0.8 : 0));
    bone(4, 3, B[4][1], B[4][2], B[4][3], dual ? (up - 0.42) * g + 0.3 : 0.55 + aim * 0.75, 0, dual ? 0 : -0.35 * aim);
    // legs: thigh swings, knee folds on the way forward
    for (const [th, k] of [[7, 1], [9, -1]]) {
      const c = Math.sin(ph) * k, f = Math.cos(ph) * k, dir = e.back ? -1 : 1;
      bone(th, 0, B[th][1], B[th][2], B[th][3], c * 0.72 * run * dir - lean * 0.5 + 0.1 + cr * 0.75 + air * (k > 0 ? 0.9 : 0.25), 0, k * 0.05);
      bone(th + 1, th, B[th + 1][1], B[th + 1][2], B[th + 1][3], -0.16 - Math.max(0, f * dir) * 1.05 * run - cr * 1.15 - air * (k > 0 ? 1.2 : 0.6), 0, 0);
    }
    bone(11, 1, B[11][1], B[11][2], B[11][3], 0, 0, 0);
  },
  quad(e, B) {
    const ph = e.phase, m = Math.min(1.2, e.gait), s = e.scale, st = e.staggerK, air = e.airK, sw = e.swing, cr = e.crouchK;
    const H = e.model.H, bob = Math.sin(ph * 2) * 0.035 * m - st * 0.16 - cr * 0.22;
    bone(0, -1, e.pos.x, e.pos.y + (H + bob) * s, e.pos.z, Math.sin(ph) * 0.07 * m + (e.airK ? e.vy * 0.035 : 0) - cr * 0.12, e.yaw, Math.sin(ph) * 0.03 * m + st * 0.2, s);
    bone(1, 0, B[1][1], B[1][2], B[1][3], e.pitch * 0.6 - Math.sin(ph) * 0.06 * m + sw * 0.7, Math.sin(e.animT * 1.3 + e.seed) * 0.12 * (1 - m), 0);
    for (let i = 0; i < 4; i++) {
      const h = 2 + i * 2, side = i % 2 ? -1 : 1, front = i < 2 ? -1 : 1, q = ph + (i === 0 || i === 3 ? 0 : Math.PI) + (e.gallop ? front * 0.7 : 0);
      const step = Math.cos(q) * 0.55 * m, lift = Math.max(0, -Math.sin(q)) * 0.55 * m + air * 0.4;
      const tilt = 0.36 + lift + st * 0.2 - (H - e.model.lo) * 0.3 + cr * 0.4;
      bone(h, 0, B[h][1], B[h][2], B[h][3], 0, side * (step - front * 0.42 - air * front * 0.5), side * tilt);
      bone(h + 1, h, B[h + 1][1], B[h + 1][2], B[h + 1][3], air * front * -0.4, 0, -side * (tilt + 0.06 - lift * 0.7));
    }
    bone(10, 0, B[10][1], B[10][2], B[10][3], e.turretP, e.turretY, 0);
  },
  flyer(e, B) {
    const t = e.animT, s = e.scale, st = e.staggerK, fx = e.lvx, fz = e.lvz, md = e.model;
    const bob = e.cfg.fixed ? 0 : Math.sin(t * 2.4 + e.seed) * 0.08;
    bone(0, -1, e.pos.x, e.pos.y + bob * s, e.pos.z, e.pitch * (md.sway ? 0.15 : 0.7) + fz * 0.035 + st * Math.sin(t * 30) * 0.2, e.yaw, -fx * 0.04 + st * Math.sin(t * 24) * 0.25, s);
    for (let b = 1; b < B.length; b++) {
      let rx = 0, ry = 0, rz = 0;
      for (const q of md.spin) if (q[0] === b) { const a = t * q[2]; if (q[1] === 0) rx = a; else if (q[1] === 1) ry = a; else rz = a; }
      if (md.sway && !rx && !ry && !rz) {
        const w = Math.sin(t * 1.7 + b * 1.4);
        if (b === 1) { rx = e.pitch * 0.5 + w * 0.04; } else { const side = B[b][1] >= 0 ? 1 : -1; rx = 0.25 + w * 0.12 + e.swing * 1.7; rz = side * (0.28 + w * 0.08 + e.cast * 0.9); }
      }
      bone(b, B[b][0], B[b][1], B[b][2], B[b][3], rx, ry, rz);
    }
  },
};

export function pose(e) {
  const B = e.model.bones;
  POSE[e.model.kind](e, B);
  // hit spheres and bounds
  const H = e.model.hit, s = e.scale;
  for (let i = 0; i < H.length; i++) { const h = H[i], o = e.hit[i]; point(h[0], h[1], h[2], h[3], o); }
  const mz = e.model.muzzle; point(mz[0], mz[1], mz[2], mz[3], e.muzzle);
  const c = e.center, k = e.model.kind === 'flyer' && !e.cfg.fixed ? 0 : e.height * 0.55;
  c.x = e.pos.x; c.y = e.pos.y + k; c.z = e.pos.z;
  if (e.shieldUp) { // bulwark plate: spheres in front of the chest
    const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw), a = e.hit[H.length], b = e.hit[H.length + 1];
    a.x = b.x = e.pos.x + fx * 0.62 * s; a.z = b.z = e.pos.z + fz * 0.62 * s; a.y = e.pos.y + 1.35 * s; b.y = e.pos.y + 0.6 * s;
  }
}

// death: bones keep their last matrix and fly apart as rigid bits
export function shatter(e, dirX, dirY, dirZ, force) {
  const n = e.model.bones.length, d = (e.debris = { m: new Float32Array(n * 12), v: new Float32Array(n * 6), n });
  for (let i = 0; i < n * 12; i++) d.m[i] = M[i];
  for (let b = 0; b < n; b++) {
    const o = b * 6, ox = d.m[b * 12 + 3] - e.center.x, oy = d.m[b * 12 + 7] - e.center.y, oz = d.m[b * 12 + 11] - e.center.z;
    const r = () => (Math.random() - 0.5) * 2, k = b < 2 ? 0.55 : 1;
    d.v[o] = (dirX * force + ox * 3.4 + r() * 2.2) * k; d.v[o + 1] = (dirY * force * 0.5 + 2.4 + Math.random() * 3 + oy * 1.6) * k; d.v[o + 2] = (dirZ * force + oz * 3.4 + r() * 2.2) * k;
    d.v[o + 3] = r() * 7 * k; d.v[o + 4] = r() * 5 * k; d.v[o + 5] = r() * 7 * k;
  }
}
export function stepDebris(e, dt, g) {
  const { m, v, n } = e.debris;
  for (let b = 0; b < n; b++) {
    const o = b * 6, q = b * 12;
    v[o + 1] -= g * dt;
    m[q + 3] += v[o] * dt; m[q + 7] += v[o + 1] * dt; m[q + 11] += v[o + 2] * dt;
    const fl = e.floorY + 0.12 * e.scale;
    if (m[q + 7] < fl && v[o + 1] < 0) { m[q + 7] = fl; v[o + 1] *= -0.32; v[o] *= 0.55; v[o + 2] *= 0.55; v[o + 3] *= 0.5; v[o + 4] *= 0.5; v[o + 5] *= 0.5; }
    // rotate the three basis columns by a small angular step
    const wx = v[o + 3] * dt, wy = v[o + 4] * dt, wz = v[o + 5] * dt, l = Math.hypot(wx, wy, wz);
    if (l < 1e-5) continue;
    const c = Math.cos(l), s = Math.sin(l) / l, k = (1 - c) / (l * l);
    for (let i = 0; i < 3; i++) {
      const x = m[q + i], y = m[q + 4 + i], z = m[q + 8 + i], d = (x * wx + y * wy + z * wz) * k;
      m[q + i] = x * c + (wy * z - wz * y) * s + wx * d; m[q + 4 + i] = y * c + (wz * x - wx * z) * s + wy * d; m[q + 8 + i] = z * c + (wx * y - wy * x) * s + wz * d;
    }
  }
}
export { PI2 };
