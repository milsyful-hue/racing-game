[![Make.fun — Best Racing Game](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/milsyful-hue/racing-game/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/milsyful-hue/racing-game/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Laras' Sunset Grand Prix — 5 laps, 5 rivals, Nitro Boost, Drift Slide, Slipstream Draft, Wrench Pickups, 3 circuits, 12 trophies

**Laras Wijaya** races her late grandfather's hand-built orange coupe — the **Komet Jingga (Comet Coupe, #7)** — in the Sunset Bay Grand Prix to save the family garage, **Bengkel Senja**, from being sold. Five laps. Five rivals. One sunset. Beat the field — or lose the garage.

A complete, original top-down racing game that runs offline in a desktop browser from static files. The whole circuit is visible at once, so the track shape, the car, the lap counter, the speedometer and the chequered finish line are all in one glance.

## Named systems

- **Lap Counter** — 5 laps over the chequered finish line, live position (1st–6th) beside it.
- **Speedometer** — live km/h readout with nitro and damage bars.
- **Nitro Boost** — hold Shift to burn the meter for extra top speed, with a flame out the back.
- **Drift Slide** — brake + steer at speed slides the tail out, throws tyre smoke and charges nitro.
- **Slipstream Draft** — tuck in close behind a rival and the air pulls you along for free speed.
- **Wrench Pickup** — golden wrenches on the road repair damage and refill nitro, then respawn.
- **Rival Field AI** — five named drivers with distinct colours, silhouettes and pace: Bimo "Badai" Pratama (straight-line storm), Nadia "Kilau" Rahma (corner queen), Dimas "Bebek" Santoso (wobbly wildcard), Sinta "Pelangi" Dewi (metronome), Agus "Kura" Hidayat (late-race riser). Rubber-banding keeps the field close for the whole race.
- **Trophy Case** — 12 trophies, from Clean Lap and Draft Master to Grand Prix Winner, shown on the finish screen.
- **Three Circuits** — Sunset Bay Circuit (coastal oval), Palm Grove Loop (twisty S-curves) and Volcano Ridge Run (long straights + chicane). Pick on the title screen with a click or keys 1 / 2 / 3.

## Controls

| Input | Action |
| --- | --- |
| ↑ / W, ↓ / S | Accelerate, brake / reverse |
| ← → / A D | Steer |
| Shift | Nitro Boost |
| S + steer at speed | Drift Slide |
| Space / Enter / click | Start, restart |
| P / Esc | Pause |
| M | Mute |
| 1 / 2 / 3 | Change circuit (title screen) |

## Play

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests: `game/index.html` plus its ES modules, with all sound synthesised live in WebAudio.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`.
- `game/index.html` — the page; `game/src/` — one file per job: `config` (tuning, tracks, rivals, trophies), `random` (seeded RNG), `track` (circuit geometry + lap math), `car` (player physics: drive, drift, nitro, damage), `rivals` (rival AI + rubber-band), `race` (laps, positions, pickups, trophies), `session` (one race + autopilot), `audio` (synth sounds), `input` (keyboard + mouse), `render` (all drawing + HUD + panels), `shots` (staged screenshot scenes), `main` (boot + loop + screens).
- `screenshots/` — 4 real renders of the game's own code (`shots.json` lists them).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `LICENSE` — MIT.

## Screenshots

1. `1-play.png` — mid-race on Sunset Bay: track, car, lap counter, speed and finish line.
2. `2-title.png` — title screen with Laras' story, track cards and the rival field.
3. `3-drift.png` — Drift Slide through Palm Grove's S-curves.
4. `4-finish.png` — race complete: final position, times and the Trophy Case.
