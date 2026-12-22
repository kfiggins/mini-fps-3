import * as THREE from 'three';
import { U, patch, robotDepthMaterial, MAX_BONES, BONE_TEX_W } from '../../core/gfx.js';
import { MAX_ENEMIES } from '../../core/constants.js';
import { MODELS } from './models.js';

// GPU-skinned robot renderer. Every robot owns one ROW of a float texture:
// 16 bones x 3 texels (a 3x4 matrix), then flash/dissolve, glow and tint.
// Each model is a single instanced draw no matter how many are alive.

const W = BONE_TEX_W, FX = MAX_BONES * 12;

export function createBatch(scene) {
  const data = new Float32Array(W * MAX_ENEMIES * 4);
  const tex = new THREE.DataTexture(data, W, MAX_ENEMIES, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  U.uBones.value = tex;
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true }), { robot: true });
  const depth = robotDepthMaterial();
  const kinds = new Map(), free = [];
  for (let i = MAX_ENEMIES - 1; i >= 0; i--) free.push(i);

  function kind(name) {
    if (kinds.has(name)) return kinds.get(name);
    const model = MODELS[name](), g = new THREE.InstancedBufferGeometry();
    for (const k in model.geo.attributes) g.setAttribute(k, model.geo.attributes[k]);
    g.setIndex(model.geo.index);
    const slots = new THREE.InstancedBufferAttribute(new Float32Array(MAX_ENEMIES), 1);
    slots.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aSlot', slots);
    g.instanceCount = 0;
    const mesh = new THREE.Mesh(g, mat);
    mesh.customDepthMaterial = depth;
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.visible = false;
    scene.add(mesh);
    const k = { model, mesh, slots, n: 0, tris: g.index.count / 3 };
    kinds.set(name, k);
    return k;
  }
  // build and upload every model at boot so the first spawn never hitches
  for (const name in MODELS) kind(name);

  return {
    data, kind, mat,
    alloc: () => (free.length ? free.pop() : -1),
    release: (s) => { free.push(s); },
    get free() { return free.length; },
    // world matrix of bone b written as 3 rows
    setBone(slot, b, m) { data.set(m, (slot * W + b * 3) * 4); },
    fx(slot, fr, fg, fb, dis, gr, gg, gb, gi, tr, tg, tb, ta) {
      const o = slot * W * 4 + FX;
      data[o] = fr; data[o + 1] = fg; data[o + 2] = fb; data[o + 3] = dis;
      data[o + 4] = gr; data[o + 5] = gg; data[o + 6] = gb; data[o + 7] = gi;
      data[o + 8] = tr; data[o + 9] = tg; data[o + 10] = tb; data[o + 11] = ta;
    },
    begin() { for (const k of kinds.values()) k.n = 0; },
    draw(k, slot) { k.slots.array[k.n++] = slot; },
    end() {
      for (const k of kinds.values()) {
        k.mesh.visible = k.n > 0; k.mesh.geometry.instanceCount = k.n;
        if (k.n) k.slots.needsUpdate = true;
      }
      tex.needsUpdate = true;
    },
    warm(on) { for (const k of kinds.values()) { k.mesh.visible = on; } },
  };
}
