// Input slice: keyboard, mouse and pointer lock -> state.input + bus events.
export function createInput(state, bus) {
  const I = state.input, canvas = state.renderer.domElement;
  let skip = 0;
  const typing = (e) => e.target?.tagName === 'INPUT' && e.target.type === 'text';
  addEventListener('keydown', (e) => {
    if (typing(e)) return;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'Slash', 'Quote', 'AltLeft'].includes(e.code)) e.preventDefault();
    if (!e.repeat) { I.keys[e.code] = true; bus.emit('key', { code: e.code }); }
  });
  addEventListener('keyup', (e) => { I.keys[e.code] = false; bus.emit('keyup', { code: e.code }); });
  addEventListener('blur', () => { I.keys = {}; I.fire = I.ads = false; });
  addEventListener('mousedown', (e) => {
    if (!I.locked) return;
    if (e.button === 0) { I.fire = true; bus.emit('key', { code: 'Mouse0' }); }
    if (e.button === 2) { I.ads = true; bus.emit('key', { code: 'Mouse2' }); }
    if (e.button > 2) { e.preventDefault(); bus.emit('key', { code: `Mouse${e.button}` }); }
  });
  addEventListener('mouseup', (e) => {
    if (e.button === 0) { I.fire = false; bus.emit('keyup', { code: 'Mouse0' }); }
    if (e.button === 2) { I.ads = false; bus.emit('keyup', { code: 'Mouse2' }); }
    if (e.button > 2) e.preventDefault();
  });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('wheel', (e) => { if (I.locked && Math.abs(e.deltaY) > 4) bus.emit('wheel', { dir: Math.sign(e.deltaY) }); }, { passive: true });
  addEventListener('mousemove', (e) => {
    if (!I.locked) return;
    if (skip > 0) { skip--; return; } // Chrome sends a bogus jump right after locking
    if (Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return;
    I.lookX += e.movementX; I.lookY += e.movementY;
  });
  document.addEventListener('pointerlockchange', () => {
    I.locked = document.pointerLockElement === canvas;
    skip = 2;
    if (!I.locked) { I.fire = I.ads = false; I.keys = {}; bus.emit('input:unlocked'); }
  });
  async function lock() {
    if (state.autopilot) { I.locked = true; return true; }
    try { await canvas.requestPointerLock({ unadjustedMovement: true }); return true; } catch { /* fall through: raw input unsupported */ }
    try { await canvas.requestPointerLock(); return true; } catch { return false; }
  }
  // Full screen. Browsers normally leave it on Esc, which is also our pause key, so
  // where supported (Chrome, Edge) claim Esc: a tap pauses, holding it leaves.
  const full = () => !!document.fullscreenElement;
  async function toggleFull() {
    try { if (full()) await document.exitFullscreen(); else await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { /* refused: stay as we are */ }
  }
  document.addEventListener('fullscreenchange', () => {
    if (full()) navigator.keyboard?.lock?.(['Escape']).catch(() => {}); else navigator.keyboard?.unlock?.();
    bus.emit('fullscreen:changed');
  });
  return { full, toggleFull, canFull: !!document.fullscreenEnabled, lock, unlock: () => { if (state.autopilot) I.locked = false; else document.exitPointerLock?.(); } };
}
