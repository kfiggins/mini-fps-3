// Sound recipes, part 1: weapons, hits, player, enemies, bosses, explosions.
// See recipes.js for what each config field means.

export function combatRecipes(def) {
  // =========================== weapons ===========================
  // Every gun is: transient crack, tonal body, sub thump, moving parts, tail.
  def('rifle', { n: 4, len: 0.7, db: -17, rev: 0.16, max: 5, gap: 0.03, prio: 7, drive: 'soft' }, (s) => {
    s.click(0.9, 0, 2600, 0.007);
    s.noise(0.05, 0.75, { bp: [2900, 900], q: 0.8 });
    s.tone(240, 0.07, 0.4, { type: 'square', f2: 75, sweep: 0.04, lp: 1900 });
    s.thump(155, 48, 0.12, 0.95);
    s.noise(0.2, 0.2, { c: 'pink', lp: [2400, 300], at: 0.008 });
    s.mech(s.r(2500, 2900), 0.16, 0.042, 0.022);
    s.mech(1700, 0.09, 0.066, 0.02);
  });
  def('marksman', { n: 3, len: 1.9, db: -14.5, ch: 2, rev: 0.5, space: 'hall', max: 3, prio: 8, drive: 'soft' }, (s) => {
    s.click(1, 0, 1500, 0.014);
    s.noise(0.16, 0.95, { bp: [2300, 350], q: 0.7 });
    s.tone(190, 0.2, 0.42, { type: 'sawtooth', f2: 42, sweep: 0.12, lp: 1500, shape: 'soft' });
    s.thump(110, 30, 0.42, 1);
    s.noise(1, 0.26, { c: 'brown', lp: [900, 160], at: 0.02 });
    s.noise(0.5, 0.1, { c: 'pink', bp: [1400, 380], at: 0.09, a: 0.05, pan: 0.5 });
    s.mech(1500, 0.2, 0.19, 0.04);
    s.mech(2200, 0.17, 0.27, 0.035);
  });
  def('scattergun', { n: 3, len: 1.6, db: -14, ch: 2, rev: 0.34, space: 'hall', max: 3, prio: 8, drive: 'soft' }, (s) => {
    for (let i = 0; i < 6; i++) s.click(0.4, s.r(0, 0.014), s.r(2000, 4200), 0.007);
    s.noise(0.24, 1, { c: 'pink', lp: [5200, 260], fs: 0.18 });
    s.tone(130, 0.18, 0.45, { type: 'sawtooth', f2: 36, sweep: 0.1, lp: 1000, shape: 'soft' });
    s.thump(98, 29, 0.36, 1);
    s.noise(0.6, 0.3, { c: 'brown', lp: [700, 150], at: 0.03 });
    s.noise(0.05, 0.22, { bp: [900, 1900], q: 1.6, at: 0.24, a: 0.02 }); // pump back
    s.mech(1250, 0.26, 0.29, 0.04);
    s.noise(0.05, 0.2, { bp: [1900, 1000], q: 1.6, at: 0.37, a: 0.015 }); // pump home
    s.mech(1750, 0.32, 0.415, 0.045);
  });
  def('arcsmg', { n: 4, len: 0.42, db: -20, rev: 0.1, max: 5, gap: 0.03, prio: 6, jit: 0.05 }, (s) => {
    s.tone(1750, 0.05, 0.3, { type: 'square', f2: 300, sweep: 0.035, bp: [2700, 900], q: 1.2 });
    s.tone(880, 0.045, 0.3, { f2: 210, fm: [3.02, 4, 0.4], sweep: 0.04 });
    s.noise(0.05, 0.6, { c: 'crackle', hp: 3200, rate: 1.3 });
    s.click(0.4, 0, 5000, 0.005);
    s.thump(215, 78, 0.06, 0.65);
    s.tone(3900, 0.07, 0.05, { f2: 2500, at: 0.02, trem: [90, 0.9] });
  });
  def('rail_charge', { len: 1.5, db: -23, ch: 2, rev: 0.18, max: 1, prio: 7, jit: 0 }, (s) => {
    const o = { a: 0.75, hold: 0.25, sweep: 0.85 };
    s.tone(110, 0.1, 0.35, { type: 'sawtooth', f2: 880, lp: [500, 5200], fs: 0.9, det: -9, pan: -0.5, ...o });
    s.tone(110, 0.1, 0.35, { type: 'sawtooth', f2: 880, lp: [500, 5200], fs: 0.9, det: 9, pan: 0.5, ...o });
    s.tone(440, 0.1, 0.24, { f2: 3520, trem: [12, 0.6, 46], ...o });
    s.noise(0.1, 0.16, { hp: [2500, 8000], ...o });
    s.tone(48, 0.1, 0.4, { f2: 96, ...o });
    for (let i = 0; i < 4; i++) s.mech(1400 + i * 500, 0.16, 0.1 + i * 0.2, 0.03);
  });
  def('rail_fire', { n: 2, len: 2.1, db: -12.5, ch: 2, rev: 0.55, space: 'hall', max: 2, prio: 9, drive: 'soft', choke: 'rail_charge', duck: 0.25 }, (s) => {
    s.click(1, 0, 1100, 0.02);
    s.tone(2600, 0.32, 0.5, { type: 'sawtooth', f2: 55, sweep: 0.22, lp: [9000, 700], shape: 'hard' });
    s.tone(5200, 0.18, 0.18, { type: 'square', f2: 170, sweep: 0.12 });
    s.noise(0.3, 0.7, { bp: [4200, 420], q: 0.8 });
    s.thump(125, 24, 0.6, 1.1);
    s.sparks(0.7, 0.55, 0.02, 2400, { pan: -0.4 });
    s.sparks(0.6, 0.45, 0.06, 3200, { pan: 0.5 });
    s.tone(1318, 0.8, 0.1, { f2: 1180, fm: [1.5, 1.2, 0.05], at: 0.03, vib: [7, 30] });
    s.noise(1.1, 0.22, { c: 'brown', lp: [900, 150], at: 0.04 });
  });
  def('launcher', { n: 2, len: 1, db: -16, rev: 0.26, max: 3, prio: 8 }, (s) => {
    s.thump(185, 46, 0.2, 1.1);
    s.noise(0.09, 0.75, { lp: [1400, 380] });
    s.click(0.45, 0, 1700, 0.012);
    s.tone(320, 0.08, 0.3, { f2: 130, type: 'triangle' });
    s.whoosh(500, 2800, 0.5, 0.5, 0.03);
    s.noise(0.4, 0.3, { c: 'brown', lp: 600, at: 0.02 });
    s.mech(1100, 0.24, 0.2, 0.05);
  });
  def('ripsaw', { n: 3, len: 0.75, db: -18, rev: 0.18, max: 4, gap: 0.04, prio: 7 }, (s) => {
    const f = s.r(300, 325);
    s.click(0.6, 0, 2400, 0.01);
    s.thump(170, 58, 0.12, 0.85);
    s.tone(f, 0.38, 0.4, { type: 'sawtooth', f2: f * 1.9, sweep: 0.09, trem: [78, 0.8, 42, 'sawtooth'], bp: [1500, 3400], q: 1 });
    s.metal(1240, 0.42, 0.13, 0.004);
    s.noise(0.3, 0.24, { bp: [3500, 6200], q: 3, trem: [70, 0.8, 38], a: 0.01 });
  });
  def('prism', { len: 1.2, loop: 0.8, hold: 0.17, db: -24, ch: 2, max: 1, prio: 7, jit: 0 }, (s) => {
    const o = { a: 0.005, hold: 1.15 };
    // whole-number frequencies over the loop keep it seamless and beating slowly
    s.tone(220, 0.02, 0.3, { type: 'sawtooth', lp: 1800, pan: -0.4, ...o });
    s.tone(222.5, 0.02, 0.3, { type: 'sawtooth', lp: 1800, pan: 0.4, ...o });
    s.tone(880, 0.02, 0.26, { fm: [2, 1.3, 1.3], ...o });
    s.tone(1320, 0.02, 0.12, { trem: [20, 0.7], ...o });
    s.tone(110, 0.02, 0.35, o);
    s.noise(0.02, 0.1, { hp: 5500, trem: [40, 0.8], ...o });
  });
  def('revolver', { n: 3, len: 1.3, db: -14.5, ch: 2, rev: 0.36, space: 'hall', max: 3, prio: 8, drive: 'soft' }, (s) => {
    s.click(1, 0, 1900, 0.012);
    s.noise(0.11, 1, { bp: [1900, 480], q: 0.8 });
    s.tone(290, 0.12, 0.5, { type: 'square', f2: 62, sweep: 0.07, lp: 1700, shape: 'soft' });
    s.thump(132, 37, 0.27, 1.05);
    s.metal(870, 0.22, 0.05, 0.006);
    s.noise(0.5, 0.2, { c: 'brown', lp: [900, 200], at: 0.02 });
    s.mech(2050, 0.2, 0.15, 0.03);
    s.mech(1450, 0.16, 0.19, 0.03);
  });
  def('dry', { n: 2, len: 0.16, db: -26, max: 1, gap: 0.08 }, (s) => {
    s.mech(2500, 0.6, 0, 0.022);
    s.mech(1600, 0.35, 0.045, 0.03);
  });
  def('reload_start', { n: 2, len: 0.45, db: -24, rev: 0.08, max: 1 }, (s) => {
    s.mech(1900, 0.55, 0, 0.03);
    s.noise(0.09, 0.3, { bp: [2200, 900], q: 1.4, at: 0.035, a: 0.02 });
    s.thump(210, 105, 0.07, 0.4, 0.13);
    s.mech(1150, 0.35, 0.13, 0.05);
    s.mech(2800, 0.12, 0.2, 0.03);
  });
  def('reload_end', { n: 2, len: 0.5, db: -21.5, rev: 0.1, max: 1 }, (s) => {
    s.thump(180, 82, 0.08, 0.7);
    s.mech(1350, 0.6, 0, 0.045);
    s.noise(0.06, 0.32, { bp: [1300, 2900], q: 1.5, at: 0.085, a: 0.025 });
    s.mech(2250, 0.75, 0.17, 0.04);
    s.thump(240, 120, 0.06, 0.45, 0.17);
    s.metal(2400, 0.14, 0.05, 0.172);
  });
  def('weapon_switch', { n: 2, len: 0.35, db: -25, max: 1 }, (s) => {
    s.whoosh(700, 1900, 0.13, 0.5);
    s.mech(1600, 0.4, 0.085, 0.035);
    s.mech(2500, 0.32, 0.135, 0.03);
  });
  def('weapon_level', { len: 1.6, db: -16.5, ch: 2, rev: 0.4, space: 'hall', max: 1, prio: 9, jit: 0, duck: 0.35 }, (s) => {
    s.thump(120, 50, 0.22, 0.7);
    s.mech(1800, 0.3, 0, 0.04);
    s.arp([74, 78, 81, 86], 0.065, 0.7, 0.3);
    s.saws([62, 69, 74, 78], 0.8, 0.5, { at: 0.19, a: 0.02, lp: [5200, 700] });
    s.bell(2349, 0.8, 0.12, 0.26);
    s.sparks(0.5, 0.13, 0.25, 5000);
  });
  def('weapon_evolve', { len: 3.2, db: -14, ch: 2, rev: 0.55, space: 'hall', max: 1, prio: 10, jit: 0, duck: 1 }, (s) => {
    s.noise(0.06, 0.4, { c: 'pink', bp: [300, 6000], a: 0.55, q: 1.2 });
    s.tone(110, 0.05, 0.3, { type: 'sawtooth', f2: 440, a: 0.55, lp: [600, 5000] });
    s.arp([62, 69, 74, 78, 81, 86], 0.09, 0.25, 0.16);
    const t = 0.58;
    s.thump(110, 27, 0.8, 1.1, t);
    s.click(0.6, t, 2200, 0.02);
    s.saws([50, 57, 62, 66, 69, 74], 1.7, 0.85, { at: t, a: 0.01, lp: [8000, 700], n: 4, width: 16 });
    s.arp([86, 90, 93, 98], 0.07, 0.9, 0.16, { at: t + 0.05 });
    s.noise(1.1, 0.16, { hp: 6000, at: t, pan: 0.3 });
  });

  // =========================== hits ===========================
  def('hit', { n: 4, len: 0.12, db: -24, max: 4, gap: 0.025, prio: 6, jit: 0.05 }, (s) => {
    s.click(0.5, 0, 3500, 0.005);
    s.tone(1500, 0.035, 0.5, { type: 'triangle', f2: 950 });
    s.thump(320, 150, 0.035, 0.5);
  });
  def('headshot', { n: 3, len: 0.75, db: -16.5, rev: 0.12, max: 3, gap: 0.04, prio: 9, jit: 0.015, streak: [0, 1, 2, 3, 4, 5, 7] }, (s) => {
    s.click(0.8, 0, 3000, 0.007);
    s.thump(220, 70, 0.07, 0.7);
    s.noise(0.04, 0.4, { bp: [1500, 600], q: 1 }); // crunch
    s.bell(1568, 0.34, 0.5, 0.004);
    s.bell(2349, 0.42, 0.34, 0.04);
    s.sparks(0.16, 0.2, 0.01, 5000);
  });
  def('kill', { n: 3, len: 0.6, db: -17.5, rev: 0.1, max: 3, gap: 0.045, prio: 9, jit: 0, streak: [0, 2, 4, 7, 9, 12, 14, 16] }, (s) => {
    s.click(0.5, 0, 2500, 0.008);
    s.thump(200, 52, 0.15, 1);
    s.noise(0.07, 0.35, { bp: [1200, 350], q: 0.9 });
    s.tone(587.3, 0.1, 0.38, { type: 'triangle', at: 0.012 });
    s.bell(1174.7, 0.3, 0.3, 0.055);
  });
  def('impact', { n: 2, len: 0.35, db: -28, max: 4, gap: 0.03, prio: 2, jit: 0.1, keys: ['stone', 'metal', 'snow', 'grass', 'flesh'] }, (s, key) => {
    if (key === 'metal') {
      s.click(0.4, 0, 3000, 0.006);
      s.metal(s.r(1500, 2100), 0.18, 0.28);
      s.sparks(0.12, 0.3);
    } else if (key === 'snow') {
      s.noise(0.09, 0.7, { bp: [2600, 1200], q: 0.7, a: 0.002 });
      s.sparks(0.09, 0.25, 0.01, 4500);
    } else if (key === 'grass') {
      s.noise(0.07, 0.7, { c: 'pink', bp: [900, 400], q: 0.8 });
      s.thump(150, 80, 0.05, 0.4);
    } else if (key === 'flesh') {
      s.noise(0.05, 0.6, { bp: [800, 320], q: 1 });
      s.thump(190, 80, 0.06, 0.7);
    } else {
      s.click(0.5, 0, 2200, 0.008);
      s.noise(0.06, 0.6, { bp: [1900, 700], q: 0.8 });
      s.sparks(0.16, 0.35, 0.015, 1800);
    }
  });
  def('shield_hit', { n: 3, len: 0.4, db: -24, rev: 0.12, max: 3, gap: 0.04, prio: 4 }, (s) => {
    s.tone(920, 0.16, 0.5, { f2: 620, fm: [1.41, 2.4, 0.1] });
    s.tone(1840, 0.1, 0.2, { trem: [60, 0.7] });
    s.click(0.25, 0, 4000, 0.006);
    s.thump(260, 140, 0.05, 0.3);
  });
  def('armor_break', { n: 2, len: 1, db: -16.5, rev: 0.25, max: 2, gap: 0.08, prio: 8 }, (s) => {
    s.click(0.9, 0, 1600, 0.012);
    s.thump(170, 45, 0.22, 0.9);
    s.metal(640, 0.4, 0.3, 0.002);
    for (let i = 0; i < 7; i++) s.bell(s.r(1700, 4200), 0.16, 0.13, 0.03 + i * s.r(0.02, 0.045));
    s.noise(0.25, 0.4, { hp: [2200, 5000] });
  });
  def('crit_ready', { len: 0.7, db: -22, rev: 0.25, max: 1, jit: 0 }, (s) => {
    s.whoosh(900, 5000, 0.2, 0.3);
    s.bell(1760, 0.2, 0.3, 0.1);
    s.bell(2637, 0.42, 0.4, 0.17);
  });

  // =========================== player ===========================
  def('footstep', { n: 4, len: 0.22, db: -33, max: 2, gap: 0.09, prio: 1, jit: 0.07, keys: ['stone', 'metal', 'snow', 'grass'] }, (s, key) => {
    s.thump(s.r(105, 125), 58, 0.06, 0.5);
    if (key === 'metal') {
      s.metal(s.r(420, 500), 0.11, 0.2);
      s.noise(0.03, 0.4, { bp: 1700, q: 1.2 });
    } else if (key === 'snow') {
      s.noise(0.05, 0.4, { bp: [1500, 2600], q: 1, a: 0.02 });
      s.noise(0.07, 0.6, { bp: [2400, 1300], q: 1, at: 0.04, a: 0.02, trem: [55, 0.6] });
    } else if (key === 'grass') {
      s.noise(0.09, 0.5, { c: 'pink', bp: [1400, 600], q: 0.7, a: 0.015 });
      s.sparks(0.08, 0.14, 0.02, 2500);
    } else {
      s.noise(0.035, 0.6, { bp: s.r(850, 1150), q: 0.9 });
      s.noise(0.05, 0.22, { c: 'pink', bp: 2300, q: 1, at: 0.03, a: 0.01 });
    }
  });
  def('jump', { n: 3, len: 0.3, db: -27, max: 1 }, (s) => {
    s.whoosh(380, 1050, 0.17, 0.7);
    s.thump(150, 85, 0.06, 0.5);
  });
  def('double_jump', { n: 2, len: 0.45, db: -22.5, rev: 0.12, max: 1 }, (s) => {
    s.noise(0.2, 0.6, { bp: [700, 2900], q: 1, a: 0.004 });
    s.thump(230, 88, 0.12, 0.7);
    s.tone(440, 0.16, 0.24, { f2: 990, type: 'triangle' });
  });
  def('land', { n: 3, len: 0.35, db: -25, max: 1, gap: 0.1 }, (s) => {
    s.thump(118, 42, 0.14, 1);
    s.noise(0.06, 0.5, { c: 'pink', lp: [1500, 350] });
    s.mech(900, 0.16, 0.025, 0.04);
  });
  def('dash', { n: 3, len: 0.5, db: -20, ch: 2, rev: 0.12, max: 2 }, (s) => {
    s.noise(0.24, 0.75, { bp: [600, 4200], q: 0.9, a: 0.012, fs: 0.11, pan: -0.25 });
    s.noise(0.24, 0.5, { c: 'pink', bp: [3200, 420], q: 1, a: 0.03, at: 0.05, pan: 0.35 });
    s.thump(165, 55, 0.14, 0.8);
    s.tone(300, 0.15, 0.13, { type: 'sawtooth', f2: 1200, sweep: 0.08, lp: 2400 });
  });
  def('slide', { n: 2, len: 0.75, db: -25.5, max: 1 }, (s) => {
    s.noise(0.4, 0.6, { c: 'pink', bp: [1900, 600], q: 0.8, a: 0.05, hold: 0.12 });
    s.sparks(0.4, 0.3, 0.05, 2600);
    s.noise(0.45, 0.4, { c: 'brown', lp: 500, a: 0.03 });
  });
  def('slam', { n: 2, len: 1.2, db: -14, ch: 2, rev: 0.32, space: 'hall', max: 2, prio: 9, duck: 0.2 }, (s) => {
    s.click(0.8, 0, 1300, 0.018);
    s.thump(135, 26, 0.55, 1.15);
    s.noise(0.3, 0.75, { lp: [2400, 180] });
    s.noise(0.65, 0.35, { c: 'brown', lp: 400, at: 0.03 });
    s.sparks(0.5, 0.4, 0.05, 1500, { pan: -0.4 });
    s.sparks(0.5, 0.35, 0.09, 1900, { pan: 0.4 });
  });
  def('mantle', { n: 2, len: 0.4, db: -27, max: 1 }, (s) => {
    s.noise(0.07, 0.6, { c: 'pink', bp: 950, q: 0.9, a: 0.015 });
    s.whoosh(400, 850, 0.17, 0.45, 0.05);
    s.thump(135, 72, 0.08, 0.6, 0.17);
  });
  def('melee', { n: 3, len: 0.35, db: -22.5, max: 2 }, (s) => {
    s.noise(0.1, 0.8, { bp: [800, 3400], q: 1.8, a: 0.06, fs: 0.12 });
    s.tone(210, 0.1, 0.24, { f2: 480, type: 'triangle', a: 0.04 });
    s.metal(2600, 0.12, 0.04, 0.05);
  });
  def('melee_hit', { n: 3, len: 0.5, db: -17.5, rev: 0.1, max: 2, prio: 8 }, (s) => {
    s.click(0.7, 0, 1800, 0.01);
    s.thump(185, 46, 0.19, 1.1);
    s.noise(0.07, 0.8, { bp: [1300, 380], q: 0.9 });
    s.tone(105, 0.12, 0.35, { type: 'sawtooth', f2: 48, lp: 700, shape: 'soft' });
    s.metal(1650, 0.18, 0.06);
  });
  def('execute', { n: 2, len: 1.5, db: -14.5, ch: 2, rev: 0.42, space: 'hall', max: 2, prio: 10, duck: 0.35, jit: 0.01 }, (s) => {
    s.noise(0.05, 0.6, { bp: [1400, 6500], q: 2, a: 0.045 });
    const t = 0.055;
    s.click(0.9, t, 1500, 0.016);
    s.thump(155, 29, 0.5, 1.2, t);
    s.noise(0.13, 0.9, { bp: [1700, 260], q: 0.8, at: t });
    s.metal(1175, 0.55, 0.16, t);
    s.saws([50, 57, 62], 0.5, 0.45, { at: t, lp: [4200, 300] });
    s.bell(1174.7, 0.5, 0.24, t + 0.07);
    s.bell(1760, 0.7, 0.24, t + 0.13);
  });
  def('hurt', { n: 3, len: 0.4, db: -19.5, max: 2, gap: 0.08, prio: 8 }, (s) => {
    s.thump(155, 54, 0.14, 1);
    s.noise(0.08, 0.75, { bp: [1000, 380], q: 0.9 });
    s.tone(320, 0.14, 0.3, { type: 'sawtooth', f2: 135, lp: 1100, shape: 'soft' });
  });
  def('hurt_heavy', { n: 2, len: 0.95, db: -15, ch: 2, rev: 0.18, max: 1, gap: 0.12, prio: 9 }, (s) => {
    s.thump(125, 30, 0.4, 1.2);
    s.noise(0.16, 0.9, { bp: [1300, 240], q: 0.8, shape: 'soft' });
    s.tone(240, 0.3, 0.42, { type: 'sawtooth', f2: 70, lp: 900, shape: 'hard' });
    s.tone(2900, 0.65, 0.05, { at: 0.04, a: 0.04 }); // ears ringing
  });
  def('heal', { len: 1.1, db: -22, ch: 2, rev: 0.35, max: 2, gap: 0.12 }, (s) => {
    s.arp([69, 74, 78, 81], 0.06, 0.5, 0.3);
    s.saws([62, 66, 69], 0.5, 0.25, { a: 0.12, lp: 1500 });
    s.whoosh(900, 3200, 0.45, 0.13);
  });
  def('low_hp', { len: 0.6, db: -19, max: 1, prio: 9, jit: 0 }, (s) => {
    s.tone(74, 0.12, 1, { f2: 43, a: 0.006, sweep: 0.06 });
    s.tone(148, 0.05, 0.3, { f2: 80 });
    s.tone(66, 0.17, 0.8, { f2: 38, a: 0.006, sweep: 0.08, at: 0.19 });
    s.tone(132, 0.05, 0.2, { f2: 72, at: 0.19 });
  });
  def('death', { len: 3, db: -14, ch: 2, rev: 0.5, space: 'hall', max: 1, prio: 10, jit: 0, duck: 1.5 }, (s) => {
    s.thump(120, 25, 0.9, 1.1);
    s.noise(0.3, 0.6, { lp: [2600, 140] });
    for (const [f, d] of [[293.7, -8], [349.2, 6], [440, -4]]) {
      s.tone(f, 1.9, 0.26, { type: 'sawtooth', f2: f * 0.42, det: d, lp: [2400, 180], a: 0.02 });
    }
    s.tone(1400, 1.5, 0.1, { f2: 90, fm: [1.5, 2, 0.2], at: 0.05 });
  });
  def('second_wind', { len: 2.4, db: -15, ch: 2, rev: 0.5, space: 'hall', max: 1, prio: 10, jit: 0, duck: 0.8 }, (s) => {
    s.noise(0.05, 0.5, { c: 'pink', bp: [250, 4500], a: 0.4 });
    s.thump(110, 34, 0.5, 1, 0.42);
    s.saws([57, 62, 66, 69, 74], 1.2, 0.8, { at: 0.42, a: 0.02, lp: [6000, 600] });
    s.arp([74, 78, 81, 86, 90], 0.055, 0.7, 0.2, { at: 0.45 });
  });
  def('jetpack', { len: 0.9, loop: 0.6, hold: 0.24, db: -25, max: 1, prio: 4, jit: 0 }, (s) => {
    const o = { a: 0.005, hold: 0.86 };
    s.noise(0.02, 0.8, { c: 'pink', bp: 700, q: 0.7, trem: [30, 0.35], ...o });
    s.noise(0.02, 0.3, { bp: 2600, q: 0.8, ...o });
    s.tone(80, 0.02, 0.35, { type: 'sawtooth', lp: 420, ...o });
  });
  def('grenade_throw', { n: 2, len: 0.4, db: -24, max: 2 }, (s) => {
    s.mech(3000, 0.4, 0, 0.03);
    s.whoosh(480, 1700, 0.24, 0.8, 0.03);
  });
  def('grenade_bounce', { n: 3, len: 0.3, db: -26, rev: 0.12, max: 3, gap: 0.05, prio: 3 }, (s) => {
    s.metal(s.r(820, 960), 0.13, 0.4);
    s.thump(230, 120, 0.05, 0.6);
    s.click(0.3, 0, 2600, 0.005);
  });
  def('overdrive_ready', { len: 1.5, db: -18.5, ch: 2, rev: 0.4, space: 'hall', max: 1, prio: 9, jit: 0 }, (s) => {
    s.saws([57, 64], 0.2, 0.5, { lp: [900, 4200], a: 0.03 });
    s.saws([62, 69, 74], 0.6, 0.6, { lp: [5200, 800], at: 0.17, a: 0.01 });
    s.bell(1760, 0.8, 0.22, 0.18);
    s.thump(110, 50, 0.22, 0.6, 0.17);
  });
  def('overdrive_start', { len: 2.4, db: -13, ch: 2, rev: 0.42, space: 'hall', max: 1, prio: 10, jit: 0, duck: 0.5, drive: 'soft' }, (s) => {
    s.click(0.9, 0, 1300, 0.02);
    s.thump(130, 25, 0.8, 1.15);
    s.tone(65, 0.9, 0.5, { type: 'sawtooth', f2: 262, sweep: 0.5, lp: [500, 6000], fs: 0.5, shape: 'hard', pan: -0.3 });
    s.tone(98, 0.9, 0.4, { type: 'sawtooth', f2: 392, sweep: 0.5, lp: [500, 6000], fs: 0.5, det: 7, pan: 0.3 });
    s.noise(0.9, 0.4, { bp: [500, 5000], q: 0.8, a: 0.02 });
    s.saws([62, 69, 74, 81], 1, 0.5, { at: 0.42, lp: [7000, 600] });
  });
  def('overdrive_end', { len: 1.3, db: -20, ch: 2, rev: 0.3, max: 1, prio: 7, jit: 0 }, (s) => {
    s.tone(392, 0.8, 0.5, { type: 'sawtooth', f2: 55, lp: [3600, 200], shape: 'soft' });
    s.noise(0.7, 0.3, { bp: [3800, 260], q: 1 });
    s.thump(90, 38, 0.2, 0.6, 0.5);
  });

  // =========================== enemies ===========================
  def('enemy_spawn', { n: 3, len: 0.9, db: -25, rev: 0.25, max: 3, gap: 0.08, prio: 3 }, (s) => {
    s.tone(130, 0.3, 0.4, { f2: 620, fm: [1.5, 3, 0.4], a: 0.18 });
    s.noise(0.2, 0.35, { bp: [500, 3600], a: 0.2, q: 1.5 });
    s.thump(160, 58, 0.18, 0.7, 0.27);
    s.sparks(0.3, 0.3, 0.27);
  });
  def('enemy_shot', { n: 4, len: 0.3, db: -26, rev: 0.08, max: 5, gap: 0.035, prio: 3, jit: 0.08 }, (s) => {
    s.tone(920, 0.09, 0.5, { type: 'square', f2: 210, sweep: 0.06, lp: [3600, 700] });
    s.click(0.35, 0, 2600, 0.006);
    s.thump(200, 80, 0.06, 0.6);
    s.noise(0.05, 0.3, { bp: 1500, q: 1 });
  });
  def('enemy_heavy', { n: 3, len: 0.6, db: -21, rev: 0.18, max: 4, gap: 0.05, prio: 4 }, (s) => {
    s.click(0.6, 0, 1500, 0.01);
    s.thump(140, 42, 0.22, 1);
    s.tone(420, 0.16, 0.45, { type: 'sawtooth', f2: 80, sweep: 0.1, lp: [2800, 400], shape: 'soft' });
    s.noise(0.16, 0.5, { bp: [1400, 350], q: 0.8 });
  });
  def('enemy_melee', { n: 3, len: 0.4, db: -22.5, max: 3, gap: 0.05, prio: 5 }, (s) => {
    s.noise(0.09, 0.8, { bp: [700, 2600], q: 1.6, a: 0.05 });
    s.tone(260, 0.16, 0.4, { type: 'sawtooth', f2: 120, lp: 1200, a: 0.02, trem: [48, 0.6] });
    s.thump(150, 62, 0.09, 0.5, 0.05);
  });
  def('enemy_death', { n: 4, len: 0.75, db: -21, rev: 0.16, max: 4, gap: 0.035, prio: 5, jit: 0.1 }, (s) => {
    const f = s.r(300, 460);
    s.click(0.5, 0, 1900, 0.01);
    s.thump(165, 44, 0.2, 0.9);
    s.tone(f, 0.3, 0.42, { type: 'sawtooth', f2: f * 0.2, lp: [2800, 260], shape: 'soft', trem: [36, 0.5, 14] });
    s.noise(0.16, 0.6, { bp: [2300, 400], q: 0.8 });
    s.sparks(0.32, 0.4, 0.03);
    s.mech(s.r(900, 1500), 0.2, s.r(0.13, 0.22), 0.05);
  });
  def('sniper_aim', { len: 1, db: -23.5, rev: 0.12, max: 2, gap: 0.15, prio: 6, jit: 0.01 }, (s) => {
    s.tone(1250, 0.08, 0.4, { f2: 2500, a: 0.7, trem: [9, 0.8, 30, 'square'] });
    s.tone(312, 0.08, 0.2, { type: 'sawtooth', f2: 625, a: 0.7, lp: 2000 });
  });
  def('sniper_fire', { n: 2, len: 1.4, db: -17, rev: 0.42, space: 'hall', max: 2, prio: 7, choke: 'sniper_aim' }, (s) => {
    s.click(1, 0, 1800, 0.012);
    s.tone(2300, 0.15, 0.5, { type: 'sawtooth', f2: 120, sweep: 0.09, lp: [7000, 700] });
    s.noise(0.17, 0.7, { bp: [2600, 420], q: 0.8 });
    s.thump(115, 35, 0.32, 0.9);
  });
  def('dive', { n: 2, len: 0.95, db: -22, max: 3, gap: 0.1, prio: 5 }, (s) => {
    s.tone(1450, 0.2, 0.45, { type: 'sawtooth', f2: 380, a: 0.45, lp: [4200, 1200], vib: [26, 60] });
    s.tone(1090, 0.2, 0.3, { type: 'square', f2: 290, a: 0.45, lp: 2400, vib: [21, 50] });
    s.noise(0.2, 0.3, { bp: [900, 2600], a: 0.45, q: 1.2 });
  });
  def('missile', { n: 2, len: 1, db: -20.5, rev: 0.16, max: 4, gap: 0.05, prio: 5 }, (s) => {
    s.thump(170, 55, 0.12, 0.8);
    s.click(0.4, 0, 1600, 0.012);
    s.noise(0.6, 0.7, { bp: [500, 2700], q: 1, a: 0.03 });
    s.noise(0.6, 0.35, { c: 'crackle', hp: 1200, a: 0.03 });
    s.tone(180, 0.5, 0.2, { type: 'sawtooth', f2: 420, lp: 1300 });
  });
  def('mortar_fire', { n: 2, len: 0.95, db: -19, rev: 0.28, max: 3, gap: 0.06, prio: 5 }, (s) => {
    s.thump(195, 38, 0.28, 1.15);
    s.noise(0.12, 0.7, { lp: [1100, 220] });
    s.tone(320, 0.14, 0.4, { f2: 95, type: 'triangle' });
    s.whoosh(1300, 480, 0.5, 0.24, 0.1);
  });
  def('flame', { n: 3, len: 0.65, db: -25, max: 3, gap: 0.09, prio: 3 }, (s) => {
    s.noise(0.3, 0.8, { c: 'pink', bp: [650, 1100], q: 0.6, a: 0.12, hold: 0.1, trem: [s.r(15, 21), 0.5] });
    s.noise(0.3, 0.5, { c: 'brown', lp: 420, a: 0.12, hold: 0.1 });
    s.noise(0.35, 0.35, { c: 'crackle', hp: 1500, a: 0.1 });
  });
  def('mite_beep', { n: 2, len: 0.16, db: -23, max: 4, gap: 0.05, prio: 6, jit: 0.02 }, (s) => {
    s.tone(1900, 0.045, 0.5, { type: 'square', lp: 4200, hold: 0.02 });
    s.tone(2850, 0.03, 0.2, { hold: 0.02 });
  });
  def('blink', { n: 2, len: 0.55, db: -23, rev: 0.22, max: 3, gap: 0.06, prio: 4 }, (s) => {
    s.tone(1700, 0.08, 0.4, { f2: 240, fm: [2.5, 3, 0.4] });
    s.tone(240, 0.2, 0.4, { f2: 1900, fm: [1.5, 2, 0.2], at: 0.08 });
    s.noise(0.2, 0.3, { bp: [3500, 900], q: 2 });
  });
  def('cloak', { n: 2, len: 0.95, db: -26, rev: 0.28, max: 2, gap: 0.1, prio: 3 }, (s) => {
    s.noise(0.45, 0.5, { bp: [4500, 500], q: 4, a: 0.12 });
    s.tone(740, 0.5, 0.35, { f2: 185, a: 0.1, trem: [18, 0.7, 6] });
    s.tone(747, 0.5, 0.25, { f2: 180, a: 0.1 });
  });
  def('heal_beam', { n: 2, len: 0.8, db: -26.5, max: 2, gap: 0.15, prio: 2, jit: 0.02 }, (s) => {
    s.tone(523, 0.3, 0.4, { a: 0.18, hold: 0.12, trem: [14, 0.6], fm: [2, 0.8, 0.8] });
    s.tone(784, 0.3, 0.25, { a: 0.2, hold: 0.1, vib: [6, 25] });
    s.noise(0.3, 0.12, { bp: 3200, q: 3, a: 0.2, hold: 0.1 });
  });

  // =========================== bosses ===========================
  def('boss_warning', { len: 3.6, db: -14, ch: 2, rev: 0.45, space: 'hall', max: 1, prio: 10, jit: 0, duck: 2 }, (s) => {
    for (let i = 0; i < 3; i++) {
      const at = i * 0.72;
      for (const [f, d, pan] of [[233, -10, -0.5], [233, 10, 0.5], [329.6, 0, 0]]) {
        s.tone(f, 0.22, 0.38, { type: 'sawtooth', f2: f * 1.06, det: d, at, a: 0.03, hold: 0.28, lp: [900, 3000], shape: 'soft', pan });
      }
      s.thump(82, 32, 0.45, 0.9, at);
    }
  });
  def('boss_roar', { n: 2, len: 2.7, db: -11.5, ch: 2, rev: 0.5, space: 'hall', max: 1, prio: 10, jit: 0.03, duck: 1.2, drive: 'soft' }, (s) => {
    for (const [f, pan] of [[62, -0.4], [93, 0.4], [131, 0]]) {
      s.tone(f, 1.2, 0.5, { type: 'sawtooth', f2: f * 0.6, a: 0.13, hold: 0.4, bp: [500, 900], q: 0.6, shape: 'hard', trem: [27, 0.6, 17], vib: [9, 90], pan });
    }
    s.noise(1.1, 0.75, { c: 'pink', bp: [900, 420], q: 0.8, a: 0.14, hold: 0.35, trem: [31, 0.7, 19] });
    s.tone(56, 1.3, 0.85, { f2: 27, a: 0.05, hold: 0.3 });
    s.metal(180, 1.2, 0.12, 0.1, { a: 0.1 });
  });
  def('boss_enrage', { len: 3, db: -11.5, ch: 2, rev: 0.45, space: 'hall', max: 1, prio: 10, jit: 0, duck: 1.4, drive: 'soft' }, (s) => {
    s.tone(55, 0.1, 0.6, { type: 'sawtooth', f2: 330, a: 0.7, lp: [400, 5200], shape: 'hard', trem: [10, 0.6, 34] });
    s.noise(0.1, 0.5, { bp: [300, 4200], a: 0.7, q: 1 });
    s.thump(120, 24, 1, 1.2, 0.76);
    for (const [f, pan] of [[73.4, -0.5], [77.8, 0.5], [110, 0]]) {
      s.tone(f, 1.2, 0.5, { type: 'sawtooth', f2: f * 0.7, at: 0.76, hold: 0.3, lp: [3200, 300], shape: 'hard', trem: [23, 0.5], pan });
    }
    s.noise(0.9, 0.6, { lp: [5000, 200], at: 0.76 });
  });
  def('boss_slam', { n: 2, len: 1.9, db: -11.5, ch: 2, rev: 0.42, space: 'hall', max: 2, prio: 9, duck: 0.35, drive: 'soft' }, (s) => {
    s.click(0.9, 0, 900, 0.025);
    s.thump(110, 22, 0.9, 1.3);
    s.noise(0.45, 0.8, { lp: [2600, 130] });
    s.metal(150, 0.8, 0.2);
    s.noise(1.1, 0.4, { c: 'brown', lp: 350, at: 0.04 });
    s.sparks(0.8, 0.5, 0.07, 1000);
  });
  def('boss_charge', { n: 2, len: 1.7, db: -16, ch: 2, rev: 0.22, max: 2, prio: 9 }, (s) => {
    s.tone(58, 0.3, 0.6, { type: 'sawtooth', f2: 210, a: 1, lp: [350, 2800], shape: 'hard', trem: [9, 0.5, 28] });
    s.noise(0.3, 0.45, { c: 'pink', bp: [300, 1900], a: 1, q: 0.8 });
    s.tone(41, 0.3, 0.6, { f2: 82, a: 0.9 });
    for (let i = 0; i < 4; i++) s.mech(700 + i * 130, 0.25, 0.12 + i * 0.22, 0.06);
  });
  def('boss_laser', { n: 1, len: 1.9, db: -15, ch: 2, rev: 0.25, max: 2, gap: 0.25, prio: 9, drive: 'soft' }, (s) => {
    const o = { a: 0.03, hold: 0.95 };
    s.click(0.7, 0, 1600, 0.02);
    s.tone(110, 0.5, 0.45, { type: 'sawtooth', det: -14, lp: 4200, shape: 'hard', pan: -0.6, ...o });
    s.tone(110, 0.5, 0.45, { type: 'sawtooth', det: 14, lp: 4200, shape: 'hard', pan: 0.6, ...o });
    s.tone(55, 0.5, 0.7, o);
    s.tone(1760, 0.4, 0.12, { fm: [0.5, 2, 2], trem: [32, 0.7], ...o });
    s.noise(0.5, 0.35, { bp: 3200, q: 0.8, trem: [24, 0.6], ...o });
  });
  def('boss_death', { len: 4.6, db: -10.5, ch: 2, rev: 0.6, space: 'hall', max: 1, prio: 10, jit: 0, duck: 3, drive: 'soft' }, (s) => {
    for (let i = 0; i < 5; i++) { // chain of ruptures...
      const at = i * 0.17 * (1 - i * 0.05);
      s.thump(s.r(130, 170), 40, 0.22, 0.75, at);
      s.noise(0.16, 0.55, { lp: [3500, 300], at, pan: s.r(-0.7, 0.7) });
    }
    const t = 0.86; // ...then the big one
    s.click(1, t, 900, 0.03);
    s.thump(115, 19, 1.7, 1.5, t);
    s.noise(1.1, 1, { lp: [6500, 110], at: t });
    s.noise(2.2, 0.55, { c: 'brown', lp: [600, 120], at: t + 0.03 });
    s.sparks(1.9, 0.6, t + 0.08, 1500, { pan: -0.5 });
    s.sparks(1.9, 0.6, t + 0.14, 2100, { pan: 0.5 });
    s.saws([38, 45, 50, 54, 57, 62], 2.6, 0.75, { at: t + 0.25, a: 0.25, lp: [3800, 500] });
    s.arp([74, 78, 81, 86, 90, 93], 0.09, 1.3, 0.12, { at: t + 0.5 });
  });
  def('boss_stagger', { n: 2, len: 1.5, db: -14.5, ch: 2, rev: 0.38, space: 'hall', max: 1, prio: 9, duck: 0.3 }, (s) => {
    s.click(0.8, 0, 1300, 0.018);
    s.metal(330, 0.9, 0.36);
    s.thump(140, 32, 0.45, 1.1);
    s.tone(400, 0.65, 0.36, { type: 'sawtooth', f2: 68, lp: [2500, 250], trem: [26, 0.6, 8], shape: 'soft' });
    s.bell(1174.7, 0.6, 0.18, 0.05);
  });

  // =========================== explosions ===========================
  const blast = (s, k, size) => {
    s.click(0.9, 0, 1200 / size, 0.016 * size);
    s.thump(150 / size, 33 / size, 0.42 * size, 1.2);
    s.noise(0.32 * size, 0.95, { lp: [6200, 170], fs: 0.26 * size });
    s.noise(0.7 * size, 0.5, { c: 'brown', lp: [900, 150], at: 0.02 });
    s.sparks(0.65 * size, 0.5 * k, 0.05, 1400, { pan: -0.5 });
    s.sparks(0.55 * size, 0.45 * k, 0.1, 2200, { pan: 0.5 });
    s.tone(95 / size, 0.24 * size, 0.42, { type: 'sawtooth', f2: 28, lp: 600, shape: 'hard' });
  };
  def('explosion', { n: 4, len: 1.6, db: -14, ch: 2, rev: 0.3, space: 'hall', max: 4, gap: 0.05, prio: 7, drive: 'soft', jit: 0.08 }, (s) => blast(s, 1, 1));
  def('explosion_small', { n: 4, len: 0.8, db: -18, rev: 0.2, max: 4, gap: 0.045, prio: 5, drive: 'soft', jit: 0.1 }, (s) => blast(s, 0.8, 0.6));
  def('explosion_big', { n: 2, len: 3.1, db: -11, ch: 2, rev: 0.45, space: 'hall', max: 2, gap: 0.1, prio: 9, drive: 'soft', duck: 0.6 }, (s) => {
    blast(s, 1.1, 1.6);
    s.noise(1.7, 0.4, { c: 'brown', lp: 260, at: 0.1, a: 0.1 });
    s.metal(120, 1, 0.09, 0.05);
  });
  def('freeze', { n: 2, len: 1.1, db: -20, ch: 2, rev: 0.36, max: 3, gap: 0.07, prio: 5 }, (s) => {
    s.noise(0.5, 0.45, { hp: [2000, 7500], a: 0.02 });
    for (let i = 0; i < 8; i++) s.bell(s.r(1500, 4000), 0.22, 0.15, i * 0.035, { pan: s.r(-0.7, 0.7) });
    s.tone(620, 0.4, 0.24, { f2: 1650, fm: [1.41, 1, 0.1] });
    s.thump(170, 78, 0.12, 0.5);
  });
  def('shatter', { n: 3, len: 0.9, db: -18, ch: 2, rev: 0.26, max: 3, gap: 0.05, prio: 6 }, (s) => {
    s.click(0.9, 0, 2600, 0.012);
    s.noise(0.2, 0.7, { hp: [2600, 5200] });
    for (let i = 0; i < 12; i++) s.bell(s.r(1900, 5200), 0.13, 0.17, s.r(0, 0.28), { pan: s.r(-0.8, 0.8) });
    s.thump(210, 68, 0.11, 0.7);
  });
  def('zap', { n: 4, len: 0.4, db: -21.5, rev: 0.14, max: 4, gap: 0.04, prio: 4, jit: 0.1 }, (s) => {
    s.tone(2300, 0.1, 0.45, { type: 'sawtooth', f2: 260, trem: [s.r(70, 110), 0.9, 40, 'square'], hp: 500 });
    s.noise(0.16, 0.9, { c: 'crackle', hp: 1800, rate: 1.5 });
    s.click(0.6, 0, 3200, 0.007);
    s.thump(180, 78, 0.06, 0.4);
  });
  def('burn', { n: 3, len: 0.7, db: -27, max: 2, gap: 0.12, prio: 2, jit: 0.1 }, (s) => {
    s.noise(0.32, 0.5, { bp: [1500, 750], q: 0.6, a: 0.05 });
    s.noise(0.45, 0.6, { c: 'crackle', hp: 1300, a: 0.03 });
    s.noise(0.3, 0.4, { c: 'brown', lp: 500, a: 0.05 });
  });
  def('arc', { n: 3, len: 0.6, db: -21, rev: 0.22, max: 3, gap: 0.05, prio: 4, jit: 0.08 }, (s) => {
    for (let i = 0; i < 4; i++) {
      const at = i * s.r(0.03, 0.06);
      s.noise(0.05, 0.7, { c: 'crackle', hp: 1500, at, rate: 1.4 });
      s.tone(s.r(1300, 3000), 0.05, 0.32, { type: 'square', f2: 320, at, bp: 2100, q: 0.8 });
    }
    s.tone(110, 0.24, 0.32, { type: 'sawtooth', lp: 1700, trem: [55, 0.9, 30, 'square'] });
  });
}
