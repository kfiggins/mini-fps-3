import * as THREE from 'three';

// Hand-rolled post chain. One HDR scene target (MSAA resolved by the GPU's
// tile memory), half-res ambient occlusion, a dual-filter bloom pyramid that
// also carries a sky mask for light shafts, then ONE uber pass that does
// everything else. Far fewer full-res passes than a stock EffectComposer.

const VS = 'out vec2 vUv; void main(){ vUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }';
const mk = (fs, uniforms, extra = {}) => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader: 'precision highp float;\n' + VS,
  fragmentShader: 'precision highp float; precision highp int; in vec2 vUv; out vec4 o;\n' + fs,
  uniforms, depthTest: false, depthWrite: false, ...extra,
});

const AO_FS = /* glsl */ `
uniform sampler2D tDepth; uniform vec4 uProj; uniform vec2 uTexel; uniform float uNear; uniform float uFar;
float lin(float d){ return uNear * uFar / (uFar - d * (uFar - uNear)); }
// snap to depth texel centres: reading between texels makes contour stripes
vec3 vp(vec2 uv){ vec2 R = vec2(textureSize(tDepth, 0)); vec2 c = clamp(floor(uv * R), vec2(0.0), R - 1.0); float z = lin(texelFetch(tDepth, ivec2(c), 0).r); return vec3(((c + 0.5) / R * 2.0 - 1.0) * uProj.xy * z, -z); }
void main(){
  float d = texture(tDepth, vUv).r;
  if (d >= 0.99999 || d < 0.055) { o = vec4(1.0); return; }
  vec3 p = vp(vUv);
  vec3 r = vp(vUv + vec2(uTexel.x, 0.0)), l = vp(vUv - vec2(uTexel.x, 0.0));
  vec3 t = vp(vUv + vec2(0.0, uTexel.y)), b = vp(vUv - vec2(0.0, uTexel.y));
  vec3 dx = abs(r.z - p.z) < abs(l.z - p.z) ? r - p : p - l;
  vec3 dy = abs(t.z - p.z) < abs(b.z - p.z) ? t - p : p - b;
  vec3 n = normalize(cross(dx, dy));
  float rad = 0.9;
  float sr = clamp(rad / (-p.z * uProj.y) * 0.5, uTexel.y * 2.0, 0.16);
  float ang = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831;
  float occ = 0.0;
  for (int i = 0; i < 9; i++) {
    float f = (float(i) + 0.5) / 9.0;
    float a = ang + float(i) * 2.399963;
    vec2 off = vec2(cos(a) * uProj.y / uProj.x, sin(a)) * sr * sqrt(f);
    vec3 v = vp(vUv + off) - p;
    float dd = dot(v, v);
    occ += max(0.0, dot(v, n) - 0.02 * -p.z * 0.15) / (dd + 0.02) * step(dd, rad * rad * 2.0);
  }
  float ao = clamp(1.0 - occ * 2.0 * rad / 9.0 * 0.85, 0.0, 1.0);
  ao = mix(ao, 1.0, smoothstep(45.0, 80.0, -p.z));
  o = vec4(ao, clamp(-p.z / 100.0, 0.0, 1.0), 0.0, 1.0);
}`;
const AOB_FS = /* glsl */ `
uniform sampler2D tAO; uniform vec2 uTexel;
void main(){
  vec2 c = texture(tAO, vUv).rg; float s = c.r, w = 1.0;
  for (int x = -1; x <= 2; x++) for (int y = -1; y <= 2; y++) {
    vec2 q = texture(tAO, vUv + (vec2(float(x), float(y)) - 0.5) * uTexel).rg;
    float k = max(0.0, 1.0 - abs(q.g - c.g) * 160.0); s += q.r * k; w += k;
  }
  o = vec4(s / w);
}`;
const DOWN_FS = /* glsl */ `
uniform sampler2D tSrc; uniform sampler2D tDepth; uniform vec2 uTexel; uniform float uFirst; uniform float uThresh;
vec4 S(vec2 o_){ return texture(tSrc, vUv + o_ * uTexel); }
void main(){
  vec4 a = S(vec2(-1.0,-1.0)), b = S(vec2(1.0,-1.0)), c = S(vec2(-1.0,1.0)), d = S(vec2(1.0,1.0)), e = S(vec2(0.0));
  if (uFirst > 0.5) {
    // Karis average stops single hot pixels from shimmering
    vec4 A = vec4(1.0/(1.0+max(a.r,max(a.g,a.b))), 1.0/(1.0+max(b.r,max(b.g,b.b))), 1.0/(1.0+max(c.r,max(c.g,c.b))), 1.0/(1.0+max(d.r,max(d.g,d.b))));
    vec3 v = (a.rgb*A.x + b.rgb*A.y + c.rgb*A.z + d.rgb*A.w) / dot(A, vec4(1.0));
    v = min(v, vec3(24.0));
    float br = max(v.r, max(v.g, v.b));
    float sky = step(0.99999, texture(tDepth, vUv).r);
    o = vec4(v * smoothstep(uThresh, uThresh + 0.8, br), sky);
  } else o = (a + b + c + d) * 0.15 + e * 0.4;
}`;
const UP_FS = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uW;
void main(){
  vec3 s = texture(tSrc, vUv).rgb * 4.0;
  s += (texture(tSrc, vUv + vec2(-1.0,0.0)*uTexel).rgb + texture(tSrc, vUv + vec2(1.0,0.0)*uTexel).rgb + texture(tSrc, vUv + vec2(0.0,-1.0)*uTexel).rgb + texture(tSrc, vUv + vec2(0.0,1.0)*uTexel).rgb) * 2.0;
  s += texture(tSrc, vUv + vec2(-1.0,-1.0)*uTexel).rgb + texture(tSrc, vUv + vec2(1.0,-1.0)*uTexel).rgb + texture(tSrc, vUv + vec2(-1.0,1.0)*uTexel).rgb + texture(tSrc, vUv + vec2(1.0,1.0)*uTexel).rgb;
  o = vec4(s / 16.0 * uW, 0.0);
}`;
const FINAL_FS = /* glsl */ `
uniform sampler2D tScene; uniform sampler2D tAO; uniform sampler2D tBloom; uniform sampler2D tSky;
uniform float uBloom, uExposure, uSat, uCon, uVig, uHurt, uLow, uCA, uTime, uAO, uShaft, uFrost, uOver, uFade, uSharp;
uniform vec3 uTint, uLift, uShaftCol, uFlash; uniform vec2 uSun, uRes;
vec3 aces(vec3 v){
  v = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777) * v;
  vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return clamp(mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602) * (a / b), 0.0, 1.0);
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 c = vUv - 0.5; float r2 = dot(c, c);
  vec3 col;
  if (uCA > 0.0002) {
    vec2 k = c * r2 * uCA * 6.0 + c * uCA * 0.25;
    col = vec3(texture(tScene, vUv - k).r, texture(tScene, vUv).g, texture(tScene, vUv + k).b);
  } else col = texture(tScene, vUv).rgb;
  if (uSharp > 0.0) {
    vec2 px = 1.0 / uRes;
    vec3 nb = texture(tScene, vUv + vec2(px.x, 0.0)).rgb + texture(tScene, vUv - vec2(px.x, 0.0)).rgb + texture(tScene, vUv + vec2(0.0, px.y)).rgb + texture(tScene, vUv - vec2(0.0, px.y)).rgb;
    vec3 sh = col + (col - nb * 0.25) * uSharp; col = clamp(sh, min(col, nb * 0.25) * 0.8, max(col, nb * 0.25) * 1.2);
  }
  col *= mix(1.0, texture(tAO, vUv).r, uAO);
  col += texture(tBloom, vUv).rgb * uBloom;
  if (uShaft > 0.001) {
    vec2 st = (uSun - vUv) / 14.0; vec2 q = vUv + st * hash(gl_FragCoord.xy); float s = 0.0, w = 1.0;
    for (int i = 0; i < 14; i++) { s += texture(tSky, q).a * w; w *= 0.93; q += st; }
    float fall = max(0.0, 1.0 - length((uSun - vUv) * vec2(uRes.x / uRes.y, 1.0)) * 0.75);
    col += uShaftCol * s / 14.0 * uShaft * fall * fall;
  }
  col *= uExposure;
  col = aces(col * 1.15);
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat * (1.0 - uLow * 0.55));
  col = col * uTint + uLift * (1.0 - l);
  float v = smoothstep(0.12, 0.62, r2 * 1.35);
  col *= 1.0 - v * uVig;
  float edge = smoothstep(0.08, 0.5, r2);
  col = mix(col, vec3(0.75, 0.02, 0.03), edge * uHurt * 0.75);
  col = mix(col, vec3(0.55, 0.85, 1.0), smoothstep(0.1, 0.5, r2 + 0.06 * sin(c.x * 40.0) * sin(c.y * 33.0)) * uFrost * 0.7);
  col += vec3(1.0, 0.62, 0.15) * edge * uOver * (0.22 + 0.06 * sin(uTime * 9.0));
  col += uFlash * (0.4 + edge);
  col = mix(col * 12.92, 1.055 * pow(max(col, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), col));
  col = clamp(mix(col, col * col * (3.0 - 2.0 * col), (uCon - 1.0) * 2.2), 0.0, 1.0);
  col += (hash(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * 0.018;
  o = vec4(col * uFade, 1.0);
}`;

const LEVELS = 5;

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.scene = new THREE.Scene();
    this.tri = new THREE.Mesh(new THREE.BufferGeometry(), null);
    this.tri.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
    this.tri.frustumCulled = false;
    this.scene.add(this.tri);
    this.cam = new THREE.Camera();
    const n = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() }), f = (v = 0) => ({ value: v });
    this.ao = mk(AO_FS, { tDepth: n(), uProj: { value: new THREE.Vector4() }, uTexel: v2(), uNear: f(0.1), uFar: f(600) });
    this.aob = mk(AOB_FS, { tAO: n(), uTexel: v2() });
    this.down = mk(DOWN_FS, { tSrc: n(), tDepth: n(), uTexel: v2(), uFirst: f(), uThresh: f(1) });
    this.up = mk(UP_FS, { tSrc: n(), uTexel: v2(), uW: f(1) }, { blending: THREE.AdditiveBlending });
    this.final = mk(FINAL_FS, {
      tScene: n(), tAO: n(), tBloom: n(), tSky: n(), uBloom: f(0.6), uExposure: f(1), uSat: f(1), uCon: f(1), uVig: f(0.3), uHurt: f(), uLow: f(), uCA: f(), uTime: f(),
      uAO: f(1), uShaft: f(), uFrost: f(), uOver: f(), uFade: f(1), uSharp: f(0), uTint: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: new THREE.Vector3() },
      uShaftCol: { value: new THREE.Color(1, 0.9, 0.7) }, uFlash: { value: new THREE.Vector3() }, uSun: v2(), uRes: v2(),
    });
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    this.white.needsUpdate = true;
  }
  resize(w, h, { samples, ao, bloom }) {
    this.dispose();
    this.w = w; this.h = h; this.useAO = ao; this.useBloom = bloom;
    const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples });
    this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const aw = Math.max(1, w >> 1), ah = Math.max(1, h >> 1);
    const r8 = { ...half, type: THREE.UnsignedByteType };
    this.aoA = ao ? new THREE.WebGLRenderTarget(aw, ah, r8) : null;
    this.aoB = ao ? new THREE.WebGLRenderTarget(aw, ah, r8) : null;
    this.mips = [];
    for (let i = 0, mw = w >> 1, mh = h >> 1; i < LEVELS; i++, mw >>= 1, mh >>= 1) this.mips.push(new THREE.WebGLRenderTarget(Math.max(2, mw), Math.max(2, mh), half));
    this.final.uniforms.uRes.value.set(w, h);
  }
  dispose() {
    for (const t of [this.rt, this.aoA, this.aoB, ...(this.mips || [])]) { t?.depthTexture?.dispose(); t?.dispose(); }
  }
  pass(mat, target) {
    this.tri.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }
  render(scene, camera) {
    const r = this.r;
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(scene, camera);
    const depth = this.rt.depthTexture;
    const fu = this.final.uniforms;
    if (this.useAO) {
      const u = this.ao.uniforms, th = Math.tan((camera.fov * Math.PI) / 360);
      u.tDepth.value = depth; u.uNear.value = camera.near; u.uFar.value = camera.far;
      u.uProj.value.set(th * camera.aspect, th, 0, 0);
      u.uTexel.value.set(1 / this.aoA.width, 1 / this.aoA.height);
      this.pass(this.ao, this.aoA);
      this.aob.uniforms.tAO.value = this.aoA.texture;
      this.aob.uniforms.uTexel.value.copy(u.uTexel.value);
      this.pass(this.aob, this.aoB);
      fu.tAO.value = this.aoB.texture;
    } else fu.tAO.value = this.white;
    const m = this.mips, du = this.down.uniforms, uu = this.up.uniforms;
    let src = this.rt;
    du.tDepth.value = depth;
    const levels = this.useBloom ? LEVELS : 1;
    for (let i = 0; i < levels; i++) {
      du.uFirst.value = i === 0 ? 1 : 0;
      du.tSrc.value = src.texture;
      du.uTexel.value.set(1 / src.width, 1 / src.height);
      this.pass(this.down, m[i]);
      src = m[i];
    }
    fu.tSky.value = m[0].texture;
    if (this.useBloom) {
      r.autoClear = false;
      for (let i = LEVELS - 1; i > 0; i--) {
        uu.tSrc.value = m[i].texture;
        uu.uTexel.value.set(1 / m[i].width, 1 / m[i].height);
        uu.uW.value = i > 2 ? 0.9 : 0.75;
        this.pass(this.up, m[i - 1]);
      }
    }
    fu.tBloom.value = m[0].texture;
    fu.tScene.value = this.rt.texture;
    this.pass(this.final, null);
  }
}
