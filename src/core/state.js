// The shared state shape. Slices publish fields here and read each other's
// fields: data coupling, never imports. Each block names its owner, the only
// slice that writes it.
export function createState() {
  return {
    // ---- composition root ----
    mode: 'menu', // menu | playing | paused | offer | transition | over
    time: 0, // unscaled seconds since boot
    gameTime: 0, // scaled seconds (particles and shaders run on this)
    timeScale: 1, // hit-stop and bullet time (render owns it)

    // ---- meta (persisted) ----
    settings: null, // { sensitivity, fov, quality, volume{}, damageNumbers, shake, difficulty, operator, threat }
    profile: null, // { cores, perks{}, unlocked[], best{}, codex{}, wins }

    // ---- render ----
    scene: null, camera: null, renderer: null,
    fovScale: 1, // weapons write this while aiming
    fovKick: 0, // player writes: dash / slide widening, in degrees

    // ---- arenas ----
    world: null, // { id, col, spawns[], playerSpawn, pads[], bounds, killY, anchors[], sky }

    // ---- nav ----
    nav: null, // { steer(), nearest(), nodePos(), randomNear(), reachable() }

    // ---- input ----
    input: { keys: {}, fire: false, ads: false, lookX: 0, lookY: 0, locked: false },

    // ---- player ----
    player: {
      pos: { x: 0, y: 0, z: 0 }, // FEET position
      vel: { x: 0, y: 0, z: 0 },
      eye: { x: 0, y: 1.68, z: 0 }, // world eye position
      fwd: { x: 0, y: 0, z: -1 }, // view direction
      yaw: 0, pitch: 0, eyeH: 1.68, height: 1.85, radius: 0.4,
      hp: 100, maxHp: 100, armor: 0, maxArmor: 100,
      alive: true, invuln: 0, sinceHit: 99, onGround: true, airT: 0,
      sliding: false, dashes: 1, maxDashes: 1, dashCd: 0,
      jet: { owned: false, fuel: 0, max: 1.4, thrust: 40 },
      inMech: false,
    },

    // ---- weapons ----
    weapons: null, // { slots[2], cur, ammo{}, ads, reloading, reloadP, grenades, level{}, xp{}, ... }

    // ---- upgrades ----
    stats: null, // the run's stat block: everyone reads, only upgrades writes
    build: { owned: new Map(), synergies: new Set() },

    // ---- enemies ----
    enemies: { list: [], alive: 0, bosses: [] },

    // ---- director ----
    run: null, // { sector, wave, phase, scrap, score, combo, objective, contract, diff, ... }
  };
}
