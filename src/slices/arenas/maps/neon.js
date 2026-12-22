// Sector 4 — rooftops above a rain-soaked megacity. Seven roofs at different
// heights joined by bridges, ramps and jump pads over a long drop. The maglev
// runs straight through the middle: when the horns sound, get off the track.
export default {
  id: 'neon', name: 'NEON HEIGHTS', tag: 'Seventy floors up. Mind the gap. Mind the train.', half: 46, floorY: -Infinity, killY: -16,
  weather: 'rain', volY: [-6, 18], bounce: [0.2, 0.2, 0.28], hazard: 'train', wet: true, train: { z: 20.5, y: 0.1, hw: 2.3 },
  env: {
    sunDir: [-0.4, 0.7, 0.35], sunCol: '#8f9cff', sunInt: 1.35, hemi: ['#4a4a8c', '#5a3a6a', 1.8], envInt: 0.95, exposure: 1.18, bloom: 0.72, bloomAt: 1.05, shafts: 0,
    fog: { color: '#231b45', sun: '#5a3f8c', density: 0.0085, falloff: 0.028, base: -20 }, grade: { sat: 1.18, con: 1.1, vig: 0.44, tint: [1, 0.98, 1.05], lift: [0.01, 0, 0.022] },
    sky: { uTop: '#05040f', uMid: '#140c30', uHor: '#54246c', uGnd: '#1a1038', uSunC: '#9aa0ff', uSun: 0.25, uCloudA: '#8a3a8c', uCloudB: '#130d2a', uCloud: 0.72, uCloudH: 1.5, uStars: 0.3, uAur: '#ff3fa0' },
  },
  playerSpawn: { x: 0, y: 0, z: 9, yaw: 0 },
  build(k) {
    const R = 'roof', W = 'towerwall', P = 'neonpanel', C = '#19e3ff', M = '#ff2fa0', Y = '#ffc23a';
    const roof = (x, z, w, d, y, edge, o = {}) => {
      k.box(x, y - 1, z, w, 1, d, R, { ch: 0.05 }); k.deco(x, y - 46, z, w - 0.8, 45.2, d - 0.8, W, { ch: 0.1 });
      for (const [a, b, ww, dd] of [[0, d / 2 + 0.06, w, 0.1], [0, -d / 2 - 0.06, w, 0.1], [w / 2 + 0.06, 0, 0.1, d], [-w / 2 - 0.06, 0, 0.1, d]]) k.glow(x + a, y - 0.42, z + b, ww, 0.12, dd, edge, { power: 3.2 });
      for (let i = -1; i <= 1; i++) { k.light(x + i * w * 0.36, y - 0.6, z + d / 2 + 1.2, edge, 5, 9); k.light(x + i * w * 0.36, y - 0.6, z - d / 2 - 1.2, edge, 5, 9); }
      if (o.lamps !== false) for (const [sx, sz] of [[-1, -1], [1, 1]]) k.lamp(x + sx * (w / 2 - 1.5), z + sz * (d / 2 - 1.2), y, sx > 0 ? '#ffd9b0' : '#bfe0ff', { h: 4, lit: 8 });
    };
    const br = (x, y, z, w, h, len, dir, col = C) => { k.ramp(x, y, z, w, h, len, dir, 'tread', { thick: 0.35 }); const yaw = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }[dir], s = Math.sin(yaw), c = Math.cos(yaw), L = Math.hypot(h, len), a = Math.atan2(h, len); for (const e of [-1, 1]) k.glow(x + (s * len) / 2 + c * e * (w / 2 + 0.06), y + h / 2 - 0.2, z + (c * len) / 2 - s * e * (w / 2 + 0.06), 0.1, 0.1, L, col, { yaw, rx: -a, power: 3 }); k.light(x + s * len / 2, y + h / 2 + 0.8, z + c * len / 2, col, 4, 8); };
    roof(0, 0, 30, 30, 0, C); roof(0, -35, 30, 18, 3, M); roof(0, 35, 30, 18, 0, Y); roof(35, -2, 18, 34, 5, M); roof(-35, 0, 18, 30, -3, C);
    roof(32, -36, 14, 15, 4, C, { lamps: false }); roof(-32, 34, 14, 16, 1, M); roof(33, 34, 16, 16, 2, C); roof(-32, -34, 14, 16, 0.5, Y, { lamps: false });
    // links
    br(-9, 0, -14.8, 5, 3, 11.4, 'n', M); br(9, 0, -14.8, 5, 3, 11.4, 'n', M); br(14.8, 0, -8, 5, 5, 11.4, 'e', M); br(-26.2, -3, -8, 5, 3, 11.4, 'e', C); br(-26.2, -3, 8, 5, 3, 11.4, 'e', C);
    br(14.8, 3, -36, 4, 1, 10.4, 'e', C); br(32, 4, -28.7, 4, 1, 9.9, 's', M); br(-25.2, 0.5, -36, 4, 2.5, 10.4, 'e', Y); br(-34, -3, -14.8, 4, 3.5, 11.4, 'n', Y); br(-14.8, 0, 36, 4, 1, 10.4, 'w', M); br(14.8, 0, 36, 4, 2, 10.4, 'e', C);
    k.pad(12, 0, 8, 30, 5, 8, C); k.pad(34, 2, 29, 34, 5, 11, C); k.pad(-33, 1, 28.5, -33, -3, 11, M); k.pad(-36, -3, 12.5, -33, 1, 30, M); k.pad(40, 5, -8, 33, 9.4, -4, M);

    // maglev line between the plaza and the south roof
    k.box(0, -0.7, 20.5, 40, 0.8, 4.6, 'chrome', { ch: 0.04 }); for (const s of [-1, 1]) { k.glow(0, 0.1, 20.5 + s * 1.5, 40, 0.05, 0.12, '#ff5a3a', { power: 2.4 }); k.deco(0, -0.5, 20.5 + s * 1.5, 260, 0.45, 0.5, 'dark'); }
    k.deco(0, -1.4, 20.5, 260, 0.7, 2.2, 'dark'); for (let x = -120; x <= 120; x += 24) k.deco(x, -46, 20.5, 1.6, 45, 1.6, W);
    for (const x of [-10, 0, 10]) for (const [z, d] of [[16.6, 3.6], [24.4, 3.6]]) k.box(x, -0.4, z, 4, 0.5, d, 'hazard');
    for (const x of [-14, 14]) k.sign('▲ MAGLEV ▲', x, 3.2, 17.2, 3.4, 0.9, Math.PI, '#ff5a3a', { double: true, lit: 5 });

    // plaza: holo-fountain, stalls and vents
    k.cyl(0, 0, 0, 3, 0.7, P, { seg: 10 }); k.cyl(0, 0.7, 0, 0.7, 2.2, 'chrome', { seg: 10 }); k.glowGeo(new k.THREE.OctahedronGeometry(1.3), k.m4(0, 4.6, 0, 0, 0.5, 0), C, 2.4); k.light(0, 4, 0, C, 16, 16);
    k.box(-10, 0, -10, 5, 3.1, 4, P, { ch: 0.08 }); k.deco(-10, 3.1, -10, 5.6, 0.2, 4.6, 'dark'); k.sign('RAMEN', -10, 2.2, -7.9, 3.6, 1, 0, Y); k.stairs(-5.6, 0, -10.6, 2.4, 3.3, 'w', 'tread', { len: 1.9 * 1, slab: true }); 
    k.box(10.5, 0, -11, 4, 1.4, 3, 'dark'); k.box(10.5, 1.4, -11.4, 3, 1.1, 2, 'chrome'); k.glow(10.5, 1.55, -10.36, 2.4, 0.5, 0.06, M, { lit: 7, lz: 0.8 });
    for (const [x, z, w, d] of [[-6, 6, 4, 1], [6.5, 4, 1, 4], [5, -6, 4, 1], [-9, -2, 1, 4], [-11, 11, 4, 1], [12, 12.6, 3, 1]]) { k.cover(x, z, w, d, 0, 1.15, P); k.glow(x, 1.15, z, w - 0.2, 0.05, d - 0.2, w > d ? C : M, { power: 2.4 }); k.light(x, 1.8, z, w > d ? C : M, 4, 6); }

    // north roof: penthouse with a walk-through
    const n = 3; k.box(-6.5, n, -39, 8, 3.6, 7, W, { ch: 0.08 }); k.box(6.5, n, -39, 8, 3.6, 7, W, { ch: 0.08 }); k.box(0, n + 3.6, -39, 21.6, 0.5, 7.6, P); k.stairs(13.2, n, -31, 2.8, 4.1, 'n', 'tread', { len: 4.4, slab: true }); k.deck(12.8, n + 4.1, -37.6, 3.6, 4.6, 'tread');
    k.light(0, n + 2, -39, M, 12, 9); k.glow(0, n + 3.4, -36, 4.6, 0.12, 0.2, M, { power: 4 }); k.sign('NEON HEIGHTS', 0, n + 5.6, -42, 14, 2, 0, M, { lit: 14, radius: 18, power: 2.6 }); for (const s of [-1, 1]) k.glow(s * 6.5, n + 1.4, -35.45, 5, 1.2, 0.06, '#ffd59a', { power: 1.3, lit: 7, lz: 1 });
    k.cover(-8, -30, 4, 1, n, 1.15, P); k.cover(4, -31, 4, 1, n, 1.15, P); k.box(-13, n, -29.4, 2, 1.4, 2, 'dark');
    // east roof: water tower and vents (highest ground)
    const e = 5; k.deck(33, e + 4.4, -4, 9, 7, 'tread', { trim: 'hazard', legs: 'dark', base: e }); k.stairs(33, e, 7, 3, 4.4, 'n', 'tread', { len: 7.4, slab: true }); k.cyl(40.6, e, -14, 2.4, 5, 'rustcorr', { seg: 18 }); k.cyl(40.6, e + 5, -14, 2.6, 1.6, 'dark', { seg: 18, top: 0.2 });
    k.light(33, e + 3.2, -4, '#ffb870', 9, 10); k.cover(30, -13, 4, 1, e, 1.15, P); k.cover(39, 9, 1, 4, e, 1.15, P); k.cover(29, 12, 3, 1, e, 1.15, P); k.sign('SYNTHETICA', 43.4, e + 3.4, 2, 12, 2.6, -Math.PI / 2, C, { lit: 14, radius: 17 });
    // west low roof: greenhouse frame and server stacks
    const w = -3; k.deck(-37, w + 4, -1, 10, 10, 'tread', { trim: 'hazard', legs: 'dark', base: w }); k.stairs(-37, w, 11, 3.2, 4, 'n', 'tread', { len: 7, slab: true }); for (const z of [-4, -1, 2]) { k.box(-40, w, z, 1.4, 2.6, 1.8, P); k.glow(-39.26, w + 0.4, z, 0.05, 1.8, 1.2, C, { power: 1.8, lit: 5, lx: 0.8 }); }
    k.cover(-29, 0, 1, 5, w, 1.15, P); k.cover(-31, -11, 4, 1, w, 1.15, P); k.sign('24H ARCADE', -43.4, w + 6.4, 0, 11, 2.2, Math.PI / 2, M, { lit: 13, radius: 17 });
    // south + corner roofs
    k.box(-8, 0, 38, 6, 2.6, 5, W, { ch: 0.08 }); k.stairs(-1.2, 0, 38, 3, 2.6, 'w', 'tread', { len: 3.9 }); k.box(9, 0, 40, 5, 1.6, 3, 'dark'); k.cyl(9, 1.6, 40, 1, 0.4, 'chrome', { seg: 14 }); k.cover(6, 31, 4, 1, 0, 1.15, P); k.cover(-5, 30, 1, 3, 0, 1.15, P); k.sign('NO SLEEP', 0, 4.6, 43.6, 12, 2.6, Math.PI, Y, { lit: 14, radius: 17 });
    k.box(33, 2, 37, 5, 2.4, 5, P); k.cover(28, 33, 1, 4, 2, 1.15, P); k.box(-33, 1, 37, 5, 2.2, 5, P); k.cover(-28, 32, 1, 4, 1, 1.15, P); k.box(33, 4, -38, 4, 1.2, 1, P); k.box(-33, 0.5, -37, 4, 2.4, 4, P);
    k.glow(33, 4.4, 34.45, 4, 0.2, 0.06, C, { lit: 7, lz: -1 }); k.glow(-33, 3.2, 34.45, 4, 0.2, 0.06, M, { lit: 7, lz: -1 }); k.glow(-33, 2.9, -34.95, 3, 0.2, 0.06, Y, { lit: 7, lz: 1 });
    for (const [x, z, y] of [[-13, 3, 0], [13, -4, 0], [12, -31.4, 3], [28, 2, 5], [-28, -13, -3], [12, 32, 0], [-28, 39, 1], [28, 39, 2]]) k.barrel(x, z, y);
    k.city();

    for (const [x, z, y] of [[-13, -13.4, 0], [13, 1, 0], [-12, -28, 3], [36, -17, 5], [-41, 12, -3], [13, 41, 0], [-13, 42, 0], [37, 40, 2], [-36, 40, 1], [31, -31, 4], [-36, -29, 0.5], [40, 12, 5]]) k.spawn(x, z, y);
    for (const [x, z, y] of [[0, -8, 0], [0, 9, 0], [0, -30, 3], [38, 0, 5], [-31, 5, -3], [2, 34, 0], [-29, 37, 1], [30, 30, 2]]) k.anchor(x, z, y);
    k.bounds(45.5);
  },
};
