// Collision world: yawed boxes, vertical cylinders and ramps in a 2D grid.
// One set of rules drives players, robots, projectiles, nav and light baking.
//
// Every collider is a vertical prism whose top is either flat or (ramps) a
// slope rising along local +z. "Can I step on it?" is always the same test:
// top height at the closest point vs feet + step.

const CELL = 4;
const BOX = 0, CYL = 1, RAMP = 2;

export class CollisionWorld {
  constructor(half, floorY = 0) {
    this.half = half; // the grid covers [-half, half] on x and z
    this.floorY = floorY; // -Infinity for arenas built over a void
    this.n = Math.ceil((half * 2) / CELL);
    this.grid = Array.from({ length: this.n * this.n }, () => []);
    this.all = [];
    this.stamp = 0;
    this.hit = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, c: null };
    this.gc = null; // collider from the last groundAt()
  }

  // y is the BOTTOM. Ramps rise from y to y+h along local +z (yaw rotates).
  // slab: ramps only — thickness, leaves room to walk underneath.
  add({ x, y = 0, z, w = 1, h = 1, d = 1, r = 0, yaw = 0, shape = 'box', slab = 0, tag = 'concrete', walk = true, shot = true }) {
    const type = shape === 'cyl' ? CYL : shape === 'ramp' ? RAMP : BOX;
    const c = {
      type, x, z, y0: y, y1: y + h, hx: type === CYL ? r : w / 2, hz: type === CYL ? r : d / 2, r,
      cos: Math.cos(yaw), sin: Math.sin(yaw), slab, tag, walk, shot, stamp: 0, dead: false,
    };
    const ex = Math.abs(c.cos) * c.hx + Math.abs(c.sin) * c.hz;
    const ez = Math.abs(c.sin) * c.hx + Math.abs(c.cos) * c.hz;
    c.ex = ex; c.ez = ez;
    const i0 = this.ci(x - ex), i1 = this.ci(x + ex), j0 = this.ci(z - ez), j1 = this.ci(z + ez);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.grid[j * this.n + i].push(c);
    this.all.push(c);
    return c;
  }
  remove(c) { c.dead = true; }
  ci(v) { return Math.max(0, Math.min(this.n - 1, Math.floor((v + this.half) / CELL))); }

  topAt(c, lz) {
    if (c.type !== RAMP) return c.y1;
    const t = (Math.max(-c.hz, Math.min(c.hz, lz)) + c.hz) / (2 * c.hz);
    return c.y0 + t * (c.y1 - c.y0);
  }
  bottomOf(c, top) { return c.type === RAMP && c.slab ? top - c.slab : c.y0; }

  // Push a standing cylinder out of walls. Mutates p.x / p.z. Returns true on
  // contact and leaves the last push normal in this.px / this.pz.
  collide(p, r, h, step) {
    let touched = false;
    for (let it = 0; it < 2; it++) {
      let any = false;
      const i0 = this.ci(p.x - r), i1 = this.ci(p.x + r), j0 = this.ci(p.z - r), j1 = this.ci(p.z + r);
      const st = ++this.stamp;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const cell = this.grid[j * this.n + i];
        for (let k = 0; k < cell.length; k++) {
          const c = cell[k];
          if (c.stamp === st || c.dead || !c.walk) continue;
          c.stamp = st;
          if (c.y0 >= p.y + h || c.y1 <= p.y + step) continue;
          const dx = p.x - c.x, dz = p.z - c.z;
          if (c.type === CYL) {
            const d2 = dx * dx + dz * dz, R = c.r + r;
            if (d2 >= R * R) continue;
            const d = Math.sqrt(d2) || 1e-4;
            this.px = dx / d; this.pz = dz / d;
            p.x = c.x + this.px * R; p.z = c.z + this.pz * R;
            any = true;
            continue;
          }
          // world -> local (yaw about +y: x' = x cos - z sin, z' = x sin + z cos)
          const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
          const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
          const top = this.topAt(c, qz);
          if (top <= p.y + step) continue;
          if (this.bottomOf(c, top) >= p.y + h) continue;
          let nx = lx - qx, nz = lz - qz;
          const d2 = nx * nx + nz * nz;
          if (d2 >= r * r) continue;
          let push;
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            nx /= d; nz /= d; push = r - d;
          } else {
            const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
            if (px < pz) { nx = lx < 0 ? -1 : 1; nz = 0; push = px + r; }
            else { nx = 0; nz = lz < 0 ? -1 : 1; push = pz + r; }
          }
          const wx = nx * c.cos + nz * c.sin, wz = -nx * c.sin + nz * c.cos;
          p.x += wx * push; p.z += wz * push;
          this.px = wx; this.pz = wz;
          any = true;
        }
      }
      if (!any) break;
      touched = true;
    }
    return touched;
  }

  // highest surface at or below y + step under a circle
  groundAt(x, z, y, r, step) {
    let best = this.floorY;
    this.gc = null;
    const i0 = this.ci(x - r), i1 = this.ci(x + r), j0 = this.ci(z - r), j1 = this.ci(z + r);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const cell = this.grid[j * this.n + i];
      for (let k = 0; k < cell.length; k++) {
        const c = cell[k];
        if (c.dead || !c.walk || c.y0 > y + step) continue;
        const dx = x - c.x, dz = z - c.z;
        let top;
        if (c.type === CYL) {
          if (dx * dx + dz * dz > (c.r + r * 0.5) ** 2) continue;
          top = c.y1;
        } else {
          const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
          const ox = Math.max(0, Math.abs(lx) - c.hx), oz = Math.max(0, Math.abs(lz) - c.hz);
          if (ox * ox + oz * oz > r * r * 0.25) continue;
          top = this.topAt(c, lz);
        }
        if (top <= y + step && top > best) { best = top; this.gc = c; }
      }
    }
    return best;
  }

  // lowest underside above y
  ceilAt(x, z, y, r) {
    let best = Infinity;
    const cell = this.grid[this.ci(z) * this.n + this.ci(x)];
    for (let k = 0; k < cell.length; k++) {
      const c = cell[k];
      if (c.dead || !c.walk || c.y1 <= y) continue;
      const dx = x - c.x, dz = z - c.z;
      let bot;
      if (c.type === CYL) {
        if (dx * dx + dz * dz > c.r * c.r) continue;
        bot = c.y0;
      } else {
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        if (Math.abs(lx) > c.hx || Math.abs(lz) > c.hz) continue;
        bot = this.bottomOf(c, this.topAt(c, lz));
      }
      if (bot >= y && bot < best) best = bot;
    }
    return best;
  }

  // does a standing cylinder at (x, y, z) overlap anything solid?
  blocked(x, y, z, r, h, step = 0.05) {
    const i0 = this.ci(x - r), i1 = this.ci(x + r), j0 = this.ci(z - r), j1 = this.ci(z + r);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const cell = this.grid[j * this.n + i];
      for (let k = 0; k < cell.length; k++) {
        const c = cell[k];
        if (c.dead || !c.walk || c.y0 >= y + h || c.y1 <= y + step) continue;
        const dx = x - c.x, dz = z - c.z;
        if (c.type === CYL) {
          if (dx * dx + dz * dz < (c.r + r) ** 2) return true;
          continue;
        }
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
        const top = this.topAt(c, qz);
        if (top <= y + step || this.bottomOf(c, top) >= y + h) continue;
        if ((lx - qx) ** 2 + (lz - qz) ** 2 < r * r) return true;
      }
    }
    return false;
  }

  // Nearest hit along a unit direction. Fills this.hit. any: stop at first hit.
  raycast(ox, oy, oz, dx, dy, dz, max, any = false) {
    const hit = this.hit;
    let best = max, found = null, bnx = 0, bny = 1, bnz = 0;
    let floor = false;
    if (dy < 0 && this.floorY > -1e9) {
      const t = (this.floorY - oy) / dy;
      if (t >= 0 && t < best) { best = t; floor = true; if (any) return true; }
    }
    const st = ++this.stamp;
    // DDA over the xz grid
    let i = Math.floor((ox + this.half) / CELL), j = Math.floor((oz + this.half) / CELL);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(CELL / dx) : Infinity, tdz = dz !== 0 ? Math.abs(CELL / dz) : Infinity;
    let tx = dx !== 0 ? ((i + (dx > 0 ? 1 : 0)) * CELL - this.half - ox) / dx : Infinity;
    let tz = dz !== 0 ? ((j + (dz > 0 ? 1 : 0)) * CELL - this.half - oz) / dz : Infinity;
    let t0 = 0;
    for (let guard = 0; guard < 256; guard++) {
      if (t0 > best) break;
      if (i >= 0 && j >= 0 && i < this.n && j < this.n) {
        const cell = this.grid[j * this.n + i];
        for (let k = 0; k < cell.length; k++) {
          const c = cell[k];
          if (c.stamp === st) continue;
          c.stamp = st;
          if (c.dead || !c.shot) continue;
          const t = this.rayOne(c, ox, oy, oz, dx, dy, dz, best);
          if (t >= 0 && t < best) {
            best = t; found = c; floor = false;
            bnx = this.rnx; bny = this.rny; bnz = this.rnz;
            if (any) return true;
          }
        }
      } else if ((i < 0 && si < 0) || (i >= this.n && si > 0) || (j < 0 && sj < 0) || (j >= this.n && sj > 0)) break;
      if (tx < tz) { t0 = tx; tx += tdx; i += si; } else { t0 = tz; tz += tdz; j += sj; }
      if (t0 === Infinity) break;
    }
    if (!found && !floor) return false;
    hit.t = best; hit.c = found;
    hit.x = ox + dx * best; hit.y = oy + dy * best; hit.z = oz + dz * best;
    hit.nx = floor ? 0 : bnx; hit.ny = floor ? 1 : bny; hit.nz = floor ? 0 : bnz;
    return true;
  }

  rayOne(c, ox, oy, oz, dx, dy, dz, max) {
    const px = ox - c.x, pz = oz - c.z;
    let tmin = 0, tmax = max, nx = 0, ny = 0, nz = 0, entered = false;
    // vertical slab
    if (Math.abs(dy) < 1e-9) { if (oy < c.y0 || oy > c.y1) return -1; }
    else {
      let a = (c.y0 - oy) / dy, b = (c.y1 - oy) / dy, n = -1;
      if (a > b) { const t = a; a = b; b = t; n = 1; }
      if (a > tmin) { tmin = a; ny = n; entered = true; }
      if (b < tmax) tmax = b;
      if (tmin > tmax) return -1;
    }
    if (c.type === CYL) {
      const A = dx * dx + dz * dz, B = px * dx + pz * dz, C = px * px + pz * pz - c.r * c.r;
      if (A < 1e-9) { if (C > 0) return -1; }
      else {
        const disc = B * B - A * C;
        if (disc < 0) return -1;
        const s = Math.sqrt(disc), a = (-B - s) / A, b = (-B + s) / A;
        if (a > tmin) { tmin = a; ny = 0; nx = (px + dx * a) / c.r; nz = (pz + dz * a) / c.r; entered = true; }
        if (b < tmax) tmax = b;
        if (tmin > tmax) return -1;
      }
      if (!entered) return -1;
      this.rnx = nx; this.rny = ny; this.rnz = nz;
      return tmin;
    }
    const lx = px * c.cos - pz * c.sin, lz = px * c.sin + pz * c.cos;
    const ldx = dx * c.cos - dz * c.sin, ldz = dx * c.sin + dz * c.cos;
    let lnx = 0, lnz = 0;
    if (Math.abs(ldx) < 1e-9) { if (Math.abs(lx) > c.hx) return -1; }
    else {
      let a = (-c.hx - lx) / ldx, b = (c.hx - lx) / ldx, n = -1;
      if (a > b) { const t = a; a = b; b = t; n = 1; }
      if (a > tmin) { tmin = a; lnx = n; lnz = 0; ny = 0; entered = true; }
      if (b < tmax) tmax = b;
      if (tmin > tmax) return -1;
    }
    if (Math.abs(ldz) < 1e-9) { if (Math.abs(lz) > c.hz) return -1; }
    else {
      let a = (-c.hz - lz) / ldz, b = (c.hz - lz) / ldz, n = -1;
      if (a > b) { const t = a; a = b; b = t; n = 1; }
      if (a > tmin) { tmin = a; lnz = n; lnx = 0; ny = 0; entered = true; }
      if (b < tmax) tmax = b;
      if (tmin > tmax) return -1;
    }
    if (c.type === RAMP) {
      // slope plane: y - k*z - m <= 0
      const k = (c.y1 - c.y0) / (2 * c.hz), m = c.y0 + k * c.hz;
      const inv = 1 / Math.sqrt(1 + k * k);
      let f = oy - k * lz - m, g = dy - k * ldz;
      if (Math.abs(g) < 1e-9) { if (f > 0) return -1; }
      else {
        const t = -f / g;
        if (g < 0) { if (t > tmin) { tmin = t; ny = inv; lnx = 0; lnz = -k * inv; entered = true; } }
        else if (t < tmax) tmax = t;
        if (tmin > tmax) return -1;
      }
      if (c.slab) {
        f = -(oy - k * lz - m + c.slab); g = -(dy - k * ldz);
        if (Math.abs(g) < 1e-9) { if (f > 0) return -1; }
        else {
          const t = -f / g;
          if (g < 0) { if (t > tmin) { tmin = t; ny = -inv; lnx = 0; lnz = k * inv; entered = true; } }
          else if (t < tmax) tmax = t;
          if (tmin > tmax) return -1;
        }
      }
    }
    if (!entered) return -1; // started inside: ignore so you can shoot out
    this.rnx = lnx * c.cos + lnz * c.sin; this.rny = ny; this.rnz = -lnx * c.sin + lnz * c.cos;
    return tmin;
  }

  clear(ax, ay, az, bx, by, bz) {
    let dx = bx - ax, dy = by - ay, dz = bz - az;
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (l < 1e-4) return true;
    dx /= l; dy /= l; dz /= l;
    return !this.raycast(ax, ay, az, dx, dy, dz, l - 0.02, true);
  }
}

// distance along a unit ray to a sphere, or -1
export function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const x = ox - cx, y = oy - cy, z = oz - cz;
  const b = x * dx + y * dy + z * dz, c = x * x + y * y + z * z - r * r;
  if (c > 0 && b > 0) return -1;
  const d = b * b - c;
  if (d < 0) return -1;
  return Math.max(0, -b - Math.sqrt(d));
}
