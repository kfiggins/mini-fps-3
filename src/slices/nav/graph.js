import { STEP } from '../../core/constants.js';

// Navigation graph generated from collision: a 1m grid with any number of
// stacked floors per cell. Links are walk, drop, LEAP (robots have jump jets,
// up to 3.5m) and jump pads, so they can follow you almost anywhere without a
// single hand-placed route.

export const WALK = 0, DROP = 1, LEAP = 2, PAD = 3;
const R = 0.42, H = 1.9, MAX_LEAP = 3.6, MAX_DROP = 13, FOOT = 2.3;

export function buildGraph(world) {
  const col = world.col, half = world.half - 0.5, n = Math.floor(half * 2) + 1;
  const X = [], Y = [], Z = [], cells = Array.from({ length: n * n }, () => []);
  const minY = world.lavaY != null ? world.lavaY + 0.3 : world.killY + 1;
  const px = (i) => -half + i;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = px(i), z = px(j), hs = [];
    if (col.floorY > minY) hs.push(col.floorY);
    for (const c of col.grid[col.ci(z) * col.n + col.ci(x)]) {
      if (c.dead || !c.walk || !c.shot || c.barrel) continue;
      const dx = x - c.x, dz = z - c.z;
      if (c.type === 1) { if (dx * dx + dz * dz <= c.r * c.r) hs.push(c.y1); continue; }
      const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
      if (Math.abs(lx) <= c.hx && Math.abs(lz) <= c.hz) hs.push(col.topAt(c, lz));
    }
    hs.sort((a, b) => b - a);
    let last = Infinity;
    for (const y of hs) {
      if (last - y < 0.5 || y < minY || y > 14) continue;
      if (col.blocked(x, y, z, R, H, STEP)) continue;
      last = y;
      cells[j * n + i].push(X.length);
      X.push(x); Y.push(y); Z.push(z);
    }
  }
  const N = X.length, from = [], to = [], cost = [], type = [];
  const link = (a, b, c, t) => { from.push(a); to.push(b); cost.push(c); type.push(t); };
  const walkN = new Uint8Array(N);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (const a of cells[j * n + i]) {
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      if (!di && !dj) continue;
      const I = i + di, J = j + dj;
      if (I < 0 || J < 0 || I >= n || J >= n) continue;
      const near = Math.max(Math.abs(di), Math.abs(dj)) === 1, dist = Math.hypot(di, dj);
      for (const b of cells[J * n + I]) {
        const dy = Y[b] - Y[a], mx = (X[a] + X[b]) / 2, mz = (Z[a] + Z[b]) / 2;
        if (near && Math.abs(dy) <= 0.68 * dist) {
          if (!col.blocked(mx, Math.max(Y[a], Y[b]) - 0.05, mz, R * 0.8, H, STEP)) { link(a, b, dist + Math.abs(dy) * 0.3, WALK); walkN[a]++; }
        } else if (dy > 0.6 && dy <= MAX_LEAP && dist <= 2.3) {
          if (!col.blocked(X[a], Y[b] - 0.1, Z[a], R * 0.8, H, STEP) && !col.blocked(mx, Y[b] + 0.95, mz, R * 0.6, H - 0.95, STEP)) {
            link(a, b, 3 + dy * 2.2 + dist, LEAP); link(b, a, dist + dy * 0.2 + 0.6, DROP);
          }
        } else if (dy > MAX_LEAP && dy <= MAX_DROP && dist <= 2.3) {
          if (!col.blocked(X[a], Y[b] - 0.1, Z[a], R * 0.8, H, STEP) && !col.blocked(mx, Y[b] + 0.95, mz, R * 0.6, H - 0.95, STEP) && col.groundAt(X[a], Z[a], Y[b] - 0.3, 0.3, 0) <= Y[a] + 0.3) link(b, a, dist + dy * 0.25 + 1, DROP);
        }
      }
    }
  }
  const nearest = (x, y, z, rad = 3) => {
    const ci = Math.round(x + half), cj = Math.round(z + half);
    let best = -1, bd = Infinity;
    for (let r = 0; r <= rad; r++) {
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const I = ci + di, J = cj + dj;
        if (I < 0 || J < 0 || I >= n || J >= n) continue;
        for (const k of cells[J * n + I]) {
          const dy = Y[k] - y, d = (X[k] - x) ** 2 + (Z[k] - z) ** 2 + (dy > 0.8 ? dy * dy * 9 : dy * dy * 1.2);
          if (d < bd) { bd = d; best = k; }
        }
      }
      if (best >= 0 && bd < (r + 0.5) ** 2) break;
    }
    return best;
  };
  for (const p of world.pads) { const a = nearest(p.x, p.y, p.z), b = nearest(p.tx, p.ty, p.tz); if (a >= 0 && b >= 0) { p.node = a; link(a, b, 5, PAD); } }

  // what a player can reach on foot, and get back from: robots leap higher, so
  // "a robot can come from there" is not enough for placing objectives
  const sweep = (A, B) => { const adj = Array.from({ length: N }, () => []); for (let e = 0; e < from.length; e++) if (type[e] !== LEAP || Y[to[e]] - Y[from[e]] <= FOOT) adj[A[e]].push(B[e]); const s = world.playerSpawn, r = nearest(s.x, s.y, s.z), ok = new Uint8Array(N), q = [r]; if (r >= 0) ok[r] = 1; while (q.length) for (const v of adj[q.pop()]) if (!ok[v]) { ok[v] = 1; q.push(v); } return ok; };
  const out = sweep(from, to), home = sweep(to, from), foot = out.map((v, i) => v & home[i]);

  // incoming edges in compressed rows: the flood runs backwards from the player
  const M = from.length, head = new Int32Array(N + 1);
  for (let e = 0; e < M; e++) head[to[e] + 1]++;
  for (let i = 0; i < N; i++) head[i + 1] += head[i];
  const fill = head.slice(), src = new Int32Array(M), ec = new Float32Array(M), et = new Uint8Array(M);
  for (let e = 0; e < M; e++) { const k = fill[to[e]]++; src[k] = from[e]; ec[k] = cost[e]; et[k] = type[e]; }
  // crowding penalty for big robots near walls and ledges
  const tight = new Float32Array(N);
  for (let i = 0; i < N; i++) tight[i] = walkN[i] >= 8 ? 0 : 5;
  return { N, foot, out, home, X: Float32Array.from(X), Y: Float32Array.from(Y), Z: Float32Array.from(Z), head, src, ec, et, tight, nearest, cells, n, half, links: M };
}

export function createField(g) {
  const dist = new Float32Array(g.N).fill(Infinity), next = new Int32Array(g.N).fill(-1), kind = new Uint8Array(g.N);
  const heap = new Int32Array(g.N * 4 + 16), key = new Float32Array(g.N * 4 + 16);
  return {
    dist, next, kind, root: -1,
    flood(root, big) {
      this.root = root;
      dist.fill(Infinity);
      if (root < 0) return;
      dist[root] = 0; next[root] = -1;
      let n = 1; heap[0] = root; key[0] = 0;
      while (n > 0) {
        const u = heap[0], ku = key[0];
        n--;
        if (n > 0) { // sift down
          const hv = heap[n], kv = key[n]; let i = 0;
          for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && key[c + 1] < key[c]) c++; if (key[c] >= kv) break; heap[i] = heap[c]; key[i] = key[c]; i = c; }
          heap[i] = hv; key[i] = kv;
        }
        if (ku > dist[u]) continue;
        for (let e = g.head[u]; e < g.head[u + 1]; e++) {
          const v = g.src[e], d = ku + g.ec[e] + (big ? g.tight[v] : 0);
          if (d >= dist[v] - 1e-4) continue;
          dist[v] = d; next[v] = u; kind[v] = g.et[e];
          if (n >= heap.length - 1) continue;
          let i = n++;
          while (i > 0) { const q = (i - 1) >> 1; if (key[q] <= d) break; heap[i] = heap[q]; key[i] = key[q]; i = q; }
          heap[i] = v; key[i] = d;
        }
      }
    },
  };
}
