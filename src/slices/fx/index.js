import * as THREE from 'three';
import { U } from '../../core/gfx.js';
import { rand } from '../../core/constants.js';
import { Ring, quad } from './ring.js';

// Effects slice: particles, tracers, beams, lightning, ground rings, decals,
// ice, damage numbers and weather. Around ten draw calls no matter the chaos.

const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
const NOISE = 'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }';

export function createFx(state, bus) {
  const S = state.scene, q = quad(), C = new THREE.Color(), cache = new Map(), rings = [];
  const rgb = (c) => { let v = cache.get(c); if (!v) { C.set(c); cache.set(c, (v = [C.r, C.g, C.b])); } return v; };
  const mat = (o) => new THREE.ShaderMaterial({ ...PREMUL, uniforms: U, ...o });
  const ring = (...a) => { const r = new Ring(S, ...a); rings.push(r); return r; };
  const now = () => state.gameTime;

  // ---- particles: aK = (size, drag, gravity, kind) kind 0 spark, 1 glow, 2 smoke, 3 fire ----
  const parts = ring(q, { aP: 3, aV: 3, aC: 3, aT: 2, aK: 4 }, 5200, mat({
    vertexShader: `attribute vec3 aP, aV, aC; attribute vec2 aT; attribute vec4 aK; uniform float uTime; varying vec2 vU; varying vec4 vC; varying float vK, vA, vS;
      void main(){ float t = uTime - aT.x, k = t / aT.y; if (t < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      float d = max(aK.y, 0.001); float e = exp(-d * t); vec3 p = aP + aV * (1.0 - e) / d; p.y -= 0.5 * aK.z * t * t; vec3 v = aV * e; v.y -= aK.z * t;
      vU = position.xy; vK = aK.w; vA = k; vS = fract(aT.x * 7.31 + aP.x + aV.y); vC = vec4(aC, 1.0);
      float s = aK.x; if (aK.w < 0.5) s *= 1.0 - k * 0.7; else if (aK.w < 1.5) s *= 1.0 - k * k; else s *= 0.45 + 1.1 * sqrt(k);
      vec4 m = viewMatrix * vec4(p, 1.0); vec2 o = position.xy * s;
      if (aK.w < 0.5) { vec3 mv = mat3(viewMatrix) * v; vec2 dir = mv.xy; float l = length(dir); dir = l > 0.01 ? dir / l : vec2(0.0, 1.0); o = dir * position.y * (s + min(l * 0.022, 0.5)) + vec2(-dir.y, dir.x) * position.x * s * 0.45; }
      else { float a = vS * 6.28 + t * (vS - 0.5) * 2.0; o = mat2(cos(a), sin(a), -sin(a), cos(a)) * o; }
      m.xy += o; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vK, vA, vS; ${NOISE}
      void main(){ float r = length(vU); if (r > 1.0) discard; float f = 1.0 - vA;
      if (vK < 0.5) { float c = smoothstep(1.0, 0.1, r); gl_FragColor = vec4((vC.rgb * 3.2 + c * c * vec3(1.6, 1.4, 1.1)) * c * f, 0.0); }
      else if (vK < 1.5) { float c = pow(1.0 - r, 2.0); gl_FragColor = vec4(vC.rgb * c * f * 2.0, 0.0); }
      else if (vK < 2.5) { float n = vn(vU * 1.8 + vS * 40.0) * 0.6 + vn(vU * 4.2 + vS * 20.0) * 0.4; float a = smoothstep(1.0, 0.2, r + (n - 0.5) * 0.9) * f * f * 0.42; gl_FragColor = vec4(vC.rgb * (0.35 + n * 0.5) * a, a); }
      else { float n = vn(vU * 2.1 + vec2(vS * 30.0, -vA * 3.0)) * 0.65 + vn(vU * 5.0 + vS * 60.0) * 0.35; float a = smoothstep(0.95, 0.15, r + (n - 0.45) * 1.1 + vA * 0.5) * f; vec3 c = mix(vC.rgb * vec3(0.9, 0.45, 0.3), vC.rgb * 2.0 + vec3(0.9, 0.7, 0.35), smoothstep(0.35, 0.95, a + n * 0.3 - vA * 0.5)); gl_FragColor = vec4(c * a * 2.1, a * 0.35 * vA); } }`,
  }), 26);
  function part(x, y, z, vx, vy, vz, c, life, size, drag = 2, grav = 0, kind = 0) {
    const t = now(), i = parts.next(t, life), a = parts.a, j = i * 3;
    a.aP.array[j] = x; a.aP.array[j + 1] = y; a.aP.array[j + 2] = z; a.aV.array[j] = vx; a.aV.array[j + 1] = vy; a.aV.array[j + 2] = vz; a.aC.array[j] = c[0]; a.aC.array[j + 1] = c[1]; a.aC.array[j + 2] = c[2];
    a.aT.array[i * 2] = t; a.aT.array[i * 2 + 1] = life; a.aK.array[i * 4] = size; a.aK.array[i * 4 + 1] = drag; a.aK.array[i * 4 + 2] = grav; a.aK.array[i * 4 + 3] = kind;
  }
  const near = (p, d) => { const e = state.player.eye; return (p.x - e.x) ** 2 + (p.y - e.y) ** 2 + (p.z - e.z) ** 2 < d * d; };
  function burst({ pos, color = 0xffaa55, n = 10, speed = 5, life = 0.4, up = 0, smoke = false, size, kind }) {
    const c = rgb(color); if (!near(pos, 45)) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), s = speed * (0.35 + Math.random() * 0.8); part(pos.x, pos.y, pos.z, Math.cos(a) * r * s, z * s + up, Math.sin(a) * r * s, c, life * (0.6 + Math.random() * 0.7), size || (smoke ? 0.45 + Math.random() * 0.35 : 0.035 + Math.random() * 0.035), smoke ? 3 : 2.2, smoke ? -0.8 : 9, kind ?? (smoke ? 2 : 0)); }
  }
  bus.on('fx:burst', burst);

  // ---- ribbons: tracers (mode 0) travel, beams (mode 1) hold and fade ----
  const RIB = `attribute vec3 aA, aB, aC; attribute vec4 aT; uniform float uTime; varying vec2 vU; varying vec3 vC; varying float vF, vM, vL;
    void rib(vec3 a, vec3 b, float w){ vec4 A = viewMatrix * vec4(a, 1.0), B = viewMatrix * vec4(b, 1.0); if (A.z > -0.12) A = mix(B, A, clamp((B.z + 0.12) / min(B.z - A.z, -1e-4), 0.0, 1.0)); if (B.z > -0.12) B = mix(A, B, clamp((A.z + 0.12) / min(A.z - B.z, -1e-4), 0.0, 1.0));
      vec4 m = mix(A, B, position.y * 0.5 + 0.5); vec3 d = normalize(B.xyz - A.xyz + 1e-5), s = normalize(cross(d, m.xyz)); w = max(w, -m.z * 0.0011); m.xyz += s * position.x * w; vL = distance(a, b); gl_Position = projectionMatrix * m; }`;
  const RIBF = 'varying vec2 vU; varying vec3 vC; varying float vF, vM, vL; uniform float uTime; void main(){ float x = abs(vU.x); float c = smoothstep(1.0, 0.0, x); float core = smoothstep(0.38, 0.0, x); float e = vM < 0.5 ? smoothstep(-1.0, 0.9, vU.y) : 1.0; gl_FragColor = vec4((vC * c * c * 1.5 + mix(vC, vec3(1.0), 0.7) * core * 2.4) * vF * e, 0.0); }';
  const ribs = ring(q, { aA: 3, aB: 3, aC: 3, aT: 4 }, 420, mat({
    vertexShader: RIB + `void main(){ float t = uTime - aT.x, k = t / aT.y; if (t < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vU = position.xy; vC = aC; vM = aT.w;
      if (aT.w < 0.5) { float l = distance(aA, aB); float h = min(1.0, k * 1.35), g = max(0.0, h - min(1.0, 9.0 / max(l, 1.0))); if (k > 0.75) g = max(g, (k - 0.75) * 4.0); vF = 1.0; rib(mix(aA, aB, g), mix(aA, aB, h), aT.z); } else { vF = (1.0 - k) * (1.0 - k); rib(aA, aB, aT.z * (1.0 - k * 0.6)); } }`, fragmentShader: RIBF,
  }), 25);
  function rib(a, b, color, width, life, mode, boost = 1) {
    const t = now(), i = ribs.next(t, life), A = ribs.a, c = rgb(color), j = i * 3;
    A.aA.array[j] = a.x; A.aA.array[j + 1] = a.y; A.aA.array[j + 2] = a.z; A.aB.array[j] = b.x; A.aB.array[j + 1] = b.y; A.aB.array[j + 2] = b.z; for (let k = 0; k < 3; k++) A.aC.array[j + k] = c[k] * boost;
    const o = i * 4; A.aT.array[o] = t; A.aT.array[o + 1] = life; A.aT.array[o + 2] = width; A.aT.array[o + 3] = mode;
  }
  bus.on('fx:tracer', ({ from, to, color = 0xffd98a, width = 1 }) => { const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z); rib(from, to, color, 0.022 * width, 0.05 + d / 420, 0, 1.6); });
  bus.on('fx:beam', ({ from, to, color, width = 0.08, life = 0.25 }) => { rib(from, to, color, width, life, 1, 2); const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z), n = Math.min(24, d * 0.8), c = rgb(color); for (let i = 0; i < n; i++) { const k = Math.random(); part(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, from.z + (to.z - from.z) * k, rand(-0.7, 0.7), rand(-0.4, 0.9), rand(-0.7, 0.7), c, 0.3 + Math.random() * 0.4, 0.03, 2, 0, 0); } });
  function arc({ from, to, color = 0x66e0ff, width = 0.045 }) {
    const n = 6; let p = from; const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) * 0.13;
    for (let i = 1; i <= n; i++) { const k = i / n, e = i === n ? 0 : d, r = { x: from.x + (to.x - from.x) * k + rand(-e, e), y: from.y + (to.y - from.y) * k + rand(-e, e), z: from.z + (to.z - from.z) * k + rand(-e, e) }; rib(p, r, color, width, 0.2, 1, 2.6); p = r; }
    burst({ pos: to, color, n: 5, speed: 5, life: 0.25 });
  }
  bus.on('fx:arc', arc);
  // lasers are immediate mode: whoever wants one sends it every frame
  const LM = 96, lz = new Ring(S, q, { aA: 3, aB: 3, aC: 3, aT: 4 }, LM, mat({ vertexShader: RIB + 'void main(){ vU = position.xy; vC = aC; vM = 1.0; vF = aT.w; rib(aA, aB, aT.z * (0.9 + 0.1 * sin(uTime * 60.0 + aT.x))); }', fragmentShader: RIBF }), 25); let ln = 0;
  bus.on('fx:laser', ({ from: a, to: b, color, width = 0.03, power = 1 }) => { if (ln >= LM) return; const i = ln++, A = lz.a, c = rgb(color), j = i * 3; A.aA.array[j] = a.x; A.aA.array[j + 1] = a.y; A.aA.array[j + 2] = a.z; A.aB.array[j] = b.x; A.aB.array[j + 1] = b.y; A.aB.array[j + 2] = b.z; A.aC.array[j] = c[0]; A.aC.array[j + 1] = c[1]; A.aC.array[j + 2] = c[2]; const o = i * 4; A.aT.array[o] = i; A.aT.array[o + 2] = width; A.aT.array[o + 3] = power; });

  // ---- ground marks. aK = (radius, kind, speed): 0 ring, 1 telegraph, 2 zone, 3 wave ----
  const marks = ring(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), { aP: 3, aC: 3, aT: 2, aK: 3 }, 90, mat({
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 aP, aC, aK; attribute vec2 aT; uniform float uTime; varying vec2 vU; varying vec3 vC, vK; varying float vT, vS; void main(){ float t = uTime - aT.x, k = t / aT.y; if (t < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vU = position.xz * aK.x; vC = aC; vK = aK; vT = k; vS = t; gl_Position = projectionMatrix * viewMatrix * vec4(aP + vec3(position.x * aK.x, 0.07, position.z * aK.x), 1.0); }',
    fragmentShader: `varying vec2 vU; varying vec3 vC, vK; varying float vT, vS; uniform float uTime; ${NOISE}
      void main(){ float r = length(vU), R = vK.x; vec3 c = vec3(0.0); float a = 0.0; if (r > R) discard;
      if (vK.y < 0.5) { float e = 1.0 - pow(1.0 - vT, 3.0); float d = abs(r - R * e); float w = smoothstep(0.45 * (1.2 - vT), 0.0, d) * (1.0 - vT); c = vC * w * 2.5; }
      else if (vK.y < 1.5) { float edge = smoothstep(0.16, 0.02, abs(r - R + 0.12)); float fill = smoothstep(0.0, 0.12, R * vT - r) * (0.16 + 0.12 * vT); float lead = smoothstep(0.2, 0.0, abs(r - R * vT)); float hz = step(0.5, fract((vU.x + vU.y) * 0.8 - uTime * 0.6)) * 0.08; float p = 0.7 + 0.3 * sin(vS * (10.0 + vT * 26.0)); c = (vC + 0.15) * (edge * 2.4 * p + fill * 2.0 + lead * 0.9 + hz); a = 0.12; }
      else if (vK.y < 2.5) { float n = vn(vU * 1.6 + vec2(0.0, uTime * 0.9)) * 0.6 + vn(vU * 3.7 - uTime) * 0.4; float m = smoothstep(R, R * 0.7, r + (n - 0.5) * 0.9) * smoothstep(0.0, 0.06, vT) * smoothstep(1.0, 0.85, vT); c = mix(vC * 0.35, vC * 2.0 + 0.25, smoothstep(0.42, 0.75, n)) * m; a = m * 0.55; }
      else { float d = r - (0.5 + vS * vK.z); float w = smoothstep(0.75, 0.0, abs(d)) + smoothstep(-3.0, 0.0, d) * step(d, 0.0) * 0.35; c = (vC * 2.4 + 0.3) * w * smoothstep(1.0, 0.85, vT); }
      gl_FragColor = vec4(c, a); }`,
  }), 21);
  const hostile = new Set(); // slots showing an enemy attack, so a cancelled attack can take its marker with it
  function mark(p, r, color, life, kind, speed = 0, foe = false) { const t = now(), i = marks.next(t, life), a = marks.a; hostile[foe ? 'add' : 'delete'](i); const c = rgb(color), j = i * 3; a.aP.array[j] = p.x; a.aP.array[j + 1] = p.y; a.aP.array[j + 2] = p.z; a.aC.array[j] = c[0]; a.aC.array[j + 1] = c[1]; a.aC.array[j + 2] = c[2]; a.aT.array[i * 2] = t; a.aT.array[i * 2 + 1] = life; a.aK.array[j] = r; a.aK.array[j + 1] = kind; a.aK.array[j + 2] = speed; }
  bus.on('fx:ring', ({ pos, radius, color }) => mark(pos, radius * 1.1, color, 0.5, 0));
  bus.on('fx:telegraph', ({ pos, radius, life, color }) => { mark(pos, radius, color, life, 1, 0, true); });
  const zones = [];
  bus.on('fx:zone', ({ pos, radius, life, color, kind }) => { mark(pos, radius, color, life, 2, 0, kind !== 'heal'); zones.push({ pos: { ...pos }, r: radius, t: life, c: rgb(color), kind, e: 0 }); });
  bus.on('fx:wave', ({ pos, speed, max, color }) => { mark(pos, max, color, (max - 0.5) / speed, 3, speed, true); burst({ pos, color: 0xa09a90, n: 22, speed: 7, life: 0.7, up: 2, smoke: true }); });

  bus.on('fx:calm', () => { for (const i of hostile) marks.kill(i); hostile.clear(); for (let i = zones.length - 1; i >= 0; i--) if (zones[i].kind !== 'heal') zones.splice(i, 1); });

  // ---- decals ----
  const decals = ring(q, { aP: 3, aN: 3, aC: 3, aT: 2, aK: 2 }, 170, mat({
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: 'attribute vec3 aP, aN, aC; attribute vec2 aT, aK; uniform float uTime; varying vec2 vU; varying vec3 vC; varying float vT, vK, vS; void main(){ float t = uTime - aT.x; if (t < 0.0 || t > aT.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vec3 u = normalize(abs(aN.y) > 0.9 ? cross(aN, vec3(1.0, 0.0, 0.0)) : cross(aN, vec3(0.0, 1.0, 0.0))), v = cross(aN, u); float a = aP.x * 13.0 + aP.z * 7.0; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy; vU = position.xy; vC = aC; vT = t / aT.y; vS = t; vK = aK.y; gl_Position = projectionMatrix * viewMatrix * vec4(aP + aN * 0.012 + (u * q.x + v * q.y) * aK.x, 1.0); }',
    fragmentShader: `varying vec2 vU; varying vec3 vC; varying float vT, vK, vS; ${NOISE} void main(){ float r = length(vU); float n = vn(vU * 3.0 + vK * 7.0); float f = smoothstep(1.0, 0.8, vT); if (vK < 0.5) { float h = smoothstep(0.38, 0.22, r); float ring = smoothstep(1.0, 0.3, r + n * 0.35) * 0.5; float a = max(h * 0.92, ring) * f; vec3 hot = vC * h * exp(-vS * 3.0) * 3.0; gl_FragColor = vec4(vec3(0.05) * ring * f + hot, a); } else { float a = smoothstep(1.0, 0.15, r + (n - 0.5) * 0.7) * 0.78 * f; float em = smoothstep(0.55, 0.8, vn(vU * 7.0)) * smoothstep(0.7, 0.2, r) * exp(-vS * 0.9); gl_FragColor = vec4(vec3(0.018) * a + vC * em * 1.6, a); } }`,
  }), 15);
  function decal(p, n, size, kind, color, life = 24) { const t = now(), i = decals.next(t, life), a = decals.a, c = rgb(color), j = i * 3; for (const [k, v] of [['aP', [p.x, p.y, p.z]], ['aN', [n.x, n.y, n.z]], ['aC', c]]) a[k].array.set(v, j); a.aT.array[i * 2] = t; a.aT.array[i * 2 + 1] = life; a.aK.array[i * 2] = size; a.aK.array[i * 2 + 1] = kind; }
  const DUST = { snow: 0xdfeaf5, ice: 0xbfe6ff, grass: 0x6a7a44, dirt: 0x7a6248, wood: 0x8a6a44 };
  bus.on('fx:impact', ({ pos, normal: n, surface = 'stone', small, color = 0xffc070 }) => {
    decal(pos, n, small ? 0.07 : 0.1, 0, color, 14); if (!near(pos, 60)) return; const c = rgb(color), d = rgb(DUST[surface] || 0xa8a29a), k = small ? 3 : 6;
    for (let i = 0; i < k; i++) { const s = 2 + Math.random() * 5; part(pos.x, pos.y, pos.z, n.x * s + rand(-2.5, 2.5), n.y * s + rand(-1.5, 3), n.z * s + rand(-2.5, 2.5), c, 0.15 + Math.random() * 0.25, 0.028, 2, 12, 0); }
    for (let i = 0; i < (small ? 1 : 2); i++) part(pos.x, pos.y, pos.z, n.x * 1.6 + rand(-0.5, 0.5), n.y * 1.6 + rand(-0.2, 0.6), n.z * 1.6 + rand(-0.5, 0.5), d, 0.4 + Math.random() * 0.4, 0.22, 3, -0.3, 2);
  });

  // ---- explosions ----
  bus.on('explode', ({ pos, radius, color = 0xffaa44, scale = 1, quiet }) => {
    if (!scale) return; const ey = state.player.eye, cl = Math.min(1, Math.max(0.3, Math.hypot(pos.x - ey.x, pos.y - ey.y, pos.z - ey.z) / 9)), s = scale, c = rgb(color), far = !near(pos, 50), k = far ? 0.5 : 1;
    if (s > 0.5) { const g = state.world.col.groundAt(pos.x, pos.z, pos.y + 0.3, 0.1, 0.3); if (pos.y - g < 1.6) decal({ x: pos.x, y: g, z: pos.z }, { x: 0, y: 1, z: 0 }, radius * 0.42, 1, color, 16); mark({ x: pos.x, y: Math.max(g, pos.y - 1), z: pos.z }, radius, color, 0.35, 0); }
    part(pos.x, pos.y, pos.z, 0, 0, 0, c, 0.13, radius * 0.75 * cl, 1, 0, 1);
    for (let i = 0; i < (5 + s * 7) * k; i++) { const a = Math.random() * 6.283, v = Math.random() * radius * 1.7, u = rand(0.2, 1.1) * radius * 0.8; part(pos.x, pos.y, pos.z, Math.cos(a) * v, u, Math.sin(a) * v, c, 0.28 + Math.random() * 0.34, radius * rand(0.16, 0.34) * (0.4 + 0.6 * cl), 5, 0, 3); }
    for (let i = 0; i < s * 6 * k; i++) { const a = Math.random() * 6.283, v = Math.random() * radius; part(pos.x, pos.y + 0.3, pos.z, Math.cos(a) * v, rand(1, 3.4), Math.sin(a) * v, [0.2, 0.19, 0.18], 0.8 + Math.random() * 1, radius * rand(0.2, 0.36), 2.4, -0.9, 2); }
    for (let i = 0; i < (8 + s * 14) * k; i++) { const a = Math.random() * 6.283, v = rand(4, 11) * (0.6 + s * 0.4); part(pos.x, pos.y, pos.z, Math.cos(a) * v, rand(1, 9), Math.sin(a) * v, c, 0.35 + Math.random() * 0.6, 0.045, 1.6, 14, 0); }
    bus.emit('light', { pos: { x: pos.x, y: pos.y + 0.6, z: pos.z }, color, intensity: 22 * Math.min(2, s + 0.3), dist: radius * 3, life: 0.28 });
    const e = state.player.eye, d = Math.hypot(pos.x - e.x, pos.y - e.y, pos.z - e.z); if (d < radius * 4.5) bus.emit('shake', Math.min(0.6, 0.38 * s * (1 - d / (radius * 4.5))));
    if (!quiet) bus.emit('sfx', { id: s > 1.5 ? 'explosion_big' : s > 0.6 ? 'explosion' : 'explosion_small', pos, vol: Math.min(1, 0.45 + s * 0.4) });
  });
  bus.on('fx:death', ({ pos, color, scale: s, boss, big, frozen }) => {
    burst({ pos, color, n: boss ? 120 : big ? 30 : 18, speed: boss ? 15 : 8, life: boss ? 1.2 : 0.55, up: 2 }); burst({ pos, color: 0xffc27a, n: boss ? 60 : 9, speed: 9, life: 0.5, up: 2 });
    burst({ pos, color: 0x5a5c60, n: boss ? 26 : 4, speed: 2.4 * s, life: boss ? 1.6 : 0.8, up: 1, smoke: true }); part(pos.x, pos.y, pos.z, 0, 0, 0, rgb(color), 0.12, 1.3 * s, 1, 0, 1); if (frozen) burst({ pos, color: 0xcff2ff, n: 26, speed: 7, life: 0.7, up: 2, size: 0.07 });
    bus.emit('light', { pos, color, intensity: boss ? 60 : 9, dist: boss ? 26 : 6, life: boss ? 0.8 : 0.14 }); if (boss) { for (let i = 0; i < 6; i++) later(0.12 * i, () => { const p = { x: pos.x + rand(-1.6, 1.6), y: pos.y + rand(-0.8, 1.4), z: pos.z + rand(-1.6, 1.6) }; bus.emit('explode', { pos: p, radius: 3.4, damage: 0, color, scale: 1.1 }); }); mark(pos, 18, color, 0.9, 0); }
  });
  const queue = []; const later = (t, f) => queue.push([now() + t, f]);
  bus.on('fx:spawn', ({ pos, color, scale: s = 1 }) => { rib({ x: pos.x, y: pos.y, z: pos.z }, { x: pos.x, y: pos.y + 11 * s, z: pos.z }, color, 0.55 * s, 0.7, 1, 0.8); mark(pos, 1.3 * s, color, 0.6, 0); const c = rgb(color); for (let i = 0; i < 14 * s; i++) { const a = Math.random() * 6.283, r = 0.8 * s; part(pos.x + Math.cos(a) * r, pos.y + Math.random() * 0.4, pos.z + Math.sin(a) * r, 0, rand(2, 6), 0, c, 0.5 + Math.random() * 0.4, 0.04, 1.4, 0, 0); } });
  bus.on('fx:charge', ({ pos, color, t = 0.5 }) => { const c = rgb(color); for (let i = 0; i < 16; i++) { const a = Math.random() * 6.283, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), d = 1 + Math.random() * 0.8, l = t * (0.5 + Math.random() * 0.5); part(pos.x + Math.cos(a) * r * d, pos.y + z * d, pos.z + Math.sin(a) * r * d, -Math.cos(a) * r * d / l, -z * d / l, -Math.sin(a) * r * d / l, c, l, 0.035, 0.01, 0, 0); } });
  bus.on('fx:flame', ({ pos: p, x, y, z, dt, color, big }) => { const c = rgb(color), n = Math.min(4, Math.max(1, Math.round(dt * 130))); for (let i = 0; i < n; i++) { const v = rand(13, 17) * (big ? 1.3 : 1), s = 0.09; part(p.x, p.y, p.z, (x + rand(-s, s)) * v, (y + rand(-s, s)) * v + 0.5, (z + rand(-s, s)) * v, c, 0.4 + Math.random() * 0.25, big ? 0.85 : 0.62, 1.5, -1.5, 3); } if (Math.random() < 0.2) bus.emit('light', { pos: { x: p.x + x * 3, y: p.y + y * 3 + 0.4, z: p.z + z * 3 }, color, intensity: 7, dist: 9, life: 0.12 }); });
  bus.on('fx:dash', ({ pos, x, z }) => { for (let i = 0; i < 12; i++) part(pos.x + rand(-0.5, 0.5), pos.y + rand(0.2, 1.7), pos.z + rand(-0.5, 0.5), -x * rand(2, 8), rand(-0.3, 0.3), -z * rand(2, 8), rgb(0x9fd8ff), 0.28, 0.03, 2, 0, 0); });
  bus.on('fx:jet', ({ pos }) => { for (let i = 0; i < 5; i++) part(pos.x + rand(-0.2, 0.2), pos.y + 0.4, pos.z + rand(-0.2, 0.2), rand(-1, 1), rand(-9, -5), rand(-1, 1), rgb(0x7fc8ff), 0.25 + Math.random() * 0.15, 0.2, 2, 0, 3); });

  // ---- ice spikes ----
  const cone = new THREE.ConeGeometry(0.34, 1, 5, 1).translate(0, 0.5, 0).toNonIndexed(); cone.computeVertexNormals();
  const ice = ring(cone, { aP: 3, aK: 4, aT: 2 }, 90, new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'attribute vec3 aP; attribute vec4 aK; attribute vec2 aT; uniform float uTime; varying vec3 vN, vV; varying float vY; void main(){ float t = uTime - aT.x; if (t < 0.0 || t > aT.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } float g = min(1.0, t * 9.0) * smoothstep(aT.y, aT.y - 0.35, t); vec3 p = position * vec3(aK.x, aK.y * g, aK.x); p.xz += aK.zw * p.y; vec4 m = viewMatrix * vec4(aP + p, 1.0); vN = normalize(mat3(viewMatrix) * normal); vV = normalize(-m.xyz); vY = position.y; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 vN, vV; varying float vY; void main(){ float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.0); gl_FragColor = vec4(mix(vec3(0.12, 0.3, 0.5), vec3(0.55, 0.85, 1.0), vY) * (0.5 + 0.4 * max(vN.y, 0.0)) + vec3(0.6, 0.9, 1.0) * f, 1.0); }' }), 0);
  bus.on('fx:spikes', ({ pos, radius }) => { const n = Math.round(6 + radius * 2.5); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * radius * 0.85, t = now(), life = 1.1 + Math.random() * 0.4, j = ice.next(t, life), A = ice.a; A.aP.array.set([pos.x + Math.cos(a) * r, pos.y - 0.05, pos.z + Math.sin(a) * r], j * 3); A.aK.array.set([rand(0.7, 1.4), rand(1.2, 2.9) * (1.2 - r / radius * 0.6), Math.cos(a) * r / radius * 0.4, Math.sin(a) * r / radius * 0.4], j * 4); A.aT.array.set([t, life], j * 2); } burst({ pos, color: 0xcff2ff, n: 24, speed: 7, life: 0.6, up: 4 }); });

  // ---- damage numbers: a digit atlas, one instance per glyph ----
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 96; const GL = '0123456789!+KM.';
  const atlas = new THREE.CanvasTexture(cv); atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.generateMipmaps = true;
  function drawAtlas() { const c = cv.getContext('2d'); c.clearRect(0, 0, 1024, 96); c.font = '700 84px "Chakra Petch"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; for (let i = 0; i < GL.length; i++) { c.lineWidth = 14; c.strokeStyle = '#00f'; c.fillStyle = '#ff0'; c.strokeText(GL[i], i * 64 + 32, 50); c.fillText(GL[i], i * 64 + 32, 50); } atlas.needsUpdate = true; }
  const glyphs = ring(q, { aP: 3, aC: 3, aT: 2, aK: 4 }, 500, mat({
    uniforms: { ...U, uMap: { value: atlas } }, depthTest: false,
    vertexShader: 'attribute vec3 aP, aC; attribute vec2 aT; attribute vec4 aK; uniform float uTime; varying vec2 vU; varying vec3 vC; varying float vA; void main(){ float t = uTime - aT.x, k = t / aT.y; if (t < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vec4 m = viewMatrix * vec4(aP, 1.0); float d = max(-m.z, 0.5); float pop = 1.0 + 0.7 * exp(-t * 16.0); float s = aK.z * pop * (0.018 * d + 0.075); m.x += (position.x * 0.62 + aK.x * 1.12) * s + aK.w * k * 0.5 * (1.0 + d * 0.03); m.y += position.y * s + (1.0 - exp(-t * 4.0)) * (0.5 + d * 0.022); vU = vec2((aK.y + position.x * 0.5 + 0.5) / 16.0, position.y * 0.5 + 0.5); vC = aC; vA = smoothstep(1.0, 0.6, k); gl_Position = projectionMatrix * m; }',
    fragmentShader: 'uniform sampler2D uMap; varying vec2 vU; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(uMap, vU); float a = t.a * vA; if (a < 0.02) discard; gl_FragColor = vec4(vC * t.r * 1.5 * a, a); }',
  }), 60);
  const NUM = new Map();
  function number(p, amount, color, size, x = 0) {
    let s = amount >= 1e6 ? (amount / 1e6).toFixed(1) + 'M' : amount >= 1e4 ? (amount / 1e3).toFixed(amount >= 1e5 ? 0 : 1) + 'K' : String(Math.round(amount)); if (x) s += '!'; const c = rgb(color), t = now(), life = 0.75 + size * 0.1, dr = rand(-1, 1), P = { x: p.x + rand(-0.25, 0.25), y: p.y + rand(0, 0.3), z: p.z + rand(-0.25, 0.25) };
    for (let k = 0; k < s.length; k++) { const i = glyphs.next(t, life), a = glyphs.a; a.aP.array.set([P.x, P.y, P.z], i * 3); a.aC.array.set(c, i * 3); a.aT.array.set([t, life], i * 2); a.aK.array.set([k - (s.length - 1) / 2, GL.indexOf(s[k]), size, dr], i * 4); }
  }
  const NCOL = { body: '#ffffff', head: '#ffc93a', weak: '#ffe95a', shield: '#7fc4ff', burn: '#ff9a3a', arc: '#7fe8ff', reaction: '#e08aff', exposed: '#ff7ab8' };
  bus.on('enemy:hit', ({ enemy: e, amount, part, source, point, depth, tint, dot, crit }) => {
    if (point && depth === 0 && part !== 'shield' && near(point, 45)) burst({ pos: point, color: part === 'head' || part === 'weak' ? 0xffd05a : 0xffa86a, n: part === 'head' ? 7 : 3, speed: 6, life: 0.25 });
    if (!state.settings.damageNumbers) return; const key = e.id + (dot ? 'd' : depth > 0 ? 's' : ''); let q = NUM.get(key); if (!q) NUM.set(key, (q = { e, n: 0, t: dot ? 0.35 : depth ? 0.12 : 0.045, c: '', crit: false, p: null }));
    q.n += amount; if (crit) { q.crit = true; q.c = '#ff5a4a'; } else if (part === 'head' || part === 'weak') { q.crit = true; q.c = NCOL[part]; } else if (!q.crit) q.c = part === 'shield' ? NCOL.shield : tint ? NCOL[tint] : source === 'burn' ? NCOL.burn : NCOL[source] || (depth > 0 ? '#c8d4e4' : '#ffffff'); q.p = point || e.center;
  });

  // ---- weather: a box of particles that wraps around the camera ----
  const WX = { pollen: { n: 420, v: [0.3, 0.05, 0.2], c: '#ffe9a0', s: 0.02, k: 1, b: 26 }, ash: { n: 700, v: [0.8, 0.7, 0.3], c: '#ff8a3a', s: 0.024, k: 1, b: 30 }, snow: { n: 1500, v: [-1.4, -2.2, 0.8], c: '#e6f2ff', s: 0.03, k: 0, b: 30 }, rain: { n: 1500, v: [1.2, -24, 0.6], c: '#8fb4e8', s: 0.012, k: 2, b: 26 }, motes: { n: 380, v: [0.1, 0.25, 0.1], c: '#cfe0ff', s: 0.02, k: 1, b: 30 } };
  const wu = { ...U, uV: { value: new THREE.Vector3() }, uC: { value: new THREE.Color() }, uK: { value: new THREE.Vector3() } }, wg = new THREE.InstancedBufferGeometry(); wg.setIndex(q.index); wg.setAttribute('position', q.attributes.position); wg.setAttribute('aS', new THREE.InstancedBufferAttribute(Float32Array.from({ length: 1500 * 4 }, () => Math.random()), 4));
  const wx = new THREE.Mesh(wg, new THREE.ShaderMaterial({ ...PREMUL, uniforms: wu,
    vertexShader: `precision highp sampler3D; attribute vec4 aS; uniform float uTime; uniform vec3 uV, uK; uniform sampler3D uLV; uniform vec3 uLVMin, uLVInv; varying vec2 vU; varying float vA; void main(){ float B = uK.y; vec3 w = aS.xyz * B + uV * uTime * (0.7 + aS.w * 0.6); if (uK.z < 1.5) w += vec3(sin(uTime * 0.7 + aS.w * 40.0), cos(uTime * 0.5 + aS.x * 40.0) * 0.5, sin(uTime * 0.6 + aS.y * 40.0)) * 0.5; vec3 p = mod(w - cameraPosition, B) - B * 0.5; vec3 wp = p + cameraPosition; vec4 m = viewMatrix * vec4(wp, 1.0); float sky = texture(uLV, (wp - uLVMin) * uLVInv).a; vA = smoothstep(B * 0.5, B * 0.3, length(p)) * smoothstep(0.35, 0.7, sky) * smoothstep(0.4, 1.5, length(p)); vU = position.xy;
      if (uK.z > 1.5) { vec3 d = normalize(mat3(viewMatrix) * uV); vec3 s = normalize(cross(d, m.xyz)); m.xyz += d * position.y * 0.42 + s * position.x * uK.x; } else m.xy += position.xy * uK.x * (0.6 + aS.w * 0.9); gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * m; }`,
    fragmentShader: 'uniform vec3 uC, uK; uniform float uTime; varying vec2 vU; varying float vA; void main(){ float r = length(vU); float a; if (uK.z > 1.5) a = (1.0 - abs(vU.x)) * (1.0 - abs(vU.y)) * 0.28; else a = smoothstep(1.0, 0.1, r); a *= vA; gl_FragColor = uK.z < 0.5 ? vec4(uC * a * 0.75, a * 0.8) : vec4(uC * a * 1.2, 0.0); }' }));
  wx.frustumCulled = false; wx.renderOrder = 27; S.add(wx);
  const weather = () => { const w = WX[state.world.weather]; wx.visible = !!w; if (!w) return; wg.instanceCount = w.n; wu.uV.value.set(...w.v); wu.uC.value.set(w.c); wu.uK.value.set(w.s, w.b, w.k); };
  bus.on('arena:ready', () => { weather(); for (const r of rings) r.clear(); NUM.clear(); zones.length = queue.length = 0; });

  drawAtlas(); document.fonts?.ready.then(drawAtlas);
  return {
    part, burst, number, later,
    update(dt) {
      const t = now();
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i][0] <= t) { const f = queue[i][1]; queue.splice(i, 1); f(); }
      for (const [k, v] of NUM) if ((v.t -= dt) <= 0) { NUM.delete(k); const big = Math.min(1, v.n / (v.e.maxHp * 0.5)); number(v.p, v.n, v.c, (v.crit ? 1.25 : 0.95) + big * 0.35, v.crit ? 1 : 0); }
      for (let i = zones.length - 1; i >= 0; i--) { const z = zones[i]; if ((z.t -= dt) <= 0) { zones.splice(i, 1); continue; } z.e += dt * z.r * 9; while (z.e > 1) { z.e--; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * z.r * 0.9; part(z.pos.x + Math.cos(a) * r, z.pos.y + 0.1, z.pos.z + Math.sin(a) * r, 0, rand(0.8, 2), 0, z.c, 0.4 + Math.random() * 0.4, z.kind === 'fire' ? 0.34 : 0.05, 1, -1, z.kind === 'fire' ? 3 : 0); } }
      if (state.world?.wind) wu.uV.value.set(state.world.wind.x * 3, -3, state.world.wind.z * 3); else if (state.world?.weather === 'snow') wu.uV.value.set(-1.4, -2.2, 0.8);
      if (dt > 0 || state.mode !== 'paused') { lz.geo.instanceCount = ln; lz.mesh.visible = ln > 0; if (ln) for (const k in lz.a) { const a = lz.a[k]; a.addUpdateRange(0, ln * a.itemSize); a.needsUpdate = true; } ln = 0; }
      for (const r of rings) r.flush(t);
    },
  };
}
