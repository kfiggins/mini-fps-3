import * as THREE from 'three';
import { U } from '../../core/gfx.js';

// One sky shader for every world: gradient, sun, clouds, stars, aurora, planet.
// It draws last at the far plane, so it only shades pixels nothing covered.

const FS = /* glsl */ `
varying vec3 vD; uniform float uTime; uniform vec3 uSunDir;
uniform vec3 uTop, uMid, uHor, uGnd, uSunC, uCloudA, uCloudB, uAur; uniform float uSun, uStars, uCloud, uCloudH, uAurora, uPlanet, uEnv, uBoost;
float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * n3(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vD); float y = d.y;
  vec3 c = y > 0.0 ? mix(mix(uHor, uMid, smoothstep(0.0, 0.22, y)), uTop, smoothstep(0.12, 0.85, y)) : mix(uHor, uGnd, smoothstep(0.0, -0.25, y));
  float sd = max(dot(d, uSunDir), 0.0);
  c += uSunC * (pow(sd, 6.0) * 0.18 + pow(sd, 48.0) * 0.35) * uSun;
  if (uEnv < 0.5) c += uSunC * smoothstep(0.9993, 0.9997, sd) * 22.0 * uSun;
  if (uStars > 0.0) {
    vec3 q = d * 130.0; vec3 i = floor(q); float r = h(i); vec3 f = fract(q) - 0.5;
    float s = step(0.9955, r) * smoothstep(0.16, 0.0, length(f)) * 1.6; c += s * uStars * (0.6 + 0.9 * h(i + 3.0)) * vec3(0.85 + 0.3 * h(i + 7.0), 0.95, 1.1) * smoothstep(-0.3, 0.2, y);
    float neb = fb(d * 3.0 + 4.0); c += uAur * pow(neb, 4.0) * uStars * 0.5;
  }
  if (uPlanet > 0.0) {
    vec3 pd = normalize(vec3(-0.45, 0.16, -0.85)); float b = dot(d, pd), R = 0.42; float s = sqrt(max(0.0, 1.0 - b * b)); 
    if (b > 0.0 && s < R) { vec3 n = normalize((d - pd * b) / R + -pd * sqrt(max(0.0, 1.0 - s * s / (R * R)))); vec3 sp = n * 2.4 + vec3(uTime * 0.002, 0.0, 0.0); float t = fb(sp * 1.4 + fb(sp * 2.0) * 0.8);
      vec3 pc = mix(vec3(0.03, 0.10, 0.25), vec3(0.18, 0.28, 0.12), smoothstep(0.48, 0.55, t)); pc = mix(pc, vec3(0.9), smoothstep(0.5, 0.75, fb(sp * 2.6 + 9.0))); float l = max(0.0, dot(n, normalize(uSunDir + vec3(-0.2, 0.3, 0.6)))); float rim = pow(1.0 - max(0.0, dot(n, -pd)), 3.0);
      c = pc * (l * 1.6 + 0.015) + vec3(0.3, 0.6, 1.4) * rim * (l + 0.12) * 1.3; } else if (b > 0.0) c += vec3(0.25, 0.5, 1.2) * exp(-(s - R) * 38.0) * 0.5; 
  }
  if (uCloud > 0.0 && y > 0.005) {
    vec2 cp = d.xz / (y + 0.09) * uCloudH + uTime * 0.006; float t = fb(vec3(cp, uTime * 0.01)); float m = smoothstep(1.0 - uCloud, 1.32 - uCloud, t) * smoothstep(0.0, 0.16, y);
    float lit = smoothstep(0.1, -0.22, fb(vec3(cp + uSunDir.xz * 0.35, uTime * 0.01)) - t) ; c = mix(c, mix(uCloudB, uCloudA, lit) + uSunC * pow(sd, 10.0) * 0.5 * uSun, m * 0.9);
  }
  if (uAurora > 0.0 && y > 0.02) {
    vec3 a = vec3(0.0); for (int i = 0; i < 7; i++) { float hgt = 0.8 + float(i) * 0.09; vec2 q = d.xz / (y + 0.12) * hgt; float w = fb(vec3(q.x * 0.7 + uTime * 0.02, q.y * 0.35, uTime * 0.03)); float band = pow(1.0 - abs(w * 2.0 - 1.0), 14.0); a += band * mix(uAur, vec3(0.5, 0.15, 0.9), float(i) / 6.0) * (1.0 - float(i) / 8.0); }
    c += a * uAurora * 0.55 * smoothstep(0.02, 0.25, y) * smoothstep(1.0, 0.5, y);
  }
  gl_FragColor = vec4(c * uBoost, 1.0);
}`;

export function createSky(renderer) {
  const col = () => ({ value: new THREE.Color() }), f = (v = 0) => ({ value: v });
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: FS,
    uniforms: { uTime: U.uTime, uSunDir: U.uSunDir, uTop: col(), uMid: col(), uHor: col(), uGnd: col(), uSunC: col(), uCloudA: col(), uCloudB: col(), uAur: col(), uSun: f(1), uStars: f(), uCloud: f(), uCloudH: f(1), uAurora: f(), uPlanet: f(), uEnv: f(), uBoost: f(1) },
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat);
  dome.frustumCulled = false;
  dome.renderOrder = 50;
  const envScene = new THREE.Scene();
  const envDome = new THREE.Mesh(dome.geometry, mat);
  envDome.frustumCulled = false;
  envScene.add(envDome);
  let envRT = null;
  return {
    dome,
    set(s) {
      const u = mat.uniforms;
      for (const k of ['uTop', 'uMid', 'uHor', 'uGnd', 'uSunC', 'uCloudA', 'uCloudB', 'uAur']) u[k].value.set(s[k] ?? '#000');
      for (const [k, d] of [['uSun', 1], ['uStars', 0], ['uCloud', 0], ['uCloudH', 1], ['uAurora', 0], ['uPlanet', 0], ['uBoost', 1]]) u[k].value = s[k] ?? d;
      const pm = new THREE.PMREMGenerator(renderer);
      u.uEnv.value = 1;
      envRT?.dispose();
      envRT = pm.fromScene(envScene, 0, 0.1, 100);
      u.uEnv.value = 0;
      pm.dispose();
      return envRT.texture;
    },
  };
}
