// Run structure as data: five sectors, seven waves each.
export const SECTORS = [
  { arena: 'verdant', name: 'VERDANT RELAY', tag: 'The jungle took the relay back. The machines took the jungle.', boss: ['colossus'], pool: { trooper: 10, ripper: 7, mite: 3, longshot: 2, wasp: 2, brute: 1 }, intro: ['trooper', 'ripper', 'mite', 'longshot', 'wasp', 'brute'] },
  { arena: 'ember', name: 'EMBER FOUNDRY', tag: 'This is where they are made. Turn off the lights.', boss: ['vulcan'], pool: { trooper: 9, ripper: 6, mite: 5, scorcher: 4, brute: 3, wasp: 3, howitzer: 2, longshot: 2, bulwark: 2 }, intro: ['scorcher', 'howitzer', 'bulwark'] },
  { arena: 'frost', name: 'FROSTBITE STATION', tag: 'Nobody has answered the radio in nine years.', boss: ['boreas'], pool: { trooper: 8, ripper: 7, longshot: 4, stalker: 3, bulwark: 3, brute: 3, mender: 2, mite: 4, wasp: 3, howitzer: 2 }, intro: ['stalker', 'mender'] },
  { arena: 'neon', name: 'NEON HEIGHTS', tag: 'The city never sleeps. It only watches.', boss: ['castor', 'pollux'], pool: { trooper: 8, ripper: 8, stalker: 4, wasp: 5, weaver: 2, longshot: 3, scorcher: 3, bulwark: 3, brute: 3, mender: 2, mite: 5, howitzer: 2 }, intro: ['weaver'] },
  { arena: 'citadel', name: 'THE CITADEL', tag: 'Above everything it built, it waits.', boss: ['architect'], pool: { trooper: 9, ripper: 8, stalker: 5, brute: 4, weaver: 3, mender: 3, bulwark: 3, howitzer: 3, longshot: 4, scorcher: 3, wasp: 4, mite: 6 }, intro: [] },
];
export const DIFFS = {
  easy: { id: 'easy', label: 'EASY', desc: 'Tougher you, gentler robots. Good for kids and first runs.', enemyDmg: 0.45, enemyHp: 0.72, enemySpeed: 0.86, shotSpeed: 0.78, accuracy: 0.65, lead: 0.2, rate: 0.75, shooters: 4, playerHp: 1.5, regen: 1.6, regenDelay: 0.6, count: 0.72, alive: 18, scrap: 1.35, waveHeal: 1, elite: 0.5 },
  normal: { id: 'normal', label: 'NORMAL', desc: 'The real game. It expects you to keep moving.', enemyDmg: 1, enemyHp: 1, enemySpeed: 1, shotSpeed: 1, accuracy: 1, lead: 0.6, rate: 1, shooters: 6, playerHp: 1, regen: 1, regenDelay: 1, count: 1, alive: 30, scrap: 1, waveHeal: 0.5, elite: 1 },
  nightmare: { id: 'nightmare', label: 'NIGHTMARE', desc: 'More of them, faster, smarter, angrier. Win on Normal first.', enemyDmg: 1.35, enemyHp: 1.3, enemySpeed: 1.12, shotSpeed: 1.2, accuracy: 1.3, lead: 0.9, rate: 1.3, shooters: 8, playerHp: 1, regen: 0.8, regenDelay: 1.2, count: 1.25, alive: 40, scrap: 1, waveHeal: 0.35, elite: 1.8 },
};
// Threat: optional steps after a win. Each one keeps everything below it.
export const THREATS = ['Robots deal 10% more damage', 'Elites appear twice as often', 'Robots have 15% more health', 'You heal 25% less', 'Robots shoot 15% faster', 'Champions bring a second affix', '15% more robots, and more of them at once', 'Bosses have 25% more health', 'Regeneration starts 2s later', 'They lead their shots perfectly'];
export function applyThreat(d, n) {
  const x = { ...d }; if (n >= 1) x.enemyDmg *= 1.1; if (n >= 2) x.elite *= 2; if (n >= 3) x.enemyHp *= 1.15; if (n >= 4) x.healCut = 0.75; if (n >= 5) x.rate *= 1.15; if (n >= 6) x.champ2 = true; if (n >= 7) { x.count *= 1.15; x.alive += 5; } if (n >= 8) x.bossHp = 1.25; if (n >= 9) x.regenDelay *= 1.4; if (n >= 10) x.lead = 1; return x;
}
export const OPERATORS = {
  vanguard: { id: 'vanguard', name: 'VANGUARD', icon: 'bullet', slots: ['rifle', 'marksman'], ability: 'bubble', ult: 'overclock', ultName: 'OVERCLOCK', ultDesc: '8s of endless ammo and +50% fire rate', desc: 'Rifle and marksman. The classic pair.', passive: '+10% headshot damage', apply: (s) => { s.headMult *= 1.1; }, unlock: null },
  breacher: { id: 'breacher', name: 'BREACHER', icon: 'shield', slots: ['scattergun', 'revolver'], ability: 'grapple', ult: 'bastion', ultName: 'BASTION', ultDesc: '8s of near-invulnerability while shockwaves roll off you', desc: 'Gets close and stays there.', passive: '+30 max health, +50% melee damage', apply: (s) => { s.maxHp += 30; s.meleeMult *= 1.5; }, unlock: { sector: 2, text: 'Reach Ember Foundry' } },
  ghost: { id: 'ghost', name: 'GHOST', icon: 'dash', slots: ['arcsmg', 'marksman'], ability: 'decoy', ult: 'bullettime', ultName: 'BULLET TIME', ultDesc: '6s where the world crawls and you do not', desc: 'Two dashes and a bad attitude.', passive: '+1 dash, +8% speed, −15 max health', apply: (s) => { s.dashes += 1; s.speed *= 1.08; s.maxHp -= 15; }, unlock: { sector: 3, text: 'Reach Frostbite Station' } },
  engineer: { id: 'engineer', name: 'ENGINEER', icon: 'drone', slots: ['launcher', 'rifle'], ability: 'turret', ult: 'orbital', ultName: 'ORBITAL BARRAGE', ultDesc: 'Paint the arena with fire from above', desc: 'Why shoot when something else can?', passive: 'Starts with a drone and +100 scrap', drone: true, scrap: 100, apply: (s) => { s.droneMult *= 1.25; }, unlock: { sector: 4, text: 'Reach Neon Heights' } },
};
export const MUTATORS = {
  fog: { name: 'Whiteout', desc: 'You can barely see', icon: 'eye' }, blackout: { name: 'Blackout', desc: 'Lights out. Watch for eyes', icon: 'eye' }, lowgrav: { name: 'Low Gravity', desc: 'Float higher, fall slower', icon: 'up' }, frenzy: { name: 'Frenzy', desc: 'Robots are 30% faster', icon: 'rate' }, swarm: { name: 'Swarm', desc: 'Twice as many, half as tough', icon: 'skull' }, elites: { name: 'Elite Guard', desc: 'A third of them are elites', icon: 'crit' }, barrage: { name: 'Barrage', desc: 'Shells keep falling around you', icon: 'bomb' }, brittle: { name: 'Glass War', desc: 'Everyone deals 60% more, you included', icon: 'crit' },
};
export const REWARDS = {
  scrap: { name: '+120 scrap', icon: 'scrap', w: 3 }, card: { name: 'A second card', icon: 'cards', w: 2 }, rare: { name: 'A guaranteed rare card', icon: 'star', w: 2 }, heal: { name: 'Full heal and 50 armor', icon: 'heart', w: 2 }, xp: { name: 'Both guns gain XP', icon: 'bullet', w: 2 }, ult: { name: 'Overdrive fully charged', icon: 'ult', w: 1.4 }, cores: { name: '2 data cores', icon: 'core', w: 1.4 },
};
export const OBJECTIVES = {
  purge: { name: 'PURGE', sub: 'Destroy every robot' }, uplink: { name: 'UPLINK', sub: 'Stand in the zone to upload' }, sabotage: { name: 'SABOTAGE', sub: 'Destroy the three pylons' }, survive: { name: 'SURVIVE', sub: 'Hold out until extraction' }, hunt: { name: 'HUNT', sub: 'Catch the Scrap Runner before it escapes' }, champion: { name: 'CHAMPION', sub: 'Something bigger is here' }, boss: { name: 'BOSS', sub: '' },
};
