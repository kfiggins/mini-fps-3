// Song data: five act themes plus menu / shop / victory / defeat. Pure data,
// no WebAudio, so it can be tested in Node.
//
// Notation
//   key     midi note of the tonic; scale: semitones of its seven degrees
//   level   mix trim for the whole song
//   progs   8 bars each of [semitones above the key, chord quality]
//   lead    two 4-bar phrases per section, as "degree:length" tokens. Degree 0
//           is the tonic, 7 the octave above; # and b alter it, . is a rest.
//           Lengths are 16ths and every bar adds up to 16 (| is the barline).
//   bass    16 steps: r root, o octave, 5 fifth, 7 flat seventh, 4 fourth,
//           _ hold the previous note, . rest
//   drums   16 steps: X accent, x hit, o ghost, O open hat; perc uses h m l
//   arp     16 steps of chord-tone indices (0 root, 3 = root an octave up...)
//   form    the order of 8-bar sections in combat. Each entry is
//           [prog, lead? , leadVoice, groove, octaveShift]

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];

export const QUALITIES = {
  M: [0, 4, 7], m: [0, 3, 7], 5: [0, 7, 12],
  M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], M9: [0, 4, 11, 14], m9: [0, 3, 10, 14], 7: [0, 4, 7, 10],
  add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], sus4: [0, 5, 7], sus2: [0, 2, 7],
};

const FORM = [
  ['A', 0, 0, 'A', 0], ['A', 1, 0, 'A', 0], ['B', 1, 0, 'B', 0], ['A', 1, 1, 'A', 0],
  ['B', 0, 0, 'break', 0], ['B', 1, 1, 'B', 0], ['A', 0, 0, 'B', 0], ['A', 1, 0, 'B', 0],
  ['B', 1, 0, 'A', 0], ['A', 0, 0, 'break', 0],
];
const BOSS_FORM = [
  ['boss', 1, 0, 'boss', 0], ['boss', 1, 1, 'boss', 0], ['B', 1, 0, 'boss', 0],
  ['boss', 0, 0, 'B', 0], ['A', 1, 0, 'boss', 0], ['boss', 1, 0, 'boss', 0],
];

export const SONGS = {
  // 1 — hopeful, adventurous. The A melody is the game's main theme.
  act1: {
    name: 'Verdant Relay', bpm: 120, key: 62, scale: MAJOR,
    form: FORM, bossForm: BOSS_FORM,
    progs: {
      A: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'add9'], [0, 'M'], [7, 'M'], [5, 'add9'], [7, 'M']],
      B: [[9, 'm'], [5, 'add9'], [0, 'M'], [7, 'M'], [2, 'm7'], [5, 'add9'], [7, 'sus4'], [7, 'M']],
      boss: [[9, 'm'], [5, 'M'], [2, 'm'], [4, 'M'], [9, 'm'], [5, 'M'], [2, 'm'], [4, 'M']],
    },
    lead: {
      A: ['0:2 2:2 4:6 2:2 4:4 | 8:6 7:2 6:4 4:4 | 7:6 6:2 5:4 2:4 | 3:4 5:4 7:6 .:2',
        '0:2 2:2 4:6 2:2 4:4 | 8:4 9:4 8:4 6:4 | 7:4 5:4 3:4 5:4 | 6:8 4:6 .:2'],
      B: ['9:6 8:2 7:4 5:4 | 7:8 5:4 3:4 | 4:6 5:2 7:4 9:4 | 8:12 .:4',
        '5:4 8:4 10:6 8:2 | 7:4 5:4 3:4 5:4 | 7:4 8:4 11:8 | 8:8 6:4 .:4'],
      boss: ['5:3 5:3 7:2 9:4 8:4 | 7:3 7:3 5:2 3:8 | 1:3 3:3 5:2 8:4 7:4 | 6:8 4#:8',
        '9:3 9:3 8:2 7:4 5:4 | 10:3 10:3 9:2 7:8 | 8:3 7:3 5:2 3:4 5:4 | 6:4 4#:4 9:6 .:2'],
    },
    bass: { calm: 'r_______________', A: 'r_.rr_o_r_.rr_5_', B: 'r_r_o_r_r_r_5_o_', break: 'r_____5_r_____o_', boss: 'rr.rrr.rrr.ro.5.' },
    drums: {
      A: { k: 'X.....x.X.......', s: '....X.......X..o', h: 'x.o.x.o.x.o.x.O.', p: '..h...m...h..l..' },
      B: { k: 'X..x..x.X..x....', s: '....X..o....X...', h: 'x.xox.xox.xox.O.', p: 'h..m..h..m..l.m.' },
      break: { k: 'X.......x.......', s: '............x...', h: '..o...o...o...o.', p: 'h..m..l.h..m..l.' },
      boss: { k: 'X..xX..xX..xX.x.', s: '....X..o....X.oo', h: 'xoxoxoxoxoxoxoxo', p: 'l.lm..h.l.lm..hh' },
    },
    fill: { s: 'X.o.x.x.xxxxXXXX', p: '........hhmmllll' },
    arp: { A: '0.2.4.2.3.2.4.2.', B: '02453542.2453542', boss: '0303242303032453' },
    stab: { B: 'X.....x.........', boss: 'X..x..X.........' },
    kit: { kick: 'round', snare: 'live', hat: 'soft', perc: 'tom', bass: 'warm', lead: ['whistle', 'brass'], arp: 'pluck', pad: 'warm', stab: 'brass' },
    padCut: 2600, pump: 0.25,
  },

  // 2 — heavy, industrial. Phrygian riffing with a tritone in the turnaround.
  act2: {
    name: 'Ember Foundry', bpm: 126, key: 52, scale: PHRYGIAN,
    form: FORM, bossForm: BOSS_FORM,
    progs: {
      A: [[0, '5'], [0, '5'], [1, 'M'], [3, 'M'], [0, '5'], [0, '5'], [6, '5'], [1, 'M']],
      B: [[5, 'm'], [8, 'M'], [1, 'M'], [0, 'm'], [5, 'm'], [8, 'M'], [10, 'm'], [7, '5']],
      boss: [[0, '5'], [1, 'M'], [0, '5'], [6, '5'], [0, '5'], [1, 'M'], [3, 'M'], [1, 'M']],
    },
    lead: {
      A: ['7:6 8:2 7:8 | 4:6 3:2 2:4 4:4 | 5:6 3:2 1:8 | 2:4 4:4 6:6 .:2',
        '7:6 8:2 9:8 | 7:6 6:2 4:8 | 8:6 6:2 4b:8 | 5:4 3:4 1:6 .:2'],
      B: ['3:4 5:4 7:6 5:2 | 9:6 7:2 5:8 | 8:6 7:2 5:8 | 4:12 .:4',
        '3:4 5:4 7:4 9:4 | 9:6 7:2 5:8 | 6:4 8:4 10:8 | 11:12 .:4'],
      boss: ['7:2 7:2 .:2 7:2 8:4 7:4 | 8:2 8:2 .:2 8:2 10:4 8:4 | 7:2 7:2 .:2 7:2 9:4 7:4 | 8:4 6:4 4b:8',
        '11:6 10:2 9:8 | 10:6 8:2 5:8 | 9:6 8:2 6:4 4:4 | 8:4 5:4 3:6 .:2'],
    },
    bass: { calm: 'r_______r_______', A: 'r_r.rr.rr_r.r.7.', B: 'rrr.rrr.rrr.o.5.', break: 'r_______........', boss: 'rrrrrrrrrrrro.7.' },
    drums: {
      A: { k: 'X..x..X...x.....', s: '....X.......X...', h: 'x...x...x...x.O.', p: '..h..h..m....h.l' },
      B: { k: 'X.x...x.X.x..x..', s: '....X.......X..x', h: 'x.x.x.x.x.x.x.O.', p: 'h..h..m.h..h..l.' },
      break: { k: 'X...............', s: '................', h: '....o.......o...', p: 'h.....m...h..l..' },
      boss: { k: 'XxX.XxX.XxX.XxXx', s: '....X.......X.x.', h: 'xoxoxoxoxoxoxoxo', p: 'h.lh..m.h.lh.mml' },
    },
    fill: { s: 'X..X..X..X..XXXX', p: 'h..h..h..h..llll' },
    arp: { A: '0..0..0.0..0..1.', B: '0.10.10.0.10.210', boss: '0010001000100121' },
    stab: { B: 'X..X..X.........', boss: 'X..X..X...X.....' },
    kit: { kick: 'hard', snare: 'metal', hat: 'grit', perc: 'anvil', bass: 'grind', lead: ['guitar', 'siren'], arp: 'acid', pad: 'dark', stab: 'crush' },
    padCut: 1500, pump: 0.4,
  },

  // 3 — cold, tense. Sparse glass melody over a pulsing low end.
  act3: {
    name: 'Frostbite Station', level: 1.25, bpm: 112, key: 53, scale: MINOR,
    form: FORM, bossForm: BOSS_FORM,
    progs: {
      A: [[0, 'madd9'], [8, 'M7'], [0, 'madd9'], [7, 'm'], [5, 'm7'], [8, 'M7'], [1, 'M7'], [7, 'M']],
      B: [[8, 'M7'], [10, 'M'], [7, 'm7'], [0, 'madd9'], [8, 'M7'], [10, 'M'], [7, 'sus4'], [7, 'M']],
      boss: [[0, 'm'], [1, 'M'], [0, 'm'], [7, 'M'], [0, 'm'], [8, 'M'], [1, 'M'], [7, 'M']],
    },
    lead: {
      A: ['.:4 4:4 7:8 | 9:12 7:4 | .:4 4:4 8:4 7:4 | 6:12 .:4',
        '.:4 3:4 7:4 5:4 | 9:8 7:8 | 10:8 8b:8 | 8:8 6#:6 .:2'],
      B: ['5:4 7:4 9:8 | 10:6 8:2 6:8 | 8:6 6:2 4:8 | 7:12 .:4',
        '9:4 7:4 5:8 | 10:4 8:4 6:8 | 7:8 8:8 | 8:4 6#:4 4:6 .:2'],
      boss: ['7:3 6:3 7:2 .:8 | 8b:3 7:3 8b:2 5:8 | 7:3 8:3 9:2 11:8 | 8:4 6#:4 4:8',
        '11:6 10:2 9:4 7:4 | 12:6 11:2 9:8 | 10:6 8b:2 5:8 | 6#:4 8:4 11:6 .:2'],
    },
    bass: { calm: 'r___________5___', A: 'r.r.r.r.r.r.r.5.', B: 'r..r..r.r..r..o.', break: 'r___________5_7_', boss: 'r.rrr.rrr.rro.5.' },
    drums: {
      A: { k: 'X.........x.....', s: '........X.......', h: 'x.oox.oox.oox.oo', p: '...h..m....h....' },
      B: { k: 'X.....x...x.....', s: '....X.......X...', h: 'xoxoxoxoxoxoxoOo', p: '..h..m...h..m..l' },
      break: { k: 'x...............', s: '................', h: 'o...o...o...o...', p: '...h......m.....' },
      boss: { k: 'X..xX...X..xX.x.', s: '....X.......X..o', h: 'xoxxxoxxxoxxxoxx', p: 'l..m..h.l..m.hhm' },
    },
    fill: { s: 'o.o.x.x.x.xxXxXX', p: 'h.h.h.m.m.m.llll' },
    arp: { A: '0.4.3.5.4.6.5.3.', B: '0243546576453423', boss: '0343034305450343' },
    stab: { B: 'X...............', boss: 'X.....X...x.....' },
    kit: { kick: 'deep', snare: 'ice', hat: 'tick', perc: 'glass', bass: 'pulse', lead: ['glass', 'theremin'], arp: 'crystal', pad: 'glacier', stab: 'strings' },
    padCut: 2000, pump: 0.3,
  },

  // 4 — synthwave: octave bass, gated snare, big saw lead, heavy pump.
  act4: {
    name: 'Neon Heights', level: 1.12, bpm: 116, key: 57, scale: MINOR,
    form: FORM, bossForm: BOSS_FORM,
    progs: {
      A: [[0, 'm7'], [8, 'M7'], [3, 'M'], [10, 'M'], [0, 'm7'], [8, 'M7'], [5, 'm7'], [7, 'M']],
      B: [[8, 'M7'], [10, 'M'], [7, 'm7'], [0, 'm7'], [8, 'M7'], [10, 'M'], [3, 'add9'], [7, 'M']],
      boss: [[0, 'm'], [0, 'm'], [8, 'M'], [7, 'M'], [0, 'm'], [3, 'M'], [5, 'm'], [7, 'M']],
    },
    lead: {
      A: ['4:3 4:3 7:4 6:2 4:4 | 5:6 4:2 2:8 | 4:3 4:3 9:4 8:2 6:4 | 8:8 6:6 .:2',
        '4:3 4:3 7:4 8:2 9:4 | 9:6 7:2 5:8 | 7:4 5:4 3:4 5:4 | 6#:8 4:6 .:2'],
      B: ['7:6 8:2 9:8 | 10:6 9:2 8:8 | 11:6 9:2 8:8 | 7:12 .:4',
        '7:4 9:4 12:8 | 10:4 8:4 13:8 | 11:6 10:2 9:8 | 8:4 6#:4 11:6 .:2'],
      boss: ['7:3 7:3 9:2 8:4 7:4 | 11:3 11:3 9:2 7:8 | 12:3 11:3 9:2 7:8 | 8:4 6#:4 4:8',
        '14:6 13:2 11:8 | 13:6 11:2 9:8 | 12:4 10:4 7:8 | 11:8 8:4 .:4'],
    },
    bass: { calm: 'r_______r_____5_', A: 'r.o.r.o.r.o.r.o.', B: 'rroorroorroorr5o', break: 'r_______r___5___', boss: 'rrorrrorrrorro7o' },
    drums: {
      A: { k: 'X...X...X...X...', s: '....X.......X...', h: '..O...O...O...O.', p: '..............h.' },
      B: { k: 'X...X...X...X..x', s: '....X.......X...', h: 'xoOoxoOoxoOoxoOo', p: 'h..h..m...h..m.l' },
      break: { k: 'X.......X.......', s: '............X...', h: '..o...o...o...o.', p: '................' },
      boss: { k: 'X..xX...X..xX.x.', s: '....X.......X.xx', h: 'xoOoxoOoxoOoxoOo', p: 'h..h..m.h..h.mll' },
    },
    fill: { s: '....X...X.X.XXXX', p: 'h.hhm.mml.lllll.' },
    arp: { A: '0123432101234321', B: '0246420324654235', boss: '0303140303035430' },
    stab: { B: '..X..X....X.....', boss: 'X..X..X.....X...' },
    kit: { kick: 'punch', snare: 'gated', hat: 'crisp', perc: 'etom', bass: 'fmbass', lead: ['neon', 'square'], arp: 'chip', pad: 'juno', stab: 'juno' },
    padCut: 3200, pump: 0.6,
  },

  // 5 — epic cosmic. Choir, brass and toms; the lead answers the main theme
  // in minor.
  act5: {
    name: 'The Citadel', bpm: 128, key: 60, scale: MINOR,
    form: FORM, bossForm: BOSS_FORM,
    progs: {
      A: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M'], [0, 'm'], [8, 'M'], [5, 'm'], [7, 'M']],
      B: [[8, 'M'], [10, 'M'], [7, 'm'], [0, 'm'], [8, 'M'], [10, 'M'], [7, 'sus4'], [7, 'M']],
      boss: [[0, 'm'], [1, 'M'], [0, 'm'], [7, 'M'], [0, 'm'], [8, 'M'], [5, 'm'], [7, 'M']],
    },
    lead: {
      A: ['0:4 4:4 7:6 8:2 | 9:8 7:8 | 9:4 8:4 6:4 4:4 | 8:12 .:4',
        '0:4 4:4 9:6 8:2 | 7:8 9:8 | 10:6 9:2 7:8 | 8:8 6#:4 .:4'],
      B: ['9:6 8:2 7:8 | 10:6 9:2 8:8 | 11:8 8:8 | 9:12 .:4',
        '12:6 11:2 9:8 | 13:6 12:2 10:8 | 11:8 14:8 | 13#:8 11:4 .:4'],
      boss: ['7:3 7:3 7:2 9:4 8:4 | 8b:3 8b:3 8b:2 10:4 12:4 | 11:3 11:3 11:2 9:4 7:4 | 8:8 6#:8',
        '14:6 13:2 11:8 | 12:6 11:2 9:8 | 10:6 12:2 14:8 | 13#:8 11:6 .:2'],
    },
    bass: { calm: 'r_______________', A: 'r.rrr.rrr.rrr.5.', B: 'r.rro.rrr.rro.5.', break: 'r_______________', boss: 'rrrrrrrrrrrroo57' },
    drums: {
      A: { k: 'X.....x.X.....x.', s: '....X.......X...', h: 'x.oox.oox.oox.oo', p: 'l..l..m.l..l..mh' },
      B: { k: 'X..x..x.X..x..x.', s: '....X.......X..o', h: 'xoxoxoxoxoxoxoOo', p: 'l.lm.lm.l.lm.lmh' },
      break: { k: 'X...............', s: '................', h: '................', p: 'l..l..l.l..l..mm' },
      boss: { k: 'XxX.XxX.XxX.XxXx', s: '....X..x....X.xx', h: 'xoxoxoxoxoxoxoxo', p: 'llmlhlmlllmlhmhh' },
    },
    fill: { s: 'X..xX..xX.X.XXXX', p: 'l.lll.mmm.mhhhhh' },
    arp: { A: '0.3.2.4.3.5.4.2.', B: '0235420354235420', boss: '0323530303235356' },
    stab: { B: 'X.......X.......', boss: 'X..X..X.X..X..X.' },
    kit: { kick: 'epic', snare: 'epic', hat: 'soft', perc: 'taiko', bass: 'growl', lead: ['horn', 'soprano'], arp: 'crystal', pad: 'choir', stab: 'brass' },
    padCut: 3000, pump: 0.25,
  },

  // Menu — the main theme remembered slowly, over soft keys.
  menu: {
    name: 'Standby', level: 1.7, bpm: 78, key: 62, scale: MAJOR,
    form: [['A', 1, 0, 'A', 0], ['B', 1, 0, 'A', 0], ['A', 0, 0, 'break', 0], ['B', 1, 1, 'A', 0]], bossForm: null,
    progs: {
      A: [[9, 'm9'], [5, 'M9'], [0, 'add9'], [7, 'sus4'], [9, 'm9'], [5, 'M9'], [2, 'm9'], [7, 'M']],
      B: [[5, 'M9'], [7, 'M'], [4, 'm7'], [9, 'm9'], [5, 'M9'], [7, 'M'], [0, 'add9'], [0, 'add9']],
    },
    lead: {
      A: ['0:2 2:2 4:12 | 5:4 4:4 2:8 | 0:2 2:2 4:12 | 3:4 4:12', '7:2 6:2 5:12 | 5:4 4:4 2:8 | 3:8 5:8 | 4:12 .:4'],
      B: ['7:8 5:8 | 8:8 6:8 | 8:6 7:2 6:8 | 5:12 .:4', '9:8 7:8 | 8:8 6:8 | 4:4 2:4 1:8 | 0:12 .:4'],
    },
    bass: { calm: 'r_______________', A: 'r_______5_______', break: 'r_______________' },
    drums: {
      A: { k: 'x.........x.....', s: '............o...', h: '..o...o...o...o.', p: '................' },
      break: { k: '................', s: '................', h: '....o.......o...', p: '................' },
    },
    fill: null,
    arp: { A: '0.2.4.5.4.2.3.2.', B: '0.3.2.5.4.3.6.5.' },
    stab: {},
    kit: { kick: 'deep', snare: 'ice', hat: 'tick', perc: 'glass', bass: 'warm', lead: ['glass', 'whistle'], arp: 'pluck', pad: 'warm', stab: null },
    padCut: 1900, pump: 0.1,
  },

  // Shop — lo-fi groove with jazzy sevenths; a breather between fights.
  shop: {
    name: 'Spare Parts', level: 1.35, bpm: 88, key: 60, scale: MAJOR,
    form: [['A', 0, 0, 'A', 0], ['A', 1, 0, 'A', 0], ['B', 1, 0, 'A', 0], ['A', 1, 0, 'break', 0]], bossForm: null,
    progs: {
      A: [[5, 'M9'], [4, 'm7'], [2, 'm9'], [0, 'M7'], [5, 'M9'], [4, 'm7'], [2, 'm9'], [7, '7']],
      B: [[9, 'm9'], [2, 'm9'], [7, '7'], [0, 'M9'], [5, 'M9'], [4, 'm7'], [2, 'm9'], [7, '7']],
    },
    lead: {
      A: ['.:4 4:2 5:2 7:8 | .:4 6:4 4:4 2:4 | 3:6 5:2 7:4 8:4 | 6:12 .:4', '.:4 7:2 8:2 9:8 | .:4 8:4 6:4 4:4 | 5:6 3:2 1:8 | 3:4 4:8 .:4'],
      B: ['7:6 9:2 11:8 | 10:6 8:2 7:8 | 8:4 6:4 3:8 | 4:12 .:4', '9:6 7:2 5:8 | 8:4 6:4 4:8 | 3:4 5:4 7:4 8:4 | 6:8 4:4 .:4'],
    },
    bass: { calm: 'r_____r___5_____', A: 'r__.r___5__.o___', break: 'r_______5_______' },
    drums: {
      A: { k: 'X.....x...x.....', s: '....x.......x..o', h: 'x.o.x.ox..o.x.o.', p: '..............h.' },
      break: { k: 'x.........x.....', s: '................', h: '..o...o...o...o.', p: '................' },
    },
    fill: null,
    arp: { A: '..2..3....4..2..', B: '..3..2..4...3...' },
    stab: {},
    kit: { kick: 'deep', snare: 'live', hat: 'soft', perc: 'glass', bass: 'warm', lead: ['keys', 'keys'], arp: 'pluck', pad: 'keys', stab: null },
    padCut: 2200, pump: 0.15,
  },

  // Victory — the main theme at full brightness, no fight left in it.
  victory: {
    name: 'Homeward', level: 1.3, bpm: 104, key: 62, scale: MAJOR,
    form: [['A', 1, 0, 'A', 0], ['B', 1, 1, 'A', 0], ['A', 1, 1, 'A', 0], ['B', 0, 0, 'break', 0]], bossForm: null,
    progs: {
      A: [[0, 'add9'], [7, 'M'], [9, 'm7'], [5, 'add9'], [0, 'add9'], [7, 'M'], [5, 'add9'], [7, 'M']],
      B: [[5, 'add9'], [7, 'M'], [4, 'm7'], [9, 'm7'], [5, 'add9'], [7, 'M'], [0, 'add9'], [0, 'add9']],
    },
    lead: {
      A: ['0:2 2:2 4:6 2:2 4:4 | 8:6 7:2 6:4 4:4 | 7:6 6:2 5:4 2:4 | 3:4 5:4 7:6 .:2',
        '0:2 2:2 4:6 2:2 4:4 | 8:4 9:4 8:4 6:4 | 7:4 5:4 3:4 5:4 | 6:8 4:6 .:2'],
      B: ['7:8 5:8 | 8:8 6:8 | 8:6 7:2 6:8 | 5:12 .:4', '9:8 7:8 | 8:8 6:8 | 9:4 8:4 4:8 | 7:12 .:4'],
    },
    bass: { calm: 'r_______________', A: 'r___r_o_r___5_o_', break: 'r_______________' },
    drums: {
      A: { k: 'X.....x.X.......', s: '....x.......x...', h: 'x.o.x.o.x.o.x.O.', p: '................' },
      break: { k: 'X...............', s: '................', h: '..o...o...o...o.', p: '................' },
    },
    fill: null,
    arp: { A: '0.2.4.5.4.2.3.2.', B: '0.3.2.5.4.3.6.5.' },
    stab: {},
    kit: { kick: 'round', snare: 'live', hat: 'soft', perc: 'tom', bass: 'warm', lead: ['brass', 'whistle'], arp: 'pluck', pad: 'warm', stab: null },
    padCut: 2800, pump: 0.2,
  },

  // Defeat — slow and sparse, but it ends on a hopeful chord: go again.
  defeat: {
    name: 'Signal Lost', level: 1.5, bpm: 66, key: 62, scale: MINOR,
    form: [['A', 1, 0, 'A', 0], ['A', 0, 0, 'A', 0]], bossForm: null,
    progs: { A: [[0, 'madd9'], [8, 'M7'], [5, 'm7'], [7, 'm'], [0, 'madd9'], [8, 'M7'], [3, 'add9'], [10, 'M']] },
    lead: { A: ['0:4 2:4 4:8 | 4:4 2:4 0:8 | 3:4 5:4 7:8 | 4:12 .:4', '0:4 2:4 4:8 | 5:8 7:8 | 6:4 4:4 2:8 | 3:8 1:4 .:4'] },
    bass: { calm: 'r_______________', A: 'r_______________' },
    drums: { A: { k: '................', s: '................', h: '................', p: '................' } },
    fill: null,
    arp: { A: '0...2...4...3...' },
    stab: {},
    kit: { kick: 'deep', snare: 'ice', hat: 'tick', perc: 'glass', bass: 'warm', lead: ['glass', 'glass'], arp: 'pluck', pad: 'glacier', stab: null },
    padCut: 1300, pump: 0,
  },
};

export const MOODS = ['menu', 'calm', 'combat', 'boss', 'shop', 'transition', 'victory', 'defeat'];
export const songFor = (mood, act) => (mood === 'menu' || mood === 'shop' || mood === 'victory' || mood === 'defeat'
  ? mood : 'act' + Math.max(1, Math.min(5, Math.round(act) || 1)));

// ---------------------------------------------------------------------------
// Parsing helpers, shared by the sequencer and the tests.

export function degreeToMidi(song, tok) {
  const m = /^(\d+)([#b]?)$/.exec(tok);
  if (!m) throw new Error('bad degree ' + tok);
  const d = +m[1];
  return song.key + song.scale[d % 7] + 12 * Math.floor(d / 7) + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

// "4:4 .:2 ..." -> [{ step, midi, len }] over 64 steps
export function parsePhrase(song, text) {
  const notes = [];
  let step = 0;
  for (const bar of text.split('|')) {
    const from = step;
    for (const tok of bar.trim().split(/\s+/)) {
      const [d, l] = tok.split(':');
      if (d !== '.') notes.push({ step, midi: degreeToMidi(song, d), len: +l });
      step += +l;
    }
    if (step - from !== 16) throw new Error(`bar "${bar.trim()}" has ${step - from} steps`);
  }
  if (step !== 64) throw new Error('phrase has ' + step + ' steps');
  return notes;
}

const fold = (m, lo) => lo + ((((m - lo) % 12) + 12) % 12);
export const chordTones = (song, [root, q]) => QUALITIES[q].map((i) => song.key + root + i);
export const bassRoot = (song, [root]) => fold(song.key + root, 28); // E1..D#2
// Pad voicing: root low, the rest folded into one octave so voices move little.
export function padVoicing(song, chord) {
  const t = chordTones(song, chord);
  return [fold(t[0], 45), ...new Set(t.slice(1).map((m) => fold(m, 57))), fold(t[0], 62)];
}
export function arpNote(song, chord, i) {
  const t = chordTones(song, chord).map((m) => fold(m, 62)).sort((a, b) => a - b);
  return t[i % t.length] + 12 * Math.floor(i / t.length);
}
const BASS_IV = { r: 0, o: 12, 5: 7, 7: 10, 4: 5 };
// 16-char bass pattern -> array of 16 (null | { iv, len })
export function parseBass(p) {
  return [...p].map((c, i) => {
    if (!(c in BASS_IV)) return null;
    let len = 1;
    while (p[i + len] === '_') len++;
    return { iv: BASS_IV[c], len };
  });
}
