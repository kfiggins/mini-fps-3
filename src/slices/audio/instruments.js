// Music one-shots. Each entry is a render recipe like the sfx ones; kitJobs()
// lists every render a song needs. Pitched instruments are sampled every three
// semitones and re-pitched at most one semitone; pads and stabs are rendered
// as whole chords, so a full pad costs a single BufferSource per bar.
import { hz } from './synth.js';
import { bassRoot, padVoicing, parsePhrase, arpNote } from './songs.js';

const I = {};
const def = (id, cfg, fn) => { I[id] = { len: 0.5, db: -20, ch: 1, rev: 0, space: 'room', drive: null, ...cfg, fn }; };

// ---- kicks ----
def('kick:round', { len: 0.4, db: -15 }, (s) => { s.thump(150, 47, 0.26, 1); s.click(0.25, 0, 2500, 0.006); });
def('kick:hard', { len: 0.4, db: -14, drive: 'hard' }, (s) => { s.thump(210, 46, 0.24, 0.9); s.click(0.6, 0, 1800, 0.01); s.noise(0.05, 0.3, { bp: 900 }); });
def('kick:deep', { len: 0.5, db: -16 }, (s) => { s.thump(115, 41, 0.34, 1); s.click(0.12, 0, 2000, 0.006); });
def('kick:punch', { len: 0.4, db: -14.5, drive: 'soft' }, (s) => { s.thump(230, 50, 0.24, 1.1); s.click(0.45, 0, 3000, 0.006); });
def('kick:epic', { len: 0.7, db: -14, rev: 0.12, drive: 'soft' }, (s) => { s.thump(165, 40, 0.4, 1.2); s.noise(0.07, 0.4, { lp: [2200, 300] }); });
// ---- snares ----
def('snare:live', { len: 0.4, db: -18, rev: 0.18 }, (s) => { s.tone(200, 0.1, 0.6, { f2: 165 }); s.tone(330, 0.06, 0.25); s.noise(0.17, 0.7, { hp: 1400 }); s.click(0.4, 0, 3000, 0.006); });
def('snare:metal', { len: 0.6, db: -17, rev: 0.25, drive: 'soft' }, (s) => { s.tone(180, 0.12, 0.7, { f2: 130 }); s.noise(0.2, 0.8, { bp: 2200, q: 0.5 }); s.metal(540, 0.28, 0.24); });
def('snare:ice', { len: 0.5, db: -20, rev: 0.35 }, (s) => { s.noise(0.11, 0.7, { hp: 2800 }); s.tone(420, 0.05, 0.4, { f2: 300 }); s.bell(2600, 0.1, 0.1); });
def('snare:gated', { len: 0.5, db: -16.5, drive: 'soft' }, (s) => { s.tone(195, 0.14, 0.7, { f2: 150 }); s.noise(0.05, 0.62, { bp: 1900, q: 0.4, hold: 0.17 }); s.noise(0.1, 0.5, { hp: 3500 }); });
def('snare:epic', { len: 0.9, db: -16.5, rev: 0.5, space: 'hall' }, (s) => { s.tone(175, 0.17, 0.8, { f2: 125 }); s.noise(0.24, 0.7, { hp: 1100 }); s.click(0.5, 0, 2500, 0.01); });
// ---- hats & cymbals ----
const hat = (id, f, d, od, db) => {
  def('hat:' + id, { len: 0.12, db }, (s) => { s.noise(d, 0.6, { hp: f }); s.tone(f * 1.1, d * 0.7, 0.1, { type: 'square', fm: [1.47, 2, 1], hp: f }); });
  def('ohat:' + id, { len: 0.5, db: db + 1 }, (s) => { s.noise(od, 0.6, { hp: f * 0.9, hold: 0.02 }); s.tone(f * 1.1, od, 0.1, { type: 'square', fm: [1.47, 2, 1], hp: f }); });
};
hat('soft', 7000, 0.035, 0.2, -30);
hat('grit', 5000, 0.03, 0.16, -28.5);
hat('tick', 8500, 0.022, 0.24, -31);
hat('crisp', 7800, 0.03, 0.2, -28.5);
def('crash', { len: 2.2, db: -23, ch: 2, rev: 0.15 }, (s) => {
  s.noise(1.4, 0.5, { hp: 4500, pan: -0.5 }); s.noise(1.6, 0.5, { hp: 5500, pan: 0.5 });
  s.tone(5200, 0.9, 0.1, { type: 'square', fm: [1.47, 3, 2], hp: 4500 });
});
def('riser', { len: 2.2, db: -24, ch: 2, rev: 0.2 }, (s) => {
  s.noise(0.05, 0.5, { bp: [400, 6500], q: 1.5, a: 1.9 });
  s.tone(147, 0.05, 0.2, { type: 'sawtooth', f2: 587, a: 1.9, lp: [500, 4000] });
});
// ---- percussion, tuned low / mid / high ----
const PM = { l: 0.7, m: 1, h: 1.42 };
for (const k in PM) {
  const x = PM[k];
  def('perc:tom:' + k, { len: 0.45, db: -22, rev: 0.15 }, (s) => { s.thump(190 * x, 105 * x, 0.18, 0.9); s.click(0.15, 0, 2500, 0.005); });
  def('perc:anvil:' + k, { len: 0.6, db: -23, rev: 0.25 }, (s) => { s.metal(620 * x, 0.24, 0.4); s.click(0.5, 0, 2500, 0.006); s.thump(170 * x, 90 * x, 0.05, 0.4); });
  def('perc:glass:' + k, { len: 0.6, db: -28, rev: 0.4 }, (s) => { s.bell(1150 * x, 0.16, 0.5); s.click(0.1, 0, 5000, 0.004); });
  def('perc:etom:' + k, { len: 0.5, db: -19.5, rev: 0.12, drive: 'soft' }, (s) => { s.thump(330 * x, 92 * x, 0.26, 1); s.noise(0.05, 0.3, { bp: 1600 * x }); });
  def('perc:taiko:' + k, { len: 1, db: -18.5, rev: 0.4, space: 'hall' }, (s) => { s.thump(125 * x, 60 * x, 0.36, 1.1); s.noise(0.06, 0.5, { lp: 1200 * x }); s.click(0.2, 0, 1500, 0.008); });
}
// ---- basses (s, midi) ----
def('bass:warm', { len: 1.4, db: -20 }, (s, m) => { const f = hz(m); s.tone(f, 1.2, 0.6, { type: 'sawtooth', lp: [700, 180], fs: 0.4 }); s.tone(f, 1.3, 0.7); s.tone(f * 2, 0.35, 0.18, { type: 'triangle' }); });
def('bass:grind', { len: 1.2, db: -19, drive: 'soft' }, (s, m) => { const f = hz(m); for (const d of [-9, 9]) s.tone(f * 2, 0.9, 0.42, { type: 'sawtooth', det: d, lp: [2400, 350], fs: 0.3, shape: 'hard' }); s.tone(f, 1, 0.75); });
def('bass:pulse', { len: 1.2, db: -20 }, (s, m) => { const f = hz(m); s.tone(f, 0.8, 0.5, { type: 'square', lp: [1100, 160], fs: 0.25, q: 3 }); s.tone(f, 1, 0.7); });
def('bass:fmbass', { len: 1, db: -19 }, (s, m) => { const f = hz(m); s.tone(f, 0.7, 0.7, { fm: [2, 2.6, 0.2] }); s.tone(f, 0.6, 0.35, { type: 'sawtooth', lp: [2600, 260], fs: 0.18, det: 6 }); s.tone(f * 2, 0.25, 0.2, { type: 'square', lp: 1500 }); });
def('bass:growl', { len: 1.3, db: -19, drive: 'soft' }, (s, m) => { const f = hz(m); for (const d of [-11, 0, 11]) s.tone(f * 2, 1, 0.3, { type: 'sawtooth', det: d, lp: [1500, 300], fs: 0.4, a: 0.006 }); s.tone(f, 1.2, 0.8); });
// ---- leads (s, midi): about 1.6s, gated by the sequencer ----
const LEN = 1.9;
const sus = { a: 0.012, hold: 0.5 };
def('lead:whistle', { len: LEN, db: -22 }, (s, m) => { const f = hz(m); s.tone(f, 1.2, 0.6, { type: 'triangle', vib: [5.2, 12], ...sus }); s.tone(f * 2, 0.9, 0.22, { vib: [5.2, 12], ...sus }); s.noise(0.05, 0.1, { bp: f * 2, q: 6 }); });
def('lead:brass', { len: LEN, db: -21, ch: 2 }, (s, m) => { const f = hz(m); for (const [d, p] of [[-9, -0.4], [0, 0], [9, 0.4]]) s.tone(f, 1.2, 0.35, { type: 'sawtooth', det: d, lp: [900, 3400], fs: 0.12, pan: p, vib: [5, 7], ...sus, a: 0.03 }); });
def('lead:guitar', { len: LEN, db: -21.5, drive: 'hard' }, (s, m) => { const f = hz(m); for (const d of [-6, 6]) { s.tone(f, 1.2, 0.3, { type: 'sawtooth', det: d, lp: 3200, vib: [5.5, 14], ...sus }); } s.tone(f / 2, 1.2, 0.22, { type: 'sawtooth', lp: 1500, ...sus }); });
def('lead:siren', { len: LEN, db: -22 }, (s, m) => { const f = hz(m); s.tone(f, 1.2, 0.4, { type: 'square', lp: [3600, 900], fs: 0.7, vib: [6, 22], ...sus }); s.tone(f * 1.005, 1.2, 0.35, { type: 'sawtooth', lp: 2200, ...sus }); });
def('lead:glass', { len: LEN, db: -23, rev: 0.2 }, (s, m) => { const f = hz(m); s.bell(f * 2, 1.4, 0.35); s.tone(f, 1.5, 0.5, { fm: [3.01, 0.7, 0.02], a: 0.004 }); });
def('lead:theremin', { len: LEN, db: -22.5 }, (s, m) => { const f = hz(m); s.tone(f, 1.1, 0.7, { vib: [5.6, 28], ...sus, a: 0.07 }); s.tone(f * 2, 1, 0.16, { vib: [5.6, 28], ...sus, a: 0.09 }); s.tone(f * 3, 0.8, 0.06, { vib: [5.6, 28], ...sus }); });
def('lead:neon', { len: LEN, db: -21, ch: 2 }, (s, m) => { const f = hz(m); for (const [d, p] of [[-13, -0.6], [-5, -0.2], [5, 0.2], [13, 0.6]]) s.tone(f, 1.3, 0.3, { type: 'sawtooth', det: d, pan: p, lp: [5200, 1800], fs: 0.8, vib: [5.4, 9], ...sus }); s.tone(f / 2, 1.2, 0.2, { type: 'square', lp: 1400, ...sus }); });
def('lead:square', { len: LEN, db: -22 }, (s, m) => { const f = hz(m); s.tone(f, 1.2, 0.4, { type: 'square', lp: [4200, 1400], fs: 0.4, vib: [5.8, 14], ...sus }); s.tone(f * 2.004, 0.8, 0.14, { type: 'square', lp: 3800, ...sus }); });
def('lead:horn', { len: LEN, db: -20.5, ch: 2 }, (s, m) => { const f = hz(m); for (const [d, p] of [[-10, -0.5], [10, 0.5]]) { s.tone(f, 1.2, 0.38, { type: 'sawtooth', det: d, pan: p, lp: [600, 2600], fs: 0.16, ...sus, a: 0.035 }); s.tone(f / 2, 1.2, 0.3, { type: 'sawtooth', det: -d, pan: p, lp: [500, 1700], fs: 0.18, ...sus, a: 0.035 }); } });
def('lead:soprano', { len: LEN, db: -21.5, ch: 2 }, (s, m) => { const f = hz(m); for (const [bp, v] of [[800, 0.9], [1250, 0.6], [2900, 0.35]]) for (const p of [-0.5, 0.5]) s.tone(f, 1.1, v * 0.5, { type: 'sawtooth', det: p * 18, bp, q: 4, pan: p, vib: [5.3, 18], ...sus, a: 0.08 }); s.tone(f, 1.1, 0.3, { vib: [5.3, 18], ...sus, a: 0.08 }); });
def('lead:keys', { len: LEN, db: -23 }, (s, m) => { const f = hz(m); s.tone(f, 1.3, 0.6, { fm: [1, 1.1, 0.05], trem: [4.6, 0.25] }); s.tone(f * 4, 0.12, 0.09); });
// ---- arps ----
def('arp:pluck', { len: 0.6, db: -26 }, (s, m) => { const f = hz(m); s.tone(f, 0.28, 0.5, { type: 'triangle' }); s.tone(f, 0.16, 0.24, { type: 'sawtooth', lp: [3200, 400] }); });
def('arp:acid', { len: 0.4, db: -26, drive: 'soft' }, (s, m) => { s.tone(hz(m - 12), 0.18, 0.5, { type: 'sawtooth', lp: [3400, 300], q: 9, fs: 0.13 }); });
def('arp:crystal', { len: 0.9, db: -27, rev: 0.2 }, (s, m) => { s.bell(hz(m + 12), 0.36, 0.4); s.tone(hz(m), 0.26, 0.2, { type: 'triangle' }); });
def('arp:chip', { len: 0.4, db: -26 }, (s, m) => { const f = hz(m); s.tone(f, 0.15, 0.4, { type: 'sawtooth', lp: [5200, 700], q: 2 }); s.tone(f * 1.006, 0.15, 0.3, { type: 'square', lp: [3000, 600] }); });
// ---- pads and stabs (s, midi[], barSeconds) ----
const pad = (id, cfg, fn) => def('pad:' + id, { db: -24, ch: 2, half: true, ...cfg }, fn);
const env = (bar, a = 0.25) => ({ a, hold: Math.max(0.1, bar - a), });
pad('warm', {}, (s, n, bar) => { s.saws(n, 1.1, 0.5, { ...env(bar), lp: 1900, n: 3, width: 11 }); for (const m of n) s.tone(hz(m), 1.1, 0.12, env(bar)); });
pad('dark', { db: -24.5 }, (s, n, bar) => { s.saws(n.map((m) => m - 12), 1, 0.5, { ...env(bar, 0.12), lp: [500, 1600], n: 3, width: 15 }); s.noise(1, 0.05, { c: 'pink', bp: 500, ...env(bar) }); });
pad('glacier', { db: -25, rev: 0.35, space: 'hall' }, (s, n, bar) => { for (const m of n) { s.tone(hz(m), 1.3, 0.3, { type: 'triangle', ...env(bar, 0.5), pan: s.r(-0.7, 0.7), vib: [0.7, 9] }); s.tone(hz(m + 12), 1.3, 0.1, { ...env(bar, 0.7), pan: s.r(-0.8, 0.8), trem: [s.r(2, 5), 0.6] }); } s.noise(1.2, 0.05, { bp: [2500, 4500], q: 2, ...env(bar, 0.7) }); });
pad('juno', { db: -23.5 }, (s, n, bar) => { s.saws(n, 1, 0.6, { ...env(bar, 0.06), lp: [4200, 1500], n: 4, width: 14 }); });
pad('choir', { db: -23, rev: 0.3, space: 'hall' }, (s, n, bar) => { for (const [bp, v] of [[620, 1], [1100, 0.55], [2600, 0.22]]) s.saws(n, 1.2, v * 0.9, { ...env(bar, 0.22), bp, q: 2.6, n: 2, width: 13, vib: [4.8, 12] }); s.saws(n, 1.1, 0.12, { ...env(bar), lp: 900, n: 2 }); });
pad('keys', { db: -23.5 }, (s, n, bar) => { n.forEach((m, i) => s.tone(hz(m), bar + 0.5, 0.35, { at: i * 0.012, fm: [1, 0.8, 0.05], trem: [4.4, 0.3], pan: (i % 2) * 0.6 - 0.3 })); });
const stab = (id, cfg, fn) => def('stab:' + id, { len: 0.8, db: -22, ch: 2, rev: 0.22, ...cfg }, fn);
stab('brass', {}, (s, n) => s.saws([n[0] - 12, ...n], 0.34, 0.7, { a: 0.012, lp: [4600, 700], n: 3 }));
stab('crush', { db: -21, drive: 'hard' }, (s, n) => s.saws([n[0] - 12, n[0], n[0] + 7], 0.2, 0.7, { a: 0.003, hold: 0.04, lp: [3000, 500], n: 2 }));
stab('strings', {}, (s, n) => s.saws(n.map((m) => m + 12), 0.24, 0.6, { a: 0.02, lp: 3200, n: 3, trem: [13, 0.5] }));
stab('juno', {}, (s, n) => s.saws(n, 0.24, 0.7, { a: 0.003, lp: [6500, 900], n: 4, width: 16 }));

export const INSTRUMENTS = I;

// ---------------------------------------------------------------------------

export const chordKey = ([root, q]) => root + q;

// Sample points covering every note in `set`, each within one semitone.
function samplePoints(set) {
  const ms = [...set].sort((a, b) => a - b);
  const pts = [];
  for (const m of ms) if (!pts.length || m > pts[pts.length - 1] + 1) pts.push(m + 1);
  return pts;
}

// Every render a song needs: [{ slot, midi?, spec, args }]. `slot` is where
// the sequencer looks it up.
export function kitJobs(song) {
  const k = song.kit, jobs = [], bar = (60 / song.bpm) * 4;
  const add = (slot, id, extra) => {
    if (!I[id]) throw new Error('no instrument ' + id);
    jobs.push({ slot, spec: I[id], ...extra });
  };
  add('kick', 'kick:' + k.kick);
  add('snare', 'snare:' + k.snare);
  add('hat', 'hat:' + k.hat);
  add('ohat', 'ohat:' + k.hat);
  for (const v of 'lmh') add('perc:' + v, `perc:${k.perc}:${v}`);
  add('crash', 'crash');
  add('riser', 'riser');

  const chords = new Map();
  for (const p of Object.values(song.progs)) for (const c of p) chords.set(chordKey(c), c);
  const bass = new Set(), arp = new Set(), lead = [new Set(), new Set()];
  for (const c of chords.values()) {
    const v = padVoicing(song, c);
    add('pad:' + chordKey(c), 'pad:' + k.pad, { args: [v, bar], len: bar + 1.4 });
    if (k.stab) add('stab:' + chordKey(c), 'stab:' + k.stab, { args: [v] });
    for (const iv of [0, 5, 7, 10, 12]) bass.add(bassRoot(song, c) + iv);
    for (const a of Object.values(song.arp)) for (const ch of a) if (ch !== '.') arp.add(arpNote(song, c, +ch));
  }
  for (const f of [...song.form, ...(song.bossForm || [])]) {
    if (f[1] && song.lead[f[0]]) for (const ph of song.lead[f[0]]) for (const n of parsePhrase(song, ph)) lead[f[2]].add(n.midi + 12 * f[4]);
  }
  for (const m of samplePoints(bass)) add('bass', 'bass:' + k.bass, { midi: m, args: [m] });
  for (const m of samplePoints(arp)) add('arp', 'arp:' + k.arp, { midi: m, args: [m] });
  lead.forEach((set, i) => { for (const m of samplePoints(set)) add('lead' + i, 'lead:' + k.lead[i], { midi: m, args: [m] }); });
  return jobs;
}
