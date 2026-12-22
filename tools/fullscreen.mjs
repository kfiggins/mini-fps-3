// node tools/fullscreen.mjs : the full screen button on the main and pause menus, with real clicks
import { open } from './lib.mjs';
const g = await open({ width: 1280, height: 720 }), p = g.page; let bad = 0;
const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, x); };
const click = async (a) => { await p.waitForSelector(`[data-a="${a}"]`, { timeout: 15000 }); await g.sleep(450); await p.click(`[data-a="${a}"]`); await g.sleep(600); };
const st = () => p.evaluate(() => ({ full: !!document.fullscreenElement, label: document.querySelector('[data-a="fullscreen"]')?.textContent, mode: window.__g.state.mode, locked: !!document.pointerLockElement }));
await p.evaluate(() => { window.__kb = []; const k = navigator.keyboard, l = k?.lock?.bind(k); if (l) k.lock = async (a) => { try { await l(a); window.__kb.push('locked ' + a); } catch (e) { window.__kb.push('refused ' + e.message); throw e; } }; });
let s = await st(); await g.shot('full-main'); ok('main menu has the button', s.label === 'Full screen');
await click('fullscreen'); s = await st(); ok('enters full screen, label flips', s.full && s.label === 'Exit full screen', JSON.stringify(s));
console.log('     Esc claim:', await p.evaluate(() => window.__kb.join() || 'unsupported'));
await click('go:setup'); await click('start'); await g.sleep(1500); s = await st(); ok('playing in full screen with the mouse captured', s.full && s.locked && s.mode === 'playing', JSON.stringify(s));
await p.keyboard.press('Escape'); await g.sleep(700); s = await st(); await g.shot('full-pause'); ok('Esc pauses and stays full screen', s.full && s.mode === 'paused' && !s.locked, JSON.stringify(s));
await click('resume'); await g.sleep(1500); s = await st(); ok('resumes', s.full && s.locked && s.mode === 'playing', JSON.stringify(s));
await p.keyboard.press('KeyP'); await g.sleep(600); await click('fullscreen'); s = await st(); ok('leaves full screen from pause', !s.full && s.label === 'Full screen' && s.mode === 'paused', JSON.stringify(s));
process.exitCode = (await g.close()) || bad ? 1 : 0;
