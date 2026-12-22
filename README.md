# Mini FPS 3

A fast roguelike arena shooter that runs in the browser. Five worlds, seven waves each, a boss at the end of every one, and a build that gets out of hand on the way.

```
npm install
npm run dev      # http://localhost:5300
npm test         # unit tests
npm run build    # static site in dist/
```

## Controls

| | |
|---|---|
| WASD, mouse | Move, look. Left fires, right aims |
| Shift | Dash |
| C | Slide. In the air, slam |
| Space | Jump, climb ledges, fly with a jetpack |
| Q, E | Gadgets |
| X | Overdrive |
| F | Melee. Executes staggered robots for health |
| G | Hold to cook a grenade |
| 1, 2, wheel | Swap guns |
| R | Reload |
| Esc or P | Pause |

## A run

Each wave is followed by a card pick and a shop. Most waves let you choose one of three contracts: an objective, sometimes a twist, and a reward. Wave 4 is a champion and wave 7 is a boss; both open the armory, where you can swap in a new gun and gadget. Guns level up from kills and evolve at level 5. Runs save at every card pick. After a win you can keep going in endless mode, or raise the threat level.

Data cores carry over between runs and buy permanent upgrades in the workshop. Reaching new sectors unlocks operators.

## Code

`src/main.js` is the only file that knows every slice. Slices in `src/slices/` never import each other: they talk through the event bus (`src/core/EVENTS.md`) and read shared state (`src/core/state.js`). There are no asset files. Models, textures, music and sound effects are all generated in code.

Things to change without reading much else:

- Cards and synergies: `src/slices/upgrades/defs.js`
- Guns: `src/slices/weapons/defs.js`
- Robots: `src/slices/enemies/types.js`
- Sectors, difficulty, contracts, operators: `src/slices/director/defs.js`
- Wave size and scaling: `compose`, `hpScale` and `dmgScale` in `src/slices/director/index.js`

## Tools

These drive the real game in headless Chrome (macOS path in `tools/lib.mjs`).

| | |
|---|---|
| `node tools/balance.mjs normal 0.8 5 breacher` | A bot plays full runs in seconds each: difficulty, skill 0 to 1, runs, operator |
| `node tools/smoke.mjs` | Every robot can hurt you, plus overdrives, mech, jetpack, saving, winning, all cards |
| `node tools/screens.mjs` | Clicks through every menu |
| `node tools/prod.mjs` | Checks the built game with a real mouse and pointer lock (build first) |
| `node tools/perf.mjs high 1` | Uncapped frame rate in a heavy fight: quality, sector |
| `node tools/hitch.mjs 1 3` | Lists any frame over 40 ms across sectors |
| `node tools/reach.mjs` | Checks each map for spots a player cannot reach or could get stuck in |
