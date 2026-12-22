import * as THREE from 'three';
import { patch } from '../../core/gfx.js';

// Procedural PBR materials rendered ON THE GPU. Each material is one fragment
// shader evaluated into two mipmapped 1K targets (albedo+metal, normal+rough)
// in about a millisecond, so there are no texture files and no load time.

const COMMON = /* glsl */ `
precision highp float; precision highp int;
in vec2 vUv; out vec4 o;
uniform int uPass; uniform vec3 cA, cB, cC, cD; uniform vec4 p0, p1; uniform float uBump; uniform float uSeed;
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21) + uSeed * 0.137); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h2(vec2 p){ float n = h1(p); return vec2(n, h1(p + n + 7.3)); }
float vn(vec2 p, float per){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0);
  #define H(a) h1(mod(i + a, per))
  return mix(mix(H(vec2(0,0)), H(vec2(1,0)), f.x), mix(H(vec2(0,1)), H(vec2(1,1)), f.x), f.y); }
float fbm(vec2 uv, float f, int oct){ float s = 0.0, a = 0.5, n = 0.0; for (int i = 0; i < oct; i++){ s += a * vn(uv * f + float(i) * 17.0, f); n += a; a *= 0.5; f *= 2.0; } return s / n; }
// returns F1, F2, id
vec3 wor(vec2 uv, float per){ vec2 p = uv * per, i = floor(p), f = fract(p); float a = 9.0, b = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(float(x), float(y)); vec2 c = mod(i + g, per); vec2 q = g + h2(c) - f; float d = dot(q, q);
    if (d < a) { b = a; a = d; id = h1(c + 3.1); } else if (d < b) b = d; } return vec3(sqrt(a), sqrt(b), id); }
struct S { float h; vec3 a; float r; float m; };
S surf(vec2 uv){
  S s; s.m = 0.0;
  #if MODE == 0 // rock: p0 = moss amount, crack scale, strata
    float f = fbm(uv, 4.0, 6), g = fbm(uv + 0.3, 8.0, 5); vec3 w = wor(uv + (f - 0.5) * 0.09, p0.y);
    float crack = smoothstep(0.0, 0.12, w.y - w.x);
    s.h = f * 0.7 + g * 0.25 + crack * 0.16 + w.z * 0.14 + p0.z * abs(fract(uv.y * 6.0 + f * 0.6) - 0.5) * 0.5;
    s.a = mix(cA, cB, smoothstep(0.3, 0.7, g)) * (0.55 + 0.45 * crack) * (0.8 + w.z * 0.35);
    float moss = smoothstep(1.0 - p0.x, 1.0 - p0.x + 0.12, fbm(uv + 0.6, 3.0, 5) + (g - 0.5) * 0.25);
    s.a = mix(s.a, cC * (0.6 + g * 0.8), moss); s.h += moss * 0.12 * (0.6 + vn(uv * 96.0, 96.0) * 0.5);
    s.r = mix(0.88, 0.97, moss);
  #elif MODE == 1 // panels: p0 = cols, rows, metal, rough; p1 = rust, wear, bolts, stripe
    vec2 q = uv * p0.xy; vec2 id = floor(q); vec2 f = fract(q); float rr = h1(mod(id, p0.xy) + 1.7);
    if (rr > 0.62) { f.x = fract(f.x * 2.0); id.x += 0.5 * floor(fract(q.x) * 2.0); } else if (rr < 0.22) { f.y = fract(f.y * 2.0); id.y += 0.5 * floor(fract(q.y) * 2.0); }
    float id1 = h1(mod(id, p0.xy) + 9.1);
    vec2 scale = vec2(rr > 0.62 ? 0.5 : 1.0, rr < 0.22 ? 0.5 : 1.0) / p0.xy * 512.0;
    vec2 e = min(f, 1.0 - f) * scale; float ed = min(e.x, e.y);
    float groove = smoothstep(1.5, 4.0, ed), bev = smoothstep(4.0, 9.0, ed);
    float n = fbm(uv, 8.0, 6), fine = vn(uv * vec2(220.0, 26.0), 220.0);
    s.h = groove * 0.35 + bev * 0.12 + n * 0.035 + id1 * 0.03;
    vec2 b = abs(e - 16.0); float bolt = p1.z * (1.0 - smoothstep(3.0, 5.0, length(vec2(e.x, e.y) - 15.0))); s.h += bolt * 0.14;
    s.a = mix(cA, cB, step(0.9, id1)) * (0.86 + id1 * 0.2) * (0.84 + n * 0.3);
    float wear = p1.y * smoothstep(0.45, 0.75, n + (1.0 - bev) * 0.35 - 0.05) * step(0.5, groove); 
    s.a = mix(s.a, cC, wear); 
    float rust = smoothstep(1.0 - p1.x, 1.08 - p1.x, fbm(uv + 0.37, 5.0, 6) + (1.0 - bev) * 0.14);
    s.a = mix(s.a, cD * (0.6 + n * 0.8), rust); s.a *= 0.3 + 0.7 * groove;
    s.m = p0.z * (1.0 - rust * 0.85) + wear * 0.4; s.r = clamp(p0.w + (n - 0.5) * 0.35 + (fine - 0.5) * 0.06 - wear * 0.12 + rust * 0.35, 0.05, 1.0);
  #elif MODE == 2 // blocks: p0 = cols, rows, offset, bevel; p1 = moss, chip, tone
    vec2 q = uv * p0.xy; q.x += p0.z * mod(floor(q.y), 2.0); vec2 id = mod(floor(q), p0.xy), f = fract(q); float r1 = h1(id + 2.3);
    float n = fbm(uv, 6.0, 6), w = fbm(uv + 0.5, 14.0, 4);
    vec2 e = min(f, 1.0 - f) / p0.xy; float ed = min(e.x, e.y) + (w - 0.5) * 0.012 * p1.y;
    float t = smoothstep(0.0, p0.w, ed - 0.004);
    s.h = t * (0.3 + r1 * 0.12) + n * 0.12 + w * 0.05;
    s.a = mix(cA, cB, r1 * p1.z + (n - 0.5) * 0.7) * (0.82 + w * 0.3);
    s.a = mix(mix(cC, s.a, 0.35) * (0.7 + n * 0.5), s.a, smoothstep(0.05, 0.5, t));
    float moss = smoothstep(1.0 - p1.x, 1.1 - p1.x, fbm(uv + 0.21, 4.0, 5) + (1.0 - t) * 0.18);
    s.a = mix(s.a, cD * (0.5 + w), moss); s.h += moss * 0.08 * w; s.r = 0.78 + w * 0.2;
  #elif MODE == 4 // ground: p0 = ripple, pebbles, patch, rough; p1 = sparkle
    float n = fbm(uv, 3.0, 7), g = fbm(uv + 0.4, 24.0, 4);
    float rip = sin((uv.y * 14.0 + fbm(uv, 3.0, 4) * 3.0) * 6.28318) * 0.5 + 0.5;
    vec3 w = wor(uv, 26.0); float peb = p0.y * step(0.7, w.z) * smoothstep(0.42, 0.1, w.x);
    vec3 w2 = wor(uv + 0.31, 60.0); peb += p0.y * 0.5 * step(0.6, w2.z) * smoothstep(0.4, 0.1, w2.x);
    s.h = n * 0.5 + g * 0.18 + rip * p0.x * 0.16 + peb * 0.3;
    s.a = mix(cA, cB, smoothstep(0.35, 0.65, n)) * (0.8 + g * 0.4);
    s.a = mix(s.a, cC * (0.6 + g * 0.8), smoothstep(1.0 - p0.z, 1.12 - p0.z, fbm(uv + 0.7, 5.0, 6) + (g - 0.5) * 0.2));
    s.a = mix(s.a, cD * (0.7 + w.z * 0.5), min(1.0, peb)); s.r = p0.w - p1.x * step(0.93, h1(floor(uv * 512.0))) * 0.6;
  #elif MODE == 5 // tread plate: p0 = count, metal, rough, rust
    vec2 q = uv * p0.x; vec2 i = floor(q); vec2 f = fract(q) - 0.5; float sg = mod(i.x + i.y, 2.0) * 2.0 - 1.0; f = mat2(0.7071, -0.7071 * sg, 0.7071 * sg, 0.7071) * f;
    float d = length(f / vec2(0.40, 0.11)); float n = fbm(uv, 6.0, 6);
    s.h = (1.0 - smoothstep(0.7, 1.0, d)) * 0.24 + n * 0.05;
    float seam = min(min(fract(uv.x * 2.0), 1.0 - fract(uv.x * 2.0)), min(fract(uv.y * 2.0), 1.0 - fract(uv.y * 2.0))); float gv = smoothstep(0.004, 0.012, seam); s.h *= gv; s.h += gv * 0.15;
    s.a = mix(cA, cB, n) * (0.5 + 0.5 * gv) + (1.0 - smoothstep(0.5, 0.9, d)) * 0.08;
    float rust = smoothstep(1.0 - p0.w, 1.12 - p0.w, fbm(uv + 0.8, 5.0, 6)); s.a = mix(s.a, cD * (0.5 + n), rust);
    s.m = p0.y * (1.0 - rust * 0.8); s.r = clamp(p0.z + (n - 0.5) * 0.4 + rust * 0.3, 0.08, 1.0);
  #elif MODE == 6 // corrugated: p0 = ribs, metal, rough, rust
    float w = sin(uv.x * p0.x * 6.28318) * 0.5 + 0.5; float n = fbm(uv, 6.0, 6); w = smoothstep(0.15, 0.85, w);
    float strk = fbm(vec2(uv.x * 1.0, uv.y * 0.25) + 0.2, 16.0, 4);
    float rust = smoothstep(1.0 - p0.w, 1.15 - p0.w, fbm(uv + 0.8, 4.0, 6) * 0.6 + strk * 0.4);
    s.h = w * 0.55 + n * 0.04; s.a = mix(cA, cB, n) * (0.7 + 0.3 * w); s.a = mix(s.a, cD * (0.5 + n * 0.9), rust); s.m = p0.y * (1.0 - rust * 0.8); s.r = clamp(p0.z + rust * 0.35 + (n - 0.5) * 0.3, 0.1, 1.0);
  #elif MODE == 7 // hazard stripes
    float n = fbm(uv, 7.0, 6); float st = step(0.5, fract((uv.x + uv.y) * p0.x)); float wear = smoothstep(0.52, 0.68, n + vn(uv * 90.0, 90.0) * 0.12);
    s.h = n * 0.06 - wear * 0.05; s.a = mix(mix(cA, cB, st) * (0.8 + n * 0.3), cC, wear); s.m = wear * 0.7; s.r = mix(0.5, 0.42, wear) + (n - 0.5) * 0.3;
  #elif MODE == 8 // hex tiles: p0 = count, gap, metal, rough
    vec2 q = uv * vec2(p0.x, p0.x * 1.1547005 * 0.8660254); vec2 r = vec2(1.0, 1.7320508); vec2 hq = vec2(uv.x * p0.x, uv.y * floor(p0.x / 1.7320508 + 0.5) * 1.7320508);
    vec2 a = mod(hq, r) - r * 0.5, b = mod(hq - r * 0.5, r) - r * 0.5; vec2 g = dot(a, a) < dot(b, b) ? a : b; vec2 id = mod(floor((hq - g) * 2.0 + 0.5), vec2(p0.x * 2.0, 1e4));
    vec2 ag = abs(g); float d = 0.5 - max(dot(ag, vec2(0.5, 0.8660254)), ag.x); float n = fbm(uv, 6.0, 6); float r1 = h1(id * 0.37 + 0.5);
    float t = smoothstep(p0.y, p0.y + 0.05, d); s.h = t * (0.3 + r1 * 0.05) + n * 0.03;
    s.a = mix(cA, cB, step(0.8, r1)) * (0.85 + r1 * 0.2) * (0.85 + n * 0.25); s.a = mix(cC, s.a, t); s.m = p0.z * t; s.r = clamp(p0.w + (n - 0.5) * 0.3 + (r1 - 0.5) * 0.12, 0.05, 1.0);
  #elif MODE == 9 // ice
    float n = fbm(uv, 4.0, 6); vec3 w = wor(uv + (n - 0.5) * 0.12, 6.0), w2 = wor(uv + (n - 0.5) * 0.1 + 0.4, 15.0);
    float c1 = 1.0 - smoothstep(0.0, 0.035, w.y - w.x), c2 = (1.0 - smoothstep(0.0, 0.05, w2.y - w2.x)) * 0.5;
    float sn = smoothstep(1.0 - p0.x, 1.2 - p0.x, fbm(uv + 0.55, 3.0, 7));
    s.h = n * 0.12 - c1 * 0.06 - c2 * 0.03 + sn * 0.14 * (0.8 + 0.4 * fbm(uv, 40.0, 3)); s.a = mix(cA, cB, smoothstep(0.3, 0.75, n)); s.a = mix(s.a, cC, max(c1, c2) * 0.6); s.a = mix(s.a, cD, sn); s.r = mix(0.08 + n * 0.12 + c1 * 0.3, 0.85, sn);
  #elif MODE == 10 // concrete: p0 = slab x, slab y, stain, rough; p1 = crack, wet
    float n = fbm(uv, 4.0, 7), g = fbm(uv + 0.3, 40.0, 3); vec2 f = fract(uv * p0.xy); vec2 e = min(f, 1.0 - f) / p0.xy; float gv = smoothstep(0.002, 0.007, min(e.x, e.y));
    float pit = smoothstep(0.80, 0.9, vn(uv * 70.0, 70.0)); vec3 w = wor(uv + (n - 0.5) * 0.2, 4.0); float cr = p1.x * (1.0 - smoothstep(0.0, 0.018, w.y - w.x)) * step(0.45, fbm(uv + 0.9, 3.0, 3));
    s.h = gv * 0.22 + n * 0.12 + g * 0.05 - pit * 0.05 - cr * 0.12; s.a = mix(cA, cB, n * 0.8 + g * 0.2) * (0.6 + 0.4 * gv) * (1.0 - cr * 0.5) * (1.0 - pit * 0.2);
    float st = smoothstep(1.0 - p0.z, 1.25 - p0.z, fbm(uv * vec2(1.0, 1.0) + 0.15, 5.0, 6)); s.a = mix(s.a, cC * (0.7 + g * 0.6), st); s.r = clamp(p0.w + (g - 0.5) * 0.25, 0.05, 1.0);
    float pud = p1.y * smoothstep(0.5, 0.62, 1.0 - fbm(uv + 0.44, 3.0, 5)); s.r = mix(s.r, 0.06, pud); s.h = mix(s.h, 0.3, pud * 0.92); s.a *= 1.0 - pud * 0.45;
  #elif MODE == 11 // bark
    float n = fbm(vec2(uv.x, uv.y * 0.5) , 8.0, 6); float r = abs(fract(uv.x * 9.0 + n * 1.4) - 0.5) * 2.0; float r2 = abs(fract(uv.x * 23.0 + n * 3.0) - 0.5) * 2.0;
    s.h = r * 0.5 + r2 * 0.2 + n * 0.3; s.a = mix(cA, cB, r * 0.6 + n * 0.4); float moss = smoothstep(1.0 - p0.x, 1.15 - p0.x, fbm(uv + 0.3, 4.0, 5)); s.a = mix(s.a, cC * (0.6 + n), moss); s.r = 0.93;
  #elif MODE == 12 // circuit / tech: p0 = grid, metal, rough
    vec2 q = uv * p0.x; vec2 i = floor(q), f = fract(q); float r1 = h1(mod(i, p0.x) + 0.7), n = fbm(uv, 6.0, 5); float ln = 1.0;
    if (r1 < 0.35) ln = smoothstep(0.04, 0.08, abs(f.x - 0.5)); else if (r1 < 0.7) ln = smoothstep(0.04, 0.08, abs(f.y - 0.5)); else if (r1 < 0.85) ln = smoothstep(0.02, 0.06, abs(length(f - 0.5) - 0.25));
    vec2 e = min(f, 1.0 - f); float gv = r1 > 0.85 ? smoothstep(0.03, 0.08, min(e.x, e.y)) : 1.0; s.h = ln * 0.2 + gv * 0.12 + n * 0.03 + step(0.85, r1) * 0.1; s.a = mix(cA, cB, r1 * 0.6 + n * 0.3); s.a = mix(cC, s.a, ln); s.m = p0.y; s.r = clamp(p0.z + (n - 0.5) * 0.3, 0.06, 1.0);
  #endif
  return s;
}
void main(){
  vec2 uv = fract(vUv);
  S s = surf(uv);
  if (uPass == 0) { o = vec4(sqrt(clamp(s.a, 0.0, 1.0)), clamp(s.m, 0.0, 1.0)); return; }
  float e = 1.0 / 1024.0;
  float hx = surf(fract(uv + vec2(e, 0.0))).h - surf(fract(uv - vec2(e, 0.0))).h, hy = surf(fract(uv + vec2(0.0, e))).h - surf(fract(uv - vec2(0.0, e))).h;
  vec3 n = normalize(vec3(-hx * uBump, -hy * uBump, 0.055));
  o = vec4(n * 0.5 + 0.5, clamp(s.r, 0.0, 1.0));
}`;

const v4 = (a = []) => new THREE.Vector4(a[0] || 0, a[1] || 0, a[2] || 0, a[3] || 0);

// name: { mode, size (metres per repeat), colours A-D, p0, p1, bump }
export const DEFS = {
  // ---- verdant relay ----
  ruin: { mode: 2, size: 5, c: ['#8d8672', '#a9a088', '#3b3a2c', '#4a6a24'], p0: [3, 5, 0.5, 0.02], p1: [0.42, 1, 0.8], bump: 1 },
  ruinfloor: { mode: 2, size: 6, c: ['#8f8873', '#a59d86', '#3a3b28', '#46641f'], p0: [3, 3, 0.5, 0.012], p1: [0.44, 1.4, 0.7], bump: 0.8 },
  cliff: { mode: 0, size: 14, c: ['#5d5648', '#857b66', '#4b6a26', '#000'], p0: [0.42, 5, 0.0], bump: 1.4 },
  jungle: { mode: 4, size: 9, c: ['#3f3a1f', '#51542a', '#3d6420', '#6b6552'], p0: [0, 0.5, 0.56, 0.95], bump: 0.9 },
  bark: { mode: 11, size: 4, c: ['#3c2c1c', '#6b5236', '#476425', '#000'], p0: [0.36], bump: 1.2 },
  relaymetal: { mode: 1, size: 4, c: ['#d3d6cf', '#c7cbc6', '#8d9294', '#6b4a2c'], p0: [2, 2, 0.35, 0.42], p1: [0.2, 0.5, 1], bump: 0.7 },
  // ---- ember foundry ----
  basalt: { mode: 0, size: 9, c: ['#26221f', '#3a332e', '#1a1614', '#000'], p0: [0.2, 7, 0], bump: 1.5 },
  slagfloor: { mode: 10, size: 8, c: ['#4a423d', '#5d534b', '#2a201b', '#000'], p0: [2, 2, 0.35, 0.8], p1: [1, 0], bump: 0.8 },
  iron: { mode: 1, size: 5, c: ['#4d4845', '#57504a', '#8c8178', '#7a3a18'], p0: [2, 3, 0.75, 0.5], p1: [0.36, 0.7, 1], bump: 0.9 },
  tread: { mode: 5, size: 3, c: ['#54504c', '#6b655f', '#000', '#6e3614'], p0: [12, 0.8, 0.45, 0.3], bump: 0.8 },
  rustcorr: { mode: 6, size: 4, c: ['#8a4a26', '#74412a', '#000', '#5a2a12'], p0: [10, 0.5, 0.6, 0.45], bump: 0.9 },
  hazard: { mode: 7, size: 2.4, c: ['#e0a010', '#1b1a18', '#5f5a54', '#000'], p0: [3], bump: 0.5 },
  brick: { mode: 2, size: 3, c: ['#5e2f22', '#743d2b', '#2c2320', '#1d1815'], p0: [6, 12, 0.5, 0.014], p1: [0.3, 1, 0.9], bump: 0.9 },
  // ---- frostbite station ----
  snow: { mode: 4, size: 11, c: ['#dfe9f5', '#c9d9ec', '#eef5fc', '#b7c8dc'], p0: [0.35, 0, 0.5, 0.82], p1: [1], bump: 0.7 },
  ice: { mode: 9, size: 12, c: ['#5d9ec4', '#a4d3e8', '#e8f8ff', '#e6f0f9'], p0: [0.42], bump: 0.8 },
  icerock: { mode: 0, size: 12, c: ['#55677d', '#8195ab', '#e3edf7', '#000'], p0: [0.5, 4, 0.0], bump: 1.4 },
  station: { mode: 1, size: 5, c: ['#c9ced4', '#d8572a', '#8a939c', '#5e5046'], p0: [2, 2, 0.3, 0.45], p1: [0.22, 0.6, 1], bump: 0.8 },
  stationdark: { mode: 1, size: 4, c: ['#3c4652', '#4a5664', '#8a96a3', '#5a4636'], p0: [2, 4, 0.6, 0.42], p1: [0.2, 0.6, 1], bump: 0.8 },
  frostplate: { mode: 5, size: 3, c: ['#5a6672', '#77848f', '#000', '#dfe9f2'], p0: [10, 0.6, 0.45, 0.42], bump: 0.8 },
  // ---- neon heights ----
  roof: { mode: 10, size: 9, c: ['#33353f', '#3f424e', '#22242c', '#000'], p0: [3, 3, 0.4, 0.62], p1: [1, 1], bump: 0.6 },
  towerwall: { mode: 1, size: 6, c: ['#2f323e', '#3a3f4e', '#5f6678', '#3a2a2a'], p0: [3, 4, 0.55, 0.38], p1: [0.15, 0.4, 0], bump: 0.8 },
  neonpanel: { mode: 12, size: 5, c: ['#23252f', '#343846', '#12141a', '#000'], p0: [10, 0.7, 0.32], bump: 0.7 },
  chrome: { mode: 1, size: 5, c: ['#8f96a6', '#7d8494', '#c4cad6', '#3a3030'], p0: [1, 4, 0.95, 0.2], p1: [0.1, 0.4, 0], bump: 0.5 },
  // ---- the citadel ----
  hull: { mode: 1, size: 7, c: ['#d9dbe2', '#c3c7d2', '#f0f1f5', '#8f93a0'], p0: [2, 3, 0.25, 0.28], p1: [0.1, 0.25, 0], bump: 0.6 },
  hexfloor: { mode: 8, size: 6, c: ['#c5c9d6', '#a7adc0', '#20222c', '#000'], p0: [6, 0.02, 0.35, 0.25], bump: 0.6 },
  gold: { mode: 1, size: 4, c: ['#d9a441', '#e8b754', '#ffe0a0', '#7a5418'], p0: [1, 4, 1, 0.24], p1: [0.1, 0.4, 0], bump: 0.6 },
  obsidian: { mode: 12, size: 6, c: ['#14151d', '#1f2130', '#3a3f5c', '#000'], p0: [8, 0.5, 0.16], bump: 0.6 },
  // ---- shared ----
  concrete: { mode: 10, size: 6, c: ['#8a8780', '#9d9a92', '#5a554c', '#000'], p0: [2, 2, 0.35, 0.85], p1: [0.8, 0], bump: 0.7 },
  dark: { mode: 1, size: 3, c: ['#24272d', '#2c3037', '#59606b', '#3a2a20'], p0: [2, 2, 0.7, 0.42], p1: [0.15, 0.5, 1], bump: 0.7 },
  crate: { mode: 1, size: 2, c: ['#59662f', '#66743a', '#9aa07c', '#5a3b1c'], p0: [1, 2, 0.2, 0.55], p1: [0.25, 0.7, 1], bump: 0.9 },
};

export function createTextureLab(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.Camera();
  const tri = new THREE.Mesh(new THREE.BufferGeometry(), null);
  tri.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  tri.frustumCulled = false;
  scene.add(tri);
  const progs = new Map();
  let live = [];

  function shader(mode) {
    if (!progs.has(mode)) {
      progs.set(mode, new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, defines: { MODE: mode },
        vertexShader: 'precision highp float; out vec2 vUv; void main(){ vUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }',
        fragmentShader: COMMON,
        uniforms: { uPass: { value: 0 }, cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() }, cC: { value: new THREE.Color() }, cD: { value: new THREE.Color() }, p0: { value: v4() }, p1: { value: v4() }, uBump: { value: 1 }, uSeed: { value: 0 } },
      }));
    }
    return progs.get(mode);
  }
  function target(size) {
    const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping;
    t.texture.anisotropy = 8;
    live.push(t);
    return t;
  }
  return {
    // free the previous arena's textures
    flush() { for (const t of live) t.dispose(); live = []; },
    make(name) {
      const d = DEFS[name], m = shader(d.mode), u = m.uniforms;
      ['cA', 'cB', 'cC', 'cD'].forEach((k, i) => u[k].value.set(d.c[i]));
      u.p0.value = v4(d.p0); u.p1.value = v4(d.p1); u.uBump.value = (d.bump ?? 1) * 1.6; u.uSeed.value = name.length + name.charCodeAt(0) * 0.1;
      tri.material = m;
      const old = renderer.getRenderTarget();
      const out = [];
      for (let p = 0; p < 2; p++) {
        const t = target(1024);
        u.uPass.value = p;
        renderer.setRenderTarget(t);
        renderer.render(scene, cam);
        out.push(t.texture);
      }
      renderer.setRenderTarget(old);
      return patch(new THREE.MeshStandardMaterial({ map: out[0], normalMap: out[1], metalness: 1, roughness: 1 }), { tex: true });
    },
    // small tiling noise used by every material for macro variation and dissolves
    macro() {
      const S = 128, data = new Uint8Array(S * S * 4);
      const base = [0, 1, 2].map(() => Float32Array.from({ length: 16 * 16 * 85 }, Math.random));
      for (let c = 0; c < 3; c++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        let v = 0, a = 0.5;
        for (let o = 0, f = 4; o < 5; o++, f *= 2, a *= 0.5) {
          const X = (x / S) * f, Y = (y / S) * f, i = Math.floor(X), j = Math.floor(Y);
          let fx = X - i, fy = Y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
          const g = (p, q) => base[c][o * 4096 + (q % f) * f + (p % f)];
          v += a * ((g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy);
        }
        data[(y * S + x) * 4 + c] = Math.max(0, Math.min(255, ((v / 0.97 - 0.5) * 1.7 + 0.5) * 255));
        data[(y * S + x) * 4 + 3] = 255;
      }
      const t = new THREE.DataTexture(data, S, S);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
      t.needsUpdate = true;
      return t;
    },
  };
}
