// Sound recipes, part 2: abilities, economy, run flow, world, mech.
// Musical cues are all in D major / D mixolydian colours (D F# A + C) so they
// agree with each other when several fire at once.

export function worldRecipes(def) {
  // =========================== abilities ===========================
  def('grapple', { n: 2, len: 0.6, db: -21, max: 1, rev: 0.1 }, (s) => {
    s.click(0.6, 0, 1700, 0.012);
    s.thump(200, 78, 0.09, 0.7);
    s.noise(0.32, 0.55, { bp: [1300, 4300], q: 2.4, a: 0.01, trem: [44, 0.6, 80] });
    s.tone(420, 0.3, 0.2, { type: 'sawtooth', f2: 1500, lp: 2600 });
  });
  def('grapple_hit', { n: 2, len: 0.5, db: -19.5, max: 1, rev: 0.16 }, (s) => {
    s.click(0.7, 0, 1900, 0.01);
    s.metal(980, 0.24, 0.42);
    s.thump(190, 68, 0.11, 0.9);
    s.tone(240, 0.24, 0.22, { type: 'sawtooth', f2: 640, at: 0.05, lp: 1700, trem: [38, 0.6] });
  });
  def('bubble', { len: 1.9, db: -19.5, ch: 2, rev: 0.4, space: 'hall', max: 2, prio: 6 }, (s) => {
    s.tone(145, 0.6, 0.6, { f2: 440, sweep: 0.26, fm: [2, 1.5, 0.2], a: 0.02 });
    s.tone(660, 0.8, 0.22, { trem: [7, 0.5], a: 0.15, pan: -0.4 });
    s.tone(664, 0.8, 0.22, { trem: [6, 0.5], a: 0.15, pan: 0.4 });
    s.whoosh(300, 2100, 0.4, 0.4);
    s.thump(110, 48, 0.24, 0.7);
  });
  def('decoy', { len: 0.9, db: -21.5, ch: 2, rev: 0.25, max: 2 }, (s) => {
    [523, 698, 880, 698].forEach((f, i) => s.tone(f, 0.12, 0.35, { type: 'square', at: i * 0.07, lp: 2600, trem: [50, 0.4], pan: (i % 2) * 0.8 - 0.4 }));
    s.noise(0.35, 0.3, { bp: [900, 4000], q: 3, trem: [26, 0.8] });
  });
  def('nova', { len: 2.2, db: -12.5, ch: 2, rev: 0.45, space: 'hall', max: 2, prio: 9, duck: 0.4, drive: 'soft' }, (s) => {
    s.noise(0.03, 0.5, { bp: [500, 5000], a: 0.12 });
    const t = 0.12;
    s.thump(135, 24, 0.75, 1.2, t);
    s.tone(1450, 0.55, 0.42, { type: 'sawtooth', f2: 70, at: t, lp: [6500, 300] });
    s.noise(0.7, 0.65, { bp: [3800, 260], q: 0.7, at: t });
    s.saws([50, 57, 62, 69], 1, 0.45, { at: t, lp: [5200, 300] });
    s.sparks(0.8, 0.4, t + 0.05);
  });
  def('sweep_laser', { len: 1.7, db: -16, ch: 2, rev: 0.25, max: 2, gap: 0.2, prio: 8 }, (s) => {
    const o = { a: 0.04, hold: 0.7 };
    s.tone(165, 0.5, 0.42, { type: 'sawtooth', f2: 247, det: -10, lp: 3600, shape: 'soft', pan: -0.6, ...o });
    s.tone(165, 0.5, 0.42, { type: 'sawtooth', f2: 247, det: 10, lp: 3600, shape: 'soft', pan: 0.6, ...o });
    s.tone(988, 0.5, 0.17, { f2: 1480, trem: [28, 0.6], ...o });
    s.noise(0.4, 0.3, { bp: [1800, 4600], q: 1, ...o });
    s.thump(120, 42, 0.25, 0.8);
  });
  def('homing', { n: 2, len: 0.8, db: -20, rev: 0.16, max: 4, gap: 0.05, prio: 6 }, (s) => {
    s.thump(180, 68, 0.09, 0.8);
    s.noise(0.4, 0.65, { bp: [700, 3600], q: 1, a: 0.015 });
    s.tone(560, 0.32, 0.26, { type: 'triangle', f2: 1350, vib: [20, 60] });
  });
  def('heal_field', { len: 1.9, db: -20.5, ch: 2, rev: 0.5, space: 'hall', max: 1, jit: 0 }, (s) => {
    s.saws([57, 62, 66, 69], 1.2, 0.5, { a: 0.25, lp: 1700 });
    s.arp([69, 74, 78, 81, 86], 0.1, 0.8, 0.22);
    s.thump(95, 58, 0.3, 0.5);
  });
  def('vortex', { len: 2, db: -16, ch: 2, rev: 0.32, space: 'hall', max: 2, prio: 8 }, (s) => {
    s.tone(48, 0.9, 0.7, { f2: 36, a: 0.2, hold: 0.4, vib: [5, 80] });
    s.noise(0.8, 0.65, { c: 'pink', bp: [2100, 220], q: 2.4, a: 0.25, hold: 0.2, trem: [5, 0.6, 15], pan: -0.4 });
    s.noise(0.8, 0.65, { c: 'pink', bp: [1700, 180], q: 2.4, a: 0.3, hold: 0.2, trem: [6, 0.6, 17], pan: 0.4 });
    s.tone(320, 1, 0.24, { type: 'sawtooth', f2: 52, lp: 1100, a: 0.1, trem: [8, 0.7, 22] });
  });
  def('turret', { len: 0.85, db: -21, rev: 0.12, max: 2 }, (s) => {
    s.thump(155, 58, 0.12, 0.8);
    s.mech(1100, 0.45, 0, 0.06);
    s.tone(180, 0.22, 0.28, { type: 'sawtooth', f2: 420, lp: 1700, at: 0.07, a: 0.03, lin: 1 });
    s.mech(1750, 0.42, 0.33, 0.04);
    s.tone(1175, 0.08, 0.24, { type: 'square', at: 0.42, lp: 3200 });
    s.tone(1568, 0.1, 0.24, { type: 'square', at: 0.5, lp: 3200 });
  });
  def('ability_ready', { len: 0.8, db: -22.5, ch: 2, rev: 0.3, max: 1, gap: 0.1, jit: 0 }, (s) => {
    s.bell(1174.7, 0.24, 0.36, 0, { pan: -0.3 });
    s.bell(1760, 0.5, 0.36, 0.08, { pan: 0.3 });
  });
  def('orbital', { len: 3.4, db: -11.5, ch: 2, rev: 0.5, space: 'hall', max: 2, prio: 10, duck: 1, drive: 'soft' }, (s) => {
    s.tone(3000, 0.05, 0.28, { f2: 420, a: 0.5, sweep: 0.55 });
    s.noise(0.05, 0.35, { bp: [5200, 900], a: 0.5 });
    const t = 0.55;
    s.click(1, t, 1000, 0.025);
    s.thump(120, 21, 1.2, 1.3, t);
    s.tone(82, 1.2, 0.5, { type: 'sawtooth', f2: 41, at: t, hold: 0.3, lp: [6500, 260], shape: 'hard' });
    s.noise(1.1, 0.85, { lp: [7500, 170], at: t, hold: 0.2 });
    s.sparks(1.3, 0.5, t + 0.1, 1500);
  });

  // =========================== economy ===========================
  def('pickup_scrap', { n: 3, len: 0.3, db: -26, max: 3, gap: 0.035, prio: 3, jit: 0, streak: [0, 2, 4, 7, 9, 12, 14, 16, 19] }, (s) => {
    s.metal(s.r(2900, 3200), 0.06, 0.1);
    s.bell(1174.7, 0.13, 0.4, 0.004);
    s.click(0.15, 0, 5000, 0.004);
  });
  def('pickup_health', { len: 0.8, db: -21.5, ch: 2, rev: 0.25, max: 2, gap: 0.06, jit: 0 }, (s) => {
    s.arp([74, 78, 81], 0.055, 0.42, 0.36);
    s.thump(200, 115, 0.08, 0.4);
  });
  def('pickup_ammo', { n: 2, len: 0.4, db: -22.5, rev: 0.08, max: 2, gap: 0.06 }, (s) => {
    s.mech(1900, 0.6, 0, 0.03);
    s.mech(2550, 0.5, 0.055, 0.03);
    s.thump(190, 92, 0.07, 0.5);
    s.tone(880, 0.11, 0.22, { type: 'triangle', at: 0.06 });
  });
  def('pickup_grenade', { n: 2, len: 0.45, db: -22, rev: 0.1, max: 2, gap: 0.06 }, (s) => {
    s.metal(880, 0.16, 0.34);
    s.thump(170, 82, 0.09, 0.6);
    s.tone(587, 0.15, 0.24, { type: 'triangle', at: 0.06 });
    s.mech(2100, 0.32, 0.1, 0.03);
  });
  def('pickup_core', { len: 1.7, db: -18, ch: 2, rev: 0.5, space: 'hall', max: 2, gap: 0.08, prio: 8, jit: 0 }, (s) => {
    s.arp([74, 81, 86, 90, 93], 0.06, 0.8, 0.28);
    s.saws([50, 62, 69], 0.8, 0.35, { a: 0.03, lp: [3200, 500] });
    s.thump(110, 52, 0.24, 0.6);
    s.sparks(0.5, 0.15, 0.2, 5500);
  });
  def('chest_open', { len: 2.1, db: -16.5, ch: 2, rev: 0.45, space: 'hall', max: 1, prio: 9, jit: 0, duck: 0.4 }, (s) => {
    s.mech(900, 0.6, 0, 0.06);
    s.thump(140, 52, 0.17, 0.8);
    s.noise(0.24, 0.35, { bp: [500, 2700], a: 0.14, at: 0.05, q: 1.5 });
    s.saws([57, 62, 66, 69, 74], 1.1, 0.55, { at: 0.24, a: 0.08, lp: [700, 4200], fs: 0.5 });
    s.arp([78, 81, 86, 90, 93, 98], 0.06, 0.8, 0.18, { at: 0.26 });
    s.sparks(0.9, 0.12, 0.3, 5500);
  });
  def('buy', { len: 0.8, db: -20, ch: 2, rev: 0.2, max: 2, gap: 0.06, jit: 0 }, (s) => {
    s.mech(2200, 0.5, 0, 0.03);
    s.bell(1480, 0.18, 0.34, 0.035);
    s.bell(2217, 0.5, 0.36, 0.1);
    for (let i = 0; i < 4; i++) s.metal(s.r(3300, 4300), 0.06, 0.05, 0.05 + i * 0.045);
    s.thump(180, 88, 0.09, 0.5);
  });
  def('denied', { len: 0.4, db: -22, max: 1, gap: 0.1, jit: 0 }, (s) => {
    s.tone(196, 0.07, 0.5, { type: 'square', hold: 0.04, lp: 1300 });
    s.tone(147, 0.12, 0.55, { type: 'square', hold: 0.06, at: 0.13, lp: 1100 });
  });
  def('card_hover', { n: 2, len: 0.15, db: -30, max: 2, gap: 0.03, prio: 2, jit: 0.02 }, (s) => {
    s.tone(880, 0.05, 0.4, { type: 'triangle', f2: 1100 });
    s.noise(0.04, 0.25, { bp: 3800, q: 1.5, a: 0.008 });
  });
  def('card_pick', { len: 1.3, db: -17.5, ch: 2, rev: 0.35, max: 1, prio: 8, jit: 0 }, (s) => {
    s.whoosh(700, 3800, 0.17, 0.4);
    s.thump(150, 50, 0.24, 1, 0.07);
    s.saws([62, 66, 69, 74], 0.6, 0.55, { at: 0.07, lp: [5200, 500] });
    s.arp([81, 86, 90], 0.055, 0.6, 0.26, { at: 0.09 });
  });
  def('card_legendary', { len: 3.4, db: -13.5, ch: 2, rev: 0.6, space: 'hall', max: 1, prio: 10, jit: 0, duck: 1.6 }, (s) => {
    s.noise(0.05, 0.4, { c: 'pink', bp: [300, 7000], a: 0.36, q: 1.4 });
    s.arp([62, 66, 69, 74, 78, 81], 0.055, 0.3, 0.2);
    const t = 0.38;
    s.thump(115, 26, 0.9, 1.1, t);
    s.saws([50, 57, 62, 66], 0.42, 0.6, { at: t, lp: [6500, 1500], n: 4 });
    s.saws([48, 55, 60, 64, 72], 0.36, 0.7, { at: t + 0.3, lp: [6500, 1500], n: 4 });
    s.saws([50, 57, 62, 66, 69, 74], 1.6, 0.95, { at: t + 0.6, lp: [9000, 700], n: 4, width: 16 });
    s.thump(110, 30, 0.7, 1, t + 0.6);
    s.arp([86, 90, 93, 98, 102], 0.075, 1.1, 0.17, { at: t + 0.62 });
    s.noise(1.4, 0.15, { hp: 6500, at: t + 0.6 });
  });
  def('reroll', { n: 2, len: 0.65, db: -22, ch: 2, rev: 0.12, max: 1 }, (s) => {
    for (let i = 0; i < 8; i++) s.mech(1500 + i * 190, 0.42, i * 0.03 + i * i * 0.0022, 0.022);
    s.whoosh(700, 3000, 0.34, 0.35);
    s.bell(1174.7, 0.18, 0.24, 0.35);
  });
  def('synergy', { len: 2.7, db: -14, ch: 2, rev: 0.55, space: 'hall', max: 1, prio: 10, jit: 0, duck: 1.1 }, (s) => {
    s.bell(1174.7, 0.4, 0.34, 0, { pan: -0.7 }); // two voices from both sides...
    s.bell(1480, 0.4, 0.34, 0.11, { pan: 0.7 });
    s.whoosh(400, 5200, 0.34, 0.35);
    const t = 0.25; // ...lock together
    s.thump(125, 30, 0.6, 1.1, t);
    s.saws([50, 57, 62, 69, 74, 78], 1.4, 0.9, { at: t, lp: [8000, 700], n: 4 });
    s.arp([86, 93, 90, 98], 0.08, 1, 0.2, { at: t + 0.03 });
    s.sparks(0.8, 0.16, t, 5500);
  });

  // =========================== flow ===========================
  def('ui_click', { n: 2, len: 0.14, db: -26, max: 2, prio: 5, jit: 0.02 }, (s) => {
    s.click(0.4, 0, 3000, 0.005);
    s.tone(1175, 0.04, 0.5, { type: 'triangle', f2: 880 });
    s.thump(260, 140, 0.03, 0.4);
  });
  def('ui_hover', { len: 0.1, db: -32, max: 1, gap: 0.03, prio: 1 }, (s) => {
    s.tone(1480, 0.03, 0.5, { type: 'triangle' });
  });
  def('wave_start', { len: 1.9, db: -16.5, ch: 2, rev: 0.45, space: 'hall', max: 1, prio: 9, jit: 0, duck: 0.4 }, (s) => {
    s.thump(110, 33, 0.5, 1);
    s.saws([38, 50, 57], 0.3, 0.8, { lp: [1400, 500], a: 0.02 });
    s.saws([38, 50, 57, 62], 0.9, 0.9, { at: 0.34, a: 0.02, lp: [3600, 400] });
    s.thump(110, 30, 0.6, 1, 0.34);
    s.noise(0.9, 0.22, { hp: 3000, at: 0.34 });
  });
  def('wave_clear', { len: 2.2, db: -17, ch: 2, rev: 0.45, space: 'hall', max: 1, prio: 9, jit: 0, duck: 0.6 }, (s) => {
    [[62, 66, 69], [67, 71, 74], [69, 74, 78, 81]].forEach((c, i) => {
      const at = i * 0.14;
      s.saws(c, i === 2 ? 1.1 : 0.16, 0.6, { at, a: 0.01, lp: [4500, 800] });
      s.bell(440 * Math.pow(2, (c[c.length - 1] - 57) / 12), i === 2 ? 0.9 : 0.25, 0.22, at);
    });
    s.thump(120, 46, 0.35, 0.8, 0.28);
  });
  def('countdown', { len: 0.35, db: -20, rev: 0.12, max: 1, prio: 8, jit: 0 }, (s) => {
    s.tone(880, 0.13, 0.55, { type: 'triangle', hold: 0.04 });
    s.tone(1760, 0.08, 0.15);
    s.thump(170, 88, 0.06, 0.5);
  });
  def('objective_tick', { len: 0.25, db: -24, max: 2, gap: 0.05, jit: 0, streak: [0, 2, 4, 5, 7] }, (s) => {
    s.bell(1174.7, 0.11, 0.5);
    s.click(0.2, 0, 4000, 0.004);
  });
  def('objective_done', { len: 2, db: -17, ch: 2, rev: 0.42, space: 'hall', max: 1, prio: 9, jit: 0, duck: 0.4 }, (s) => {
    s.arp([69, 74, 78, 86], 0.085, 0.8, 0.32);
    s.saws([50, 57, 62, 66], 0.9, 0.55, { at: 0.25, a: 0.01, lp: [4500, 600] });
    s.thump(115, 48, 0.3, 0.8, 0.25);
  });
  def('sector_arrive', { len: 4.2, db: -15, ch: 2, rev: 0.6, space: 'hall', max: 1, prio: 9, jit: 0, duck: 0.8 }, (s) => {
    s.noise(1.2, 0.35, { c: 'pink', bp: [200, 2400], a: 0.9, q: 0.7 });
    s.thump(80, 25, 1.4, 1, 0.8);
    s.saws([38, 45, 50, 57], 2, 0.75, { a: 0.8, lp: [300, 2800], fs: 1.2 });
    s.saws([62, 66, 69, 74], 1.8, 0.4, { at: 0.8, a: 0.1, lp: [4200, 700] });
    s.arp([74, 81, 86], 0.24, 1.3, 0.16, { at: 0.9 });
  });
  // One render per combo level 2..8: a taller chord and a hotter hit each time.
  def('callout', { keys: ['2', '3', '4', '5', '6', '7', '8'], len: 1.8, db: -17, ch: 2, rev: 0.35, space: 'hall', max: 1, prio: 9, jit: 0 }, (s, key) => {
    const l = +key - 2;
    const root = 62 + [0, 2, 4, 5, 7, 9, 12][l];
    const notes = [root, root + 7, root + 12, root + 16].slice(0, 2 + Math.min(2, l));
    s.thump(130 + l * 5, 40 - l * 2, 0.18 + l * 0.06, 0.7 + l * 0.07);
    s.click(0.4 + l * 0.05, 0, 2200, 0.012);
    s.saws(notes, 0.26 + l * 0.12, 0.6, { lp: [3000 + l * 900, 600], n: 3 });
    s.arp([root + 12, root + 19, root + 24].slice(0, 1 + Math.min(2, l)), 0.05, 0.4 + l * 0.08, 0.2, { at: 0.02 });
    if (l > 3) s.noise(0.5 + l * 0.08, 0.13, { hp: 5000 });
  });
  def('contract_pick', { len: 1.8, db: -18, ch: 2, rev: 0.35, space: 'hall', max: 1, prio: 8, jit: 0 }, (s) => {
    s.thump(145, 38, 0.32, 1.1); // the stamp
    s.noise(0.05, 0.6, { lp: [2600, 500] });
    s.mech(1000, 0.4, 0, 0.06);
    s.saws([50, 53, 57], 0.7, 0.55, { at: 0.02, lp: [2600, 350] });
    s.bell(880, 0.6, 0.18, 0.13);
  });
  def('victory', { len: 6, db: -14, ch: 2, rev: 0.55, space: 'hall', max: 1, gap: 2, prio: 10, jit: 0, duck: 4.5 }, (s) => {
    const T = 0.15; // the Act 1 theme, as a fanfare
    const mel = [[0, 74, 0.2], [1, 74, 0.2], [2, 74, 0.2], [3, 78, 0.5], [6, 76, 0.2], [7, 78, 0.2], [8, 81, 0.7], [12, 83, 0.4], [14, 85, 0.4], [16, 86, 2.2]];
    for (const [t, m, d] of mel) {
      s.saws([m - 12, m], d, 0.5, { at: t * T, a: 0.012, lp: [6000, 1200] });
      s.bell(440 * Math.pow(2, (m - 57) / 12), d, 0.1, t * T);
    }
    for (const [t, c, d] of [[0, [50, 57, 62], 0.4], [3, [50, 57, 62, 66], 0.6], [8, [43, 55, 59, 62], 0.5], [12, [45, 57, 61, 64], 0.5], [16, [38, 50, 57, 62, 66, 69], 2.6]]) {
      s.saws(c, d, 0.7, { at: t * T, a: 0.01, lp: [3200, 500] });
      s.thump(105, 38, 0.35, 0.8, t * T);
    }
    s.noise(2, 0.24, { hp: 4500, at: 16 * T });
    s.arp([86, 90, 93, 98, 102, 105], 0.09, 1.4, 0.12, { at: 16 * T + 0.1 });
  });
  def('defeat', { len: 4.8, db: -15, ch: 2, rev: 0.6, space: 'hall', max: 1, gap: 2, prio: 10, jit: 0, duck: 3.5 }, (s) => {
    [[0, [50, 57, 62, 65], 0.7], [0.62, [46, 58, 62, 65], 0.7], [1.24, [43, 55, 58, 62], 0.8], [2, [38, 50, 57, 62, 65], 2.2]].forEach(([at, c, d]) => {
      s.saws(c, d, 0.75, { at, a: 0.03, lp: [2000, 260] });
      s.bell(440 * Math.pow(2, (c[c.length - 1] - 57) / 12), d, 0.12, at);
    });
    s.thump(75, 26, 1.2, 1, 2);
    s.thump(75, 32, 0.5, 0.6);
  });

  // =========================== world ===========================
  def('barrel', { n: 2, len: 1.6, db: -14, ch: 2, rev: 0.3, space: 'hall', max: 3, gap: 0.06, prio: 7, drive: 'soft' }, (s) => {
    s.metal(260, 0.6, 0.3);
    s.click(0.9, 0, 1300, 0.018);
    s.thump(140, 30, 0.5, 1.2);
    s.noise(0.36, 0.95, { lp: [5200, 220] });
    s.noise(0.9, 0.5, { c: 'pink', bp: [900, 280], q: 0.6, at: 0.05 });
    s.sparks(0.8, 0.5, 0.06, 1500);
  });
  def('pad', { n: 2, len: 0.75, db: -19.5, rev: 0.2, max: 2, gap: 0.1, prio: 5 }, (s) => {
    s.thump(210, 58, 0.17, 1);
    s.tone(190, 0.36, 0.45, { type: 'triangle', f2: 980, sweep: 0.24, fm: [2, 1.4, 0.2] });
    s.whoosh(500, 3200, 0.4, 0.5);
  });
  def('lava_rise', { len: 3, db: -17, ch: 2, rev: 0.2, max: 1, prio: 8 }, (s) => {
    s.noise(1.1, 0.9, { c: 'brown', lp: [220, 620], a: 0.8, hold: 0.7 });
    s.tone(43, 1.1, 0.6, { a: 0.8, hold: 0.7, vib: [3, 70] });
    for (let i = 0; i < 14; i++) { const f = s.r(110, 260); s.tone(f, 0.08, 0.35, { f2: f * 2.1, at: s.r(0.2, 2.2), a: 0.015, pan: s.r(-0.7, 0.7) }); }
    s.noise(1, 0.24, { hp: 3000, a: 0.9, hold: 0.5 });
  });
  def('blizzard', { len: 3.4, db: -20, ch: 2, max: 1, gap: 1, prio: 6 }, (s) => {
    for (const [f, g, pan, v] of [[420, 950, -0.6, 0.8], [700, 480, 0.6, 0.7], [1500, 2300, 0, 0.3]]) {
      s.noise(1.3, v, { c: 'pink', bp: [f, g], q: 2.6, a: 1, hold: 0.8, trem: [s.r(0.8, 1.7), 0.5], pan });
    }
    s.noise(1.3, 0.35, { c: 'brown', lp: 350, a: 0.9, hold: 0.8 });
  });
  def('train', { len: 4.8, db: -13.5, ch: 2, rev: 0.25, space: 'hall', max: 1, prio: 9, jit: 0.01 }, (s) => {
    for (const f of [311, 370, 466]) s.tone(f, 0.25, 0.26, { type: 'sawtooth', a: 0.04, hold: 0.55, lp: 2400, vib: [5, 8] });
    s.noise(1.5, 0.9, { c: 'brown', lp: [300, 900], a: 1.1, hold: 0.8 });
    s.noise(1.4, 0.35, { bp: [1400, 2200], a: 1.1, hold: 0.7, q: 0.8 });
    s.tone(52, 1.4, 0.5, { a: 0.9, hold: 0.9, vib: [7, 60] });
    for (let i = 0; i < 7; i++) for (const d of [0, 0.095]) { s.mech(620, 0.55, 0.7 + i * 0.37 + d, 0.05); s.thump(105, 52, 0.09, 0.6, 0.7 + i * 0.37 + d); }
  });
  def('laser_grid', { len: 1.4, db: -20.5, ch: 2, rev: 0.2, max: 1, prio: 7 }, (s) => {
    s.thump(145, 58, 0.18, 0.8);
    s.mech(1500, 0.4, 0, 0.05);
    for (const [f, pan] of [[120, -0.6], [240.8, 0.6], [360, 0]]) s.tone(f, 0.5, 0.35, { type: 'sawtooth', a: 0.05, hold: 0.45, lp: 2800, trem: [60, 0.4], pan });
    s.tone(420, 0.5, 0.2, { f2: 2100, sweep: 0.2 });
  });
  def('drone_shot', { n: 3, len: 0.22, db: -26.5, max: 3, gap: 0.04, prio: 3, jit: 0.06 }, (s) => {
    s.tone(1950, 0.06, 0.5, { type: 'triangle', f2: 640, sweep: 0.045 });
    s.click(0.25, 0, 4200, 0.005);
    s.thump(280, 130, 0.035, 0.4);
  });
  def('mech_enter', { len: 2.5, db: -14.5, ch: 2, rev: 0.32, space: 'hall', max: 1, prio: 10, jit: 0, duck: 0.6 }, (s) => {
    s.thump(110, 34, 0.35, 1.1);
    s.mech(700, 0.6, 0, 0.09);
    s.noise(0.35, 0.4, { hp: 2500, at: 0.08, a: 0.03 }); // hydraulics
    s.tone(90, 0.3, 0.35, { type: 'sawtooth', f2: 260, at: 0.22, a: 0.15, hold: 0.2, lp: 1500, lin: 1 });
    s.mech(1050, 0.55, 0.62, 0.07);
    s.thump(100, 38, 0.3, 1, 0.8);
    s.metal(240, 0.5, 0.2, 0.8);
    s.saws([38, 50, 57, 62], 1.1, 0.7, { at: 0.95, a: 0.06, lp: [700, 3800], fs: 0.5 });
  });
  def('mech_step', { n: 3, len: 0.75, db: -20, rev: 0.16, max: 2, gap: 0.12, prio: 5, jit: 0.06 }, (s) => {
    s.thump(95, 29, 0.28, 1.2);
    s.noise(0.09, 0.6, { lp: [1200, 220] });
    s.metal(290, 0.18, 0.12);
    s.tone(130, 0.14, 0.17, { type: 'sawtooth', f2: 210, at: 0.13, a: 0.04, lp: 900 });
  });
  def('mech_fire', { n: 4, len: 0.6, db: -16.5, rev: 0.18, max: 4, gap: 0.035, prio: 7, drive: 'soft' }, (s) => {
    s.click(0.9, 0, 1500, 0.01);
    s.thump(120, 36, 0.19, 1.2);
    s.noise(0.1, 0.8, { bp: [1700, 400], q: 0.8 });
    s.tone(170, 0.1, 0.45, { type: 'sawtooth', f2: 52, lp: 1300, shape: 'hard' });
    s.metal(720, 0.12, 0.09, 0.02);
    s.mech(1350, 0.2, 0.065, 0.03);
  });
  def('mech_rocket', { n: 2, len: 1.2, db: -15.5, ch: 2, rev: 0.28, max: 4, gap: 0.05, prio: 7 }, (s) => {
    s.thump(150, 38, 0.26, 1.2);
    s.click(0.7, 0, 1300, 0.014);
    s.noise(0.7, 0.85, { bp: [420, 2500], q: 0.8, a: 0.02 });
    s.noise(0.6, 0.45, { c: 'crackle', hp: 900, a: 0.03 });
    s.noise(0.6, 0.4, { c: 'brown', lp: 500 });
  });
  def('mech_down', { len: 2.9, db: -13.5, ch: 2, rev: 0.4, space: 'hall', max: 1, prio: 9, jit: 0, duck: 0.6 }, (s) => {
    s.tone(420, 0.9, 0.42, { type: 'sawtooth', f2: 42, lp: [2600, 200], trem: [18, 0.6, 5], shape: 'soft' });
    s.thump(130, 30, 0.45, 1.1);
    s.noise(0.32, 0.8, { lp: [4200, 200] });
    s.metal(210, 0.8, 0.24, 0.05);
    s.thump(100, 26, 0.6, 1.1, 0.66);
    s.metal(150, 0.8, 0.26, 0.66);
    s.sparks(1.1, 0.5, 0.1, 1700);
    s.noise(0.9, 0.24, { hp: 2600, at: 0.76, a: 0.05 });
  });
}
