# Bus events — the contract between slices

`bus.emit(name, payload)` / `bus.on(name, fn)`. Positions are plain `{x,y,z}`.
Player `pos` is the **feet**; use `state.player.eye` for the camera point.

## Run flow
| Event | Payload | From |
|---|---|---|
| `run:begin` | `{difficulty, operator, threat, resume?}` | menu |
| `run:start` | `{op, resume}`: every slice resets | director |
| `run:end` | `{won, abandoned?, summary}` | director |
| `run:endless` / `run:abandon` | — | menu |
| `sector:transition` / `sector:start` | `{sector, name, tag}` | director |
| `arena:load` `{id}` → `arena:ready` `state.world` | | director, menu → arenas |
| `wave:intro` / `wave:start` / `wave:cleared` | `{wave, kind, objective, contract}` | director |
| `offer:open` / `offer:reroll` / `offer:done` | `{wave, boss, luck, picks, armory}` | director / shop / upgrades |
| `contract:open` `{options}` / `contract:picked` `{index}` | | director / menu |

## Combat
| Event | Payload |
|---|---|
| `enemy:spawn` | `{type, at?, hpMult, dmgMult, elite?, champion?, minion?}` |
| `damage:enemy` | `{enemy, amount, part, source, point, dir?, depth?, stagger?, knock?, status?, res?}` |
| `status:enemy` | `{enemy, kind: burn\|cryo\|shock, amount}` |
| `enemy:hit` / `enemy:killed` | `{enemy, amount, part, source, …}` |
| `enemies:freeze` / `enemies:clear` / `enemies:wipe` / `enemies:recall` / `enemies:pull` | |
| `explode` | `{pos, radius, damage, playerDamage?, source, color, scale, exclude?, status?, depth?}` |
| `damage:player` | `{amount, kind: shot\|melee\|blast\|shock\|hazard\|fall\|laser, from}` |
| `player:hurt` / `player:died` / `heal` `{amount, over?}` | |
| `shot:result` | `{head, kill, dealt}` for hitmarkers |
| `melee` `{executed}` · `overdrive:start` `{id, dur}` / `overdrive:end` | |

## Player & gear
`player:push {x,y,z,set?}` · `recoil {pitch,yaw}` · `weapon:give {id,slot}` · `weapon:xp {id, amount}` ·
`weapon:evolved {id,name}` · `ability:give {slot,id}` · `ability:reset {frac}` · `shop:buy {item}` · `scrap:add {amount, pos?}` ·
`scrap:spend {amount}` · `pickup {kind}` · `drop {kind, pos, n}` · `build:changed` · `synergy {id,name,desc}` ·
`mech:enter` / `mech:exit` · `overcharge {amount}` · `chest {pos}`

## Presentation
`sfx {id, pos?, vol?, pitch?, level?, surface?}` · `music {mood, act}` · `audio:unlock` ·
`fx:*` (`fx:calm`: enemy attacks were cancelled, drop their ground markers) · `light {pos,color,intensity,dist,life}` · `shake n` · `hitstop {dur, scale}` ·
`hud:banner {title, sub, color, big?}` · `hud:feed {text,color}` · `hud:warn {text}` · `hud:callout {text,level}` · `hud:kill {…}` ·
`key {code}` · `keyup {code}` · `wheel {dir}` · `input:unlocked` · `fullscreen:changed`

## Added since the first draft
| Event | Payload |
|---|---|
| `offer:ready` / `card:pick` `{index}` / `offer:skip` / `offer:more` / `offer:picked` | upgrades ↔ menu, director |
| `card:add` `{id}` | grant a card directly |
| `armory:open` `{boss}` / `armory:done` | director ↔ menu |
| `shop:purchase` `{id}` → `shop:buy` `{item}`, `shop:changed` | menu → shop → everyone |
| `run:collect` `{data}` → `run:save` `{data}` | each slice adds its part of the save |
| `run:tally` `{summary}` · `run:clear` | director → meta |
| `ui:release` / `resume` | director → menu: free or capture the mouse |
| `homing:fire` `{pos, n, damage, radius, color}` · `shots:strike` · `shots:clear` `{pos, radius}` | weapons / enemies |
| `mech:hurt` `{amount}` · `player:invuln` `{t}` · `armor:add` `{amount}` · `buff` `{id, t}` | |
| `mutator` `{id}` | restyles the air (fog, blackout) and gravity |
| `hud:combo` `hud:scrap` `hud:level` `hud:exec` `foe:new` `reaction` | HUD only |

## sfx ids
weapons: `rifle marksman scattergun arcsmg rail_charge rail_fire launcher ripsaw prism(loop tick, sent every ~90ms while the beam is on) revolver dry reload_start reload_end weapon_switch weapon_level weapon_evolve`
hits: `hit headshot kill impact{surface} shield_hit armor_break crit_ready`
player: `footstep{surface} jump double_jump land dash slide slam mantle melee melee_hit execute hurt hurt_heavy heal low_hp(heartbeat) death second_wind jetpack grenade_throw grenade_bounce overdrive_ready overdrive_start overdrive_end`
enemies: `enemy_spawn enemy_shot enemy_heavy enemy_melee enemy_death sniper_aim sniper_fire dive missile mortar_fire flame mite_beep blink cloak heal_beam`
bosses: `boss_warning boss_roar boss_enrage boss_slam boss_charge boss_laser boss_death boss_stagger`
explosions: `explosion explosion_small explosion_big freeze shatter zap burn arc`
abilities: `grapple grapple_hit bubble decoy nova sweep_laser homing heal_field vortex turret ability_ready orbital`
economy: `pickup_scrap pickup_health pickup_ammo pickup_grenade pickup_core chest_open buy denied card_hover card_pick card_legendary reroll synergy`
flow: `ui_click ui_hover wave_start wave_clear countdown objective_tick objective_done sector_arrive callout{level 2..8} contract_pick victory defeat`
world: `barrel pad lava_rise blizzard train laser_grid drone_shot mech_enter mech_step mech_fire mech_rocket mech_down`

Any id may be sent with `pos` (spatial) or without (2D). Unknown ids must not throw.

## music moods
`menu calm combat boss shop transition victory defeat`. `act` 1–5 picks the song:
1 Verdant Relay (hopeful adventurous), 2 Ember Foundry (heavy industrial), 3 Frostbite Station (cold, tense),
4 Neon Heights (synthwave), 5 The Citadel (epic cosmic). `state.run.intensity` (0..1) drives combat layers live.
