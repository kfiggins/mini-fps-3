import * as THREE from 'three';
import { CollisionWorld } from '../../core/collide.js';
import { patch, U } from '../../core/gfx.js';
import { Geo, mat4 } from '../../core/geo.js';
import { createTextureLab } from './textures.js';
import { createSky } from './sky.js';
import { bakeLight } from './bake.js';
import { Kit } from './kit.js';
import { createHazards } from './hazards.js';
import verdant from './maps/verdant.js';
import ember from './maps/ember.js';
import frost from './maps/frost.js';
import neon from './maps/neon.js';
import citadel from './maps/citadel.js';

// Arenas slice: builds a world from its map file, bakes its light, runs its
// props (jump pads, explosive barrels) and its signature hazard.
// Publishes state.world. Listens arena:load, barrel:hit.

export const MAPS = { verdant, ember, frost, neon, citadel };

Kit.prototype.THREE = THREE;
Kit.prototype.m4 = mat4;
Kit.prototype.grass = function (n, test, colors, s = 0.5) {
  const L = new Geo({ extra: ['color', 'aSurf', 'aWind'] });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.3, dx = Math.cos(a), dz = Math.sin(a), h = s * (0.75 + (i % 3) * 0.25), w = 0.05, lean = 0.16 + (i % 2) * 0.12, b = i * 0.05;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([dx * b - dz * w, 0, dz * b + dx * w, dx * b + dz * w, 0, dz * b - dx * w, dx * (b + lean * 0.4) - dz * w * 0.7, h * 0.55, dz * (b + lean * 0.4) + dx * w * 0.7, dx * (b + lean * 0.4) + dz * w * 0.7, h * 0.55, dz * (b + lean * 0.4) - dx * w * 0.7, dx * (b + lean), h, dz * (b + lean)], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(5).fill([0, 1, 0]).flat(), 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    L.color = [1, 1, 1]; L.s = [0.8, 0, 0]; L.w = (x, y) => (y / s) * 0.7; L.add(g);
  }
  const mesh = new THREE.InstancedMesh(L.build(), patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { surf: true, wind: true }), n);
  const c0 = new THREE.Color(colors[0]), c1 = new THREE.Color(colors[1]), c = new THREE.Color(), H = this.world.half - 1;
  let k = 0;
  for (let i = 0; i < n * 3 && k < n; i++) {
    const x = this.r(-H, H), z = this.r(-H, H);
    const clump = Math.sin(x * 0.31 + 1) * Math.cos(z * 0.27) + Math.sin(x * 0.11 - z * 0.13);
    if (clump < this.r(-1.3, 0.7) || !test(x, z) || this.col.groundAt(x, z, 0.3, 0.1, 0.3) > 0.04 || this.col.blocked(x, 0.05, z, 0.12, 0.6) || this.col.ceilAt(x, z, 0.3, 0.1) < 6) continue;
    const q = this.r(0.7, 1.5);
    mesh.setMatrixAt(k, mat4(x, -0.02, z, 0, this.r(0, 6.28), 0, q, q * this.r(0.8, 1.3), q));
    mesh.setColorAt(k, c.lerpColors(c0, c1, this.rng()));
    k++;
  }
  mesh.count = k; mesh.receiveShadow = true; mesh.frustumCulled = false;
  this.group.add(mesh);
};
// endless skyline: instanced towers with shader windows
Kit.prototype.city = function () {
  const n = 230, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 vW, vN, vS; varying float vR; void main(){ vec4 w = instanceMatrix * vec4(position, 1.0); vW = w.xyz; vN = normal; vS = position; vR = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.71); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW, vN, vS; varying float vR; uniform float uTime; uniform vec3 uFlash; float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
      uniform vec3 uFogCol, uFogSun, uSunDir; uniform vec4 uFogP;
      void main(){ vec3 col = vec3(0.012, 0.012, 0.03); if (abs(vN.y) < 0.5) { vec2 p = vec2(abs(vN.x) > 0.5 ? vW.z : vW.x, vW.y) / vec2(1.5, 2.1); vec2 i = floor(p), f = fract(p); float r = h(i + floor(vR * 91.0)); float on = step(0.66 + 0.2 * sin(vR * 40.0), r);
        float w = step(0.18, f.x) * step(f.x, 0.82) * step(0.25, f.y) * step(f.y, 0.78); vec3 c = mix(vec3(1.0, 0.72, 0.4), mix(vec3(0.3, 0.8, 1.0), vec3(1.0, 0.25, 0.75), step(0.5, h(i.yy + 3.0))), step(0.72, vR + h(i) * 0.3)); col += c * w * on * (0.5 + 0.9 * h(i + 7.0));
        float strip = step(0.985, abs(vS.x + vS.z)) + step(0.9, vR) * step(abs(fract(vW.y / 26.0) - 0.5), 0.02); col += mix(vec3(0.1, 0.9, 1.0), vec3(1.0, 0.15, 0.6), step(0.5, fract(vR * 7.0))) * strip * 2.2; }
        float d = length(vW - cameraPosition); float o = 1.0 - exp(-d * 0.0062); float lo = smoothstep(20.0, -40.0, vW.y); col = mix(col * uFlash, mix(uFogCol, vec3(0.55, 0.16, 0.42) * 0.6 * uFlash, lo * 0.6), clamp(o + lo * 0.35, 0.0, 0.96)); gl_FragColor = vec4(col, 1.0); }`,
  }), n);
  for (let i = 0; i < n; i++) {
    const a = this.r(0, 6.283), r = 72 + Math.pow(this.rng(), 0.8) * 190, w = this.r(12, 26), h = this.r(38, 82) + (this.rng() > 0.8 ? 40 : 0);
    let x = Math.cos(a) * r; const z = Math.sin(a) * r;
    if (Math.abs(z - 20.5) < w / 2 + 6) x = 1e4; // keep the train line open
    m.setMatrixAt(i, mat4(x, -52, z, 0, (this.rng() * 4 | 0) * 0.4, 0, w, h, this.r(12, 26)));
  }
  m.frustumCulled = false;
  this.group.add(m);
};

export function createArenas(state, bus) {
  const lab = createTextureLab(state.renderer);
  U.uMacro.value = lab.macro();
  const sky = createSky(state.renderer);
  state.scene.add(sky.dome);
  let group = null, cur = null, padMesh = null, barrels = null;
  const hazards = createHazards(state, bus);

  function disposeGroup() {
    if (!group) return;
    state.scene.remove(group);
    group.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      if (o.material.map?.isCanvasTexture) o.material.map.dispose();
      o.material.dispose();
    });
    lab.flush();
  }

  function load(id) {
    const def = MAPS[id];
    if (!def) return;
    const t0 = performance.now();
    disposeGroup();
    group = new THREE.Group();
    group.name = 'arena';
    const world = {
      id, name: def.name, tag: def.tag, half: def.half, killY: def.killY ?? -40, lavaY: def.lavaY ?? null, gravity: def.gravity || 1, weather: def.weather, hazard: def.hazard || null, train: def.train,
      env: def.env, volY: def.volY, bounceTint: def.bounce, playerSpawn: def.playerSpawn, ice: def.ice || null, floorTag: def.ground || 'dirt',
      col: new CollisionWorld(56, def.floorY), spawns: [], anchors: [], pads: [], barrelSpots: [],
      onIce(x, y, z) { return !!this.ice && y < 0.3 && (x - this.ice.x) ** 2 + (z - this.ice.z) ** 2 < this.ice.r ** 2; },
      surface(c) { return c ? c.tag : this.floorTag; },
    };
    const kit = new Kit(world, lab, group);
    def.build(kit);
    kit.finish();
    const t1 = performance.now();
    // sky first: the environment map feeds reflections
    U.uSunDir.value.set(...def.env.sunDir).normalize();
    state.scene.environment = sky.set(def.env.sky);
    state.scene.environmentIntensity = def.env.envInt;
    const bake = bakeLight(world, def.env, kit.lights);
    buildPads(world); buildBarrels(world);
    state.scene.add(group);
    cur = def;
    state.world = world;
    hazards.reset(world, group);
    world.buildMs = { geo: Math.round(t1 - t0), bake: Math.round(performance.now() - t1), cells: bake.cells };
    bus.emit('arena:ready', world);
  }

  // ---- jump pads ----
  function buildPads(world) {
    padMesh = null;
    if (!world.pads.length) return;
    const base = new Geo({ extra: ['color', 'aSurf'] }), n = world.pads.length;
    base.mat('#20242c', 0.4, 0.8).cyl(1.15, 1.3, 0.16, 0, 0.08, 0, 0, 0, 0, 24); base.mat('#59616e', 0.3, 0.9).torus(1.05, 0.07, 0, 0.17, 0, Math.PI / 2);
    const bm = new THREE.InstancedMesh(base.build(), patch(new THREE.MeshStandardMaterial({ vertexColors: true }), { surf: true }), n);
    const glow = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.86, 0.86, 1, 28, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U,
      vertexShader: 'varying vec2 vU; varying vec3 vC; void main(){ vU = uv; vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vU; varying vec3 vC; uniform float uTime; void main(){ float r = fract(vU.y * 2.0 - uTime * 1.4); float a = pow(1.0 - vU.y, 2.0) * (0.35 + 0.9 * smoothstep(0.7, 1.0, r)); gl_FragColor = vec4(vC * 2.6 * a, a); }',
    }), n);
    world.pads.forEach((p, i) => { bm.setMatrixAt(i, mat4(p.x, p.y, p.z)); glow.setMatrixAt(i, mat4(p.x, p.y + 0.85, p.z, 0, 0, 0, 1, 1.4, 1)); glow.setColorAt(i, new THREE.Color(p.color)); });
    bm.receiveShadow = true; bm.frustumCulled = glow.frustumCulled = false; glow.renderOrder = 20;
    group.add(bm, glow);
  }

  // ---- explosive barrels: shoot to detonate, respawn between waves ----
  function buildBarrels(world) {
    const g = new Geo({ extra: ['color', 'aSurf'] });
    g.mat('#a3281c', 0.45, 0.5).cyl(0.42, 0.42, 1.12, 0, 0.56, 0, 0, 0, 0, 20); g.mat('#5a1510', 0.4, 0.7).torus(0.43, 0.035, 0, 0.36, 0, Math.PI / 2).torus(0.43, 0.035, 0, 0.78, 0, Math.PI / 2).torus(0.4, 0.04, 0, 1.12, 0, Math.PI / 2);
    g.mat('#ffd23a', 0.4, 0.1, 2.2).cyl(0.426, 0.426, 0.13, 0, 0.57, 0, 0, 0, 0, 20, true); g.mat('#2a2a2a', 0.4, 0.8).cyl(0.09, 0.09, 0.06, 0.18, 1.14, 0);
    const list = world.barrelSpots.map((p) => ({ ...p, alive: true, c: null }));
    const mesh = new THREE.InstancedMesh(g.build(), patch(new THREE.MeshStandardMaterial({ vertexColors: true }), { surf: true }), Math.max(1, list.length));
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = list.length;
    barrels = { list, mesh };
    for (const b of list) { b.c = world.col.add({ shape: 'cyl', x: b.x, y: b.y, z: b.z, r: 0.45, h: 1.15, tag: 'barrel' }); b.c.barrel = b; }
    placeBarrels();
    group.add(mesh);
    world.barrels = list;
  }
  function placeBarrels() {
    barrels.list.forEach((b, i) => barrels.mesh.setMatrixAt(i, mat4(b.x, b.alive ? b.y : -900, b.z, 0, i * 1.3, 0)));
    barrels.mesh.instanceMatrix.needsUpdate = true;
  }
  function pop(b, depth = 0) {
    if (!b.alive) return;
    b.alive = false; b.c.dead = true; b.fuse = 0;
    placeBarrels();
    const s = state.stats || {};
    bus.emit('sfx', { id: 'barrel', pos: b });
    bus.emit('explode', { pos: { x: b.x, y: b.y + 0.7, z: b.z }, radius: 6 * (s.blastRadius || 1), damage: 190 * (1 + (state.run?.wave || 1) * 0.09), playerDamage: 24, source: 'barrel', color: 0xff7a22, scale: 1.7, depth });
  }
  bus.on('barrel:hit', ({ c }) => { if (c?.barrel) pop(c.barrel); });
  bus.on('explode', (e) => {
    if (!barrels) return;
    for (const b of barrels.list) if (b.alive && !b.fuse && (b.x - e.pos.x) ** 2 + (b.y + 0.5 - e.pos.y) ** 2 + (b.z - e.pos.z) ** 2 < (e.radius * 0.85) ** 2) b.fuse = 0.16;
  });
  bus.on('wave:cleared', () => { if (barrels) { for (const b of barrels.list) { b.alive = true; b.c.dead = false; b.fuse = 0; } placeBarrels(); } });
  bus.on('arena:load', ({ id }) => load(id));

  return {
    MAPS, load,
    update(dt) {
      if (!state.world) return;
      if (barrels) for (const b of barrels.list) if (b.alive && b.fuse > 0 && (b.fuse -= dt) <= 0) pop(b);
      hazards.update(dt);
    },
  };
}
