import * as THREE from 'three';
import { Geo, chamferBox, mat4 } from '../../core/geo.js';
import { patch, U, FOG_GLSL } from '../../core/gfx.js';
import { DEFS } from './textures.js';

// Level kit. Calls place visuals and collision together, so what you see is
// what you hit. All geometry of one material merges into one mesh.
//
// Directions: 'n' = -z, 's' = +z, 'e' = +x, 'w' = -x.

export const YAW = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };
const SURF = {
  ruin: 'stone', ruinfloor: 'stone', cliff: 'stone', jungle: 'dirt', bark: 'wood', relaymetal: 'metal', basalt: 'stone', slagfloor: 'stone', iron: 'metal', tread: 'metal', rustcorr: 'metal',
  hazard: 'metal', brick: 'stone', snow: 'snow', ice: 'ice', icerock: 'snow', station: 'metal', stationdark: 'metal', frostplate: 'metal', roof: 'stone', towerwall: 'metal', neonpanel: 'metal', chrome: 'metal',
  hull: 'metal', hexfloor: 'metal', gold: 'metal', obsidian: 'stone', concrete: 'stone', dark: 'metal', crate: 'wood',
};

export class Kit {
  constructor(world, lab, group) {
    this.world = world; this.col = world.col; this.lab = lab; this.group = group;
    this.geos = new Map(); this.lights = []; this.glows = new Map(); this.inst = new Map();
    this.leaf = new Geo({ extra: ['color', 'aSurf', 'aWind'] });
    this.rng = mulberry(7);
  }
  r(a = 0, b = 1) { return a + this.rng() * (b - a); }
  g(mat) {
    if (!this.geos.has(mat)) this.geos.set(mat, new Geo({ uv: 1 / DEFS[mat].size }));
    return this.geos.get(mat);
  }

  // ---- primitives (y = bottom) ----
  box(x, y, z, w, h, d, mat = 'concrete', o = {}) {
    if (!o.noVis) this.g(mat).add(chamferBox(w, h, d, o.ch ?? Math.min(0.06, h * 0.2)), mat4(x, y + h / 2, z, o.rx || 0, o.yaw || 0, o.rz || 0));
    if (o.col !== false) return this.col.add({ x, y, z, w, h, d, yaw: o.yaw || 0, tag: o.tag || SURF[mat] || 'stone', shot: o.shot ?? true, walk: o.walk ?? true });
    return null;
  }
  // decor only
  deco(x, y, z, w, h, d, mat, o = {}) { return this.box(x, y, z, w, h, d, mat, { ...o, col: false }); }
  cyl(x, y, z, r, h, mat = 'concrete', o = {}) {
    const g = new THREE.CylinderGeometry((o.top ?? r), r, h, o.seg || 20, 1);
    cylUV(g, r, h, DEFS[mat].size);
    this.g(mat).add(g, mat4(x, y + h / 2, z, o.rx || 0, o.yaw || 0, o.rz || 0));
    if (o.col !== false) this.col.add({ shape: 'cyl', x, y, z, r: Math.max(r, o.top ?? r), h, tag: SURF[mat] || 'stone' });
  }
  invisible(x, y, z, w, h, d, o = {}) { this.col.add({ x, y, z, w, h, d, yaw: o.yaw || 0, shot: false }); }
  // stairs rise from (x, y, z) toward dir. len defaults to a comfortable slope
  stairs(x, y, z, w, h, dir, mat = 'concrete', o = {}) {
    const len = o.len || h * 1.55, yaw = typeof dir === 'number' ? dir : YAW[dir], s = Math.sin(yaw), c = Math.cos(yaw);
    const n = Math.max(1, Math.round(h / 0.32)), sh = h / n, sd = len / n;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) * sd, top = (i + 1) * sh, bot = o.slab ? Math.max(0, top - 0.42) : 0;
      this.g(mat).add(chamferBox(w, top - bot, sd + 0.02, 0.025), mat4(x + s * t, y + (top + bot) / 2, z + c * t, 0, yaw, 0));
    }
    this.col.add({ shape: 'ramp', x: x + (s * len) / 2, y, z: z + (c * len) / 2, w, h, d: len, yaw, slab: o.slab ? 0.6 : 0, tag: SURF[mat] || 'stone' });
    // side stringers
    if (o.sides !== false) for (const e of [-1, 1]) {
      const a = Math.atan2(h, len), L = Math.hypot(h, len);
      this.g(o.trim || mat).add(chamferBox(0.16, 0.34, L, 0.03), mat4(x + (s * len) / 2 + c * e * (w / 2 + 0.04), y + h / 2 + 0.1, z + (c * len) / 2 - s * e * (w / 2 + 0.04), -a, yaw, 0));
    }
  }
  ramp(x, y, z, w, h, len, dir, mat = 'concrete', o = {}) {
    const yaw = typeof dir === 'number' ? dir : YAW[dir], s = Math.sin(yaw), c = Math.cos(yaw), L = Math.hypot(h, len), a = Math.atan2(h, len), t = o.thick || 0.4;
    this.g(mat).add(chamferBox(w, t, L, 0.04), mat4(x + (s * len) / 2 + s * Math.sin(a) * t / 2, y + h / 2 - Math.cos(a) * t / 2, z + (c * len) / 2 + c * Math.sin(a) * t / 2, -a, yaw, 0));
    this.col.add({ shape: 'ramp', x: x + (s * len) / 2, y, z: z + (c * len) / 2, w, h, d: len, yaw, slab: o.solid ? 0 : t, tag: SURF[mat] || 'stone' });
  }
  // raised deck: slab + trim, optional legs. top surface at y
  deck(x, y, z, w, d, mat, o = {}) {
    const t = o.t || 0.5;
    this.box(x, y - t, z, w, t, d, mat, { yaw: o.yaw });
    if (o.trim) {
      const yaw = o.yaw || 0, s = Math.sin(yaw), c = Math.cos(yaw);
      for (const [lx, lz, lw, ld] of [[0, d / 2, w + 0.2, 0.14], [0, -d / 2, w + 0.2, 0.14], [w / 2, 0, 0.14, d + 0.2], [-w / 2, 0, 0.14, d + 0.2]])
        this.deco(x + lx * c + lz * s, y - t - 0.1, z - lx * s + lz * c, lw, t + 0.14, ld, o.trim, { yaw });
    }
    if (o.legs) {
      const base = o.base ?? 0, m = 0.6;
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.box(x + sx * (w / 2 - m), base, z + sz * (d / 2 - m), 0.6, y - t - base, 0.6, o.legs);
    }
  }
  // waist-high railing between two points (blocks walking, you can shoot over)
  rail(x0, z0, x1, z1, y, mat = 'dark', o = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = o.h || 1;
    const g = this.g(mat);
    g.add(chamferBox(0.09, 0.09, L, 0.02), mat4(cx, y + h, cz, 0, yaw)); g.add(chamferBox(0.05, 0.05, L, 0.01), mat4(cx, y + h * 0.52, cz, 0, yaw));
    const n = Math.max(1, Math.round(L / 2));
    for (let i = 0; i <= n; i++) g.add(chamferBox(0.08, h, 0.08, 0.015), mat4(x0 + ((x1 - x0) * i) / n, y + h / 2, z0 + ((z1 - z0) * i) / n, 0, yaw));
    this.col.add({ x: cx, y, z: cz, w: 0.14, h, d: L, yaw, shot: false, tag: 'metal' });
  }
  // low cover wall
  cover(x, z, w, d, y = 0, h = 1.15, mat = 'concrete', o = {}) {
    this.box(x, y, z, w, h, d, mat, { yaw: o.yaw, ch: 0.08 });
    if (o.cap) this.deco(x, y + h, z, w + 0.12, 0.12, d + 0.12, o.cap, { yaw: o.yaw });
  }
  pillar(x, z, y, h, r = 0.7, mat = 'ruin', o = {}) {
    this.cyl(x, y, z, r, h, mat, { seg: 14, top: r * 0.9 });
    this.deco(x, y, z, r * 2.7, 0.4, r * 2.7, mat); this.deco(x, y + h - 0.4, z, r * 2.6, 0.45, r * 2.6, mat);
  }
  // ---- light & glow ----
  light(x, y, z, color, intensity = 6, radius = 11) { this.lights.push({ x, y, z, color, intensity, radius }); }
  // emissive bar; lit: also bake a lamp there
  glow(x, y, z, w, h, d, color, o = {}) {
    const key = `${color}|${o.power ?? 3}`;
    if (!this.glows.has(key)) this.glows.set(key, new Geo());
    this.glows.get(key).add(chamferBox(w, h, d, 0.01), mat4(x, y + h / 2, z, o.rx || 0, o.yaw || 0, o.rz || 0));
    if (o.lit) this.light(x + (o.lx || 0), y + (o.ly ?? 0.3), z + (o.lz || 0), color, o.lit, o.radius || 11);
  }
  glowGeo(geo, m, color, power = 3) {
    const key = `${color}|${power}`;
    if (!this.glows.has(key)) this.glows.set(key, new Geo());
    this.glows.get(key).add(geo, m);
  }
  lamp(x, z, y, color, o = {}) {
    const h = o.h || 4.5, mat = o.mat || 'dark';
    this.cyl(x, y, z, 0.11, h, mat, { seg: 8 });
    this.deco(x, y, z, 0.5, 0.25, 0.5, mat);
    this.deco(x + 0.35, y + h - 0.05, z, 1, 0.12, 0.34, mat);
    this.glow(x + 0.45, y + h - 0.12, z, 0.7, 0.07, 0.24, color, { lit: o.lit ?? 9, ly: -0.5, radius: o.radius || 13, power: 5 });
  }
  pipe(points, r, mat = 'dark', col = false) {
    const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.05);
    const len = c.getLength(), g = new THREE.TubeGeometry(c, Math.max(6, Math.round(len * 1.2)), r, 10);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / DEFS[mat].size, uv.getY(i));
    g.userData.keepUv = true;
    this.g(mat).add(g);
    for (let i = 0; i < points.length; i++) { const p = points[i]; this.g(mat).add(chamferBox(r * 2.6, r * 2.6, r * 2.6, r * 0.5), mat4(...p)); }
    if (col) for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      if (Math.abs(a[1] - b[1]) > 0.1) { this.col.add({ shape: 'cyl', x: a[0], z: a[2], y: Math.min(a[1], b[1]), h: Math.abs(a[1] - b[1]), r, tag: 'metal' }); continue; }
      this.col.add({ x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, y: a[1] - r, h: r * 2, w: r * 2, d: Math.hypot(b[0] - a[0], b[2] - a[2]) + r, yaw: Math.atan2(b[0] - a[0], b[2] - a[2]), tag: 'metal' });
    }
  }
  // ---- nature ----
  // squashed noisy rock; collision is a cylinder unless col is false
  rock(x, y, z, s, mat = 'cliff', o = {}) {
    const g = new THREE.IcosahedronGeometry(1, o.detail ?? 3), P = g.attributes.position, sd = this.r(0, 99);
    for (let i = 0; i < P.count; i++) {
      const a = P.getX(i), b = P.getY(i), c = P.getZ(i);
      const n = 0.78 + 0.22 * Math.sin(a * 2.7 + sd) * Math.cos(c * 3.1 + sd * 2) + 0.16 * Math.sin(b * 5.3 + a * 4.1 + sd) + 0.07 * Math.sin(c * 11 + b * 9 + sd);
      P.setXYZ(i, a * n, b * n, c * n);
    }
    g.computeVertexNormals();
    smooth(g);
    const sx = o.sx || 1, sy = o.sy || 0.75, sz = o.sz || 1;
    this.g(mat).add(g, mat4(x, y, z, 0, o.yaw ?? this.r(0, 6), 0, s * sx, s * sy, s * sz));
    if (o.col !== false) this.col.add({ shape: 'cyl', x, y: y - s, z, r: s * 0.82 * Math.max(sx, sz) * 0.95, h: s + s * sy * 0.78, tag: SURF[mat] });
  }
  tree(x, z, y = 0, h = 9, o = {}) {
    const lean = this.r(-0.6, 0.6), r = o.r || h * 0.055;
    const c = new THREE.CatmullRomCurve3([[x, y - 0.3, z], [x + lean * 0.4, y + h * 0.35, z + lean * 0.3], [x + lean * 1.3, y + h * 0.7, z - lean * 0.5], [x + lean * 1.6, y + h, z - lean * 0.2]].map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(c, 14, r, 9), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { // taper + root flare
      const t = Math.floor(i / 10) / 14, q = c.getPointAt(Math.min(1, t)), k = (1 - t * 0.65) * (1 + Math.max(0, 0.18 - t) * 5);
      P.setXYZ(i, q.x + (P.getX(i) - q.x) * k, P.getY(i), q.z + (P.getZ(i) - q.z) * k);
    }
    g.computeVertexNormals();
    { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * h / 4); g.userData.keepUv = true; }
    this.g('bark').add(g);
    this.col.add({ shape: 'cyl', x, y, z, r: r * 1.35, h: h * 0.8, tag: 'wood' });
    const top = [x + lean * 1.6, y + h, z - lean * 0.2], cols = o.leaf || ['#3f7a26', '#5b9a30', '#2f6420'];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28 + this.r(0, 0.6), d = i ? h * this.r(0.14, 0.27) : 0, yy = this.r(-0.16, 0.1) * h + (i ? 0 : h * 0.1);
      this.foliage(top[0] + Math.cos(a) * d, top[1] + yy, top[2] + Math.sin(a) * d, h * this.r(0.15, 0.22), cols[i % cols.length]);
    }
  }
  // leaf cluster: many crossed leaf cards with rounded normals
  foliage(x, y, z, s, color, n = 46) {
    const c = new THREE.Color(color), L = this.leaf;
    for (let i = 0; i < n; i++) {
      const u = this.r(-0.75, 1), a = this.r(0, 6.283), q = Math.sqrt(1 - u * u), rr = s * this.r(0.72, 1.05), nx = q * Math.cos(a), ny = u, nz = q * Math.sin(a);
      const v = this.r(0.65, 1.25);
      L.color = [c.r * v, c.g * v, c.b * v * 0.9]; L.s = [0.75, 0, 0]; L.w = (px, py) => Math.min(1, (py - (y - s)) / s * 0.6 + 0.2);
      leafCard(L, x + nx * rr, y + ny * rr * 0.8, z + nz * rr, s * this.r(0.34, 0.5), nx, ny, nz, this.r(0, 6.28));
    }
  }
  fern(x, z, y = 0, s = 1, color = '#4f8f2c') {
    const c = new THREE.Color(color), L = this.leaf, n = 7 + ((this.rng() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + this.r(0, 0.5), v = this.r(0.7, 1.2);
      L.color = [c.r * v, c.g * v, c.b * v]; L.s = [0.7, 0, 0]; L.w = (px, py) => Math.max(0, (py - y) * 0.7);
      frond(L, x, y, z, a, s * this.r(0.8, 1.3));
    }
  }
  vine(x, y, z, len, color = '#4a7d28') {
    const c = new THREE.Color(color), L = this.leaf;
    for (let t = 0; t < len; t += 0.22) {
      const v = this.r(0.6, 1.2); L.color = [c.r * v, c.g * v, c.b * v]; L.s = [0.75, 0, 0]; L.w = () => t * 0.12;
      leafCard(L, x + this.r(-0.14, 0.14), y - t, z + this.r(-0.14, 0.14), this.r(0.13, 0.24), this.r(-1, 1), 0.4, this.r(-1, 1), this.r(0, 6));
    }
  }
  crystal(x, y, z, s, color, n = 5) {
    for (let i = 0; i < n; i++) {
      const a = this.r(0, 6.28), t = i ? this.r(0.2, 0.6) : 0, h = s * (i ? this.r(0.5, 0.95) : 1.4);
      this.glowGeo(new THREE.CylinderGeometry(0, s * 0.17, h, 5), mat4(x + Math.cos(a) * t * s * 0.7, y + h * 0.42, z + Math.sin(a) * t * s * 0.7, Math.sin(a) * t, 0, -Math.cos(a) * t), color, 1.4);
    }
    this.light(x, y + s, z, color, 5, 9);
    this.col.add({ shape: 'cyl', x, y, z, r: s * 0.4, h: s, tag: 'ice' });
  }
  // ---- props ----
  crate(x, z, y = 0, s = 1.3, yaw = 0, mat = 'crate') {
    this.box(x, y, z, s, s, s, mat, { yaw, ch: 0.05 });
    const c = Math.cos(yaw), n = Math.sin(yaw), h = s / 2;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.deco(x + (a * c + b * n) * (h - 0.04), y, z + (-a * n + b * c) * (h - 0.04), 0.14, s + 0.05, 0.14, 'dark', { yaw });
  }
  barrel(x, z, y = 0) { this.world.barrelSpots.push({ x, y, z }); }
  container(x, z, y, yaw = 0, mat = 'rustcorr') {
    this.box(x, y, z, 2.5, 2.6, 6.2, mat, { yaw });
    const c = Math.cos(yaw), n = Math.sin(yaw);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.deco(x + a * 1.22 * c + b * 3.06 * n, y, z - a * 1.22 * n + b * 3.06 * c, 0.2, 2.68, 0.2, 'dark', { yaw });
  }
  sign(text, x, y, z, w, h, yaw, color, o = {}) {
    const c = document.createElement('canvas'), R = 128; c.height = R; c.width = Math.round((R * w) / h);
    const g = c.getContext('2d');
    g.fillStyle = o.bg || '#05060a'; g.fillRect(0, 0, c.width, R);
    g.strokeStyle = color; g.lineWidth = 6; if (o.frame !== false) g.strokeRect(8, 8, c.width - 16, R - 16);
    let fs = 88; g.font = `700 ${fs}px "Chakra Petch", sans-serif`; while (g.measureText(text).width > c.width - 50 && fs > 14) { fs -= 4; g.font = `700 ${fs}px "Chakra Petch", sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 14; g.fillText(text, c.width / 2, R / 2 + 5);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), patch(new THREE.MeshBasicMaterial({ map: t, side: o.double ? THREE.DoubleSide : THREE.FrontSide }), { basic: true, noLV: true }));
    m.material.color.setScalar(o.power || 2.2);
    m.position.set(x, y, z); m.rotation.y = yaw;
    this.group.add(m);
    this.deco(x - Math.sin(yaw) * 0.12, y - h / 2 - 0.1, z - Math.cos(yaw) * 0.12, w + 0.2, h + 0.2, 0.16, 'dark', { yaw });
    if (o.lit !== 0) this.light(x + Math.sin(yaw) * 1.2, y, z + Math.cos(yaw) * 1.2, color, o.lit || 6, o.radius || 12);
  }
  // ---- gameplay markers ----
  spawn(x, z, y = 0) { this.world.spawns.push({ x, y, z }); }
  anchor(x, z, y = 0) { this.world.anchors.push({ x, y, z }); }
  // jump pad at (x,y,z) landing at (tx,ty,tz)
  pad(x, y, z, tx, ty, tz, color = '#46d9ff') { this.world.pads.push({ x, y, z, tx, ty, tz, color }); this.light(x, y + 0.6, z, color, 5, 7); }

  liquid(x, y, z, w, d, kind, yaw = 0) {
    const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, liquidMat(kind, this.world.env));
    m.position.set(x, y, z); m.rotation.y = yaw; m.renderOrder = 5;
    this.group.add(m);
    return m;
  }
  // invisible boundary around the play area
  bounds(half, h = 40) {
    for (const [x, z, w, d] of [[0, -half - 1, half * 2 + 4, 2], [0, half + 1, half * 2 + 4, 2], [-half - 1, 0, 2, half * 2 + 4], [half + 1, 0, 2, half * 2 + 4]]) this.invisible(x, -30, z, w, h + 30, d);
  }

  finish() {
    for (const [name, g] of this.geos) {
      if (g.empty) continue;
      const m = new THREE.Mesh(g.build(), this.lab.make(name));
      m.castShadow = m.receiveShadow = true; m.name = name; m.matrixAutoUpdate = false;
      this.group.add(m);
    }
    for (const [key, g] of this.glows) {
      const [color, power] = key.split('|');
      const mat = patch(new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(+power) }), { basic: true, noLV: true });
      const m = new THREE.Mesh(g.build(), mat); m.matrixAutoUpdate = false;
      this.group.add(m);
    }
    if (!this.leaf.empty) {
      const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), { surf: true, wind: true });
      const m = new THREE.Mesh(this.leaf.build(), mat);
      m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false;
      this.group.add(m);
    }
    this.geos.clear(); this.glows.clear(); this.leaf = null;
  }
}

function leafCard(L, x, y, z, s, nx, ny, nz, spin) {
  const n = new THREE.Vector3(nx, ny, nz).normalize(), a = new THREE.Vector3(Math.cos(spin), Math.sin(spin * 1.7) * 0.6, Math.sin(spin)).normalize(), b = new THREE.Vector3().crossVectors(n, a).normalize();
  a.crossVectors(b, n);
  const g = LEAF, m = new THREE.Matrix4().makeBasis(a, b, n).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z);
  const from = L.nor.length;
  L.add(g, m);
  for (let i = from; i < L.nor.length; i += 3) { L.nor[i] = n.x; L.nor[i + 1] = n.y * 0.6 + 0.4; L.nor[i + 2] = n.z; }
}
const LEAF = (() => { // pointed oval, slightly folded
  const p = [[0, -1, 0], [0.42, -0.35, 0.14], [0.36, 0.4, 0.12], [0, 1, 0], [-0.36, 0.4, 0.12], [-0.42, -0.35, 0.14], [0, 0, 0]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map(() => [0, 0, 1]).flat(), 3)); g.setIndex([0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6]);
  return g;
})();
function frond(L, x, y, z, a, s) {
  const pos = [], nor = [], idx = [], N = 5, dx = Math.cos(a), dz = Math.sin(a);
  for (let i = 0; i <= N; i++) {
    const t = i / N, r = t * s * 0.95, h = Math.sin(t * 2.3) * s * 0.62, w = Math.sin(t * Math.PI * 0.92 + 0.18) * s * 0.17;
    pos.push(x + dx * r - dz * w, y + h, z + dz * r + dx * w, x + dx * r + dz * w, y + h, z + dz * r - dx * w); nor.push(-dx * 0.3, 0.9, -dz * 0.3, -dx * 0.3, 0.9, -dz * 0.3);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  L.add(g);
}
function cylUV(g, r, h, size) {
  const P = g.attributes.position, N = g.attributes.normal, uv = g.attributes.uv, reps = Math.max(1, Math.round((2 * Math.PI * r) / size));
  for (let i = 0; i < P.count; i++) {
    if (Math.abs(N.getY(i)) > 0.9) uv.setXY(i, P.getX(i) / size, P.getZ(i) / size);
    else uv.setXY(i, uv.getX(i) * reps, (P.getY(i) + h / 2) / size);
  }
  g.userData.keepUv = true;
}
// weld normals of a non-indexed icosphere so rocks shade smoothly
function smooth(g) {
  const P = g.attributes.position, N = g.attributes.normal, map = new Map();
  const key = (i) => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`;
  for (let i = 0; i < P.count; i++) { const k = key(i), v = map.get(k) || [0, 0, 0]; v[0] += N.getX(i); v[1] += N.getY(i); v[2] += N.getZ(i); map.set(k, v); }
  for (let i = 0; i < P.count; i++) { const v = map.get(key(i)), l = Math.hypot(...v) || 1; N.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); }
}
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function liquidMat(kind, env) {
  const lava = kind === 'lava';
  return new THREE.ShaderMaterial({
    transparent: !lava, depthWrite: lava,
    uniforms: { ...U, cA: { value: new THREE.Color(env.liquid?.[0] || '#0c3b3a') }, cB: { value: new THREE.Color(env.liquid?.[1] || '#9fd8e8') } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform float uTime; uniform sampler2D uMacro; uniform vec3 cA, cB, uFlash; ${FOG_GLSL}
      float n(vec2 p){ return texture2D(uMacro, p).r; }
      void main(){ vec2 p = vW.xz;
      ${lava ? `float t = uTime * 0.012; vec2 q = p * 0.045; float w = n(q + vec2(t, t * 0.6)); float v = n(q * 1.9 + w * 0.35 - vec2(t * 0.7, -t)); float c = n(q * 4.3 + v * 0.25 + t * 0.5);
        float crust = smoothstep(0.46, 0.62, v * 0.65 + c * 0.4); vec3 hot = mix(vec3(2.6, 0.5, 0.05), vec3(4.6, 1.7, 0.25), smoothstep(0.5, 0.25, v)); vec3 col = mix(hot * 0.75, vec3(0.13, 0.03, 0.015) + vec3(1.3, 0.2, 0.02) * (1.0 - c), crust) * (0.85 + 0.15 * sin(uTime * 1.3 + w * 9.0)); float a = 1.0;`
    : `float t = uTime * 0.02; vec2 g = vec2(n(p * 0.09 + t) - n(p * 0.09 + vec2(0.02, 0.0) + t), n(p * 0.11 - t) - n(p * 0.11 + vec2(0.0, 0.02) - t)) * 1.6 + vec2(n(p * 0.31 - t * 2.0) - 0.5, n(p * 0.29 + t * 2.0) - 0.5) * 0.12;
        vec3 N = normalize(vec3(g.x, 1.0, g.y)), V = normalize(cameraPosition - vW); float fr = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0); vec3 H = normalize(V + uSunDir);
        vec3 col = mix(cA, cB, fr) + uFogSun * pow(max(dot(N, H), 0.0), 220.0) * 6.0; float a = mix(0.72, 1.0, fr);`}
      vec4 fg = fogAt(vW); gl_FragColor = vec4(mix(col * uFlash, fg.rgb, fg.a), a); }`,
  });
}
