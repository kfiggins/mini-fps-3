import { WAVES_PER_SECTOR as WPS, FINAL_WAVE, rand, pick, clamp } from '../../core/constants.js';
import { SECTORS, DIFFS, THREATS, applyThreat, OPERATORS, MUTATORS, REWARDS, OBJECTIVES } from './defs.js';

// The run director: sectors, waves, objectives, contracts, pacing, scaling,
// combo and score, the scrap wallet, saving. Owns state.run and state.mode
// while a run is on.
//
//   intro -> active -> cleared -> offer -> [armory] -> contract -> intro ...
//                                        \-> transition (after a boss)

const CALLS = { 2: 'DOUBLE KILL', 3: 'TRIPLE KILL', 4: 'QUAD KILL', 5: 'PENTA KILL', 6: 'RAMPAGE', 8: 'MASSACRE', 11: 'EXTINCTION', 15: 'UNREASONABLE' };
const AFF = ['shielded', 'volatile', 'swift', 'regen', 'splitting', 'titanic'];

export function createDirector(state, bus) {
  Object.assign(state, { sectorDefs: SECTORS, diffDefs: DIFFS, threatDefs: THREATS, operatorDefs: OPERATORS, mutatorDefs: MUTATORS, rewardDefs: REWARDS, objectiveDefs: OBJECTIVES });
  const P = state.player; let R = null, queue = [], spawnT = 0, multi = 0, multiT = 0, quiet = 0, barrT = 0, tickT = 0, deadT = 0, after = null, heat = 0, step = null;
  const sec = (n) => SECTORS[(n - 1) % 5], local = (w) => ((w - 1) % WPS) + 1, sectorOf = (w) => Math.ceil(w / WPS), lap = () => Math.floor((R.sector - 1) / 5);
  const hpScale = (w) => (1 + (w - 1) * 0.07) * Math.pow(1.055, w - 1) * Math.pow(1.03, Math.max(0, w - 14)), dmgScale = (w) => (w < 6 ? 0.7 + w * 0.05 : 0.95 + (w - 5) * 0.035 + Math.max(0, w - 14) * 0.085);

  function begin({ difficulty = 'normal', operator = 'vanguard', threat = 0, resume = null }) {
    const base = DIFFS[difficulty] || DIFFS.normal, op = OPERATORS[operator] || OPERATORS.vanguard;
    R = state.run = {
      difficulty: base.id, diff: applyThreat(base, difficulty === 'easy' ? 0 : threat), op, threat: difficulty === 'easy' ? 0 : threat, sector: 1, wave: 1, local: 1, phase: 'intro', countdown: 0, scrap: 0, score: 0, combo: 1, chain: 0, comboT: 0, comboMax: 4, objective: null, contract: null, mutator: null, intensity: 0, endless: false, won: false, coresFound: 0, bosses: 0, left: 0, extraCards: 0, floor: 0,
      stats: { kills: 0, heads: 0, damage: 0, taken: 0, bestChain: 0, scrap: 0, executions: 0, time: 0, contracts: 0, wavesCleared: 0, by: {}, waveDmg: 0 },
    };
    if (resume) { for (const k of ['sector', 'wave', 'scrap', 'score', 'endless', 'coresFound', 'bosses']) R[k] = resume[k]; R.stats = resume.stats; R.local = local(R.wave); }
    queue = []; after = null; multi = 0; quiet = 0; deadT = 0; heat = 0; state.slowmo = 1; state.overdriveOn = false;
    bus.emit('run:start', { op, resume });
    bus.emit('arena:load', { id: sec(R.sector).arena });
    if (!resume) { bus.emit('run:clear'); if (op.scrap) R.scrap += op.scrap; if (op.drone) bus.emit('shop:buy', { item: 'drone', free: true }); R.scrap += (state.profile.perks.headstart || 0) * 75; }
    state.mode = 'playing'; bus.emit('sector:start', { sector: R.sector, name: sec(R.sector).name, tag: sec(R.sector).tag });
    if (resume) { openOffer(true); return; }
    if (state.profile.perks.draft) { R.draft = true; R.wave = 0; openOffer(); return; }
    intro(1, true);
  }

  // ---- wave intro ----
  function setMut(id) { R.mutator = id; bus.emit('mutator', { id }); if (id !== 'fog' && id !== 'blackout') bus.emit('mutator', { id: null }); }
  function intro(w, first) {
    state.mode = 'playing'; R.wave = w; R.sector = sectorOf(w); R.local = local(w); R.phase = 'intro'; R.countdown = first ? 5.5 : 3.6; R.stats.waveDmg = 0;
    const kind = R.local === WPS ? 'boss' : R.local === 4 ? 'champion' : R.contract?.objective || 'purge'; R.kind = kind; setMut(kind === 'boss' || kind === 'champion' ? null : R.contract?.mutator || null);
    const S = sec(R.sector), O = OBJECTIVES[kind]; R.objective = { id: kind, name: O.name, sub: O.sub, progress: 0, text: '', markers: [] };
    bus.emit('music', { mood: 'calm', act: ((R.sector - 1) % 5) + 1 }); bus.emit('wave:intro', { wave: w, kind, contract: R.contract });
    if (first) { bus.emit('hud:banner', { title: S.name, sub: S.tag, color: '#ffd36b', big: true, sector: R.sector }); bus.emit('sfx', { id: 'sector_arrive' }); }
    else { bus.emit('hud:banner', kind === 'boss' ? { title: S.boss.map((b) => state.foeDefs[b].name).join(' & '), sub: state.foeDefs[S.boss[0]].title, color: '#ff5a4a', big: true } : { title: `WAVE ${R.local}: ${O.name}`, sub: R.mutator ? `${O.sub} · ${MUTATORS[R.mutator].name.toUpperCase()}` : O.sub, color: kind === 'champion' ? '#ffd36b' : R.mutator ? '#d06bff' : '#eaf0f8' }); bus.emit('sfx', { id: kind === 'boss' ? 'boss_warning' : 'wave_start' }); }
    bus.emit('resume');
  }

  // ---- composition ----
  function available() { const S = sec(R.sector), L = R.local, out = {}; for (const k in S.pool) out[k] = S.pool[k]; if (R.sector === 1) for (const [k, w] of [['mite', 2], ['longshot', 3], ['wasp', 4], ['brute', 5]]) if (L < w) delete out[k]; return out; }
  function draw(pool) { let t = 0; for (const k in pool) t += pool[k]; let r = Math.random() * t; for (const k in pool) if ((r -= pool[k]) <= 0) return k; return 'trooper'; }
  function compose(budget) {
    const pool = available(), out = [], F = state.foeDefs, cap = {}; if (R.sector > 1 && R.local === 1) for (const t of sec(R.sector).intro) { out.push(t, t); budget -= F[t].cost * 2; } if (R.sector === 1) { const n = { 2: 'mite', 3: 'longshot', 5: 'brute' }[R.local]; if (n) { out.push(n); budget -= F[n].cost; } }
    let guard = 0; while (budget > 0 && guard++ < 200) { const t = draw(pool); if ((t === 'mender' || t === 'weaver') && (cap[t] = (cap[t] || 0) + 1) > 2) continue; if (t === 'longshot' && (cap[t] = (cap[t] || 0) + 1) > 4) continue; const n = t === 'mite' ? 4 : t === 'ripper' && Math.random() < 0.4 ? 2 : 1; for (let i = 0; i < n; i++) { out.push(t); budget -= F[t].cost; } }
    const packs = []; for (let i = 0; i < out.length; i++) { const p = [out[i]]; while (out[i + 1] === out[i] && (out[i] === 'mite' || out[i] === 'ripper')) p.push(out[++i]); packs.push(p); } for (let i = packs.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [packs[i], packs[j]] = [packs[j], packs[i]]; } return packs.flat();
  }
  const opts = (type, o = {}) => {
    const d = R.diff, w = R.wave, e = { type, hpMult: hpScale(w) * d.enemyHp * (R.mutator === 'swarm' ? 0.5 : 1), dmgMult: dmgScale(w) * (R.mutator === 'brittle' ? 1.6 : 1), speedMult: R.mutator === 'frenzy' ? 1.3 : 1, ...o };
    if (!e.champion && !e.objective && !state.foeDefs[type].boss && type !== 'mite' && type !== 'runner') { const ch = R.mutator === 'elites' ? 0.34 : w < 4 ? 0 : clamp((0.03 + w * 0.0055) * d.elite, 0, 0.35); if (Math.random() < ch) e.elite = w > 20 && Math.random() < 0.4 ? [pick(AFF), pick(AFF)] : pick(AFF); } return e;
  };
  const spawn = (type, o) => bus.emit('enemy:spawn', opts(type, o));
  const spot = (r0, r1, from = P.pos) => { const i = state.nav.randomNear(from.x, 0, from.z, r0, r1, (x, y, z, foot) => foot && state.world.col.ceilAt(x, z, y + 1.9, 0.6) > y + 3 && y > -1.5, 60); return i >= 0 ? state.nav.pos(i, {}) : { ...state.world.playerSpawn }; };

  function launch() {
    R.phase = 'active'; spawnT = 0.2; quiet = 0; queue = []; const w = R.wave, d = R.diff, k = R.kind, O = R.objective, B = (52 + w * 20) * d.count * (R.mutator === 'swarm' ? 2 : 1); barrT = 4;
    if (k === 'purge') queue = compose(B); if (k === 'champion') { const c = pick(R.sector === 1 ? ['brute', 'trooper', 'ripper'] : Object.keys(available()).filter((t) => !['mite', 'mender', 'wasp', 'longshot'].includes(t))); O.champ = c; O.sub = `Defeat the ${state.foeDefs[c].name} Champion`; spawn(c, { champion: true, elite: R.diff.champ2 || R.sector > 2 ? [pick(AFF)] : undefined }); queue = compose(B * 0.6); }
    if (k === 'hunt') { spawn('runner', { at: spot(12, 24), hpMult: hpScale(w) * d.enemyHp * 0.9 }); queue = compose(B * 0.62); }
    if (k === 'uplink') { const a = spot(8, 30); O.pos = a; O.r = 5.2; O.total = 26 + Math.min(10, R.sector * 2); O.markers = [a]; }
    if (k === 'survive') O.total = 40 + Math.min(15, R.sector * 3); if (k === 'sabotage') { O.total = 3; const got = []; for (let i = 0; i < 3; i++) { let b = null, bs = -1; for (let q = 0; q < 14; q++) { const p = spot(12, 46), s = Math.min(...got.map((g) => Math.hypot(g.x - p.x, g.z - p.z)), 26) + Math.random() * 4; if (s > bs) { bs = s; b = p; } } got.push(b); spawn('pylon', { at: b, objective: true, hpMult: hpScale(w) * d.enemyHp }); } O.markers = got; }
    if (k === 'boss') { const L = Math.pow(2.6, lap()) * d.enemyHp * (d.bossHp || 1); for (const b of sec(R.sector).boss) spawn(b, { hpMult: L, dmgMult: 1 + (R.sector - 1) * 0.12 + lap() * 0.5, minionHp: hpScale(w) * d.enemyHp * 0.8 }); }
    bus.emit('music', { mood: k === 'boss' ? 'boss' : 'combat', act: ((R.sector - 1) % 5) + 1 }); bus.emit('wave:start', { wave: w, kind: k, objective: O, contract: R.contract });
  }
  const aliveCap = () => Math.round(Math.min(R.diff.alive, (8 + R.wave * 0.95)) * (R.mutator === 'swarm' ? 1.5 : 1));
  function feed(dt) { // pour the queue in, or keep the pressure up on timed objectives
    if ((spawnT -= dt) > 0) return; const n = state.enemies.alive, k = R.kind, O = R.objective;
    if (queue.length) { // arrive in squads: a trickle just gets picked off one by one
      let k = Math.min(aliveCap() - n, 2 + Math.floor(Math.random() * (1.5 + R.wave * 0.13))); while (k-- > 0 && queue.length) { const t = queue.shift(); spawn(t); while (queue[0] === t && (t === 'mite' || t === 'ripper')) spawn(queue.shift()); } spawnT = n < aliveCap() * 0.35 ? rand(0.8, 1.4) : rand(1.6, 2.8); return; }
    if (k === 'uplink' || k === 'survive' || (k === 'sabotage' && O.progress < 1)) { const want = Math.round(Math.min(aliveCap() * 0.8, 5 + R.wave * 0.75)); if (n < want) { const p = available(); delete p.mender; spawn(draw(p)); } spawnT = rand(0.5, 1.2) * (n < want * 0.5 ? 0.5 : 1); } else spawnT = 0.5;
  }

  function objective(dt) {
    const O = R.objective, k = R.kind, L = state.enemies.list, tick = (f) => { const s = Math.floor(f); if (s !== O.last) { O.last = s; return true; } return false; };
    R.left = state.enemies.alive + queue.length;
    if (k === 'uplink') { const inside = P.alive && Math.hypot(P.pos.x - O.pos.x, P.pos.z - O.pos.z) < O.r && Math.abs(P.pos.y - O.pos.y) < 3.2; const foes = L.some((e) => e.alive && e.type !== 'mite' && Math.hypot(e.pos.x - O.pos.x, e.pos.z - O.pos.z) < O.r && Math.abs(e.pos.y - O.pos.y) < 3); O.inside = inside; O.contested = inside && foes; if (inside) O.progress = Math.min(1, O.progress + dt / O.total * (foes ? 0.45 : 1)); O.text = !inside ? 'Get back in the zone' : foes ? 'Contested' : 'Uploading'; if (tick(O.progress * 10) && inside) bus.emit('sfx', { id: 'objective_tick' }); if (O.progress >= 1) return done(); }
    else if (k === 'survive') { O.t = (O.t || 0) + dt; O.progress = Math.min(1, O.t / O.total); O.text = `${Math.max(0, Math.ceil(O.total - O.t))}s`; if (O.total - O.t < 5.2 && tick(O.t)) bus.emit('sfx', { id: 'countdown' }); if (O.progress >= 1) return done(); }
    else if (k === 'sabotage') { const py = L.filter((e) => e.alive && e.type === 'pylon'); O.markers = py.map((e) => e.pos); O.progress = 1 - py.length / 3; O.text = `${3 - py.length} / 3`; if (!py.length) return done(); }
    else { if (k === 'boss') { O.text = ''; if (!state.enemies.bosses.length) return done(); } else { O.text = `${R.left} left`; const c = L.find((e) => e.alive && (e.champion || e.type === 'runner')); O.markers = c ? [c.pos] : []; if (k === 'hunt' && c) O.text = `${Math.ceil(c.leave ?? 32)}s · ${R.left} left`; if (!R.left && !L.some((e) => e.alive)) return done(); } }
    // stragglers: nothing hit for a while and few left
    quiet += dt; if (!queue.length && state.enemies.alive <= 4 && k !== 'uplink' && k !== 'survive' && quiet > 11) { quiet = 0; bus.emit('enemies:recall'); }
  }
  function done() {
    const O = R.objective; R.phase = 'cleared'; O.markers = []; O.pos = null; queue = []; R.stats.wavesCleared++; if (R.kind === 'boss') R.bosses++; if (state.enemies.alive) bus.emit('enemies:wipe', {});
    const flawless = R.stats.waveDmg <= 0 && R.kind !== 'boss', bonus = 200 + R.wave * 60 + (flawless ? 300 : 0); R.score += Math.round(bonus * R.combo);
    if (R.contract) reward(R.contract.reward); setMut(null); bus.emit('wave:cleared', { wave: R.wave, kind: R.kind, flawless }); bus.emit('sfx', { id: R.kind === 'boss' ? 'victory' : 'wave_clear' }); if (R.kind !== 'boss' && !['purge', 'champion', 'hunt'].includes(R.kind)) bus.emit('sfx', { id: 'objective_done' });
    bus.emit('hud:banner', { title: R.kind === 'boss' ? 'SECTOR SECURED' : flawless ? 'FLAWLESS' : 'WAVE CLEARED', sub: flawless ? 'Not a scratch. +60 scrap' : R.contract ? `Contract paid: ${REWARDS[R.contract.reward].name}` : `+${bonus} score`, color: flawless ? '#5af0ff' : '#6af0a0' }); if (flawless) addScrap(60, true);
    bus.emit('music', { mood: 'calm', act: ((R.sector - 1) % 5) + 1 }); const won = R.wave === FINAL_WAVE && !R.endless; step = { t: R.kind === 'boss' ? 4.2 : 2.3, f: () => (won ? end(true) : openOffer()) };
  }
  function reward(id) { R.stats.contracts++; if (id === 'scrap') addScrap(120, true); if (id === 'card') R.extraCards = 1; if (id === 'rare') R.floor = 2; if (id === 'heal') { bus.emit('heal', { amount: 999 }); bus.emit('armor:add', { amount: 50 }); } if (id === 'xp') for (const g of state.weapons.slots) bus.emit('weapon:xp', { id: g, amount: 9 }); if (id === 'ult') bus.emit('overcharge', { amount: 1 }); if (id === 'cores') { R.coresFound += 2; bus.emit('sfx', { id: 'pickup_core' }); } }

  // ---- between waves ----
  function openOffer(resumed) {
    state.mode = 'offer'; R.phase = 'offer'; bus.emit('music', { mood: 'shop', act: ((R.sector - 1) % 5) + 1 }); if (!resumed && !R.draft) save(); bus.emit('ui:release');
    bus.emit('offer:open', { wave: R.wave, boss: R.kind === 'boss', luck: R.kind === 'boss' ? 4 : R.kind === 'champion' ? 2 : 0, picks: 1 + R.extraCards, floor: R.draft ? 1 : Math.max(R.floor, R.local === WPS ? 2 : R.local === 4 ? 1 : 0) }); R.extraCards = 0; R.floor = 0;
  }
  function save() { const data = { v: 1, sector: R.sector, wave: R.wave, scrap: R.scrap, score: R.score, endless: R.endless, coresFound: R.coresFound, bosses: R.bosses, stats: R.stats, difficulty: R.difficulty, operator: R.op.id, threat: R.threat }; bus.emit('run:collect', { data }); bus.emit('run:save', { data }); }
  bus.on('offer:picked', () => { if (R.draft) { R.draft = false; intro(1, true); return; } if (R.local === WPS || R.local === 4) { R.phase = 'armory'; bus.emit('armory:open', { boss: R.local === WPS }); } else nextWave(); });
  bus.on('armory:done', () => { if (R?.phase === 'armory') { if (R.local === WPS) transition(); else nextWave(); } });
  function nextWave() { const n = R.wave + 1, L = local(n); R.contract = null; if (L === 1 || L === 4 || L === WPS) { intro(n, false); return; } R.phase = 'contract'; R.contracts = contracts(n); bus.emit('contract:open', { options: R.contracts, wave: n }); }
  function contracts(n) {
    const objs = ['purge', 'uplink', 'survive', 'sabotage', 'hunt'].filter((o) => n > 2 || o !== 'sabotage').filter((o) => o !== R.lastObj), muts = Object.keys(MUTATORS).filter((m) => m !== R.lastMut && (m !== 'elites' || n > 4) && (m !== 'barrage' || n > 3)), rw = Object.keys(REWARDS), take = (a) => a.splice((Math.random() * a.length) | 0, 1)[0], o = [];
    o.push({ objective: 'purge', mutator: null, reward: 'scrap' }); const ob = objs.filter((x) => x !== 'purge'); o.push({ objective: take(ob), mutator: null, reward: take(rw.filter((r) => r !== 'scrap' && r !== 'rare')) }); o.push({ objective: Math.random() < 0.5 ? 'purge' : take(ob), mutator: take(muts), reward: pick(['card', 'rare', 'card', 'cores', 'ult'].filter((r) => r !== o[1].reward)) }); return o;
  }
  bus.on('contract:picked', ({ index }) => { if (R?.phase !== 'contract') return; R.contract = R.contracts[index] || R.contracts[0]; R.lastObj = R.contract.objective === 'purge' ? null : R.contract.objective; R.lastMut = R.contract.mutator; bus.emit('sfx', { id: 'contract_pick' }); intro(R.wave + 1, false); });
  function transition() { const n = R.sector + 1, S = sec(n); R.phase = 'transition'; state.mode = 'transition'; R.contract = null; bus.emit('sector:transition', { sector: n, name: S.name, tag: S.tag }); bus.emit('music', { mood: 'transition', act: ((n - 1) % 5) + 1 }); step = { t: 0.9, f: () => { R.sector = n; bus.emit('arena:load', { id: S.arena }); step = { t: 1.6, f: () => { bus.emit('sector:start', { sector: n, name: S.name, tag: S.tag }); intro(R.wave + 1, true); } }; } }; }

  function end(won, abandoned) {
    if (!R || R.phase === 'over') return; R.phase = 'over'; R.won = won; state.mode = abandoned ? 'menu' : 'over'; state.slowmo = 1; state.overdriveOn = state.overclock = state.bastion = false; step = null; setMut(null);
    const W = state.weapons, s = { won, abandoned, difficulty: R.difficulty, threat: R.threat, sector: Math.min(5, R.sector), wave: R.wave, wavesCleared: R.stats.wavesCleared, score: Math.round(R.score), kills: R.stats.kills, bosses: R.bosses, coresFound: R.coresFound, time: R.stats.time, accuracy: W.shots ? Math.min(1, W.hits / W.shots) : 0, heads: R.stats.heads, damage: R.stats.damage, bestChain: R.stats.bestChain, executions: R.stats.executions, synergies: state.build.synergies.size, cards: [...state.build.owned], guns: W.slots.map((id) => ({ id, level: W.level[id] })), by: R.killer || null, operator: R.op.id, endless: R.endless };
    bus.emit('run:clear'); bus.emit('run:tally', { summary: s }); bus.emit('ui:release'); bus.emit('music', { mood: abandoned ? 'menu' : won ? 'victory' : 'defeat', act: ((R.sector - 1) % 5) + 1 }); R.summary = s; bus.emit('run:end', { won, abandoned, summary: s });
  }
  bus.on('run:begin', (o) => begin(o)); bus.on('run:abandon', () => end(false, true));
  bus.on('run:endless', () => { R.endless = true; R.phase = 'offer'; R.won = false; R.kind = 'boss'; R.local = WPS; openOffer(); });
  bus.on('player:died', ({ by }) => { R.killer = by; deadT = 2.4; bus.emit('hitstop', { dur: 0.6, scale: 0.15 }); R.phase = 'dying'; });

  // ---- wallet, score, combo ----
  function addScrap(n, flat) { const a = Math.round(n * (flat ? 1 : (state.stats.scrap || 1) * R.diff.scrap)); R.scrap += a; R.stats.scrap += a; bus.emit('hud:scrap', { amount: a }); }
  bus.on('scrap:add', ({ amount, flat }) => R && addScrap(amount, flat)); bus.on('scrap:spend', ({ amount }) => { R.scrap = Math.max(0, R.scrap - amount); });
  bus.on('player:hurt', ({ amount, absorbed = 0 }) => { if (!R) return; R.stats.taken += amount + absorbed; R.stats.waveDmg += amount + absorbed; heat = 1; });
  bus.on('enemy:hit', ({ amount }) => { if (R) { R.stats.damage += amount; quiet = 0; } });
  bus.on('enemy:escaped', ({ enemy }) => { if (enemy.type === 'runner') bus.emit('hud:warn', { text: 'THE RUNNER GOT AWAY' }); });
  bus.on('enemy:killed', ({ enemy: e, part, source }) => {
    if (!R || source === 'wipe') return; const head = part === 'head' || part === 'weak'; R.stats.kills++; if (head) R.stats.heads++; if (WEAP(source)) R.stats.by[source] = (R.stats.by[source] || 0) + 1; quiet = 0; if (source === 'self') return;
    R.chain++; R.comboT = 4 * (state.stats.comboTime || 1); const c = Math.min(R.comboMax + (state.stats.comboCap || 0), 1 + Math.floor(R.chain / 6) * 0.5); if (c > R.combo) bus.emit('hud:combo', { combo: c }); R.combo = c; R.stats.bestChain = Math.max(R.stats.bestChain, R.chain);
    const pts = Math.round(e.cfg.points * (e.elite ? 2 : 1) * (e.champion ? 4 : 1) * (head ? 1.25 : 1) * R.combo); R.score += pts; bus.emit('hud:kill', { name: e.name, pts, head, elite: e.elite, boss: e.boss, source, champion: e.champion });
    multi = multiT > 0 ? multi + 1 : 1; multiT = 1.5; if (CALLS[multi]) { bus.emit('hud:callout', { text: CALLS[multi], level: multi }); bus.emit('sfx', { id: 'callout', level: Math.min(8, multi) }); bus.emit('overcharge', { amount: 0.01 * multi }); }
  });
  const WEAP = (s) => !!state.weapons.defs[s];

  return {
    debug: {
      wave(w, contract = null) { bus.emit('enemies:clear'); R.contract = contract; R.wave = w; const s = sectorOf(w); if (s !== R.sector || state.world.id !== sec(s).arena) { R.sector = s; bus.emit('arena:load', { id: sec(s).arena }); } step = null; intro(w, false); R.countdown = 0.3; },
      clear() { bus.emit('enemies:wipe', {}); queue = []; if (R.phase === 'active') done(); }, end, card: (id) => bus.emit('card:add', { id }), scales: { hpScale, dmgScale },
    },
    update(dt) {
      if (step && (step.t -= dt) <= 0) { const f = step.f; step = null; f(); }
      if (!R || state.mode !== 'playing') return; R.stats.time += dt; multiT -= dt; if ((R.comboT -= dt) <= 0 && R.chain) { R.chain = 0; R.combo = 1; }
      if (deadT > 0) { if ((deadT -= dt) <= 0) end(false); return; }
      heat = Math.max(0, heat - dt * 0.2); const n = state.enemies.alive; R.intensity += (clamp(n / Math.max(10, aliveCap()) * 0.8 + heat * 0.3 + (R.kind === 'boss' ? 0.5 : 0), 0, 1) * (R.phase === 'active' ? 1 : 0) - R.intensity) * Math.min(1, dt * 1.2);
      if (R.phase === 'intro') { const c = Math.ceil(R.countdown); R.countdown -= dt; if (Math.ceil(R.countdown) !== c && c <= 3 && c > 0) bus.emit('sfx', { id: 'countdown' }); if (R.countdown <= 0) launch(); return; }
      if (R.phase !== 'active') return; feed(dt);
      if (R.mutator === 'barrage' && (barrT -= dt) <= 0) { barrT = rand(1.3, 2.5); const x = P.pos.x + P.vel.x * 0.5 + rand(-5, 5), z = P.pos.z + P.vel.z * 0.5 + rand(-5, 5), g = state.world.col.groundAt(x, z, P.pos.y + 1, 0.2, 0.5); if (g > state.world.killY + 1) bus.emit('shots:strike', { pos: { x, y: g, z }, radius: 3.2, t: 1.3, dmg: 20 * dmgScale(R.wave), color: '#ff9a3a', sfx: 'explosion' }); }
      objective(dt);
    },
  };
}
