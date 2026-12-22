// The sound-effect table: every id in EVENTS.md -> config + synth function.
//
//   len    seconds rendered (silence at the end is trimmed)
//   db     loudness the render is normalised to (loudest 50ms, ear-weighted)
//   n      variations rendered; plays round-robin
//   keys   separate renders per surface / level
//   ch     2 = stereo render; mono by default (cheaper, positional)
//   rev    baked reverb send, space 'room' | 'hall'; drive: baked saturation
//   max    voice cap, gap: minimum seconds between plays, prio: 1..10
//   jit    random playback pitch, streak: semitones climbed on rapid repeats
//   loop   loop length for held sounds; `hold` = seconds it survives untriggered
//   choke  id that this sound cuts off, duck: seconds of music ducking
import { combatRecipes } from './recipes-combat.js';
import { worldRecipes } from './recipes-world.js';

const DEFAULTS = { len: 0.5, db: -20, n: 1, keys: null, ch: 1, rev: 0, space: 'room', drive: null, max: 2, gap: 0.02, prio: 5, jit: 0.035, streak: null, loop: 0, hold: 0, choke: null, duck: 0 };

export const RECIPES = {};
const def = (id, cfg, fn) => { RECIPES[id] = { ...DEFAULTS, ...cfg, id, fn }; };
combatRecipes(def);
worldRecipes(def);

// Background render order: what the first ten seconds of play need goes first.
const FIRST = `ui_click ui_hover card_hover card_pick rifle hit kill headshot footstep jump land dash reload_start reload_end
  enemy_shot enemy_death enemy_spawn wave_start impact hurt explosion_small explosion revolver scattergun arcsmg marksman
  weapon_switch dry pickup_scrap double_jump slide melee melee_hit countdown callout sector_arrive`.split(/\s+/);
export const RENDER_ORDER = [...new Set([...FIRST, ...Object.keys(RECIPES)])];

const SURFACES = [
  [/metal|steel|iron|grate|plate|neon|tech/, 'metal'],
  [/snow|ice|frost/, 'snow'],
  [/grass|dirt|moss|wood|leaf|sand|soil|foliage/, 'grass'],
  [/flesh|enemy|body/, 'flesh'],
];
const surfaceCache = new Map();
// Which keyed render to use for a payload (index into recipe.keys).
export function keyIndex(r, p) {
  if (!r.keys) return 0;
  if (r.id === 'callout') return Math.max(0, Math.min(6, Math.round(p.level || 2) - 2));
  if (!p.surface) return 0;
  const ck = r.id + p.surface;
  let i = surfaceCache.get(ck);
  if (i === undefined) {
    const hit = SURFACES.find(([re]) => re.test(String(p.surface).toLowerCase()));
    i = Math.max(0, hit ? r.keys.indexOf(hit[1]) : 0);
    surfaceCache.set(ck, i);
  }
  return i;
}
