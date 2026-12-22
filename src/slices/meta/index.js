// Meta slice: everything that survives between runs: settings, data cores,
// workshop perks, records, codex discoveries and the saved run.
// Publishes state.settings, state.profile, state.perkDefs, state.savedRun.

const KEY = 'mini-fps-3';

export const PERKS = [
  { id: 'vitality', name: 'Reinforced Frame', icon: '♥', desc: '+10 max health', costs: [3, 6, 10, 15, 22] },
  { id: 'munitions', name: 'Hot Loads', icon: '✸', desc: '+4% weapon damage', costs: [4, 7, 11, 16, 24] },
  { id: 'salvage', name: 'Salvager', icon: '⬡', desc: '+12% scrap from everything', costs: [4, 8, 13, 20] },
  { id: 'fleet', name: 'Servo Greaves', icon: '»', desc: '+3% move speed', costs: [5, 10, 16] },
  { id: 'mender', name: 'Rip & Repair', icon: '✚', desc: 'Executions heal +6', costs: [5, 9, 15] },
  { id: 'charge', name: 'Hot Core', icon: '⚡', desc: 'Overdrive charges 12% faster', costs: [6, 11, 18] },
  { id: 'luck', name: 'Loaded Dice', icon: '⚄', desc: 'Rarer upgrade cards', costs: [8, 14, 22] },
  { id: 'headstart', name: 'War Chest', icon: '▣', desc: 'Start runs with +75 scrap', costs: [6, 12, 20] },
  { id: 'grenadier', name: 'Bandolier', icon: '●', desc: '+1 grenade at start and max', costs: [7, 14] },
  { id: 'reroll', name: 'Second Opinion', icon: '↻', desc: 'One free reroll every offer', costs: [18] },
  { id: 'dash', name: 'Twin Thrusters', icon: '⇉', desc: '+1 dash charge', costs: [26] },
  { id: 'veteran', name: 'Veteran Arms', icon: '⌖', desc: 'Weapons start at level 2', costs: [22] },
  { id: 'draft', name: 'Opening Hand', icon: '❖', desc: 'Pick a card before wave 1', costs: [30] },
  { id: 'revive', name: 'Backup Body', icon: '∞', desc: 'Once per run, survive death at 40% health', costs: [45] },
];

const DEFAULT_SETTINGS = {
  sensitivity: 1, fov: 95, quality: 'high', volume: { master: 0.8, sfx: 0.9, music: 0.5 }, damageNumbers: true, shake: 1,
  difficulty: 'normal', operator: 'vanguard', threat: 0, crosshair: '#ffffff',
};
const DEFAULT_PROFILE = { cores: 0, totalCores: 0, perks: {}, best: {}, codex: { cards: {}, synergies: {}, foes: {}, evos: {} }, wins: 0, runs: 0, kills: 0, maxSector: 1, maxThreat: 0, tips: {} };

const read = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(`${KEY}:${k}`) || '{}') }; } catch { return { ...d }; } };

export function createMeta(state, bus) {
  state.settings = read('settings', DEFAULT_SETTINGS);
  state.settings.volume = { ...DEFAULT_SETTINGS.volume, ...state.settings.volume };
  const P = (state.profile = read('profile', DEFAULT_PROFILE));
  P.codex = { ...DEFAULT_PROFILE.codex, ...P.codex };
  state.perkDefs = PERKS;
  state.savedRun = null;
  try { state.savedRun = JSON.parse(localStorage.getItem(`${KEY}:run`) || 'null'); } catch { /* corrupt save: ignore */ }

  const write = (k, v) => { try { localStorage.setItem(`${KEY}:${k}`, JSON.stringify(v)); } catch { /* storage full or blocked */ } };
  const saveProfile = () => write('profile', P);
  bus.on('settings:changed', () => write('settings', state.settings));
  bus.on('profile:changed', saveProfile);

  bus.on('perk:buy', ({ id }) => {
    const d = PERKS.find((p) => p.id === id), lvl = P.perks[id] || 0;
    if (!d || lvl >= d.costs.length || P.cores < d.costs[lvl]) { bus.emit('sfx', { id: 'denied' }); return; }
    P.cores -= d.costs[lvl]; P.perks[id] = lvl + 1;
    bus.emit('sfx', { id: 'buy' });
    saveProfile(); bus.emit('meta:changed');
  });
  bus.on('perk:refund', () => {
    for (const d of PERKS) for (let i = 0; i < (P.perks[d.id] || 0); i++) P.cores += d.costs[i];
    P.perks = {}; saveProfile(); bus.emit('meta:changed');
  });

  // the run is saved at every upgrade screen, so a long run survives a closed tab
  bus.on('run:save', ({ data }) => { state.savedRun = data; write('run', data); });
  bus.on('run:clear', () => { state.savedRun = null; try { localStorage.removeItem(`${KEY}:run`); } catch { /* ignore */ } });

  const seen = (kind, id) => { if (P.codex[kind][id]) { P.codex[kind][id]++; return; } P.codex[kind][id] = 1; };
  bus.on('codex', ({ kind, id }) => seen(kind, id));

  bus.on('run:tally', ({ summary: s }) => {
    const mult = { easy: 0.7, normal: 1, nightmare: 1.6 }[s.difficulty] * (1 + s.threat * 0.12);
    s.cores = Math.max(s.wavesCleared > 0 ? 1 : 0, Math.round((s.wavesCleared * 1 + s.bosses * 5 + s.coresFound + (s.won ? 30 : 0)) * mult));
    P.cores += s.cores; P.totalCores += s.cores; P.runs++; P.kills += s.kills;
    P.maxSector = Math.max(P.maxSector, s.sector);
    if (s.won) { P.wins++; if (s.difficulty !== 'easy') P.maxThreat = Math.min(10, Math.max(P.maxThreat, s.threat + 1)); }
    const key = s.difficulty, b = P.best[key];
    s.record = !b || s.score > b.score;
    if (s.record) P.best[key] = { score: s.score, wave: s.wave };
    saveProfile();
  });
  return { save: saveProfile };
}
