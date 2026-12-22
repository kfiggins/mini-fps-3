import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/700.css';
import '@fontsource/rajdhani/500.css';
import '@fontsource/rajdhani/700.css';
import { createBus } from './core/bus.js';
import { createState } from './core/state.js';
import { U } from './core/gfx.js';
import { createMeta } from './slices/meta/index.js';
import { createRender } from './slices/render/index.js';
import { createInput } from './slices/input/index.js';
import { createAudio } from './slices/audio/index.js';
import { createArenas } from './slices/arenas/index.js';
import { createNav } from './slices/nav/index.js';
import { createUpgrades } from './slices/upgrades/index.js';
import { createPlayer } from './slices/player/index.js';
import { createAbilities } from './slices/abilities/index.js';
import { createWeapons } from './slices/weapons/index.js';
import { createEnemies } from './slices/enemies/index.js';
import { createFx } from './slices/fx/index.js';
import { createPickups } from './slices/pickups/index.js';
import { createDrones } from './slices/drones/index.js';
import { createMech } from './slices/mech/index.js';
import { createShop } from './slices/shop/index.js';
import { createDirector } from './slices/director/index.js';
import { createHud } from './slices/hud/index.js';
import { createMenu } from './slices/menu/index.js';

// Composition root: the only file that knows every slice. Order matters for
// event handlers (upgrades rebuilds the stat block before others read it).
const state = createState(), bus = createBus();
const S = { meta: createMeta(state, bus) };
S.render = createRender(state, bus);
S.input = createInput(state, bus);
S.audio = createAudio(state, bus);
S.upgrades = createUpgrades(state, bus);
S.nav = createNav(state, bus);
S.player = createPlayer(state, bus);
S.arenas = createArenas(state, bus);
S.fx = createFx(state, bus);
S.abilities = createAbilities(state, bus);
S.mech = createMech(state, bus);
S.weapons = createWeapons(state, bus);
S.enemies = createEnemies(state, bus);
S.pickups = createPickups(state, bus);
S.drones = createDrones(state, bus);
S.shop = createShop(state, bus);
S.director = createDirector(state, bus);
S.hud = createHud(state, bus);
S.menu = createMenu(state, bus, S.input);

// a new world brings new materials: draw them once behind the transition screen
bus.on('arena:ready', () => { if (state.ready) S.render.prime(); });

let last = performance.now(), errors = 0;
state.perf = { sim: 0, draw: 0, dt: 0 };

function step(now) {
  const real = Math.min(0.05, Math.max(0.0001, (now - last) / 1000));
  last = now;
  simulate(real, true);
}
function simulate(real, draw) {
  const t0 = performance.now();
  state.time += real;
  S.render.updateTime(real);
  const dt = real * state.timeScale;
  S.player.look();
  if (state.mode === 'playing') {
    state.gameTime += dt;
    S.upgrades.update(dt);
    // slow frames simulate in two halves so physics stays stable
    const n = dt > 1 / 45 ? 2 : 1;
    for (let i = 0; i < n; i++) S.player.update(dt / n);
    S.player.updateCamera(dt);
    S.abilities.update(dt);
    S.mech.update(dt);
    S.weapons.update(dt, real);
    S.nav.update(dt);
    S.enemies.update(dt);
    S.pickups.update(dt);
    S.drones.update(dt);
    S.director.update(dt);
    S.arenas.update(dt);
  } else {
    if (state.mode !== 'paused') state.gameTime += real;
    S.director.update(real);
    if (state.mode === 'menu') { S.menu.camera(real); S.arenas.update(0); }
    else if (state.mode === 'over') { S.player.updateCamera(real); S.enemies.update(real * 0.35); }
  }
  S.fx.update(state.mode === 'paused' ? 0 : dt);
  S.hud.update(real);
  S.menu.update(real);
  S.audio.update(real);
  if (!draw) return;
  const t1 = performance.now();
  S.render.render(real);
  const t2 = performance.now(), P = state.perf;
  P.sim += (t1 - t0 - P.sim) * 0.08; P.draw += (t2 - t1 - P.draw) * 0.08; P.dt += (real * 1000 - P.dt) * 0.08;
}
function frame(now) {
  requestAnimationFrame(frame); // schedule first: one bad frame must not kill the loop
  if (state.frozen) { last = now; return; }
  try { step(now); } catch (err) { if (errors++ < 5) console.error('frame error', err); }
}

async function boot() {
  await Promise.all([document.fonts.load('700 40px "Chakra Petch"'), document.fonts.load('700 40px "Rajdhani"')]).catch(() => {});
  S.render.init();
  S.arenas.load(state.menuArena || 'verdant');
  S.weapons.warm();
  await S.render.warmup();
  document.getElementById('boot').classList.add('done');
  state.ready = true;
  requestAnimationFrame((t) => { last = t; frame(t); });
}
setTimeout(boot, 20);

// dev and test handle: localhost only
if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  window.__g = { state, bus, S, U, debug: {
    start(difficulty = 'normal', operator = 'vanguard', threat = 0) { state.autopilot = true; bus.emit('run:begin', { difficulty, operator, threat }); state.input.locked = true; },
    simulate, // fixed-step play without drawing, for the balance bot
    look(x, y, z, yaw, pitch = 0) { state.autopilot = true; state.mode = 'playing'; state.god = true; Object.assign(state.player.pos, { x, y, z }); Object.assign(state.player.vel, { x: 0, y: 0, z: 0 }); state.player.yaw = yaw; state.player.pitch = pitch; },
    ...(S.director.debug || {}),
  } };
}
