// Sector 1 — jungle ruins around an ancient relay. A stepped temple with a
// tunnel cross underneath, a giant tree and a broken tower, all linked by
// high bridges into one loop. A shallow canal splits off the south bank.
export default {
  id: 'verdant', name: 'VERDANT RELAY', tag: 'The jungle took it back. Now the machines want it.', half: 46, floorY: -1.6,
  weather: 'pollen', volY: [-3, 18], bounce: [0.32, 0.4, 0.2],
  env: {
    sunDir: [0.52, 0.62, 0.42], sunCol: '#ffe2b0', sunInt: 5.2, hemi: ['#a9d4ff', '#4a5a2c', 1.25], envInt: 0.75, exposure: 0.92, bloom: 0.4, bloomAt: 1.5, shafts: 0.42,
    fog: { color: '#9fc3c9', sun: '#ffe9b8', density: 0.0055, falloff: 0.06 }, grade: { sat: 1.16, con: 1.06, vig: 0.32, tint: [1.02, 1, 0.97] },
    sky: { uTop: '#1f5fb8', uMid: '#5fa8e6', uHor: '#cfe6e4', uGnd: '#4f6a48', uSunC: '#ffdf9e', uCloudA: '#ffffff', uCloudB: '#8fa9c4', uCloud: 0.62, uCloudH: 0.9, uBoost: 1.05 },
    liquid: ['#0b3f3c', '#a6dbe6'],
  },
  playerSpawn: { x: 0, y: 0, z: 13, yaw: 0 },
  build(k) {
    const R = 'ruin', F = 'ruinfloor';
    // ground: north block, south bank, canal between (z 20..26)
    k.box(0, -3, -15.5, 104, 3, 71, 'jungle', { ch: 0.02 });
    k.box(0, -3, 41, 104, 3, 30, 'jungle', { ch: 0.02 });
    k.deco(0, -1.9, 23, 104, 0.3, 8, 'ruinfloor');
    k.liquid(0, -0.62, 23, 104, 6.4, 'water');
    for (const s of [-1, 1]) for (let x = -46; x <= 46; x += 5.2) if (k.rng() > 0.2) k.deco(x, -0.5, 23 + s * 3.05, 4.9, 0.62, 0.7, R, { yaw: k.r(-0.03, 0.03) });
    for (const x of [-24, 0, 24]) {
      k.box(x, -0.55, 23, 5, 0.7, 7.4, F);
      for (const s of [-1, 1]) { k.box(x + s * 2.5, 0.1, 23, 0.5, 0.75, 7, R); for (const e of [-1, 1]) k.pillar(x + s * 2.6, 23 + e * 3.7, 0, 1.7, 0.4, R); }
    }
    for (const x of [-37, 37]) k.ramp(x, -1.6, 21.5, 4, 1.6, 4.5, 'n', F, { solid: true });

    // flagstone paths
    for (const [x, z, w, d] of [[0, 13, 6, 13], [0, -27, 6, 9], [-20, -8, 11, 5], [20, -8, 11, 5], [0, 31, 6, 9]]) k.deco(x, -0.14, z, w, 0.2, d, F);

    // temple: four corner blocks leave a cross tunnel at ground level
    const cz = -8;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { k.box(sx * 7.5, 0, cz + sz * 7.5, 11, 2.8, 11, R, { ch: 0.12 }); k.deco(sx * 7.5, 0, cz + sz * 7.5, 11.5, 0.5, 11.5, R); }
    k.box(0, 2.8, cz, 26.6, 0.6, 26.6, F, { ch: 0.1 });
    for (const [x, z] of [[0, 5.3], [0, -21.3]]) for (const s of [-1, 1]) k.pillar(s * 2.2, z, 0, 2.8, 0.42);
    k.light(0, 1.6, cz, '#48e0c0', 5, 12); k.light(0, 1.8, cz + 9, '#ffb060', 4, 8); k.light(0, 1.8, cz - 9, '#ffb060', 4, 8);
    for (const [x, z] of [[-1.8, cz - 6], [1.8, cz + 6]]) k.crystal(x, 0, z, 0.7, '#39e6b4', 4);
    k.stairs(8.5, 0, 10.3, 5, 3.4, 'n', F, { trim: R }); k.stairs(-8.5, 0, -26.3, 5, 3.4, 's', F, { trim: R });
    k.stairs(18.3, 0, -1, 5, 3.4, 'w', F, { trim: R }); k.stairs(-18.3, 0, -16, 5, 3.4, 'e', F, { trim: R });
    // upper tier with the relay core
    k.box(0, 3.4, cz, 12, 2.6, 12, R, { ch: 0.12 }); k.deco(0, 5.7, cz, 12.6, 0.4, 12.6, F);
    k.stairs(10.1, 3.4, cz, 4, 2.6, 'w', F, { trim: R }); k.stairs(-10.1, 3.4, cz, 4, 2.6, 'e', F, { trim: R });
    k.cyl(0, 6, cz, 1.7, 0.6, 'relaymetal', { seg: 10 }); k.cyl(0, 6.6, cz, 0.8, 5.4, 'relaymetal', { seg: 8, top: 0.45 });
    for (let i = 0; i < 4; i++) k.glow(0, 7.4 + i * 1.15, cz, 1.9 - i * 0.24, 0.14, 1.9 - i * 0.24, '#3dffc8', { power: 3, yaw: i * 0.4 });
    k.light(0, 9, cz, '#3dffc8', 14, 15);
    for (const [sx, sz, h] of [[-1, -1, 4.2], [1, -1, 2.1], [-1, 1, 1.5], [1, 1, 4.6]]) { k.pillar(sx * 5, cz + sz * 5, 6, h, 0.5); k.pillar(sx * 11.7, cz + sz * 11.7, 3.4, h * 0.7 + 1, 0.55); }
    for (const [x, z, w, d] of [[-4, 3.6, 4, 0.7], [4.2, -20.4, 4, 0.7], [12.4, -14, 0.7, 5], [-12.4, -3, 0.7, 4]]) k.box(x, 3.4, z, w, 1, d, R);

    // north gallery: a colonnade with one broken gap
    for (const [x, w] of [[-12, 28], [16.5, 19]]) {
      k.box(x, 3.3, -36.5, w, 0.7, 7, F, { ch: 0.1 });
      for (let i = 0; i <= w / 6.5; i++) k.pillar(x - w / 2 + 1 + i * ((w - 2) / Math.floor(w / 6.5)), -33.8, 0, 3.3, 0.6);
      k.deco(x, 4, -33.3, w, 0.35, 0.5, R);
    }
    k.stairs(-32.2, 0, -36.5, 5, 4, 'e', F, { trim: R }); k.stairs(32.2, 0, -36.5, 5, 4, 'w', F, { trim: R });
    for (const [x, h] of [[-22, 4], [-13, 5], [-5, 3], [11, 4.4], [21, 5]]) k.pillar(x, -39.4, 4, h, 0.5);
    k.box(-17, 4, -34.2, 4, 1, 0.7, R); k.box(15, 4, -34.2, 5, 1, 0.7, R);
    k.pad(0, 0, -29.5, -4, 4, -36.5, '#6dff9a');

    // broken tower, east
    const tx = 32, tz = -10;
    for (const [a, b] of [[-5.4, -5.4], [5.4, -5.4], [-5.4, 5.4], [5.4, 5.4]]) k.box(tx + a, 0, tz + b, 1.2, 3.5, 1.2, R);
    k.box(tx, 3.4, tz, 12, 0.6, 12, F, { ch: 0.08 });
    k.stairs(29, 0, 2.3, 4, 4, 'n', F, { trim: R });
    k.box(tx, 7.4, tz - 3, 12, 0.6, 6, F, { ch: 0.08 });
    k.stairs(36.2, 4, tz + 5.9, 2.6, 4, 'n', F, { len: 5.9, slab: true, trim: R });
    k.box(tx, 4, tz - 5.7, 12, 3.4, 0.6, R); k.box(tx, 8, tz - 5.7, 12, 2.6, 0.6, R); k.box(tx - 5.7, 4, tz - 3, 0.6, 3.4, 2.4, R); k.box(tx + 5.7, 4, tz - 3, 0.6, 5.2, 5, R);
    k.box(tx - 5.7, 8, tz - 4, 0.6, 1.4, 3, R); k.box(tx - 5.7, 4, tz + 4.5, 0.6, 1, 3, R);
    k.light(tx, 2.4, tz, '#ffb060', 6, 9); k.light(tx, 6, tz - 3, '#ffb060', 5, 8);
    // giant tree, west
    const gx = -32, gz = -6;
    k.cyl(gx, 0, gz, 2.1, 24, 'bark', { seg: 18, top: 1.3 });
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.35; k.deco(gx + Math.cos(a) * 2.6, -0.5, gz + Math.sin(a) * 2.6, 0.9, 2.4, 2.6, 'bark', { yaw: -a + Math.PI / 2, rx: 0.5, ch: 0.3 }); }
    for (let i = 0; i < 9; i++) { const a = i * 0.7, d = i % 2 ? 7.5 : 4.5; k.foliage(gx + Math.cos(a) * d, 17 + (i % 3) * 2.4, gz + Math.sin(a) * d, 3.6, ['#3f7a26', '#5b9a30', '#2f6420'][i % 3], 90); }
    k.box(gx, 4, gz, 11, 0.5, 11, 'crate', { ch: 0.05, tag: 'wood' });
    for (const s of [-1, 1]) { k.box(gx + s * 5, 0, gz + 5, 0.4, 4, 0.4, 'bark'); k.box(gx + s * 5, 0, gz - 5, 0.4, 4, 0.4, 'bark'); }
    k.stairs(gx, 0, gz + 12.6, 3.6, 4.5, 'n', 'crate', { slab: true, trim: 'bark' });
    k.rail(gx - 5.4, gz - 5.4, gx - 5.4, gz + 5.4, 4.5, 'bark'); k.rail(gx - 5.4, gz - 5.4, gx + 5.4, gz - 5.4, 4.5, 'bark');
    k.light(gx + 3, 3, gz + 3, '#ffcc70', 5, 9);
    // high bridges temple <-> tree and tower
    k.ramp(-13.2, 3.4, -6, 3, 1.1, 13.4, 'w', 'crate', { thick: 0.3 }); k.ramp(13.2, 3.4, -11, 3, 0.6, 12.9, 'e', 'crate', { thick: 0.3 });
    for (const s of [-1, 1]) { k.pipe([[-13.2, 4.3, -6 + s * 1.5], [-20, 4.4, -6 + s * 1.5], [-26.6, 5.5, -6 + s * 1.5]], 0.05, 'bark'); k.pipe([[13.2, 4.3, -11 + s * 1.5], [20, 4.3, -11 + s * 1.5], [26, 4.9, -11 + s * 1.5]], 0.05, 'bark'); }

    // south bank: relay dish and hut
    k.box(0, 0, 38.5, 17, 2.2, 9, F, { ch: 0.12 }); k.stairs(-12, 0, 38, 5, 2.2, 'e', F, { trim: R }); k.stairs(12, 0, 38, 5, 2.2, 'w', F, { trim: R });
    k.cyl(0, 2.2, 40, 0.9, 2.6, 'relaymetal', { seg: 10 }); dish(k, 0, 6.2, 40, 3.4);
    k.box(-5, 2.2, 34.6, 4, 1, 0.8, R); k.box(5, 2.2, 34.6, 4, 1, 0.8, R);
    k.box(-28, 0, 37, 9, 3.6, 8, 'relaymetal', { ch: 0.12 }); k.stairs(-17.9, 0, 37, 4, 3.6, 'w', 'relaymetal', { trim: 'dark' });
    k.glow(-28, 2.7, 32.95, 6, 0.12, 0.08, '#3dffc8', { lit: 6, lz: -0.8 }); k.sign('RELAY 01', -28, 1.6, 32.9, 4, 1, Math.PI, '#3dffc8');
    k.box(-31.5, 3.6, 37, 1.6, 1.1, 3, 'dark'); k.pad(28, 0, 33, 28, 0, 14, '#6dff9a');
    k.box(29, 0, 40, 7, 1.3, 1.2, R, { yaw: 0.3 }); k.box(22, 0, 37, 1.2, 2.4, 5, R, { yaw: -0.2 });

    // field cover: fallen masonry and boulders on the lanes between landmarks
    for (const [x, z, w, d, h, y] of [[-17, 9, 5, 1.1, 1.3, 0.35], [17, 13, 5, 1.1, 1.3, -0.4], [-24, -25, 1.1, 6, 1.6, 0.2], [23, -26, 5.5, 1.1, 1.2, 0.3], [-9, 16, 1.1, 3.6, 1.2, 0], [39, 8, 5, 1.1, 1.5, 0.7], [-40, 12, 1.1, 5, 1.4, 0.3], [12, -28, 1.1, 4, 2, 0], [23, 3, 1.1, 4, 1.2, 0.1], [-22, 1, 4, 1.1, 1.2, -0.2]]) k.box(x, 0, z, w, h, d, R, { yaw: y, ch: 0.12 });
    for (const [x, z, s] of [[-39, -24, 2.6], [39, -27, 2.4], [40, 15, 2], [-23, 15, 1.7], [14, 17.2, 1.3], [-41, 1, 2], [21, -18, 1.4], [-14, -29, 1.3], [38, 31, 2.4], [-40, 31, 2.2], [13, 31, 1.4]]) k.rock(x, 0, z, s, 'cliff');
    for (const [x, z] of [[-26, 13], [26, -22], [18, 33], [-36, -30], [37, 3], [-12, 32]]) k.barrel(x, z);

    // cliffs, jungle wall and canopy
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * 6.283, c = Math.cos(a), s = Math.sin(a), e = 50 / Math.max(Math.abs(c), Math.abs(s)), x = c * e + k.r(-1, 1), z = s * e + k.r(-1, 1);
      if (Math.abs(z - 23) < 4.5) continue;
      k.rock(x, k.r(1, 3), z, k.r(6, 8.5), 'cliff', { sy: k.r(0.9, 1.5), col: false });
      if (i % 2) k.foliage(x * 0.96, k.r(8, 11), z * 0.96, k.r(2, 3.4), i % 4 ? '#3c7424' : '#588f2e', 60);
    }
    for (const [x, z, h] of [[-42, -42, 15], [-20, -43, 12], [43, -41, 16], [43, -1, 13], [-43, 17, 12], [-43, 42, 15], [14, 43.5, 12], [43, 43, 14], [-13, 43.5, 11], [28, -43, 13], [41, 20.5, 10], [-29, 29, 9], [24, 14.5, 9]]) k.tree(x, z, 0, h);
    for (let i = 0; i < 95; i++) {
      const x = k.r(-44, 44), z = k.r(-44, 44);
      if (Math.abs(z - 23) < 3.6 || k.col.blocked(x, 0, z, 0.7, 2) || k.col.groundAt(x, z, 0.2, 0.3, 0.3) > 0.05 || Math.hypot(x, z - 13) < 4) continue;
      k.fern(x, z, 0, k.r(0.7, 1.35), i % 3 ? '#4f8f2c' : '#6da63a');
    }
    for (const [x, y, z, l] of [[-6, 3.3, -33, 2.4], [6, 2.9, 5.5, 1.8], [-10, 2.8, 5.5, 1.5], [24, 3.4, -33, 2], [-13, 2.8, -13, 1.6], [13.2, 2.8, -16, 2], [26.2, 3.5, -7, 2.2], [-3, 6, -1.8, 2], [4, 6, -14.2, 1.7], [31, 7.5, -6.8, 2.4], [-27, 4, -2, 2.4], [-37, 4, -9, 2.6]]) k.vine(x, y, z, l);
    k.grass(11000, (x, z) => Math.abs(z - 23) > 3.4 && !(Math.abs(x) < 3 && z > 6 && z < 20), ['#4c7a22', '#7da33a'], 0.55);

    for (const [x, z, y] of [[-41, -40, 0], [41, -40, 0], [-41, 7, 0], [42, 12, 0], [-41, 39, 0], [41, 39, 0], [0, -30, 0], [0, 43, 2.2], [-20, -38, 4], [24, -38, 4]]) k.spawn(x, z, y);
    for (const [x, z, y] of [[0, 14.5, 0], [-22, -14, 0], [22, -20, 0], [32, -7, 4], [-20, 13, 0], [14, 36, 0], [0, -30, 0], [10, -14, 3.4], [-28, 37, 3.6]]) k.anchor(x, z, y);
    k.bounds(45.5);
  },
};

function dish(k, x, y, z, r) {
  const T = k.THREE, g = new T.SphereGeometry(r, 28, 10, 0, Math.PI * 2, 0, 0.95);
  g.translate(0, -r * 0.6, 0); g.rotateX(Math.PI);
  k.g('relaymetal').add(g, k.m4(x, y, z, 0.75, Math.PI, 0));
  const h = g.clone(); h.index.array.reverse(); const N = h.attributes.normal; for (let i = 0; i < N.array.length; i++) N.array[i] *= -1;
  k.g('relaymetal').add(h, k.m4(x, y - 0.06, z, 0.75, Math.PI, 0));
  k.glow(x, y + 1.6, z - 1.7, 0.4, 0.4, 0.4, '#3dffc8', { power: 4 });
}
