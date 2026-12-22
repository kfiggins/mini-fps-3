import * as THREE from 'three';
import { U } from '../../core/gfx.js';

// Light volume baker. For a 3D grid of points it ray-casts the collision world
// and stores: coloured light from every static lamp (with occlusion), one
// bounce of sunlight, and how much sky is visible. The GPU then samples this
// as a single 3D texture, so interiors go dark, sunlit ground glows onto
// ceilings, and neon spills round corners, all for one fetch per pixel.

const SKY = [], LOW = [];
for (let i = 0; i < 10; i++) { // cosine-ish upper hemisphere
  const u = (i + 0.5) / 10, r = Math.sqrt(u * 0.92), a = i * 2.399963;
  SKY.push([r * Math.cos(a), Math.sqrt(1 - r * r), r * Math.sin(a)]);
}
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2 + 0.4;
  LOW.push([Math.cos(a) * 0.86, -0.5, Math.sin(a) * 0.86]);
}
LOW.push([0, -1, 0]);

const TINT = { default: [0.45, 0.43, 0.4] };

export function bakeLight(world, env, lights) {
  const col = world.col, cell = 2, cy = 1.6;
  const half = world.half + 2, y0 = world.volY?.[0] ?? -4, y1 = world.volY?.[1] ?? 20;
  const nx = Math.ceil((half * 2) / cell), ny = Math.ceil((y1 - y0) / cy), nz = nx;
  const N = nx * ny * nz;
  const acc = new Float32Array(N * 4), solid = new Uint8Array(N);
  const sun = new THREE.Color(env.sunCol).multiplyScalar(env.sunInt), sd = new THREE.Vector3(...env.sunDir).normalize();
  const tint = world.bounceTint || TINT.default;
  const at = (i, j, k) => (k * ny + j) * nx + i;
  const px = (i) => -half + (i + 0.5) * cell, py = (j) => y0 + (j + 0.5) * cy;

  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const q = at(i, j, k), x = px(i), y = py(j), z = px(k);
    if (y < col.floorY || col.blocked(x, y - 0.05, z, 0.02, 0.1, 0)) { solid[q] = 1; continue; }
    let vis = 0, r = 0, g = 0, b = 0;
    for (const d of SKY) {
      if (!col.raycast(x, y, z, d[0], d[1], d[2], 45)) { vis++; continue; }
      bounce(d, x, y, z);
    }
    for (const d of LOW) if (col.raycast(x, y, z, d[0], d[1], d[2], 30)) bounce(d, x, y, z);
    function bounce(d, ox, oy, oz) {
      const h = col.hit, nl = h.nx * sd.x + h.ny * sd.y + h.nz * sd.z;
      if (nl <= 0.02) return;
      const hx = h.x + h.nx * 0.05, hy = h.y + h.ny * 0.05, hz = h.z + h.nz * 0.05;
      if (col.raycast(hx, hy, hz, sd.x, sd.y, sd.z, 60, true)) return;
      r += nl * tint[0]; g += nl * tint[1]; b += nl * tint[2];
    }
    const s = 1 / 17 * 1.7;
    acc[q * 4] = r * sun.r * s; acc[q * 4 + 1] = g * sun.g * s; acc[q * 4 + 2] = b * sun.b * s;
    acc[q * 4 + 3] = 0.1 + 0.9 * (vis / SKY.length);
  }

  const c = new THREE.Color();
  for (const L of lights) {
    c.set(L.color).multiplyScalar(L.intensity);
    const R = L.radius, i0 = Math.max(0, Math.floor((L.x - R + half) / cell)), i1 = Math.min(nx - 1, Math.ceil((L.x + R + half) / cell));
    const k0 = Math.max(0, Math.floor((L.z - R + half) / cell)), k1 = Math.min(nz - 1, Math.ceil((L.z + R + half) / cell));
    const j0 = Math.max(0, Math.floor((L.y - R - y0) / cy)), j1 = Math.min(ny - 1, Math.ceil((L.y + R - y0) / cy));
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = at(i, j, k);
      if (solid[q]) continue;
      const dx = L.x - px(i), dy = L.y - py(j), dz = L.z - px(k), d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > R * R) continue;
      const w = 1 - d2 / (R * R), f = (w * w * 11) / (d2 + 3);
      if (d2 > 1.5 && !col.clear(px(i), py(j), px(k), L.x, L.y, L.z)) continue;
      acc[q * 4] += c.r * f; acc[q * 4 + 1] += c.g * f; acc[q * 4 + 2] += c.b * f;
    }
  }

  // bleed values into solid cells so filtering near walls doesn't pick up black
  for (let pass = 0; pass < 2; pass++) {
    const was = solid.slice();
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const q = at(i, j, k);
      if (!was[q]) continue;
      let n = 0, r = 0, g = 0, b = 0, a = 0;
      for (const [di, dj, dk] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const I = i + di, J = j + dj, K = k + dk;
        if (I < 0 || J < 0 || K < 0 || I >= nx || J >= ny || K >= nz) continue;
        const p = at(I, J, K);
        if (was[p]) continue;
        n++; r += acc[p * 4]; g += acc[p * 4 + 1]; b += acc[p * 4 + 2]; a += acc[p * 4 + 3];
      }
      if (n) { acc[q * 4] = r / n; acc[q * 4 + 1] = g / n; acc[q * 4 + 2] = b / n; acc[q * 4 + 3] = a / n; solid[q] = 0; }
      else if (pass === 1) acc[q * 4 + 3] = 0.3;
    }
  }

  const out = new Uint16Array(N * 4);
  for (let i = 0; i < N * 4; i++) out[i] = THREE.DataUtils.toHalfFloat(Math.min(60, acc[i]));
  const t = new THREE.Data3DTexture(out, nx, ny, nz);
  t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  U.uLV.value.dispose?.();
  U.uLV.value = t;
  U.uLVMin.value.set(-half, y0, -half);
  U.uLVInv.value.set(1 / (nx * cell), 1 / (ny * cy), 1 / (nz * cell));
  return { cells: N };
}
