import * as THREE from 'three';

// The shared shading contract. Every lit material in the game goes through
// patch(), which adds:
//   - the baked light volume: a 3D texture holding coloured bounce light (rgb)
//     and sky visibility (a), so an arena can have any number of static lights
//     for the price of one texture fetch
//   - height fog with sun in-scatter
//   - optional features: GPU-skinned robots, packed procedural textures,
//     first-person viewmodel projection, wind
// Uniform objects are shared by reference, so one write reaches every material.

export const MAX_BONES = 16;
export const BONE_TEX_W = MAX_BONES * 3 + 4;

const white3D = new THREE.Data3DTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, 1);
white3D.needsUpdate = true;
const grey = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
grey.needsUpdate = true;

export const U = {
  uTime: { value: 0 },
  uLV: { value: white3D },
  uLVMin: { value: new THREE.Vector3(-100, -100, -100) },
  uLVInv: { value: new THREE.Vector3(0.005, 0.005, 0.005) },
  uFogCol: { value: new THREE.Color(0x8899aa) },
  uFogSun: { value: new THREE.Color(0xffeecc) },
  uFogP: { value: new THREE.Vector4(0.004, 0.05, 0, 1) }, // density, height falloff, base height, max opacity
  uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3) },
  uMacro: { value: grey },
  uBones: { value: null },
  uVmProj: { value: new THREE.Matrix4() },
  uWind: { value: 1 },
  uFlash: { value: new THREE.Vector3(1, 1, 1) }, // global emissive multiplier per channel (blackouts)
};

export const FOG_GLSL = /* glsl */ `
uniform vec3 uFogCol; uniform vec3 uFogSun; uniform vec4 uFogP; uniform vec3 uSunDir;
vec4 fogAt(vec3 wp) {
  vec3 d = wp - cameraPosition; float l = length(d); vec3 v = d / max(l, 1e-3);
  float a = cameraPosition.y - uFogP.z, k = uFogP.y * v.y;
  float f = uFogP.x * exp(-max(a, 0.0) * uFogP.y) * (abs(k) > 1e-4 ? (1.0 - exp(-clamp(l * k, -20.0, 20.0))) / k : l);
  float o = (1.0 - exp(-f)) * uFogP.w;
  float s = pow(max(dot(v, uSunDir), 0.0), 8.0);
  return vec4(mix(uFogCol, uFogSun, s * 0.7), clamp(o, 0.0, 1.0));
}`;

export const BONE_GLSL = /* glsl */ `
uniform highp sampler2D uBones;
attribute float aBone; attribute float aSlot;
vec4 bt(int x) { return texelFetch(uBones, ivec2(x, int(aSlot)), 0); }
vec3 bonePos(vec3 p) { int b = int(aBone) * 3; vec4 q = vec4(p, 1.0); return vec3(dot(bt(b), q), dot(bt(b + 1), q), dot(bt(b + 2), q)); }
vec3 boneNor(vec3 n) { int b = int(aBone) * 3; return vec3(dot(bt(b).xyz, n), dot(bt(b + 1).xyz, n), dot(bt(b + 2).xyz, n)); }
`;

// opts: tex (packed procedural textures), surf (per-vertex rough/metal/glow),
//       robot (GPU-skinned), vm (viewmodel projection), wind, noLV
export function patch(mat, opts = {}) {
  const key = 'g3:' + Object.keys(opts).filter((k) => opts[k]).sort().join(',');
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (s) => {
    for (const k in U) s.uniforms[k] = U[k];
    let vs = s.vertexShader, fs = s.fragmentShader;
    let vh = 'varying vec3 vWPos;\nuniform float uTime; uniform float uWind;\n';
    let fh = 'varying vec3 vWPos;\nprecision highp sampler3D;\nuniform sampler3D uLV; uniform vec3 uLVMin; uniform vec3 uLVInv; uniform sampler2D uMacro; uniform float uTime; uniform vec3 uFlash;\n' + FOG_GLSL + '\n';
    if (opts.surf || opts.robot) {
      vh += 'attribute vec3 aSurf; varying vec3 vSurf; varying vec3 vObj;\n';
      fh += 'varying vec3 vSurf; varying vec3 vObj;\n';
      vs = vs.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = aSurf; vObj = position;');
      fs = fs.replace('#include <roughnessmap_fragment>', `
        vec3 mN = texture2D(uMacro, vObj.xy * 0.9 + vObj.z * 0.7).rgb;
        float roughnessFactor = clamp(vSurf.x + (mN.r - 0.5) * 0.35, 0.05, 1.0);
        diffuseColor.rgb *= 0.86 + mN.g * 0.28;`)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;');
    }
    if (opts.robot) {
      vh += BONE_GLSL + 'varying vec4 vFx; varying vec3 vGlow; varying vec4 vTint;\n';
      fh += 'varying vec4 vFx; varying vec3 vGlow; varying vec4 vTint;\n';
      vs = vs.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = boneNor(normal);')
        .replace('#include <begin_vertex>', `vec3 transformed = bonePos(position); vSurf = aSurf; vObj = position;
          vFx = bt(${MAX_BONES * 3}); { vec4 g = bt(${MAX_BONES * 3 + 1}); vGlow = g.rgb * g.a; } vTint = bt(${MAX_BONES * 3 + 2});`);
      fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb, vTint.a * (1.0 - vSurf.z));
          float dN = texture2D(uMacro, vObj.xy * 1.7 + vObj.zz * 1.3).b;
          float dEdge = 0.0;
          if (vFx.a > 0.001) { float q = dN * 0.9 + 0.05; if (q < vFx.a) discard; dEdge = smoothstep(0.12, 0.0, q - vFx.a); }`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vGlow * vSurf.z + vFx.rgb + vGlow * dEdge * 2.0;');
    } else if (opts.surf) {
      fs = fs.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vSurf.z;');
    } else {
      fs = fs.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uFlash;');
    }
    if (opts.basic) fs = fs.replace('#include <opaque_fragment>', 'outgoingLight *= uFlash;\n#include <opaque_fragment>');
    if (opts.tex) {
      // map: rgb = sqrt(albedo), a = metal mask. normalMap: xyz normal, a = roughness
      fs = fs.replace('#include <map_fragment>', `vec4 gA = texture2D(map, vMapUv); diffuseColor.rgb *= gA.rgb * gA.rgb;
          vec4 gN = texture2D(normalMap, vNormalMapUv);
          float mac = texture2D(uMacro, vWPos.xz * 0.021 + vWPos.y * 0.017).r + texture2D(uMacro, vWPos.xz * 0.0063).g;
          diffuseColor.rgb *= 0.62 + 0.38 * mac;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * gN.a, 0.04, 1.0);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * gA.a;');
    }
    if (opts.wind) {
      vh += 'attribute float aWind;\n';
      vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 ip = vec3(0.0);
        #ifdef USE_INSTANCING
          ip = instanceMatrix[3].xyz;
        #endif
        float ph = uTime * 1.6 + (ip.x + position.x) * 0.35 + (ip.z + position.z) * 0.27;
        transformed.x += (sin(ph) + 0.5 * sin(ph * 2.3 + 1.0)) * aWind * 0.12 * uWind;
        transformed.z += cos(ph * 0.8) * aWind * 0.08 * uWind; }`);
    }
    if (opts.vm) {
      // own projection (fixed FOV) squeezed into the first 5% of depth so guns
      // never clip into walls, yet still get world shadows and lighting
      vh += 'uniform mat4 uVmProj;\n';
      vs = vs.replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        gl_Position = uVmProj * mvPosition;
        gl_Position.z = (-1.0 + (gl_Position.z / gl_Position.w + 1.0) * 0.05) * gl_Position.w;`);
    }
    vs = vs.replace('void main() {', vh + 'void main() {').replace('#include <fog_vertex>', opts.robot
      ? 'vWPos = transformed;'
      : `{ vec4 wp4 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
        #endif
        vWPos = (modelMatrix * wp4).xyz; }`);
    if (!opts.noLV) {
      fs = fs.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        { vec3 wn = inverseTransformDirection(normal, viewMatrix);
          vec4 lv = texture(uLV, (vWPos + wn * 0.75 - uLVMin) * uLVInv);
          irradiance = irradiance * lv.a + lv.rgb * uFlash;
          radiance = radiance * mix(0.12, 1.0, lv.a) + lv.rgb * uFlash * 0.12; }`);
    }
    fs = fs.replace('void main() {', fh + 'void main() {')
      .replace('#include <fog_fragment>', opts.vm ? '' : '{ vec4 fg = fogAt(vWPos); gl_FragColor.rgb = mix(gl_FragColor.rgb, fg.rgb, fg.a); }');
    s.vertexShader = vs; s.fragmentShader = fs;
  };
  return mat;
}

// depth material for GPU-skinned robots (so they cast real shadows)
export function robotDepthMaterial() {
  const m = new THREE.MeshDepthMaterial();
  m.customProgramCacheKey = () => 'g3:robotdepth';
  m.onBeforeCompile = (s) => {
    s.uniforms.uBones = U.uBones;
    s.vertexShader = s.vertexShader.replace('void main() {', BONE_GLSL + 'void main() {')
      .replace('#include <begin_vertex>', `vec3 transformed = bonePos(position); if (bt(${MAX_BONES * 3}).a > 0.6) transformed = vec3(0.0, -500.0, 0.0);`);
  };
  return m;
}
