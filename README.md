# PRISM KEEP — the shifting crystal maze

![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/ayangg88/best-maze-game-20261213-v3/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/ayangg88/best-maze-game-20261213-v3/reward.svg)

A complete desktop browser maze game, built for the
[make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).
You are a little lantern-bearer lost in a crystal keep. Thick beveled
crystal walls tower over glowing corridors, the **EXIT portal** burns green
across the maze — but it stays **locked** until you find the **golden key**,
and crystal **sentinels** patrol with vision cones, chasing the moment they
spot you.

![Prism Keep mid-run in the Ember Halls](screenshots/1-cover.jpg)

## How to play

- **WASD / arrow keys** — walk the corridors (smooth movement)
- **Click a corridor** — pathfind and walk there (mouse)
- **P** pause · **R** restart · **M** mute · **Enter** start / next keep

Find the **golden key**, gather **crystal gems**, dodge the **sentinels**
(three hearts — a touch knocks you back), and reach the **EXIT portal**.
Every run is **timed** and every move is **counted** against **par**; beat
par, keep your hearts and collect the gems for a 3-star finish. Your
**atlas map fills in as you explore**, with an explored percentage — the
unexplored keep stays a dim silhouette, never a black blob.

## Five keeps, five mechanics

1. **Ember Halls** — key + locked ember door
2. **Frost Vault** — ice tiles slide you forward; portal rings shortcut
3. **Verdant Ruins** — a moss switch drops the vine gate; portals
4. **Magma Depths** — lava cracks burn; the magma gate stays open 12 seconds
5. **Void Crown** — darkness and your lantern; the Crown Sentinel guards the EXIT

Each biome has its own palette, a bigger seeded maze (19×15 up to 27×21),
more and faster sentinels, and a quest checklist tracking key → gate → exit.

## Features

- 2.5D rendering: beveled crystal walls with lit top faces, shaded fronts
  and drop shadows, glowing rune-cracked floors, particles and vignette
- A big cloaked hero with scarf and lantern; big one-eyed crystal sentinels
  with vision cones, patrol routes and chase behaviour
- HUD with level, timer, moves/par, score, gems, hearts and key state;
  quest checklist, legend and a filling atlas minimap with % explored
- Seeded procedural mazes (braided loops, treasure in dead ends, fair
  key/switch placement), BFS click-to-walk pathfinding
- Start screen with level select, pause, win (stars + run summary) and
  lose screens; synthesized WebAudio sound effects — no audio files
- Static files only, no build step, no network: open `game/index.html`, or
  run `node serve.ts` and visit http://localhost:8080

## Source layout

- `game/src/maze-generator.js` — seeded generation, BFS, fair placement
- `game/src/levels-and-biomes.js` — the five keeps, palettes, scoring
- `game/src/sentinels.js` — patrol, vision cones, chasing
- `game/src/renderer.js` — the 2.5D world: walls, hero, sentinels, portal
- `game/src/minimap.js` — the filling atlas map
- `game/src/hud.js` — HUD, side panel, start/pause/win/lose screens
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesized WebAudio bleeps
- `game/src/game.js` — state, rules, main loop, screenshot staging

## Handing it in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` (or
`MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the vendored
`vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real browser renders of the game's deterministic staging
states (`?shot=cover|frost|void|win&seed=7`, see `shots.json`).

## License

MIT — see [LICENSE](LICENSE).

Made on [make.fun](https://make.fun) — join with referral code `ye9vf8mj`:
https://make.fun/?ref=ye9vf8mj
