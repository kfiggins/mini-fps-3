import * as THREE from 'three';

// Side-on portraits of the guns for menus, rendered once from the real models.
export function createThumbs(renderer, vm) {
  const cache = new Map(); let scene, cam, rt; const W = 440, H = 180;
  return (id, evo = false) => {
    const key = id + (evo ? '+' : ''); if (cache.has(key)) return cache.get(key);
    if (!scene) { scene = new THREE.Scene(); const k = new THREE.DirectionalLight('#fff4e0', 4); k.position.set(-3, 5, 2); const r = new THREE.DirectionalLight('#7fc8ff', 2.5); r.position.set(-1, 1, -5); scene.add(k, r, new THREE.HemisphereLight('#dfe8ff', '#5a5048', 2.4)); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 10); rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }); }
    const parts = vm.build(id, evo).parts, g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 }); for (const k in parts) { if (k.startsWith('arm')) continue; const m = new THREE.Mesh(parts[k].geometry, mat); m.position.copy(parts[k].position); g.add(m); }
    scene.add(g); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), half = Math.max(s.z / 2, (s.y / 2) * (W / H)) * 1.08; Object.assign(cam, { left: -half, right: half, top: half * H / W, bottom: -half * H / W }); cam.updateProjectionMatrix(); cam.position.set(c.x - 3, c.y + 0.35, c.z); cam.lookAt(c);
    const old = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), tm = renderer.toneMapping, sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
    const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = sh; scene.remove(g); mat.dispose();
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), im = x.createImageData(W, H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = ((H - 1 - j) * W + i) * 4, o = (j * W + i) * 4; for (let q = 0; q < 3; q++) im.data[o + q] = 255 * Math.pow(px[a + q] / 255, 1 / 2.2); im.data[o + 3] = px[a + 3]; } x.putImageData(im, 0, 0);
    const url = cv.toDataURL(); cache.set(key, url); return url;
  };
}
