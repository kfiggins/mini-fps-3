import * as THREE from 'three';
import { U } from '../../core/gfx.js';
import { clamp, damp } from '../../core/constants.js';
import { Post } from './post.js';

// Render slice: renderer, sun + live shadows, pooled flash lights, camera FOV
// and shake, time scale (hit-stop / bullet time), dynamic resolution.
//
// Reads  world.env, settings, player; listens arena:ready, light, shake, hitstop...
// Shadows are drawn live every frame. That is affordable because arenas are a
// few merged meshes and every robot of a kind is one instanced draw.

const QUALITY = {
  low: { max: 0.85, min: 0.55, samples: 0, ao: false, bloom: true, shadow: 1024, half: 34, skip: 2 },
  medium: { max: 1.2, min: 0.65, samples: 2, ao: false, bloom: true, shadow: 2048, half: 40, skip: 1 },
  high: { max: 1.5, min: 0.75, samples: 2, ao: true, bloom: true, shadow: 3072, half: 46, skip: 1 },
};
const LIGHTS = 4;
const VM_FOV = 58;

export function createRender(state, bus) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.autoClear = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the final pass encodes sRGB itself
  renderer.domElement.id = 'game';
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 600);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  const vmCam = new THREE.PerspectiveCamera(VM_FOV, 1, 0.01, 10);
  Object.assign(state, { scene, camera, renderer });

  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.bias = -0.0007;
  sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  scene.add(hemi);

  const pool = [];
  for (let i = 0; i < LIGHTS; i++) {
    const l = new THREE.PointLight(0xffffff, 0, 10, 2);
    scene.add(l);
    pool.push({ l, life: 0, max: 1, peak: 0 });
  }
  bus.on('light', ({ pos, color = 0xffaa55, intensity = 20, dist = 9, life = 0.1 }) => {
    // big flashes right next to the camera would white out the screen
    if (intensity > 12) { const c = camera.position; intensity *= clamp(Math.hypot(pos.x - c.x, pos.y - c.y, pos.z - c.z) / 11, 0.12, 1); }
    let s = pool[0], w = Infinity;
    for (const q of pool) { const v = q.life > 0 ? q.l.intensity : -1; if (v < w) { w = v; s = q; } }
    if (w > intensity * 2) return;
    s.l.position.set(pos.x, pos.y, pos.z);
    s.l.color.set(color);
    s.l.distance = dist; s.peak = s.l.intensity = intensity * 3; s.life = s.max = life;
  });

  const post = new Post(renderer);
  const fu = post.final.uniforms;
  let Q = QUALITY.high, scale = 1, env = {};

  function applySize() {
    const w = innerWidth, h = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, Q.max) * scale;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h);
    const pw = Math.max(2, Math.floor(w * ratio)), ph = Math.max(2, Math.floor(h * ratio));
    post.resize(pw, ph, Q);
    fu.uSharp.value = ratio < 1.2 ? 0.35 : 0.18;
    camera.aspect = vmCam.aspect = w / h;
    vmCam.updateProjectionMatrix();
    U.uVmProj.value.copy(vmCam.projectionMatrix);
    state.renderScale = ratio;
  }
  function applyQuality() {
    Q = QUALITY[state.settings.quality] || QUALITY.high;
    scale = 1;
    sun.shadow.map?.dispose(); sun.shadow.map = null;
    sun.shadow.mapSize.set(Q.shadow, Q.shadow);
    const c = sun.shadow.camera;
    c.left = c.bottom = -Q.half; c.right = c.top = Q.half; c.near = 1; c.far = 190;
    c.updateProjectionMatrix();
    applySize();
  }
  bus.on('quality:changed', applyQuality);
  addEventListener('resize', applySize);

  function applyEnv() {
    env = state.world.env;
    sun.color.set(env.sunCol); sun.intensity = env.sunInt;
    hemi.color.set(env.hemi[0]); hemi.groundColor.set(env.hemi[1]); hemi.intensity = env.hemi[2];
    U.uSunDir.value.set(...env.sunDir).normalize();
    U.uFogCol.value.set(env.fog.color); U.uFogSun.value.set(env.fog.sun);
    U.uFogP.value.set(env.fog.density, env.fog.falloff ?? 0.05, env.fog.base ?? 0, env.fog.max ?? 1);
    U.uFlash.value.set(1, 1, 1);
    const g = env.grade || {};
    fu.uExposure.value = env.exposure ?? 1; fu.uSat.value = g.sat ?? 1.08; fu.uCon.value = g.con ?? 1.05; fu.uVig.value = g.vig ?? 0.38;
    fu.uTint.value.set(...(g.tint || [1, 1, 1])); fu.uLift.value.set(...(g.lift || [0, 0, 0]));
    fu.uBloom.value = env.bloom ?? 0.55; post.down.uniforms.uThresh.value = env.bloomAt ?? 1.1;
    fu.uShaftCol.value.set(env.fog.sun);
  }
  bus.on('arena:ready', applyEnv);
  // mutators: fog and blackout restyle the air without rebuilding anything
  bus.on('mutator', ({ id }) => {
    if (!state.world) return;
    applyEnv();
    if (id === 'fog') { U.uFogP.value.x = Math.max(0.05, env.fog.density * 6); U.uFogP.value.w = 1; U.uFogP.value.y = 0.02; }
    if (id === 'blackout') { sun.intensity *= 0.08; hemi.intensity *= 0.22; U.uFlash.value.setScalar(0.35); fu.uExposure.value *= 0.9; U.uFogCol.value.multiplyScalar(0.12); U.uFogSun.value.multiplyScalar(0.12); }
  });

  // ---- feedback ----
  let shake = 0, shakeT = 0, hurt = 0, ca = 0, frost = 0, over = 0, stopT = 0, stopScale = 1;
  const flash = new THREE.Vector3();
  bus.on('player:hurt', ({ amount }) => { hurt = Math.min(1, hurt + 0.3 + amount / 45); ca = Math.min(1, ca + amount / 40); });
  bus.on('shake', (n) => { shake = Math.min(1, shake + n * (state.settings.shake ?? 1)); });
  bus.on('aberration', (n) => { ca = Math.min(1, ca + n); });
  bus.on('screenflash', ({ color, amount = 0.25 }) => { const c = new THREE.Color(color); flash.set(c.r, c.g, c.b).multiplyScalar(amount); });
  bus.on('frost', (n) => { frost = Math.min(1, Math.max(frost, n)); });
  bus.on('hitstop', ({ dur = 0.04, scale: s = 0.1 }) => { if (dur >= stopT) { stopT = dur; stopScale = s; } });

  // ---- dynamic resolution: hold the display's refresh rate ----
  let acc = 0, frames = 0, refresh = 1 / 60, goodT = 0, ceilingT = 0, warm = 0;
  function dynRes(dt) {
    if (state.mode !== 'playing') { acc = frames = 0; warm = 0; return; }
    warm += dt;
    if (warm < 1.5) return;
    acc += dt; frames++;
    if (acc < 1) return;
    const avg = acc / frames; acc = frames = 0;
    refresh = Math.min(refresh, Math.max(1 / 120, avg));
    ceilingT -= 1;
    const min = Q.min / Math.min(devicePixelRatio || 1, Q.max);
    if (avg > Math.max(refresh, 1 / 120) * 1.3 && scale > min) {
      scale = Math.max(min, scale * (avg > 1 / 40 ? 0.75 : 0.88));
      goodT = 0; ceilingT = 45; applySize();
    } else if (scale < 1) {
      goodT++;
      if (goodT > 12 && ceilingT <= 0) { goodT = 0; scale = Math.min(1, scale * 1.12); applySize(); }
    }
  }

  const rot = new THREE.Euler(), sunV = new THREE.Vector3(), tmp = new THREE.Vector3(), rgt = new THREE.Vector3(), up = new THREE.Vector3();
  let fovNow = 70, frameN = 0;

  return {
    renderer, post,
    init() { applyQuality(); },
    // compile every program up front so nothing hitches mid-fight
    async warmup() { await renderer.compileAsync(scene, camera).catch(() => {}); this.prime(); },
    prime() {
      // Metal builds a pipeline at the first DRAW, not at compile, so draw one
      // of everything (hidden meshes and empty pools included) before play.
      const undo = [];
      scene.traverse((o) => {
        const g = o.geometry, v = o.visible, f = o.frustumCulled, c = o.count, n = g?.isInstancedBufferGeometry ? g.instanceCount : null, d = g ? { ...g.drawRange } : null;
        undo.push(() => { o.visible = v; o.frustumCulled = f; if (o.isInstancedMesh) o.count = c; if (n !== null) g.instanceCount = n; if (d) g.setDrawRange(d.start, d.count); });
        o.visible = true; o.frustumCulled = false;
        if (o.isInstancedMesh && !o.count) o.count = 1;
        if (n === 0) g.instanceCount = 1;
        if (d && d.count === 0) g.setDrawRange(0, 3);
      });
      try { for (let i = 0; i < 2; i++) this.render(0.001); renderer.getContext().finish(); } finally { for (const f of undo) f(); }
    },
    // called before the simulation: owns state.timeScale
    updateTime(dt) {
      if (stopT > 0) stopT -= dt;
      const slow = state.slowmo || 1;
      state.timeScale = stopT > 0 ? Math.min(stopScale, slow) : slow;
    },
    render(dt) {
      dynRes(dt);
      U.uTime.value = state.gameTime;
      for (const s of pool) {
        if (s.life <= 0) continue;
        s.life -= dt;
        const t = Math.max(0, s.life / s.max);
        s.l.intensity = s.life > 0 ? s.peak * t * t : 0;
      }
      // FOV setting is horizontal at 16:9 so ultrawides gain side view, not fisheye
      const h = ((state.settings.fov || 95) * Math.PI) / 180;
      const base = (2 * Math.atan(Math.tan(h / 2) / (16 / 9)) * 180) / Math.PI;
      const want = base * (state.fovScale || 1) + (state.fovKick || 0) * (state.fovScale || 1);
      fovNow += (want - fovNow) * damp(26, dt);
      camera.fov = fovNow; camera.updateProjectionMatrix();

      shake = Math.max(0, shake - dt * 1.7);
      shakeT += dt * 28;
      const tr = shake * shake;
      rot.copy(camera.rotation);
      camera.rotation.x += Math.sin(shakeT * 1.13) * 0.034 * tr;
      camera.rotation.y += Math.sin(shakeT * 0.97 + 2) * 0.034 * tr;
      camera.rotation.z += Math.sin(shakeT * 1.31 + 4) * 0.05 * tr;
      camera.updateMatrixWorld(true);

      // shadow box follows the camera, snapped to texels so edges don't crawl
      sunV.copy(U.uSunDir.value);
      if (frameN++ % Q.skip === 0) {
        const texel = (Q.half * 2) / Q.shadow;
        camera.getWorldDirection(tmp);
        tmp.y = 0; tmp.multiplyScalar(Q.half * 0.45).add(camera.position); tmp.y = 4;
        rgt.crossVectors(up.set(0, 1, 0), sunV).normalize();
        up.crossVectors(sunV, rgt);
        const a = Math.round(tmp.dot(rgt) / texel) * texel, b = Math.round(tmp.dot(up) / texel) * texel, c = tmp.dot(sunV);
        tmp.set(0, 0, 0).addScaledVector(rgt, a).addScaledVector(up, b).addScaledVector(sunV, c);
        sun.target.position.copy(tmp);
        sun.position.copy(tmp).addScaledVector(sunV, 95);
        sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
        renderer.shadowMap.needsUpdate = true;
      }

      // post uniforms
      hurt = Math.max(0, hurt - dt * 1.9); ca = Math.max(0, ca - dt * 2.6); frost = Math.max(0, frost - dt * 1.2);
      flash.multiplyScalar(Math.max(0, 1 - dt * 5));
      over += ((state.overdriveOn ? 1 : 0) - over) * damp(8, dt);
      const p = state.player;
      const low = p.alive && state.mode === 'playing' && !p.inMech ? clamp(1 - p.hp / (p.maxHp * 0.35), 0, 1) : 0;
      fu.uHurt.value = Math.min(1, hurt + low * (0.4 + 0.14 * Math.sin(state.time * 6)));
      fu.uLow.value = Math.max(low, state.mode === 'over' ? 0.9 : 0, state.slowmo && state.slowmo < 0.7 ? 0.35 : 0);
      fu.uCA.value = ca * 0.02 + low * 0.004 + (state.slowmo < 0.7 ? 0.006 : 0);
      fu.uFrost.value = frost; fu.uOver.value = over; fu.uTime.value = state.time; fu.uFlash.value.copy(flash);
      // sun shafts only when the sun is on screen
      tmp.copy(camera.position).addScaledVector(sunV, 100).project(camera);
      camera.getWorldDirection(up);
      const facing = up.dot(sunV);
      fu.uSun.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5);
      fu.uShaft.value = facing > 0 && state.settings.quality !== 'low' ? (env.shafts ?? 0) * clamp(facing * 2, 0, 1) : 0;
      post.render(scene, camera);
      camera.rotation.copy(rot);
    },
  };
}
