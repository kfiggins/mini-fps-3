import * as THREE from 'three';
import './hud.css';
import { icon } from '../../core/icons.js';
import { clamp } from '../../core/constants.js';

// HUD slice: everything on the glass during play. Reads state, never writes it.
// DOM is only touched when a value actually changed.
const TIPS = [
  { id: 'move', html: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to move, <kbd>Shift</kbd> to dash', done: 'player:dash' },
  { id: 'slide', html: '<kbd>C</kbd> to slide, and again in the air to slam', done: 'player:slide' },
  { id: 'ability', html: '<kbd>Q</kbd> uses your gadget', done: 'ability:used' },
  { id: 'nade', html: 'Hold <kbd>G</kbd> to cook a grenade, release to throw', done: 'grenade:thrown' },
  { id: 'swap', html: '<kbd>1</kbd> <kbd>2</kbd> or the wheel swaps guns', done: 'weapon:swapped' },
];
export function createHud(state, bus) {
  const root = document.getElementById('hud'), P = state.player, el = (cls, html = '', parent = root) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; parent.appendChild(d); return d; };
  const cache = new Map();
  const set = (n, k, v) => { let c = cache.get(n); if (!c) cache.set(n, (c = {})); if (c[k] === v) return; c[k] = v; if (k === 'html') n.innerHTML = v; else if (k === 'text') n.textContent = v; else if (k === 'class') n.className = v; else n.style[k] = v; };
  const bar = (n, f) => set(n, 'transform', `scaleX(${clamp(f, 0, 1).toFixed(3)})`);

  const scope = el('h-scope', '<i></i><i></i><b></b>');
  const cross = el('h-cross', '<i class="v"></i><i class="v"></i><i class="h"></i><i class="h"></i><i class="d"></i>'), arm = [...cross.children];
  const hit = el('h-hit', '<i></i><i></i><i></i><i></i>'); [...hit.children].forEach((n, i) => { n.dataset.a = 45 + i * 90; });
  const ringH = '<svg class="r" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="none" stroke="rgba(6,10,16,.6)" stroke-width="5"/><circle class="p" cx="32" cy="32" r="28" fill="none" stroke="currentColor" stroke-width="5" stroke-dasharray="176" stroke-dashoffset="176"/></svg>';
  const ring = el('h-ring', ringH), ringP = ring.querySelector('.p');
  const vit = el('h-vit', '<div class="h-hp"><b></b><span></span></div><div class="bar"><i class="lag"></i><i></i></div><div class="bar arm"><i></i></div><div class="h-dash"></div>'), hpT = vit.querySelector('b'), arT = vit.querySelector('span'), [hpLag, hpB, arB] = vit.querySelectorAll('.bar i'), dashes = vit.querySelector('.h-dash');
  const gun = el('h-gun', '<div class="n"><span></span><b></b></div><div class="a"><span></span><small></small></div><div class="bar x"><i></i></div><div class="o"></div>'), gLv = gun.querySelector('.n span'), gN = gun.querySelector('.n b'), gA = gun.querySelector('.a'), gC = gA.children[0], gM = gA.children[1], gX = gun.querySelector('.x i'), gO = gun.querySelector('.o');
  const abs = el('h-abs'), ab = [0, 1].map((i) => { const n = el('h-ab', `<span></span><div class="cd"></div><kbd>${i ? 'E' : 'Q'}</kbd><em></em><span class="c"></span>`, abs); return { n, ic: n.children[0], cd: n.children[1], t: n.querySelector('em'), c: n.querySelector('.c') }; }), ult = el('h-ult', `${ringH}${icon('ult')}<kbd>X</kbd>`), ultP = ult.querySelector('.p'); abs.insertBefore(ult, ab[1].n);
  const top = el('h-top', '<div class="h-obj"></div><div class="bar"><i></i></div><div class="bs"></div>'), obj = top.children[0], objBar = top.children[1], objB = objBar.children[0], bossBox = top.children[2]; const bosses = new Map();
  const run = el('h-run', '<div class="s"></div><div class="w"></div><div class="c"></div><div class="m"><span></span><div class="bar"><i></i></div></div>'), rS = run.children[0], rW = run.children[1], rC = run.children[2], rM = run.children[3], rMt = rM.children[0], rMb = rM.querySelector('i');
  const feed = el('h-feed'), ban = el('h-ban', '<div class="a"></div><div class="b"></div>'), call = el('h-call'), warn = el('h-warn'), tip = el('h-tip'), exec = el('h-exec', 'F  EXECUTE'), mech = el('h-mech', '<span>MECH</span><div class="bar"><i></i></div>'), fps = el('h-fps');
  const dirs = [0, 1, 2, 3].map(() => ({ n: el('h-dir', '<i></i>'), t: 0, x: 0, z: 0 })); let dk = 0;
  const marks = Array.from({ length: 6 }, () => el('h-mk', '<svg width="20" height="20" viewBox="0 0 20 20"><path d="M10 1l9 9-9 9-9-9z" fill="rgba(6,10,16,.55)" stroke="currentColor" stroke-width="2.4"/></svg><span></span>'));
  let hitT = 0, hitBig = 0, banT = 0, banD = 1, callT = 0, warnT = 0, lag = 1, score = 0, tipCur = null, tipT = 0, fpsT = 0, warnKey = '', warnAt = 0; const q = [];

  bus.on('shot:result', (r) => { hitT = r.kill ? 0.3 : 0.16; hitBig = r.kill ? 1 : 0; set(hit, 'color', r.kill ? '#ff4a3a' : r.head ? '#ffd23a' : '#ffffff'); });
  bus.on('player:hurt', ({ from, amount }) => { if (!from) return; const d = dirs[dk++ % 4]; d.t = 1.1; d.x = from.x; d.z = from.z; d.n.firstChild.style.transform = `scale(${clamp(0.6 + amount / 30, 0.6, 1.4)})`; });
  const show = (b) => { banT = banD = b.big ? 3.6 : 2.2; set(ban, 'class', b.big ? 'h-ban big' : 'h-ban'); ban.children[0].textContent = b.title; ban.children[0].style.color = b.color || '#eef3f8'; ban.children[1].textContent = b.sub || ''; };
  bus.on('hud:banner', (b) => { if (banT > 0.9 && q.length < 3) q.push(b); else show(b); });
  bus.on('hud:callout', ({ text, level = 2 }) => { callT = 1.5; call.textContent = text; call.style.fontSize = `calc(${26 + level * 3}*var(--u))`; });
  bus.on('hud:warn', ({ text, good }) => { if (text === warnKey && state.time - warnAt < 1.5) return; warnKey = text; warnAt = state.time; warnT = 1.8; warn.textContent = text; warn.style.color = good ? '#ffd36b' : '#ff6a55'; });
  const line = (text, color) => { const n = el('', '', feed); n.textContent = text; if (color) n.style.color = color; while (feed.children.length > 6) feed.firstChild.remove(); setTimeout(() => n.remove(), 3200); };
  bus.on('hud:kill', (k) => { if (k.name === state.foeDefs.mite?.name && !k.elite) return; line(`${k.name}  +${k.pts}`, k.boss || k.champion ? '#ffd36b' : k.elite ? '#d89bff' : k.head ? '#ffe28a' : '#e4eaf1'); });
  bus.on('hud:feed', ({ text, color }) => line(text, color)); bus.on('hud:level', ({ id, level }) => line(`${state.weapons.defs[id].name} level ${level}`, '#ffb23a'));
  bus.on('hud:exec', ({ heal }) => line(`Executed. +${Math.round(heal)} health`, '#6af0a0')); bus.on('synergy', (y) => show({ title: y.name, sub: y.desc, color: '#ff9af0', big: true })); bus.on('wave:cleared', ({ kind }) => { if (kind === 'boss') q.length = 0; });
  bus.on('foe:new', ({ type }) => { const f = state.foeDefs[type]; if (f?.tip && !f.boss) setTip(`<b>${f.name}</b>&nbsp; ${f.tip}`, 5.5); });
  const clear = () => { q.length = 0; banT = callT = warnT = 0; feed.innerHTML = ''; for (const d of dirs) d.t = 0; for (const b of bosses.values()) b.n.remove(); bosses.clear(); }; bus.on('run:start', () => { clear(); lag = 1; score = 0; tipCur = null; tipT = 0; }); bus.on('sector:transition', clear);
  function setTip(html, t) { tip.innerHTML = html; tipT = t; }
  for (const t of TIPS) bus.on(t.done, () => { if (state.profile.tips[t.id]) return; state.profile.tips[t.id] = 1; bus.emit('profile:changed'); if (tipCur === t) { tipCur = null; tipT = Math.min(tipT, 0.4); } });
  bus.on('key', ({ code }) => { if (state.mode === 'playing' && (code === 'Digit1' || code === 'Digit2')) bus.emit('weapon:swapped'); }); bus.on('wheel', () => bus.emit('weapon:swapped'));
  bus.on('key', ({ code }) => { if (state.mode === 'playing' && code === 'KeyG') bus.emit('grenade:thrown'); });

  const v = new THREE.Vector3();
  function mark(n, p, label, color, W, H) {
    v.set(p.x, p.y + 1.4, p.z).project(state.camera); const back = v.z > 1; let x = v.x, y = v.y; if (back) { x = -x; y = -Math.abs(y) - 0.4; } const m = Math.max(Math.abs(x) / 0.9, Math.abs(y) / 0.66); if (m > 1 || back) { x /= m || 1; y /= m || 1; }
    set(n, 'display', 'block'); set(n, 'color', color); n.style.transform = `translate(${((x * 0.5 + 0.5) * W).toFixed(1)}px,${((0.5 - y * 0.5) * H).toFixed(1)}px)`; set(n.lastChild, 'text', label);
  }

  return { update(dt) {
    const on = state.mode === 'playing' && !!state.run; set(root, 'class', on ? '' : 'off'); if (!on) return;
    const R = state.run, W = state.weapons, A = state.abilities, S = innerHeight, w = innerWidth, M = state.mech, def = W.defs[W.id];
    // aim
    const scoped = W.scoped && !P.inMech; set(scope, 'display', scoped ? 'block' : 'none'); set(cross, 'color', state.settings.crosshair || '#fff'); set(cross, 'opacity', scoped || (W.ads > 0.6 && !P.inMech) || !P.alive ? '0' : '1');
    const gap = Math.round(clamp((P.inMech ? 0.02 : W.spread) * S * 0.62, 3, 70)) + 5; if (gap !== cross._g) { cross._g = gap; arm[0].style.transform = `translateY(${-gap}px)`; arm[1].style.transform = `translateY(${gap}px)`; arm[2].style.transform = `translateX(${-gap}px)`; arm[3].style.transform = `translateX(${gap}px)`; }
    hitT -= dt; set(hit, 'opacity', hitT > 0 ? '1' : '0'); if (hitT > 0) { const k = (hitBig ? 13 : 11) + hitT * (hitBig ? 34 : 26); for (const n of hit.children) n.style.transform = `rotate(${n.dataset.a}deg) translateX(${k.toFixed(1)}px)`; }
    const rp = W.reloading ? W.reloadP : W.charge > 0 ? W.charge : W.cook > 0 ? clamp(W.cook, 0, 1) : 0; set(ring, 'opacity', rp > 0 ? '0.85' : '0'); if (rp > 0) ringP.style.strokeDashoffset = (176 * (1 - rp)).toFixed(1);
    // vitals
    const hf = P.hp / P.maxHp; lag += (hf - lag) * Math.min(1, dt * (hf < lag ? 3 : 20)); set(hpT, 'text', String(Math.max(0, Math.ceil(P.hp)))); set(hpT, 'color', hf < 0.3 ? '#ff5a48' : hf > 1.01 ? '#7af0b0' : '#eef3f8'); bar(hpB, hf); bar(hpLag, lag); set(hpB, 'background', hf < 0.3 ? '#ff5a48' : '#eef3f8'); set(arT, 'html', P.armor >= 1 ? icon('shield', 17) + Math.ceil(P.armor) : ''); bar(arB, P.armor / P.maxArmor);
    const nd = P.maxDashes + (P.jet.owned ? 100 : 0); if (dashes._n !== nd) { dashes._n = nd; dashes.innerHTML = '<u><i></i></u>'.repeat(P.maxDashes) + (P.jet.owned ? '<u class="jet"><i></i></u>' : ''); } for (let i = 0; i < P.maxDashes; i++) { const n = dashes.children[i]?.firstChild; if (n) bar(n, i < P.dashes ? 1 : i === P.dashes ? clamp(1 - P.dashCd / 1.7, 0, 0.95) : 0); } if (P.jet.owned) bar(dashes.lastChild.firstChild, P.jet.fuel / P.jet.max);
    // gun
    const L = W.level[W.id] || 1, X = W.xpTable, mg = W.magSize(W.id), am = W.ammo[W.id]; set(gun, 'opacity', P.inMech ? '0' : '1'); set(gN, 'text', W.evolved[W.id] ? def.evo.name : def.name); set(gN, 'color', W.evolved[W.id] ? def.evo.color : '#eef3f8'); set(gLv, 'text', L >= 5 ? 'MAX' : `LV ${L}`); set(gLv, 'color', '#ffb23a'); set(gC, 'text', state.overclock ? '∞' : String(Math.ceil(am))); set(gM, 'text', String(mg)); set(gA, 'class', am <= mg * 0.25 && !state.overclock ? 'a low' : 'a'); bar(gX, L >= 5 ? 1 : (W.xp[W.id] - X[L - 1]) / (X[L] - X[L - 1]));
    const oth = W.slots[1 - W.cur]; set(gO, 'html', `<span>${icon('bomb', 18)}${W.grenades}</span><span>${2 - W.cur}&nbsp; ${W.evolved[oth] ? W.defs[oth].evo.name : W.defs[oth]?.name || ''}</span>`);
    // gadgets
    for (let i = 0; i < 2; i++) { const id = A.slots[i], u = ab[i], d = A.defs[id]; set(u.n, 'display', id ? 'grid' : 'none'); if (!id) continue; const cd = A.cd[i], full = d.cd * (state.stats.abilityCd || 1), ok = A.charges[i] > 0; set(u.ic, 'html', icon(d.icon, 28)); set(u.cd, 'transform', `scaleY(${ok ? 0 : clamp(cd / full, 0, 1).toFixed(2)})`); set(u.t, 'text', ok ? '' : String(Math.ceil(cd))); set(u.c, 'text', A.charges[i] > 1 ? `×${A.charges[i]}` : ''); set(u.n, 'color', ok ? '#eef3f8' : '#8894a2'); }
    const uf = A.ultT > 0 ? A.ultT / A.ultDur : A.ult; set(ult, 'class', A.ult >= 1 || A.ultT > 0 ? 'h-ult rdy' : 'h-ult'); set(ultP, 'strokeDashoffset', (176 * (1 - uf)).toFixed(0));
    set(mech, 'display', M.active ? 'block' : 'none'); if (M.active) { bar(mech.querySelector('i'), M.hp / M.maxHp); set(mech.firstChild, 'text', M.rocketCd > 0 ? `HULL ${Math.ceil(M.hp)}   ROCKETS ${M.rocketCd.toFixed(1)}s` : `HULL ${Math.ceil(M.hp)}   ROCKETS READY`); }
    // objective and bosses
    const O = R.objective, live = R.phase === 'active'; set(obj, 'html', O ? live ? `${O.name}<span>${O.text || ''}</span>` : R.phase === 'intro' ? `${O.name}<span>in ${Math.max(1, Math.ceil(R.countdown))}</span>` : '' : ''); const pb = live && ['uplink', 'survive', 'sabotage'].includes(O.id); set(objBar, 'display', pb ? 'block' : 'none'); if (pb) { bar(objB, O.progress); set(objB, 'background', O.contested ? '#ff5a48' : '#ffb23a'); }
    const bl = state.enemies.bosses; for (const b of bl) if (!bosses.has(b)) { const n = el('h-boss', '<div class="nm"><span></span><span></span></div><div class="bar"><i class="lag"></i><i></i></div>', bossBox); n.querySelector('span').textContent = b.name; bosses.set(b, { n, lag: 1, i: n.querySelectorAll('.bar i'), p: n.querySelectorAll('.nm span')[1] }); } for (const [b, h] of bosses) { if (!bl.includes(b)) { h.n.remove(); bosses.delete(b); continue; } const f = b.hp / b.maxHp; h.lag += (f - h.lag) * Math.min(1, dt * 3); bar(h.i[1], f); bar(h.i[0], h.lag); set(h.p, 'text', b.stagger > 0 ? 'STAGGERED' : b.shieldUp ? 'SHIELDED' : `${Math.ceil(f * 100)}%`); }
    // run
    score += (R.score - score) * Math.min(1, dt * 9); set(rS, 'text', Math.round(score).toLocaleString('en-US')); set(rC, 'html', `${icon('scrap', 18)}${R.scrap}`); set(rW, 'text', `Sector ${R.sector}, wave ${R.local} of 7`); const cm = R.combo > 1; set(rM, 'opacity', cm ? '1' : '0'); if (cm) { set(rMt, 'text', `×${R.combo.toFixed(1)}`); bar(rMb, R.comboT / (4 * (state.stats.comboTime || 1))); }
    // messages
    if (banT > 0) { banT -= dt; const a = clamp(Math.min((banD - banT) * 7, banT * 3), 0, 1); set(ban, 'opacity', a.toFixed(2)); set(ban, 'transform', `scale(${(1 + (1 - clamp((banD - banT) * 6, 0, 1)) * 0.22).toFixed(3)})`); } else { set(ban, 'opacity', '0'); if (q.length) show(q.shift()); }
    callT -= dt; set(call, 'opacity', clamp(callT * 3, 0, 1).toFixed(2)); set(call, 'transform', `scale(${(1 + clamp(callT - 1.32, 0, 1) * 4).toFixed(2)})`); warnT -= dt; set(warn, 'opacity', clamp(warnT * 3, 0, 1).toFixed(2));
    for (const d of dirs) { d.t -= dt; set(d.n, 'opacity', clamp(d.t * 1.4, 0, 0.9).toFixed(2)); if (d.t > 0) d.n.style.transform = `rotate(${(P.yaw - Math.atan2(-(d.x - P.pos.x), -(d.z - P.pos.z))).toFixed(3)}rad)`; }
    let br = null; if (P.alive && !P.inMech) for (const e of state.enemies.list) if (e.alive && e.broken && Math.hypot(e.center.x - P.eye.x, e.center.z - P.eye.z) < 4.6 + (state.stats.executeRange || 0) && (e.center.x - P.eye.x) * P.fwd.x + (e.center.z - P.eye.z) * P.fwd.z > 0) { br = e; break; } set(exec, 'opacity', br ? '1' : '0');
    // markers: objectives, then the last few robots
    let k = 0; if (live && O) { if (O.pos) mark(marks[k++], O.pos, O.inside ? '' : `${Math.round(Math.hypot(P.pos.x - O.pos.x, P.pos.z - O.pos.z))}m`, O.contested ? '#ff5a48' : '#ffb23a', w, S); else for (const p of O.markers) { if (k < 6) mark(marks[k++], p, `${Math.round(Math.hypot(P.pos.x - p.x, P.pos.z - p.z))}m`, '#ffb23a', w, S); } if (R.left <= 3 && !O.markers.length && !O.pos) for (const e of state.enemies.list) if (e.alive && !e.boss && k < 6 && (!e.los || e.dist > 20)) mark(marks[k++], e.pos, `${Math.round(e.dist)}m`, '#ff6a55', w, S); } for (; k < 6; k++) set(marks[k], 'display', 'none');
    // first-run hints, one at a time, only while unlearned
    if (tipT > 0) { tipT -= dt; if (tipT <= 0) tipCur = null; } else if (R.wave <= 3 && live) { const t = TIPS.find((x) => !state.profile.tips[x.id] && (x.id !== 'ability' || A.slots[0])); if (t) { tipCur = t; setTip(t.html, 9); } } set(tip, 'opacity', tipT > 0 && !M.active ? '1' : '0');
    if (state.settings.showFps) { if ((fpsT -= dt) <= 0) { fpsT = 0.4; set(fps, 'text', `${Math.round(1000 / Math.max(1, state.perf.dt))} fps`); } } else set(fps, 'text', '');
  } };
}
