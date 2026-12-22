// Enemy roster. Every robot has one clear job, one tell and one weakness.
// Numbers are wave-1 values; the director passes hp and damage multipliers.
// glow: eye/core colour. cost: how much of a wave's budget one uses up.

export const TYPES = {
  trooper: { name: 'TROOPER', ai: 'skirmish', hp: 95, speed: 4.6, radius: 0.45, scale: 1.04, glow: '#ff3a2e', points: 100, scrap: 9, cost: 10, range: [8, 21], tip: 'Fires bursts you can sidestep. Headshots end it fast.' },
  ripper: { name: 'RIPPER', ai: 'rush', hp: 42, speed: 8.6, radius: 0.45, scale: 0.95, glow: '#ffd23a', points: 120, scrap: 8, cost: 7, melee: 13, tip: 'Pounces from six metres. Dash sideways, then punish the landing.' },
  mite: { name: 'MITE', ai: 'mite', hp: 14, speed: 7.4, radius: 0.32, scale: 0.8, glow: '#ff5a1a', points: 40, scrap: 3, cost: 3, blast: 21, tip: 'Explodes on contact, and on its friends if you shoot it first.' },
  brute: { name: 'BRUTE', ai: 'brute', hp: 290, speed: 2.5, radius: 0.72, scale: 1.24, glow: '#ff9030', points: 300, scrap: 22, cost: 24, range: [5, 24], tip: 'Slow cannon, brutal slam. Keep moving and aim high.' },
  longshot: { name: 'LONGSHOT', ai: 'sniper', hp: 48, speed: 4, radius: 0.4, scale: 1.08, glow: '#2bffe0', points: 200, scrap: 14, cost: 15, tip: 'Its laser turns white just before it fires. Break sight or dash.' },
  wasp: { name: 'WASP', ai: 'wasp', hp: 38, speed: 9, radius: 0.45, scale: 1.05, glow: '#ff3a1a', points: 150, scrap: 10, cost: 10, fly: true, tip: 'Screams before it dives. It crashes if it misses.' },
  bulwark: { name: 'BULWARK', ai: 'bulwark', hp: 200, speed: 3.1, radius: 0.58, scale: 1.14, glow: '#4fa8ff', points: 250, scrap: 18, cost: 20, range: [5, 15], tip: 'The shield covers its front. Flank it, slam it or blow it up.' },
  mender: { name: 'MENDER', ai: 'mender', hp: 85, speed: 5.4, radius: 0.5, scale: 1, glow: '#3dff8a', points: 200, scrap: 16, cost: 15, fly: true, tip: 'Heals everything near it. Kill it first.' },
  scorcher: { name: 'SCORCHER', ai: 'scorcher', hp: 185, speed: 4.1, radius: 0.55, scale: 1.1, glow: '#ff7a1a', points: 220, scrap: 17, cost: 18, range: [2.5, 6.5], tip: 'The fuel tanks on its back take double damage.' },
  howitzer: { name: 'MORTAR', ai: 'howitzer', hp: 230, speed: 2.8, radius: 0.72, scale: 1, glow: '#e07bff', points: 250, scrap: 19, cost: 20, range: [13, 30], tip: 'Shells land where the rings are. Do not be where the rings are.' },
  stalker: { name: 'STALKER', ai: 'stalker', hp: 90, speed: 7.2, radius: 0.42, scale: 1.08, glow: '#c05aff', points: 240, scrap: 17, cost: 17, melee: 24, tip: 'Cloaked until it strikes. Listen for the blink.' },
  weaver: { name: 'WEAVER', ai: 'weaver', hp: 120, speed: 4.2, radius: 0.55, scale: 1, glow: '#b98cff', points: 260, scrap: 20, cost: 20, fly: true, tip: 'Tethers shield up to three allies. Cut the source.' },
  runner: { name: 'SCRAP RUNNER', ai: 'runner', hp: 420, speed: 8.4, radius: 0.48, scale: 1.05, glow: '#ffe14d', points: 600, scrap: 90, cost: 0, tip: 'Carries a fortune and wants to leave with it.' },
  pylon: { name: 'UPLINK PYLON', ai: 'pylon', hp: 620, speed: 0, radius: 1, scale: 1, glow: '#ff3a5a', points: 400, scrap: 25, cost: 0, fixed: true, tip: 'Keeps reinforcements coming until it falls.' },

  colossus: { name: 'COLOSSUS', title: 'THE OVERGROWN SIEGE ENGINE', boss: true, ai: 'boss', hp: 30000, speed: 3.2, radius: 1.5, scale: 1.75, glow: '#b6ff4a', points: 4000, scrap: 160, range: [6, 16], tip: 'Bait its charge into a wall, then hit the core on its back.' },
  vulcan: { name: 'VULCAN', title: 'THE FOUNDRY’S HEART', boss: true, ai: 'boss', hp: 68000, speed: 3.1, radius: 1.35, scale: 2.05, glow: '#ff7a2a', points: 8000, scrap: 170, range: [8, 20], tip: 'After a long burst it overheats and the reactor opens.' },
  boreas: { name: 'BOREAS', title: 'THE NORTH WIND', boss: true, ai: 'boss', hp: 110000, speed: 5, radius: 1.2, scale: 2, glow: '#8fe8ff', points: 14000, scrap: 180, range: [9, 20], fly: true, hover: 2.4, tip: 'Never stop moving: the ice erupts where you stood.' },
  castor: { name: 'CASTOR', title: 'THE TWIN BLADES', boss: true, ai: 'boss', hp: 76000, speed: 7.4, radius: 0.8, scale: 1.7, glow: '#ff3a6a', points: 11000, scrap: 100, range: [3, 12], tip: 'Killing one twin enrages the other.' },
  pollux: { name: 'POLLUX', title: 'THE TWIN BLADES', boss: true, ai: 'boss', hp: 76000, speed: 4.6, radius: 0.8, scale: 1.7, glow: '#3ae8ff', points: 11000, scrap: 100, range: [12, 26], tip: 'Its beams bend for nobody. Use cover.' },
  architect: { name: 'THE ARCHITECT', title: 'IT BUILT ALL OF THIS TO MEET YOU', boss: true, ai: 'boss', hp: 260000, speed: 5, radius: 1.3, scale: 2, glow: '#ffd36b', points: 40000, scrap: 250, range: [9, 20], fly: true, hover: 2, tip: 'Three phases. Save your Overdrive for the last one.' },
};

export const AFFIXES = {
  shielded: { label: 'SHIELDED', color: '#4fc3ff' },
  volatile: { label: 'VOLATILE', color: '#ff6a1a' },
  swift: { label: 'SWIFT', color: '#fff26a' },
  regen: { label: 'REGENERATING', color: '#3dff8a' },
  splitting: { label: 'SPLITTING', color: '#d070ff' },
  titanic: { label: 'TITANIC', color: '#ff4a6a' },
};
