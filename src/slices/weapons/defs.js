// The arsenal. Damage is per pellet; the rifle is the yardstick and every
// other gun wins its own niche outright. Guns earn XP from kills: each level
// is +10% damage, and level 5 evolves the gun into something unreasonable.

export const XP = [0, 9, 26, 54, 95]; // kills-worth of XP for levels 1..5

export const WEAPONS = {
  rifle: {
    name: 'RIFLE', tag: 'All-rounder', desc: 'Accurate at every range, forgiving on every wave.', color: '#ffb23a', sound: 'rifle',
    body: 34, head: 76, interval: 0.13, reload: 1.15, mag: 24, auto: true, spread: 0.007, move: 0.012, zoom: 0.7, recoil: [0.011, 0.004], tracer: 0xffd98a, casing: 1,
    evo: { name: 'STORMBREAKER', color: '#5ad8ff', desc: 'Every hit arcs lightning to two more robots and shocks them.' },
  },
  marksman: {
    name: 'MARKSMAN', tag: 'Precision', desc: 'One huge round at a time. Triple damage to the head, +25% to bosses and elites.', color: '#7fd06a', sound: 'marksman',
    body: 122, head: 370, interval: 0.68, reload: 1.5, mag: 6, spread: 0.014, move: 0.03, zoom: 0.24, scope: true, recoil: [0.05, 0.01], tracer: 0xfff0c0, casing: 2, pierce: 1, big: 1.25, bolt: true, knock: 3,
    evo: { name: 'WIDOWMAKER', color: '#ff4a7a', desc: 'Pierces four. Headshot kills detonate and hand the round back.' },
  },
  scattergun: {
    name: 'SCATTERGUN', tag: 'Close quarters', desc: 'Ten pellets that end arguments inside ten metres.', color: '#ff6a3a', sound: 'scattergun',
    body: 19, head: 34, pellets: 10, interval: 0.6, reload: 1.5, mag: 7, spread: 0.056, move: 0.006, adsSpread: 0.036, zoom: 0.84, recoil: [0.055, 0.015], tracer: 0xffc070, casing: 3, bolt: true, falloff: [10, 27, 0.35], stagger: true, knock: 2.4,
    evo: { name: 'DRAGONMAW', color: '#ff7a1a', desc: 'Fully automatic dragon’s breath. Everything it touches burns.' },
  },
  arcsmg: {
    name: 'ARC SMG', tag: 'Crowds', desc: 'A hose of charged darts. Every hit jumps to a neighbour.', color: '#4ad8ff', sound: 'arcsmg',
    body: 17, head: 34, interval: 0.066, reload: 1.3, mag: 42, auto: true, spread: 0.016, move: 0.01, adsSpread: 0.007, zoom: 0.8, recoil: [0.006, 0.006], tracer: 0x66e0ff, casing: 0, arc: [1, 0.4, 7], shock: 0.12,
    evo: { name: 'TESLA CHOIR', color: '#b08cff', desc: 'Arcs chain through five robots and never lose their charge.' },
  },
  rail: {
    name: 'RAIL LANCER', tag: 'Line-ups', desc: 'Hold to charge. The beam passes through everything in its way.', color: '#9f7bff', sound: 'rail_fire',
    body: 285, head: 570, interval: 0.25, reload: 1.7, mag: 4, spread: 0, move: 0.003, zoom: 0.5, recoil: [0.07, 0.01], charge: 0.6, tracer: 0x9f7bff, pierce: 99, beam: true, knock: 5,
    evo: { name: 'SINGULARITY LANCE', color: '#ff5ad8', desc: 'Leaves a black hole at the end of every shot.' },
  },
  launcher: {
    name: 'LAUNCHER', tag: 'Groups', desc: 'Arcing shells with a wide, friendly blast. Friendly to you, anyway.', color: '#ffd04a', sound: 'launcher',
    body: 104, head: 104, interval: 0.78, reload: 1.9, mag: 5, spread: 0, move: 0, zoom: 0.8, recoil: [0.06, 0.01], shell: { speed: 36, radius: 4, grav: 13 }, bolt: true,
    evo: { name: 'HELLHOUND', color: '#ff3a2a', desc: 'Shells split into three hunters that find their own way.' },
  },
  ripsaw: {
    name: 'RIPSAW', tag: 'Corridors', desc: 'Spinning blades bounce off walls and chew through anything they meet.', color: '#ff8a4a', sound: 'ripsaw',
    body: 74, head: 120, interval: 0.42, reload: 1.5, mag: 8, spread: 0.004, move: 0.01, zoom: 0.8, recoil: [0.03, 0.01], blade: { speed: 38, bounce: 4, life: 3 },
    evo: { name: 'MAELSTROM', color: '#3affc0', desc: 'Throws three blades at once, and they curve toward flesh. Well, steel.' },
  },
  prism: {
    name: 'PRISM', tag: 'Sustained', desc: 'A continuous beam that hits harder the longer it holds a target.', color: '#ff7ae0', sound: 'prism',
    body: 13, head: 21, interval: 0.075, reload: 1.6, mag: 90, auto: true, spread: 0, move: 0, zoom: 0.78, recoil: [0.0012, 0.0012], tracer: 0xff8ae6, ray: true, range: 38,
    evo: { name: 'SPECTRUM', color: '#fff2a0', desc: 'Splits to three targets and burns, chills and shocks them all.' },
  },
  revolver: {
    name: 'REVOLVER', tag: 'Rhythm', desc: 'Six heavy rounds. Fire on the beat; the last one hits triple.', color: '#e8c27a', sound: 'revolver',
    body: 88, head: 215, interval: 0.3, reload: 1.05, mag: 6, spread: 0.008, move: 0.014, zoom: 0.66, recoil: [0.045, 0.012], tracer: 0xffe0a0, casing: 0, last: 3, knock: 2,
    evo: { name: 'LAST WORD', color: '#ffd23a', desc: 'Shots ricochet to a second head. The last round hits for ten times.' },
  },
};
export const ARMORY = ['scattergun', 'arcsmg', 'rail', 'launcher', 'ripsaw', 'prism', 'revolver', 'rifle', 'marksman'];
export const GRENADE = { max: 4, damage: 130, radius: 6, fuse: 1.6 };
