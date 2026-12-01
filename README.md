# Lumen Catch — Aurora Salvage

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/tpmtling/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/tpmtling/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

An original single-screen arcade game for the [best arcade game bounty](https://make.fun/c/best-arcade-game-20261201-2000) on make.fun. It runs in a desktop browser from its own static files, with no network request.

## How to play

Steer the salvage skiff along the bottom of the screen and catch the falling light.

- **◉ Lumen orbs** — catch them for +10 points times your combo.
- **◆ Prisms** — rare, worth +50 times your combo.
- **✹ Void mines** — dodge them. One touch costs a life and breaks your combo.
- **Combo** — every catch without a miss raises the multiplier, up to ×8. A missed orb resets it.
- **Waves** — every 15 catches the wave rises: faster falls, thicker sky, new patterns.

**Controls:** ← → or A / D to steer, or move the mouse. `P` pauses, `R` restarts instantly, `M` mutes, `Enter` starts. Three lives; the game-over screen shows your final score, the wave you reached, and your best combo.

## Layout

- `game/` — the playable game as static files (`index.html` plus `src/` modules; no libraries, no assets fetched from anywhere).
- `screenshots/` — four real renders of the game's own code: the title, mid-game, a hot streak, and game over.
- `main.ts` — the entry program (Node 22, standard library only): it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## Play it locally

Serve `game/` with any static server and open `index.html` in desktop Chrome. For example, from this directory:

```sh
cd game && python3 -m http.server 8080
```

Then open http://localhost:8080. No build step, no install.

## License

MIT — see [LICENSE](LICENSE).
