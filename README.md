# makefun-turkey-run-game

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/zymphoto/makefun-turkey-run-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/zymphoto/makefun-turkey-run-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

**Gobble Dash — The Great Turkey Escape.** A complete, original turkey escape game that plays offline in a desktop browser from static files. Entered on [make.fun](https://make.fun/bounty/turkey-run-game-01) for the bounty "Make the best turkey escape game".

Thanksgiving is coming. The farmer is behind you, the oven is lit, and the carving knife is already out. Run 1,500 metres across the farmyard to the Freedom Forest — jump brick ovens, fences and hay bales, slide under low branches, dodge falling carving knives, eat corn and golden feathers. Three lives; every hit brings the farmer closer.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network requests, no libraries. All art is drawn in code and all sound is synthesised with WebAudio.

- **SPACE / ↑ / W / click** — jump (press again in the air for a double jump)
- **↓ / S** — slide under branches
- **P** — pause, **R** — restart, **M** — mute

## How it is built

- `game/index.html` + `game/src/*.js` — the game (canvas, ES modules, no dependencies)
  - `world.js` — simulation: runner physics, obstacles, pickups, the chasing farmer
  - `render.js` — all visuals drawn in code, dawn-to-dusk sky, parallax farmyard
  - `audio.js` — synthesised gobbles, jumps, pickups and jingles
  - `shots.js` — autopilot that stages the screenshot scenes from the real rules
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json` (Node 22, standard library only)
- `vendor/makefun-game.ts` — copied from the kit unchanged
- `screenshots/` — real renders of the game running in headless Chrome: title, play, caught, escaped

## Screenshots

`?shot=start|play|end|escape&seed=N` stages a scene deterministically (see `shots.json`).
