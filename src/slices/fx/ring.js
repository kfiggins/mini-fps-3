import * as THREE from 'three';

// A stateless effect pool: every instance is written once (birth time + start
// values) and the vertex shader works out where it is now. Spawning is a few
// float writes; living costs the CPU nothing at all.
export class Ring {
  constructor(scene, base, layout, max, material, order = 24) {
    this.max = max; this.i = 0; this.lo = Infinity; this.hi = -1; this.wrap = false; this.last = -99; this.life = 0;
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    if (base.index) g.setIndex(base.index);
    for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    this.a = {};
    for (const k in layout) { const n = layout[k], at = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); this.a[k] = at; }
    g.instanceCount = max;
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; scene.add(this.mesh); this.clear();
  }
  next(now, life) {
    const i = this.i; this.i = (i + 1) % this.max; if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i;
    this.last = Math.max(this.last, now + life); return i;
  }
  flush(now) {
    this.mesh.visible = now < this.last;
    if (this.hi < 0) return;
    for (const k in this.a) { const at = this.a[k]; at.addUpdateRange(this.lo * at.itemSize, (this.hi - this.lo + 1) * at.itemSize); at.needsUpdate = true; }
    this.lo = Infinity; this.hi = -1;
  }
  kill(i) { this.a.aT.setX(i, -1e4); this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i); }
  // born long ago with a one second life. The life must stay positive: shaders test
  // age / life >= 1, so a negative one would read as alive forever
  clear() { const { array: t, itemSize: n } = this.a.aT; for (let i = 0; i < t.length; i += n) { t[i] = -1e4; t[i + 1] = 1; } this.lo = 0; this.hi = this.max - 1; this.last = -99; }
}
export const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
