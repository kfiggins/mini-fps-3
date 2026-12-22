// Sector 5 — a white-and-gold ring station above a living planet. Low gravity,
// a central dais, a broad ring, four bastions and floating plates. The core
// periodically fires two rotating beams across the ring: jump them.
export default {
  id: 'citadel', name: 'THE CITADEL', tag: 'The Architect is waiting. End the signal.', half: 48, floorY: -Infinity, killY: -18, gravity: 0.72,
  weather: 'motes', volY: [-6, 20], bounce: [0.5, 0.5, 0.56], hazard: 'beams',
  env: {
    sunDir: [0.55, 0.5, 0.3], sunCol: '#fff1dc', sunInt: 5, hemi: ['#5a78c8', '#3a3a6a', 0.9], envInt: 0.8, exposure: 0.95, bloom: 0.55, bloomAt: 1.5, shafts: 0.18,
    fog: { color: '#0a1024', sun: '#46558c', density: 0.0016, falloff: 0.01, max: 0.6 }, grade: { sat: 1.1, con: 1.1, vig: 0.4, tint: [1, 1, 1.02] },
    sky: { uTop: '#02030a', uMid: '#050a1c', uHor: '#0a1230', uGnd: '#02030a', uSunC: '#fff0d8', uSun: 1.1, uStars: 2.2, uAur: '#6a4cff', uPlanet: 1 },
  },
  playerSpawn: { x: 0, y: 0, z: 25, yaw: 0 },
  build(k) {
    const T = k.THREE, H = 'hull', X = 'hexfloor', G = 'gold', O = 'obsidian', V = '#8f7bff', B = '#5fc8ff', A = '#ffb84a';
    const lathe = (pts, mat, seg = 72) => { const g = new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg); fix(g); k.g(mat).add(g); };
    // ring: smooth visual, 24 yawed boxes for collision (r 17..33)
    lathe([[17, -1.2], [33, -1.2], [33.4, -0.5], [33, 0], [17, 0], [16.6, -0.5], [17, -1.2]], X); lathe([[33, -0.02], [33.7, -0.02], [33.7, 0.26], [33, 0.26]], G); lathe([[16.4, 0.12], [17, 0.12], [17, -0.6], [16.3, -0.6], [16.4, 0.12]], G); lathe([[20, -1.1], [21, -3.6], [29, -3.6], [30, -1.1]], O);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832; k.col.add({ x: Math.sin(a) * 25, y: -1.2, z: Math.cos(a) * 25, w: 8.7, h: 1.2, d: 16, yaw: a, tag: 'metal' }); }
    const ringGlow = (r, y, col, p = 3, t = 0.05) => k.glowGeo(new T.TorusGeometry(r, t, 6, 90).rotateX(Math.PI / 2), k.m4(0, y, 0), col, p);
    ringGlow(33.75, 0.1, V); ringGlow(16.25, -0.2, B); ringGlow(25, 0.01, A, 1.8, 0.035); ringGlow(29.5, -3.6, B, 4, 0.12);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; k.light(Math.sin(a) * 34.6, 0.5, Math.cos(a) * 34.6, V, 6, 9); k.light(Math.sin(a) * 15, 0, Math.cos(a) * 15, B, 5, 8); }
    // dais
    k.cyl(0, -2, 0, 11, 4.4, O, { seg: 48 }); lathe([[0, 2.42], [10.8, 2.42], [11.3, 2.2], [11.3, 1.7], [11, 1.6]], X, 48); ringGlow(11.35, 1.95, A, 3.4); ringGlow(5, 2.44, B, 2.6, 0.04); k.light(0, 5, 0, B, 15, 17); k.light(0, -3, 0, V, 14, 14);
    lathe([[0, -8], [3, -6], [6, -3], [11, -2]], H, 40); k.glowGeo(new T.OctahedronGeometry(2.4), k.m4(0, -11, 0, 0, 0, 0, 1, 1.8, 1), V, 3);
    for (const [x, z, d] of [[0, 17.2, 'n'], [0, -17.2, 's'], [17.2, 0, 'w'], [-17.2, 0, 'e']]) { k.stairs(x, 0, z, 5, 2.4, d, H, { len: 6.5, slab: true, trim: G }); }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; k.box(Math.sin(a) * 8.4, 2.4, Math.cos(a) * 8.4, 3, 1.15, 0.9, H, { yaw: a }); k.deco(Math.sin(a) * 8.4, 3.5, Math.cos(a) * 8.4, 3.2, 0.12, 1.1, G, { yaw: a }); }
    // four bastions on the diagonals (y 5)
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4, s = Math.sin(a), c = Math.cos(a), at = (r, t = 0) => [s * r + c * t, c * r - s * t];
      let [x, z] = at(39); k.box(x, 4.2, z, 13, 0.8, 13, X, { yaw: a, ch: 0.08 }); k.deco(x, 3.7, z, 13.4, 0.6, 13.4, G, { yaw: a }); k.deco(x, -5, z, 5, 9, 5, O, { yaw: a }); k.glow(x, 3.4, z, 8, 0.12, 8, i % 2 ? V : B, { yaw: a, power: 3, lit: 10, ly: -1 });
      [x, z] = at(24.4); k.stairs(x, 0, z, 4.6, 5, a, H, { len: 8.4, slab: true, trim: G });
      for (const t of [-1, 1]) { [x, z] = at(44, t * 5.2); k.box(x, 5, z, 1.3, 7, 1.3, H, { yaw: a }); k.deco(x, 12, z, 1.6, 0.4, 1.6, G, { yaw: a }); k.glow(x, 7, z, 0.4, 3.4, 1.4, i % 2 ? V : B, { yaw: a, power: 3 }); [x, z] = at(36.5, t * 4.6); k.box(x, 5, z, 1, 1.15, 3.4, O, { yaw: a }); }
      [x, z] = at(41.5); k.box(x, 5, z, 4.4, 1.15, 1, O, { yaw: a }); k.light(...[at(39)[0], 7, at(39)[1]], i % 2 ? V : B, 9, 12);
      // floating plate above, reached by a pad on each bastion
      [x, z] = at(20); k.box(x, 9, z, 6, 0.5, 6, H, { yaw: a }); k.deco(x, 8.6, z, 3.4, 0.5, 3.4, G, { yaw: a }); k.glow(x, 8.4, z, 2, 0.2, 2, A, { yaw: a, power: 4, lit: 9, ly: -0.8 }); const p = at(39, -2.2), q = at(20); k.pad(p[0], 5, p[1], q[0], 9.5, q[1], A);
      // docks between the bastions, slightly below the ring
      const b = i * Math.PI / 2, S = Math.sin(b), C = Math.cos(b); k.box(S * 40.5, -1.6, C * 40.5, 10, 1, 8, X, { yaw: b }); k.deco(S * 40.5, -2, C * 40.5, 10.4, 0.6, 8.4, G, { yaw: b }); k.ramp(S * 37, -0.6, C * 37, 6, 0.62, 4.1, b + Math.PI, H, { thick: 0.4 }); k.box(S * 42.4, -0.6, C * 42.4, 6, 1.2, 1, O, { yaw: b }); k.pad(S * 39.5 + C * 3.4, -0.6, C * 39.5 - S * 3.4, S * 27 + C * 0.1, 0, C * 27, B); k.glow(S * 44.4, -1, C * 44.4, 9, 0.12, 0.12, V, { yaw: b, power: 4, lit: 7 });
    }
    // ring cover: gold-capped barriers and obsidian monoliths
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832 + 0.26, r = i % 2 ? 29.4 : 21; k.box(Math.sin(a) * r, 0, Math.cos(a) * r, i % 3 ? 3.6 : 1.8, i % 3 ? 1.15 : 3.4, i % 3 ? 0.9 : 1.6, i % 3 ? H : O, { yaw: a + (i % 2 ? 0.3 : -0.2) }); if (!(i % 3)) { k.glow(Math.sin(a) * r, 1.2, Math.cos(a) * r, 1.9, 0.14, 1.7, A, { yaw: a + (i % 2 ? 0.3 : -0.2), power: 3, lit: 6 }); } }
    for (const [a, r] of [[0.5, 30.6], [2.1, 30.6], [3.7, 30.6], [5.3, 30.6], [1.2, 19], [4.3, 19]]) k.barrel(Math.sin(a) * r, Math.cos(a) * r, 0);
    // halo and spires beyond the play space
    lathe([[70, 15], [73, 15], [73, 18], [70, 18], [70, 15]], H, 120); ringGlow(69.8, 16.5, B, 4, 0.3); ringGlow(73.2, 16.5, A, 3, 0.2); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832 + 0.39; k.deco(Math.sin(a) * 71.5, 0, Math.cos(a) * 71.5, 4, 34, 4, H, { yaw: a }); k.deco(Math.sin(a) * 71.5, 34, Math.cos(a) * 71.5, 2, 12, 2, G, { yaw: a }); k.glow(Math.sin(a) * 69.4, 4, Math.cos(a) * 69.4, 0.6, 24, 0.3, i % 2 ? V : B, { yaw: a, power: 3 }); }

    for (let i = 0; i < 4; i++) { const b = i * Math.PI / 2, a = b + Math.PI / 4; k.spawn(Math.sin(b) * 39.5, Math.cos(b) * 39.5, -0.6); k.spawn(Math.sin(a) * 40, Math.cos(a) * 40, 5); k.spawn(Math.sin(a - 0.35) * 27, Math.cos(a - 0.35) * 27, 0); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832 + 0.55; k.anchor(Math.sin(a) * 25, Math.cos(a) * 25, 0); } k.anchor(0, 5, 2.4); for (let i = 0; i < 2; i++) { const a = Math.PI / 4 + i * Math.PI; k.anchor(Math.sin(a) * 39, Math.cos(a) * 39, 5); }
    k.bounds(47);
    function fix(g) { const P = g.attributes.position, N = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) { if (Math.abs(N.getY(i)) > 0.6) uv.setXY(i, P.getX(i) / 6, P.getZ(i) / 6); else uv.setXY(i, uv.getX(i) * 24, P.getY(i) / 6); } g.userData.keepUv = true; }
  },
};
