// Sector 2 — a foundry built over a lava field. The crucible island sits in a
// moat; a furnace hall, tank farm, crane yard and casting deck fill the
// corners. Every couple of minutes the lava SURGES: get off the ground.
export default {
  id: 'ember', name: 'EMBER FOUNDRY', tag: 'They forge themselves here. Break the mould.', half: 46, floorY: -2.4, lavaY: -1.15,
  weather: 'ash', volY: [-3, 18], bounce: [0.34, 0.2, 0.13], hazard: 'lava',
  env: {
    sunDir: [-0.55, 0.42, -0.45], sunCol: '#ffb98a', sunInt: 3.9, hemi: ['#7d78b4', '#6a3a28', 1.7], envInt: 0.6, exposure: 1.06, bloom: 0.5, bloomAt: 1.4, shafts: 0.5,
    fog: { color: '#4d3440', sun: '#ff8f52', density: 0.0085, falloff: 0.055 }, grade: { sat: 1.1, con: 1.1, vig: 0.42, tint: [1.03, 0.98, 0.95], lift: [0.012, 0.004, 0.012] },
    sky: { uTop: '#1b1430', uMid: '#5c2a3c', uHor: '#e2743f', uGnd: '#2a100c', uSunC: '#ffb070', uCloudA: '#ff9a5a', uCloudB: '#2c1418', uCloud: 0.72, uCloudH: 1.3 },
  },
  playerSpawn: { x: 0, y: 0, z: 27, yaw: 0 },
  build(k) {
    const S = 'slagfloor', I = 'iron', T = 'tread';
    k.liquid(0, -1.15, 0, 130, 130, 'lava');
    // ground slabs leave a moat (|x|,|z| < 15) and two channels
    const slab = (x, z, w, d) => { k.box(x, -3.4, z, w, 3.4, d, S, { ch: 0.04 }); k.deco(x, -0.32, z, w + 0.16, 0.24, d + 0.16, 'dark'); };
    slab(-15.5, -19, 61, 8); slab(30.5, -19, 31, 8); slab(0, -36.5, 92, 19); // north (channel z -27..-23 east side is filled left)
    slab(-15.5, -25, 61, 4);
    slab(15.5, 19, 61, 8); slab(-30.5, 19, 31, 8); slab(0, 36.5, 92, 19); slab(15.5, 25, 61, 4);
    slab(-30.5, 0, 31, 30); slab(30.5, 0, 31, 30);
    for (const [x, z] of [[21, -25], [38, -25], [-21, 25], [-38, 25]]) { k.box(x, -0.3, z, 4.5, 0.4, 5, T); k.rail(x - 2.2, z - 2.4, x - 2.2, z + 2.4, 0.1); k.rail(x + 2.2, z - 2.4, x + 2.2, z + 2.4, 0.1); }
    for (const [x, z, r] of [[0, 0, 20], [30, -25, 14], [-30, 25, 14], [10, 10, 9], [-10, -10, 9], [10, -10, 9], [-10, 10, 9], [42, -25, 9], [-42, 25, 9]]) k.light(x, -0.4, z, '#ff5a1c', 16, r);

    // crucible island
    k.cyl(0, -3, 0, 9, 5.5, I, { seg: 16 }); k.cyl(0, 2.35, 0, 9.3, 0.2, 'hazard', { seg: 16, col: false }); k.cyl(0, 2.42, 0, 8.8, 0.12, T, { seg: 16, col: false });
    for (const [x, z, d] of [[0, 15, 'n'], [0, -15, 's'], [15, 0, 'w'], [-15, 0, 'e']]) {
      k.stairs(x, 0, z, 5, 2.5, d, T, { len: 6.4, slab: true, trim: 'hazard' });
      for (const s of [-1, 1]) { const px = d === 'n' || d === 's'; k.box(x + (px ? s * 3.3 : 0), -3, z + (px ? 0 : s * 3.3), 1, 4.2, 1, 'dark'); k.glow(x + (px ? s * 3.3 : 0), 1.2, z + (px ? 0 : s * 3.3), 0.6, 0.18, 0.6, '#ff8a2a', { power: 4 }); }
    }
    // hanging crucible above the centre
    k.cyl(0, 9.5, 0, 2.2, 3, I, { seg: 16, top: 2.8 }); k.cyl(0, 12.3, 0, 2.5, 0.25, 'dark', { seg: 16, col: false }); k.glowGeo(new k.THREE.CircleGeometry(2.3, 20).rotateX(-Math.PI / 2), k.m4(0, 12.6, 0), '#ff7a20', 5);
    k.light(0, 8, 0, '#ff7a30', 14, 15);
    for (const s of [-1, 1]) k.pipe([[s * 2.6, 11.6, 0], [s * 3, 18, 0], [s * 3, 26, 0]], 0.12);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; k.box(Math.cos(a) * 6.2, 2.5, Math.sin(a) * 6.2, 2.8, 1.15, 0.8, I, { yaw: -a + Math.PI / 2 }); }

    // NW: furnace hall with a mezzanine
    const hx = -31, hz = -34;
    k.box(hx, 0, hz - 8.6, 20, 9, 0.9, 'brick'); k.box(hx - 10, 0, hz, 0.9, 9, 17, 'brick');
    k.box(hx - 7, 0, hz + 8.5, 6, 9, 0.9, 'brick'); k.box(hx + 7, 0, hz + 8.5, 6, 9, 0.9, 'brick'); k.box(hx, 4.6, hz + 8.5, 8, 4.4, 0.9, 'brick');
    k.box(hx + 10, 0, hz - 5.5, 0.9, 9, 6, 'brick'); k.box(hx + 10, 4.6, hz + 0.5, 0.9, 4.4, 6, 'brick'); k.box(hx + 10, 0, hz + 6, 0.9, 9, 5.5, 'brick');
    k.box(hx, 9, hz - 4, 21, 0.5, 10, 'rustcorr'); for (let i = -2; i <= 2; i++) k.deco(hx + i * 4.6, 8.5, hz, 0.4, 0.5, 17, 'dark');
    k.deck(hx - 1, 4.2, hz - 5.6, 17, 5, T, { trim: 'hazard' }); for (const x of [-37, -31, -25]) k.box(x, 0, hz - 3.6, 0.5, 3.7, 0.5, 'dark');
    k.stairs(hx - 7.8, 0, hz + 3.6, 3, 4.2, 'n', T, { len: 6.7, slab: true, trim: 'dark' }); k.rail(hx - 6, hz - 3.2, hx + 7.4, hz - 3.2, 4.2);
    k.box(hx, 0, hz - 7.4, 7, 3.4, 1.8, I); k.glow(hx, 0.8, hz - 6.46, 4, 1.7, 0.1, '#ff6a18', { lit: 24, lz: 1.6, radius: 15, power: 5 });
    k.glow(hx + 6, 7, hz - 8, 3, 0.2, 0.1, '#ffb060', { lit: 9, lz: 1.5 });
    k.box(hx + 3, 0, hz + 3, 4, 1.2, 1.2, I); k.crate(hx + 6, hz + 5); 

    // NE: tank farm with ring catwalks
    for (const [x, z] of [[23, -37], [36, -37]]) { k.cyl(x, 0, z, 4.2, 5.2, 'rustcorr', { seg: 26 }); k.cyl(x, 5.2, z, 4.4, 0.35, 'dark', { seg: 26 }); k.pipe([[x - 4.4, 0, z + 1], [x - 4.4, 6.2, z + 1], [x - 1, 6.2, z + 1]], 0.22); }
    k.deck(29.5, 5.55, -37, 6, 3.4, T, { trim: 'hazard' }); k.deck(29.5, 5.55, -33.6, 3.6, 4.6, T, { trim: 'hazard' }); k.stairs(29.5, 0, -22.8, 3.4, 5.55, 'n', T, { len: 8.6, slab: true, trim: 'dark' });
    k.glow(29.5, 4.7, -35, 2, 0.12, 0.3, '#ffb050', { lit: 9, ly: -0.6 });
    // E: smelter block with walkable roof
    k.box(36, 0, 2, 11, 4, 14, I, { ch: 0.12 }); k.stairs(36, 0, 15.2, 4, 4, 'n', T, { trim: 'hazard' }); k.box(39, 4, -2, 3, 2.6, 3, 'dark'); k.cyl(39.5, 4, 5, 1.2, 9, 'brick', { seg: 14 });
    k.box(32, 4, -3.4, 4, 1.05, 0.8, 'hazard'); k.box(31.2, 4, 5, 0.8, 1.05, 4, 'hazard');
    for (const z of [-2, 6]) k.glow(30.45, 1.4, z, 0.1, 0.9, 2.4, '#ff7a20', { lit: 10, lx: -1, power: 4 });
    k.pad(24, 0, 9, 34, 4, 4, '#ffb040');
    // W: high catwalk from the hall to the casting deck, with a mid stair
    k.deck(-26, 4.2, -9, 3.4, 33, T, { trim: 'hazard' }); k.deck(-26, 4.2, 18, 3.4, 21.2, T, { trim: 'hazard' });
    for (const z of [-20, -8, 4, 16]) { k.box(-26, 0, z, 0.7, 3.7, 0.7, 'dark'); k.glow(-26, 3.45, z + 0.5, 0.5, 0.1, 1.2, '#ffb050', { lit: 7, ly: -0.5, radius: 9 }); }
    k.stairs(-17.2, 0, -4, 3.4, 4.2, 'w', T, { len: 7.1, slab: true, trim: 'dark' }); k.rail(-27.6, -24, -27.6, 27, 4.2);
    k.box(-37, 0, -4, 7, 2.6, 8, I, { ch: 0.1 }); k.stairs(-37, 0, 4.1, 3, 2.6, 'n', T); k.cyl(-41, 0, 8, 1.4, 11, 'brick', { seg: 14 });

    // SW: casting deck and ladle
    k.box(-31, 0, 36, 22, 4.2, 10, 'brick', { ch: 0.1 }); k.deco(-31, 4.05, 36, 22.4, 0.22, 10.4, 'hazard'); k.deco(-31, 4.1, 36, 21.4, 0.2, 9.4, T);
    k.stairs(-13.4, 0, 37, 4.5, 4.2, 'w', T, { trim: 'hazard' }); k.cyl(-37, 4.2, 37, 1.9, 2.4, I, { seg: 16, top: 2.4 }); k.glowGeo(new k.THREE.CircleGeometry(2, 18).rotateX(-Math.PI / 2), k.m4(-37, 6.64, 37), '#ff7a20', 5); k.light(-37, 7.6, 37, '#ff7a30', 12, 12);
    k.box(-27, 4.3, 32, 4, 1.05, 0.8, I);
    // SE: container yard under the gantry crane
    k.container(20, 36, 0, 0.1); k.container(20.4, 36.2, 2.6, 0.12); k.container(30, 39, 0, 1.5); k.container(38.5, 30, 0, 0); k.container(27, 27, 0, 1.35);
    k.deck(26, 6.2, 33, 30, 3, T, { trim: 'hazard' }); for (const x of [12.5, 39.5]) for (const z of [31.5, 34.5]) k.box(x, 0, z, 0.7, 5.7, 0.7, 'dark');
    k.stairs(3.2, 0, 33, 3, 6.2, 'e', T, { len: 8, slab: true, trim: 'dark' }); k.pad(41, 0, 37, 37, 6.2, 33, '#ffb040'); k.box(26, 6.2, 34, 2.6, 2, 0.9, 'hazard');
    k.lamp(8, 22, 0, '#ffb060'); k.lamp(-10, 30, 0, '#ffb060'); k.lamp(-8, -30, 0, '#ffb060'); k.lamp(13, -32, 0, '#ffb060');

    for (const [x, z, w, d, y] of [[-6, 24, 4, 1.1, 0], [7, 27, 1.1, 4, 0], [-7, -21, 4, 1.1, 0.1], [9, -31, 4.5, 1.1, -0.2], [20, 18, 1.1, 5, 0], [-20, 16, 4, 1.1, 0], [20, -13, 4, 1.1, 0.3], [-34, 14, 4.5, 1.1, 0], [25, -17, 1.1, 4, 0], [-14, -31, 1.1, 4, 0]]) k.cover(x, z, w, d, 0, 1.2, I, { yaw: y, cap: 'hazard' });
    for (const [x, z] of [[-19, 20], [17, -20], [32, 22], [-12, -36], [5, 38], [-40, 18], [42, 14], [10, -40]]) k.barrel(x, z);
    k.crate(15, 24, 0, 1.4, 0.3); k.crate(16.6, 24.4, 0, 1.2, 0.8); k.crate(-19, -20, 0, 1.4, 0.5);
    // walls, stacks and volcanoes beyond
    for (const [x, z, w, d] of [[0, -46.6, 94, 1.6], [0, 46.6, 94, 1.6], [-46.6, 0, 1.6, 94], [46.6, 0, 1.6, 94]]) { k.box(x, -3, z, w, 9.5, d, 'rustcorr'); k.deco(x, 6.4, z, w + 0.3, 0.5, d + 0.3, 'dark'); }
    for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) { k.deco(i * 14, -1, s * 45.6, 0.9, 8, 0.9, 'dark'); k.deco(s * 45.6, -1, i * 14, 0.9, 8, 0.9, 'dark'); if (i % 2) { k.glow(i * 14, 5, s * 45.05, 0.5, 0.5, 0.1, '#ff8a3a', { lit: 6, lz: -s, power: 4 }); } }
    for (const [x, z, r, h] of [[-62, -60, 4, 34], [-52, -66, 3, 27], [64, -55, 4.5, 38], [60, 62, 3.4, 30], [-66, 40, 4, 32]]) { k.cyl(x, -4, z, r, h, 'brick', { seg: 16, top: r * 0.7, col: false }); k.glowGeo(new k.THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.5, 16), k.m4(x, h - 4, z), '#ff6a20', 4); }
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; k.rock(Math.cos(a) * k.r(80, 110), -6, Math.sin(a) * k.r(80, 110), k.r(16, 30), 'basalt', { col: false, sy: k.r(0.6, 1.3), detail: 3 }); }

    for (const [x, z, y] of [[-42, -20, 0], [42, -31, 0], [-42, 30, 0], [42, 42, 0], [0, -42, 0], [6, 43, 0], [42, -10, 0], [-42, 1, 0], [-22, -40, 0], [16, 42, 0]]) k.spawn(x, z, y);
    for (const [x, z, y] of [[0, -31, 0], [0, 4, 2.5], [-31, -30, 0], [23, -14, 0], [-32, 17, 0], [10, 22, 0], [-26, 36, 4.2], [34, 6, 4], [33, 20, 0]]) k.anchor(x, z, y);
    k.bounds(45.4);
  },
};
