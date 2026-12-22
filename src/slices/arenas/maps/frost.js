// Sector 3 — an arctic drill station at night. A frozen lake (slippery: slide
// for days) under a drill rig, warm-lit base modules to the north, an ice
// ridge west, a hangar east, a crashed shuttle south. Blizzards roll through.
export default {
  id: 'frost', name: 'FROSTBITE STATION', tag: 'Last signal: "It learned to like the cold."', half: 46, floorY: 0,
  weather: 'snow', volY: [-1, 19], bounce: [0.5, 0.55, 0.65], hazard: 'blizzard', ice: { x: 0, z: 0, r: 17 }, ground: 'snow',
  env: {
    sunDir: [0.35, 0.55, -0.6], sunCol: '#a9c8ff', sunInt: 2.3, hemi: ['#5f86c8', '#3a4a6a', 1.35], envInt: 0.7, exposure: 1.12, bloom: 0.55, bloomAt: 1.2, shafts: 0.12,
    fog: { color: '#2c4468', sun: '#86b4e8', density: 0.0095, falloff: 0.045 }, grade: { sat: 1.08, con: 1.08, vig: 0.42, tint: [0.97, 1, 1.05], lift: [0, 0.006, 0.02] },
    sky: { uTop: '#050b20', uMid: '#0d1f45', uHor: '#2f5380', uGnd: '#1a2a44', uSunC: '#cfe0ff', uSun: 0.5, uStars: 1.5, uAurora: 1.7, uAur: '#2bffa0', uCloudA: '#4a6a9a', uCloudB: '#142340', uCloud: 0.3 },
  },
  playerSpawn: { x: 0, y: 0, z: 24, yaw: 0 },
  build(k) {
    const S = 'station', D = 'stationdark', P = 'frostplate';
    k.deco(0, -0.5, 0, 150, 0.5, 150, 'snow', { ch: 0.01 });
    k.cyl(0, -0.4, 0, 17, 0.42, 'ice', { seg: 48, col: false });
    for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283 + k.r(-0.05, 0.05); k.rock(Math.cos(a) * 17.2, -0.1, Math.sin(a) * 17.2, k.r(0.5, 1.1), 'snow', { col: false, sy: 0.4, detail: 2 }); }

    // drill rig over the lake
    k.deck(0, 4.5, 0, 14, 14, P, { trim: 'hazard' });
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { k.box(sx * 6.2, 0, sz * 6.2, 1, 4, 1, D); k.box(sx * 6.2, 0, sz * 6.2, 2, 0.5, 2, D); }
    k.stairs(4, 0, 14.4, 3.4, 4.5, 'n', P, { slab: true, trim: 'hazard', len: 7.4 }); k.stairs(-4, 0, -14.4, 3.4, 4.5, 's', P, { slab: true, trim: 'hazard', len: 7.4 });
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box(sx * 2, 4.5, sz * 2, 0.45, 12, 0.45, D);
    for (let i = 0; i < 4; i++) { const y = 7.4 + i * 2.8; for (const s of [-1, 1]) { k.deco(0, y, s * 2, 4.4, 0.25, 0.25, D); k.deco(s * 2, y, 0, 0.25, 0.25, 4.4, D); k.deco(0, y - 1.4, s * 2, 5, 0.14, 0.14, D, { rz: 0.6 * (i % 2 ? 1 : -1) }); } }
    k.cyl(0, 0, 0, 0.55, 17, 'chrome', { seg: 12 }); k.cyl(0, 0, 0, 1.7, 0.5, D, { seg: 16, top: 1.2 }); k.glow(0, 16.6, 0, 1.4, 0.3, 1.4, '#ff3b3b', { power: 6, lit: 8 });
    for (const [x, z] of [[-1.4, 0], [1.4, 0], [0, 1.4], [0, -1.4]]) k.glow(x, 0.3, z, 0.4, 0.12, 0.4, '#ff8a2a', { power: 5 });
    k.light(0, 1.6, 0, '#ff7a2a', 15, 13); k.light(0, 7.5, 0, '#ffd9a0', 9, 11);
    for (const s of [-1, 1]) { k.glow(s * 4.5, 3.85, 0, 0.3, 0.12, 5, '#bfe4ff', { lit: 7, ly: -0.6, power: 4 }); k.box(s * 5, 4.5, -s * 4.4, 2.4, 1.1, 1.2, D); }

    // north base: two heated modules with doors, walkable roofs and a roof bridge
    module(k, -15, -34, 18, 12, [['s', 0], ['e', 0], ['w', -1]]); module(k, 17, -34, 15, 12, [['s', -2], ['w', 0], ['e', 1]]);
    k.deck(1, 4.6, -34, 14.6, 3.4, P, { trim: 'hazard' });
    k.stairs(-31.2, 0, -37, 3.6, 4.6, 'e', P, { trim: D, len: 7.2 }); k.stairs(31.7, 0, -31, 3.6, 4.6, 'w', P, { trim: D, len: 7.2 });
    dome(k, 17, 4.6, -35, 3); for (const [x, z] of [[-21, -31], [-9, -38], [22, -30]]) { k.box(x, 4.6, z, 2.4, 1.3, 1.8, D); k.glow(x, 5.2, z + 0.94, 1.4, 0.12, 0.05, '#8fe0ff', { power: 3 }); }
    k.lamp(-15, -25.5, 0, '#ffcf90'); k.lamp(12, -25.5, 0, '#ffcf90'); k.sign('HAB A', -20, 3.2, -27.55, 3, 0.9, 0, '#ffb25a'); k.sign('HAB B', 21, 3.2, -27.55, 3, 0.9, 0, '#6fd8ff');
    k.pad(1, 0, -29, 1, 4.6, -34, '#8fe0ff');

    // west: ice ridge in two terraces
    k.box(-37, 0, 2, 17, 3, 30, 'icerock', { ch: 0.5 }); k.deco(-37, 2.75, 2, 16.6, 0.32, 29.6, 'snow', { ch: 0.15 });
    k.box(-41, 0, 6, 9, 6, 16, 'icerock', { ch: 0.5 }); k.deco(-41, 5.75, 6, 8.7, 0.3, 15.7, 'snow', { ch: 0.15 });
    k.ramp(-34, 0, 24.6, 5, 3, 7.6, 'n', 'snow', { solid: true, thick: 1.4 }); k.ramp(-34, 0, -20.6, 5, 3, 7.6, 's', 'snow', { solid: true, thick: 1.4 }); k.ramp(-41, 3, -8, 4, 3, 6, 's', 'snow', { solid: true, thick: 1.2 });
    for (const [x, y, z, s] of [[-29.5, 0, 9, 2], [-29.8, 0, -8, 2.2], [-45, 3, -10, 3], [-44, 6, 12, 1.6], [-31, 3, 12, 1.1]]) k.rock(x, y, z, s, 'icerock');
    k.crystal(-33, 3, -7, 1.2, '#5fd8ff'); k.crystal(-38, 6, 1, 1, '#5fd8ff'); k.crystal(-24, 0, -20, 1.3, '#7fb0ff'); k.crystal(26, 0, 27, 1.2, '#5fd8ff');
    k.ramp(-28.6, 3, -1, 3.4, 1.5, 21.7, 'e', P, { thick: 0.35 }); for (const s of [-1, 1]) k.pipe([[-28.6, 4, -1 + s * 1.7], [-18, 4.6, -1 + s * 1.7], [-7, 5.5, -1 + s * 1.7]], 0.05, D);

    // east: hangar, open to the lake
    const hx = 35, hz = 5;
    k.box(hx, 0, hz - 12, 18, 7, 0.8, S); k.box(hx, 0, hz + 12, 18, 7, 0.8, S); k.box(hx + 9, 0, hz, 0.8, 7, 24, S);
    k.box(hx, 7, hz, 19, 0.6, 25, D); k.deco(hx, 7.6, hz, 18.4, 0.25, 24.4, 'snow', { ch: 0.1 });
    k.box(hx + 3, 0, hz + 4, 11, 1.5, 15, P, { ch: 0.06 }); k.stairs(hx - 5.1, 0, hz + 7, 4, 1.5, 'e', P); k.stairs(hx + 3, 0, hz - 6.2, 4, 1.5, 's', P, { len: 2.7 });
    k.deck(hx - 7, 4.8, hz, 3.4, 23, P, { trim: 'hazard' }); for (const z of [-10, 10]) k.box(hx - 7, 0, hz + z, 0.6, 4.3, 0.6, D); k.stairs(hx - 7, 0, hz - 20, 3, 4.8, 's', P, { slab: true, len: 8, trim: D });
    k.ramp(7, 4.5, 3, 3.4, 0.3, 19.4, 'e', P, { thick: 0.35 }); for (const s of [-1, 1]) k.pipe([[7, 5.5, 3 + s * 1.7], [17, 5.4, 3 + s * 1.7], [26.4, 5.8, 3 + s * 1.7]], 0.05, D);
    for (const z of [-7, 0, 7]) k.glow(hx + 1, 6.7, hz + z, 6, 0.1, 0.4, '#ffe2b0', { lit: 13, ly: -0.8, radius: 13, power: 5 });
    k.crate(hx + 6, hz + 8, 1.5, 1.6); k.crate(hx + 4.2, hz + 8.4, 1.5, 1.3, 0.4); k.box(hx + 5, 1.5, hz, 4, 1.2, 1.4, 'hazard'); k.pad(29, 0, -13, hx - 7, 4.8, hz - 6, '#8fe0ff'); k.sign('HANGAR 3', 25.8, 6.3, hz, 6, 1.1, -Math.PI / 2, '#ff9a3a');

    // south: crashed shuttle you can run along
    const g = new k.THREE.CapsuleGeometry(2.3, 13, 10, 22); g.rotateZ(Math.PI / 2); k.g(S).add(g, k.m4(-6, 1, 37, 0, 0.12, 0.05));
    k.col.add({ x: -6, y: 0, z: 37, w: 16, h: 3.1, d: 3.6, yaw: 0.12, tag: 'metal' }); k.box(-6, 3.05, 37, 13, 0.12, 2, D, { yaw: 0.12 }); k.box(-10, 0.6, 34, 6, 0.4, 3.2, D, { yaw: 0.5, rz: 0.12 });
    k.deco(-13.5, 2.4, 38, 3, 4.4, 0.4, S, { yaw: 0.12, rz: 0.4 }); k.glow(-6, 1.9, 34.62, 7, 0.24, 0.1, '#6fd8ff', { yaw: 0.12, lit: 8, lz: -1 }); k.ramp(8.4, 0, 35.6, 3, 3.1, 6.4, -Math.PI / 2 - 0.05, D, { thick: 0.3 });
    for (const [x, z] of [[-15, 33], [-1, 32.4]]) k.light(x, 0.8, z, '#ff6a2a', 9, 8); k.glow(-14.6, 0.05, 34, 0.9, 0.3, 0.7, '#ff7a2a', { power: 5 });
    k.box(24, 0, 37, 10, 2.8, 7, S, { ch: 0.1 }); k.stairs(14.6, 0, 37, 3.6, 2.8, 'e', P); k.deco(24, 2.7, 37, 10.3, 0.2, 7.3, 'snow'); k.box(27, 2.8, 35, 3, 1.1, 0.9, D); k.glow(24, 2, 33.45, 6, 0.14, 0.06, '#ffb25a', { lit: 7, lz: -0.8 });
    k.lamp(14, 27, 0, '#ffcf90'); k.lamp(-22, 29, 0, '#ffcf90'); k.lamp(-20, -20, 0, '#ffcf90'); k.lamp(22, -19, 0, '#ffcf90');

    for (const [x, z, w, d, y] of [[-7, 22, 4, 1.1, 0.1], [9, 23, 4, 1.1, -0.2], [-20, 13, 1.1, 4.4, 0.4], [20, -12, 4.4, 1.1, 0.4], [-19, -13, 4, 1.1, -0.4], [21, 18, 1.1, 4.4, 0.3], [1, -21, 4.5, 1.1, 0], [-30, 34, 4, 1.1, 0.4], [38, 26, 4, 1.1, 0]]) { k.cover(x, z, w, d, 0, 1.2, D, { yaw: y }); k.deco(x, 1.15, z, w + 0.1, 0.16, d + 0.1, 'snow', { yaw: y }); }
    for (const [x, z, s] of [[-38, -29, 2.6], [40, -20, 2.3], [-25, 40, 2], [39, 37, 2.6], [13, 14, 0.9], [-12, 12, 0.8], [-40, 36, 2.4], [10, 43, 1.8]]) k.rock(x, 0, z, s, 'icerock');
    for (const [x, z] of [[-24, 5], [22, -24], [31, -1], [-2, -25], [17, 32], [-20, 36], [40, 18.5]]) k.barrel(x, z, 0);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283, c = Math.cos(a), s = Math.sin(a), e = 51 / Math.max(Math.abs(c), Math.abs(s)); k.rock(c * e, k.r(0, 2), s * e, k.r(6, 9), 'icerock', { col: false, sy: k.r(0.8, 1.7) }); }
    for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; k.rock(Math.cos(a) * k.r(105, 150), -4, Math.sin(a) * k.r(105, 150), k.r(26, 46), 'icerock', { col: false, sy: k.r(0.7, 1.4) }); }

    for (const [x, z, y] of [[-42, -40, 0], [42, -41, 0], [-42, 40, 0], [42, 42, 0], [0, -42, 0], [2, 43, 0], [-24, -24, 0], [25, -14, 0], [38, 9, 1.5], [-38, -12, 3]]) k.spawn(x, z, y);
    for (const [x, z, y] of [[0, -21, 0], [4, 4, 4.5], [-15, -34, 0], [36, 10, 1.5], [-34, 6, 3], [-22, 22, 0], [18, 22, 0], [22, -20, 0], [-15, -36, 4.6]]) k.anchor(x, z, y);
    k.bounds(45.5);
  },
};
function module(k, x, z, w, d, doors) {
  const S = 'station', D = 'stationdark', h = 4.1, t = 0.6, dw = 3.4;
  for (const side of ['n', 's', 'e', 'w']) {
    const horiz = side === 'n' || side === 's', L = horiz ? w : d, sg = side === 's' || side === 'e' ? 1 : -1, door = doors.find((q) => q[0] === side);
    const wall = (o, len, y, hh) => { if (len > 0.05) k.box(x + (horiz ? o : sg * (w / 2 - t / 2)), y, z + (horiz ? sg * (d / 2 - t / 2) : o), horiz ? len : t, hh, horiz ? t : len, S, { ch: 0.05 }); };
    if (!door) { wall(0, L, 0, h); const o = 0; k.glow(x + (horiz ? o : sg * (w / 2 + 0.01)), 1.9, z + (horiz ? sg * (d / 2 + 0.01) : o), horiz ? 4 : 0.06, 0.8, horiz ? 0.06 : 4, '#ffc27a', { power: 1.6, lit: 7, lx: horiz ? 0 : sg * 1.4, lz: horiz ? sg * 1.4 : 0 }); continue; }
    const c = door[1], a = -L / 2, b = L / 2;
    wall((a + c - dw / 2) / 2, c - dw / 2 - a, 0, h); wall((b + c + dw / 2) / 2, b - c - dw / 2, 0, h); wall(c, dw, 2.9, h - 2.9);
    k.glow(x + (horiz ? c : sg * (w / 2 + 0.05)), 2.95, z + (horiz ? sg * (d / 2 + 0.05) : c), horiz ? dw : 0.08, 0.12, horiz ? 0.08 : dw, '#ffb25a', { power: 4 });
    k.light(x + (horiz ? c : sg * (w / 2 + 1)), 2.2, z + (horiz ? sg * (d / 2 + 1) : c), '#ffb870', 7, 9);
  }
  k.box(x, h, z, w + 0.8, 0.5, d + 0.8, D, { ch: 0.08 }); k.deco(x, h + 0.4, z, w, 0.14, d, 'snow'); k.deco(x, -0.02, z, w - 1, 0.06, d - 1, 'frostplate');
  k.glow(x, h - 0.16, z - 2, w * 0.5, 0.1, 0.4, '#ffe0b0', { lit: 15, ly: -0.8, radius: 13, power: 5 }); k.glow(x, h - 0.16, z + 2, w * 0.5, 0.1, 0.4, '#ffe0b0', { power: 5 });
  k.box(x - w * 0.27, 0, z - d * 0.2, 2.6, 1.2, 1.2, D); k.crate(x + w * 0.3, z - d * 0.27, 0, 1.3); k.box(x + w * 0.22, 0, z + d * 0.22, 1.2, 1.2, 2.4, D);
}
function dome(k, x, y, z, r) { const g = new k.THREE.SphereGeometry(r, 24, 12, 0, 6.2832, 0, 1.75); k.g('station').add(g, k.m4(x, y + 0.9, z)); k.cyl(x, y, z, r * 0.9, 1, 'stationdark', { seg: 20 }); k.col.add({ shape: 'cyl', x, y, z, r: r * 0.93, h: r + 0.7, tag: 'metal' }); }
