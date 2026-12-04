<div align="center">

# SHARDSTORM

**An endless tower defense game for the browser, inspired by Bloons TD6.**

A moon mining colony under a permanent storm of layered crystal meteors.<br>
Build turrets along the gravity channels, protect the Core, and see how many waves you can hold. There is no final wave.

[**Play now →**](https://neomorrison.github.io/shardstorm/) &nbsp;·&nbsp; [Features](#features) &nbsp;·&nbsp; [How to play](#how-to-play) &nbsp;·&nbsp; [How it works](#how-it-works) &nbsp;·&nbsp; [Run locally](#run-locally)

[![Play](https://img.shields.io/badge/play-live-2ea44f?style=flat-square)](https://neomorrison.github.io/shardstorm/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_modules-f7df1e?style=flat-square&logo=javascript&logoColor=black)
![Canvas 2D](https://img.shields.io/badge/Canvas_2D-no_build_step-e34f26?style=flat-square&logo=html5&logoColor=white)
[![Stars](https://img.shields.io/github/stars/neomorrison/shardstorm?style=flat-square)](https://github.com/neomorrison/shardstorm/stargazers)

<br>

<a href="https://neomorrison.github.io/shardstorm/"><img src="docs/screenshot.jpg" alt="SHARDSTORM title screen: crystal meteors raining on a moon colony" width="100%"></a>

</div>

## Why

Most browser tower defense games are short campaigns with a fixed last level. SHARDSTORM is built for the long run: 40 hand-authored waves, then a deterministic generator that keeps escalating until the storm wins. Every number in the economy comes from a written model, and the balance is checked by bots that play thousands of waves headless in Node.

## Features

- **12 towers, 3 upgrade paths each.** Five tiers per path with Bloons-style crosspathing: one path past tier 2, two paths at most, and one of each tier 5 per game.
- **Activated abilities.** High-tier upgrades unlock abilities like a map-wide freeze, a black hole, lightning strikes and carpet barrages.
- **3 Commanders** that level up during a run and gain their own abilities.
- **17 enemy types.** Layered crystal meteors that shatter into smaller ones, immune types (Iron, Magma, Comet, Prism, Geode), Phantom, Nanite and Plated modifiers, 5 alien ships and Storm Titan bosses every 20 waves.
- **6 damage types** with immunities that shape your build.
- **5 maps** from Beginner to Expert, including two-lane and self-crossing channels.
- **4 difficulties**, from Cadet (200 lives, cheaper towers) to Nightmare (1 life).
- **Endless waves.** 40 authored waves, then a procedural generator that stays on a designed threat curve.
- **Autosave between waves**, records per map and difficulty, and a full Codex.
- **Desktop and mobile.** No install, no account, no build step.

## How to play

Pick a map, a difficulty and a Commander. Place towers next to the channel, then launch a wave. Meteors that reach the Core cost lives. Clear waves to earn credits, spend them on upgrades, and survive as long as you can.

| Key | Action |
| --- | --- |
| Space | Launch the next wave |
| F | Cycle game speed (1x, 2x, 3x) |
| Tower hotkeys | Pick a tower to place (shown in the shop) |
| Tab / Shift+Tab | Cycle the selected tower's targeting |
| Delete / Backspace | Sell the selected tower |
| U | Commander ability |
| + / - / 0 | Zoom in, zoom out, fit the map |
| P / Esc | Pause |

On touch screens, tap to place and select, and pinch to zoom. The full list is in Settings.

## How it works

**A pure, deterministic simulation.** Everything in `src/sim` and `src/data` avoids the DOM, `Math.random`, `Date` and timers. Randomness comes from a seeded sfc32 PRNG with serializable state, and the sim advances in fixed 1/60 s ticks (game speed just runs more ticks per frame). That means the exact same code runs in the browser and in Node, so balance can be tested by machines instead of by feel.

**The economy is designed on paper first.** Every number follows the model in [docs/ECONOMY.md](docs/ECONOMY.md):

- Threat per wave `B(w) = 19 x w^0.81 x 1.0514^w x S(w)` tracks Bloons TD6's round mass up to wave 80, then a surge term makes log-threat grow quadratically, so the storm always wins eventually.
- Income is $1 per shell destroyed (dense enemies pay less per hit point), scaled by `c(w)` after wave 50, plus a flat wave bonus.
- Passive income is bounded by construction (a Mining Rig cap and capped vault interest), and refunds never exceed what you paid, so there is no money loop.
- Tower cost-efficiency rises with tier on a fixed target curve, measured by a benchmark harness.

<p align="center"><img src="docs/balance/threat.svg" alt="Wave threat curve" width="80%"></p>

**Bots check the balance.** `tools/headless.mjs` plays full runs with scripted strategies, `tools/wavecheck.mjs` proves the wave generator stays on the threat curve for waves 1 to 200, and `tools/simtest.mjs` checks the engine rules. Results are written up in [docs/BALANCE.md](docs/BALANCE.md) and [docs/BENCH.md](docs/BENCH.md).

**Rendering.** Canvas 2D for the world, an HTML/CSS overlay for the UI, and WebAudio synthesis for sound effects and music. The map channel and terrain are pre-rendered to an offscreen canvas, enemies are looked up through a uniform-grid spatial hash, and every sprite has a procedural fallback so the game runs even without images.

## Run locally

```bash
git clone https://github.com/neomorrison/shardstorm.git
cd shardstorm
node tools/serve.mjs     # http://localhost:8123/
```

Any static file server works. There is no build step.

Developer tools (Node 20+):

```bash
node tools/headless.mjs --map crater --bot solid --waves 100
node tools/simtest.mjs
node tools/wavecheck.mjs
node tools/mapcheck.mjs
node tools/snap.mjs --path "/?debug=1&quick=crater" --wait 3000 --shot out/game.png
```

## Project structure

```
index.html            page shell
css/style.css         all UI styles
src/
  main.js             boot, asset preload, screen routing, main loop
  core/               seeded RNG, vector math
  sim/                pure simulation: game, path, enemies, towers, attacks, economy, wavegen, save
  data/               towers (one file each), enemies, maps, waves, commanders, economy constants
  render/             renderer, camera, sprites, procedural art, particles, channel
  ui/                 HUD, screens, input, formatting
  audio/audio.js      WebAudio synth and generative music
tools/                headless runner, benchmarks, balance checks, screenshots, art slicing
docs/                 DESIGN, ECONOMY, ARCHITECTURE, BALANCE, WAVES, BENCH
```

Adding a tower is one file in `src/data/towers/` plus an entry in `src/data/towers/index.js`. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the module contracts.

## Art

Key art and the tower, meteor and ship sprite sheets were generated with ChatGPT. Map terrain, Storm Titans, the Core, Commanders, the logo and the 36 tower upgrade looks were generated with Nano Banana (via kie.ai) using the ChatGPT sheets as style references. `tools/art/slice.py` slices the sheets into sprites. Effects, projectiles and the gravity channels are drawn procedurally.

## Contributing

Ideas and pull requests are welcome. Good first additions: a new map in `src/data/maps.js` (run `tools/mapcheck.mjs` on it), a new bot strategy for `tools/headless.mjs`, a new enemy modifier, or more keyboard and accessibility options. For balance changes, include `wavecheck` and `headless` output so the numbers can be compared.

If SHARDSTORM ate an evening, a ⭐ helps other people find it.

## Disclaimer

SHARDSTORM is an independent fan project inspired by Bloons TD6. It is not affiliated with or endorsed by Ninja Kiwi. All trademarks belong to their owners.

## License

[MIT](LICENSE)
