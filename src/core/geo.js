import * as THREE from 'three';

// Geometry builder: append primitives through a transform, get back ONE merged
// BufferGeometry. Arenas, robots, guns and drones are all built with this, so
// each ends up as a handful of draw calls however detailed it is.

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _q = new THREE.Quaternion();
const _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const cache = new Map();

export function mat4(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));
}

// box with bevelled edges — the bevel catches light and kills the "cube" look
export function chamferBox(w, h, d, c = 0.03) {
  const H = [w / 2, h / 2, d / 2];
  c = Math.max(0.0005, Math.min(c, H[0] * 0.95, H[1] * 0.95, H[2] * 0.95));
  const pos = [], nor = [];
  const tri = (a, b, e, n) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * n[0] + cy * n[1] + cz * n[2] < 0) [b, e] = [e, b];
    pos.push(...a, ...b, ...e);
    nor.push(...n, ...n, ...n);
  };
  const quad = (a, b, e, f, n) => { tri(a, b, e, n); tri(a, e, f, n); };
  const at = (o) => { const v = [0, 0, 0]; for (const [ax, val] of o) v[ax] = val; return v; };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, e = (a + 2) % 3, B = H[b] - c, E = H[e] - c;
    for (const s of [-1, 1]) {
      const n = [0, 0, 0]; n[a] = s;
      const A = s * H[a];
      quad(at([[a, A], [b, -B], [e, -E]]), at([[a, A], [b, B], [e, -E]]), at([[a, A], [b, B], [e, E]]), at([[a, A], [b, -B], [e, E]]), n);
      for (const t of [-1, 1]) {
        const n2 = [0, 0, 0]; n2[a] = s * Math.SQRT1_2; n2[b] = t * Math.SQRT1_2;
        quad(at([[a, A], [b, t * B], [e, -E]]), at([[a, A], [b, t * B], [e, E]]), at([[a, s * (H[a] - c)], [b, t * H[b]], [e, E]]), at([[a, s * (H[a] - c)], [b, t * H[b]], [e, -E]]), n2);
      }
    }
  }
  const k = 1 / Math.sqrt(3);
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    tri([x * H[0], y * (H[1] - c), z * (H[2] - c)], [x * (H[0] - c), y * H[1], z * (H[2] - c)], [x * (H[0] - c), y * (H[1] - c), z * H[2]], [x * k, y * k, z * k]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

export class Geo {
  // extra: attribute names to emit ('color','aSurf','aBone','aWind'); uv: world-space UVs at this scale
  constructor({ uv = 0, extra = [] } = {}) {
    this.pos = []; this.nor = []; this.uv = []; this.idx = [];
    this.uvScale = uv;
    this.extra = extra;
    this.col = []; this.surf = []; this.bone = []; this.wind = [];
    this.color = [1, 1, 1]; this.s = [0.6, 0, 0]; this.b = 0; this.w = null;
    this.base = null; // parent transform
  }
  // material state for following primitives (robots, guns)
  mat(color, rough = 0.5, metal = 0.4, glow = 0) {
    _c.set(color);
    this.color = [_c.r, _c.g, _c.b]; this.s = [rough, metal, glow];
    return this;
  }
  setBone(b) { this.b = b; return this; }

  add(g, m = null, uvMul = 1) {
    const useWorldUv = this.uvScale > 0 && !g.userData.keepUv;
    // project per triangle: a shared vertex can't belong to two projection axes
    if (useWorldUv && g.index) g = g.toNonIndexed();
    if (this.base) m = m ? _m.multiplyMatrices(this.base, m).clone() : this.base;
    const P = g.attributes.position, N = g.attributes.normal, V = g.attributes.uv;
    const off = this.pos.length / 3;
    if (m) _n.getNormalMatrix(m);
    const e = m?.elements, n = _n.elements;
    const flip = m ? m.determinant() < 0 : false;
    const sx = m ? Math.hypot(e[0], e[1], e[2]) : 1, sy = m ? Math.hypot(e[4], e[5], e[6]) : 1, sz = m ? Math.hypot(e[8], e[9], e[10]) : 1;
    for (let i = 0; i < P.count; i++) {
      let x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      const lx = x * sx, ly = y * sy, lz = z * sz;
      let lnx = Math.abs(nx), lny = Math.abs(ny), lnz = Math.abs(nz);
      if (useWorldUv) { const t = i - (i % 3); lnx = lny = lnz = 0; let a = 0, b = 0, c = 0; for (let q = t; q < t + 3; q++) { a += N.getX(q); b += N.getY(q); c += N.getZ(q); } lnx = Math.abs(a); lny = Math.abs(b); lnz = Math.abs(c); }
      if (m) {
        const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
        const A = n[0] * nx + n[3] * ny + n[6] * nz, B = n[1] * nx + n[4] * ny + n[7] * nz, C = n[2] * nx + n[5] * ny + n[8] * nz;
        const l = Math.hypot(A, B, C) || 1;
        x = X; y = Y; z = Z; nx = A / l; ny = B / l; nz = C / l;
      }
      this.pos.push(x, y, z); this.nor.push(nx, ny, nz);
      if (useWorldUv) {
        // box-project in local axes (so yawed walls stay straight) with a world offset
        const k = this.uvScale * uvMul, ox = m ? e[12] : 0, oy = m ? e[13] : 0, oz = m ? e[14] : 0;
        if (lny >= lnx && lny >= lnz) this.uv.push((lx + ox) * k, (lz + oz) * k);
        else if (lnx >= lnz) this.uv.push((lz + oz) * k, (ly + oy) * k);
        else this.uv.push((lx + ox) * k, (ly + oy) * k);
      } else if (V) this.uv.push(V.getX(i) * uvMul, V.getY(i) * uvMul);
      else this.uv.push(0, 0);
      if (this.extra.length) {
        this.col.push(...this.color); this.surf.push(...this.s); this.bone.push(this.b);
        this.wind.push(this.w ? this.w(x, y, z) : 0);
      }
    }
    const I = g.index;
    const cnt = I ? I.count : P.count;
    for (let i = 0; i < cnt; i += 3) {
      const a = off + (I ? I.getX(i) : i), b = off + (I ? I.getX(i + 1) : i + 1), c = off + (I ? I.getX(i + 2) : i + 2);
      if (flip) this.idx.push(a, c, b); else this.idx.push(a, b, c);
    }
    return this;
  }
  box(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, ch = 0.02) { return this.add(chamferBox(w, h, d, ch), mat4(x, y, z, rx, ry, rz)); }
  cyl(r0, r1, h, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 14, open = false) { return this.add(prim('c', r0, r1, h, seg, 1, open), mat4(x, y, z, rx, ry, rz)); }
  sph(r, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, seg = 14) { return this.add(prim('s', r, seg, Math.max(6, (seg * 0.7) | 0)), mat4(x, y, z, 0, 0, 0, sx, sy, sz)); }
  torus(r, t, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 20, arc = Math.PI * 2) { return this.add(prim('t', r, t, 7, seg, arc), mat4(x, y, z, rx, ry, rz)); }
  // side-profile extrusion: pts are [z, y] pairs, extruded along x (centred), bevelled
  prof(pts, width, x = 0, y = 0, z = 0, bev = 0.008, rx = 0, ry = 0, rz = 0) {
    const sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, width - bev * 2), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, steps: 1 });
    g.translate(0, 0, -(width - bev * 2) / 2);
    g.rotateY(-Math.PI / 2); // shape x -> +z, depth -> x
    return this.add(g, mat4(x, y, z, rx, ry, rz));
  }
  tube(points, r, seg = 24, rs = 8, closed = false) {
    const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.3);
    return this.add(new THREE.TubeGeometry(c, seg, r, rs, closed));
  }
  get empty() { return this.pos.length === 0; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    for (const k of this.extra) {
      if (k === 'color') g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
      if (k === 'aSurf') g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.surf, 3));
      if (k === 'aBone') g.setAttribute('aBone', new THREE.Float32BufferAttribute(this.bone, 1));
      if (k === 'aWind') g.setAttribute('aWind', new THREE.Float32BufferAttribute(this.wind, 1));
    }
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

function prim(kind, ...a) {
  const key = kind + a.join('|');
  if (!cache.has(key)) {
    cache.set(key, kind === 'c' ? new THREE.CylinderGeometry(...a) : kind === 's' ? new THREE.SphereGeometry(...a) : new THREE.TorusGeometry(...a));
  }
  return cache.get(key);
}
