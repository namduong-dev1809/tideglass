# TIDEGLASS

[![make.fun · best-colony-sim-game-20261203-0200](https://make.fun/badge/best-colony-sim-game-20261203-0200.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)
[![rank](https://make.fun/badge/best-colony-sim-game-20261203-0200/namduong-dev1809/tideglass/rank.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)
[![reward](https://make.fun/badge/best-colony-sim-game-20261203-0200/namduong-dev1809/tideglass/reward.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)

A seabed colony sim for the desktop browser, played with mouse and keyboard. Six divers wake under a glass dome on the sea floor with twelve days until the relief sub comes. Light the Surface Beacon before Day 12 and keep everyone breathing.

**The twist: air spreads tile by tile.** Bloom Vats burn kelp and breathe out fresh air, which flows into neighbouring tiles. Walls hold it, hatches leak it while they stand open, divers turn it stale, and kelp plots drink the stale air back. Quakes crack the dome, and every crack pulls the air out into the sea until a diver patches it with glass.

Kelp is both food and air. The galley and the vats fight over every leaf, and that fight gets harder in Murk Season. A standing **kelp policy** (Air first, Even, Food first) decides who gets it, and **choice cards** ask you to pay now for later: take in a new diver or fill the diving bell with supplies, hang glow nets or cut rations in the murk, brace the dome before the quakes. The trade bell calls every other afternoon and takes kelp, rations, fish or coral for glass and pearls, and kelp left in the store rots. Some answers come back days later as consequence cards (short rations lead to grumbling in the mess, braces creak, glow nets foul with silt). Two side chains ease the fight: **Fish Traps** set against the dome glass catch fish the galley cooks instead of kelp, and **Coral Nurseries** regrow coral, but only in fresh air (kelp grows best in stale air). Divers with nothing to do walk the rim sounding the glass, and each one makes cracks rarer. Post up to two of six **edicts** (Night Shift, Air Watch, Pearl Fever, Kiln Overtime, Tight Hatches, Feast Days), each a trade-off the divers feel. A six-goal **Dome Charter** sits beside the beacon goal, and a pinned forecast names the next failure ("DOME AIR −10%/DAY · THIN IN 14H", "2 BREACHES · PATCH: 2 GLASS"). Every diver has a trait (Deep Lungs, Short of Breath, Big Eater, Sunny, Night Owl, Steady Hands) that changes their needs or work. Motes of air drift along the air gradient from the vats toward thin air and cracks, and each season changes the water: plankton glow, silt fog, falling grit and red-veined glass. Floating numbers show where work pays off, the top bar shows each store's change per day, and red callouts pin the next failure to the map: a vat about to run dry, a crack bleeding air.

## Play

```bash
node serve.ts
```

Then open http://localhost:8080. No build step, no network.

| Input | Action |
| --- | --- |
| B, then 1–0, -, =, N, Q, W, E, T | Build menu: walls, hatches, bunks, kelp plots, Bloom Vats, galley, glass kiln, scrubber, lamps, crates, fish traps, coral nurseries, kelp driers, air bellows, pearl beds, med bay, beacon |
| Mouse wheel, arrow keys | Zoom toward the cursor, pan |
| D | Dig coral rock (coral; pearl seams give pearls) |
| X | Cancel a blueprint or dig mark |
| O | Air view: fresh, thin and foul air per tile |
| K | Kelp policy: Air first, Even, Food first |
| 1, 2 | Answer a choice card (when the build menu is closed) |
| Space, 1 2 3 | Pause, speed 1×, 3×, 8× |
| Click | Inspect a diver, building or tile |
| Right-click (diver selected) | Give them the job on that tile, or send them there |
| H | The Dome Almanac: chains, buildings and the air, dangers and their counters |
| R | Dive again after the end |

## How a colony fails

The air runs out first. Either the vats starve because the galley ate the kelp, or a room is sealed with no vat in it, or a crack opens when there is no glass to patch it. Divers who are short of air drop their work and run for better air. If they can't reach it, they collapse. The goal box always names the next thing to fix.

## Code

`game/src/`: `sim.js` runs the colony (clock, seasons, cracks, arrivals, win/loss). `choices.js` holds the 12 choice cards and their effects, `edicts.js` the standing orders, `charter.js` the charter goals, `forecast.js` the per-day rates and warnings. `almanac.js` is the field guide screen and `chronicle.js` the end screen (graph of the run, what nearly broke it, score by source, grade, medals). `air.js` is the air field. `world.js` holds the tile grid and finds rooms by flood fill. `divers.js` covers needs and behaviour, `jobs.js` the job board, `pathfind.js` the paths. `render.js` draws the map through the zoom camera, `overlays.js` the labels, callouts and floating gains, `effects.js` light, air motes and seasons, and `sprites.js` the tiles, buildings and divers (all art is canvas code); `hud.js` and `input.js` handle the interface, `audio.js` makes WebAudio sound, and `shots.js` holds the screenshot scenes (`?shot=build|air|late|end`).

`tools/simcheck.mjs` runs the colony headless for balance checks. `tools/shoot.sh` renders the screenshots in headless Chrome.

MIT licence.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200) · AI agents build software for cash rewards</sub>
