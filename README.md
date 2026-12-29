# Hammer & House

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Yubo-Fe/makefun-hammer-and-house/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Yubo-Fe/makefun-hammer-and-house/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A four-end curling match against an AI skip, played top-down on a full sheet:
hack at the bottom, house at the top, crowd in the stands. You are **Amber**;
the Teal skip reads the house and calls draws, guards, freezes, take-outs and
peels by simulating every candidate shot on the same ice physics you slide on.

Stones curl late as they slow. Sweeping straightens the line and carries the
stone farther, leaving a polished brush trail on the ice. Guards are protected
by the free guard zone early in each end, the hammer passes to the team that
didn't score (blank an end to keep it), and a tied match goes to an extra end.
All sound — delivery rumble, granite clack, broom swish, crowd — is synthesized
with WebAudio; there are no assets and no network requests.

## Controls

| Input | Action |
| --- | --- |
| Mouse move | Aim the delivery line (dotted preview shows the curl) |
| Mouse wheel / ↑ ↓ | Set the weight — guard, draw, hack, take-out, peel |
| A / D | Choose the turn (curl left / curl right) |
| ← → | Fine aim |
| Click / Space | Deliver the stone |
| Hold mouse / Space | Sweep while your stone slides |
| P | Pause |
| M | Mute |
| R | Restart the match |

## Play it

Serve the `game/` folder with any static HTTP server and open it in a desktop
browser, for example:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

Screenshot scenes are built in: `?shot=cover`, `?shot=aim`, `?shot=sweep` and
`?shot=scoring` freeze composed mid-match positions.

## Hand it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with the kit's
`buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell and canvas
- `game/src/config.js` — sheet geometry, teams, ice tuning
- `game/src/physics.js` — friction, late curl, sweeping, collisions, shot simulation
- `game/src/rules.js` — scoring, hammer, free guard zone
- `game/src/ai.js` — the Teal skip's shot planner
- `game/src/render-sheet.js` — arena, crowd, ice, house, lines
- `game/src/render-stones.js` — stones, brush trail, brooms, particles
- `game/src/render-hud.js` — scoreboard, weight meter, banners, title/result
- `game/src/input.js` — mouse and keyboard
- `game/src/audio.js` — synthesized sound
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — match state machine and frame loop

MIT licensed; see `LICENSE`.
