# 🚀 Nova Runner

**Nova Runner** — a low-poly 3D space runner, fully coded by a local Qwen 4 35B-A3B model on a laptop GPU. Built as a hands-on test of small-model agentic coding: minimal supervision, one prompt at a time, with the model driving itself through feature builds, bug hunts, refactors, and documentation.

- 🎮 **Playable instantly** — single HTML file, no build step, no server, just Three.js from CDN
- 🤖 **100% LLM-generated** — game code, bug fixes, docs, and the split-file refactor
- 🧪 **Real constraints** — 8 GB VRAM, 51k context, 30–40 t/s decode

**▶ How to play:** download or clone the repo, open `nova-runner.html` in any modern browser. Arrow keys to fly, Space to shoot, that's it.

> Repo description suggestion: *Nova Runner — a low-poly 3D space runner fully coded by a local Qwen 4 35B-A3B model on an RTX 4070 laptop GPU, using Unsloth Studio as the agent harness.*

---

## 🧪 The Test

> Information: 4070 Laptop GPU (8gb VRAM), 32GB DDR5 (5660mt/s), i7 14700HX
>
> Info: Unoptimized Setup, default Unsloth settings, Model Reasoning at high, with context at 51k
>
> Speed: 30-40t/s decode, ~150 ppt/s
>
> Harness: Default Unsloth

### Model & Setup

| | |
|---|---|
| **Model** | Qwen 4 35B A3B (local) |
| **Reasoning** | High |
| **Context** | 51k tokens |
| **Quantization / Settings** | Unoptimized setup, default Unsloth settings |
| **Harness** | Default Unsloth (Studio) |

### Performance

| Metric | Speed |
|---|---|
| **Decode** | 30–40 t/s |
| **Prefill** | ~150 ppt/s |

### Hardware

| Component | Spec |
|---|---|
| **GPU** | NVIDIA RTX 4070 Laptop GPU — 8 GB VRAM |
| **CPU** | Intel Core i7 14700HX |
| **RAM** | 32 GB DDR5 @ 5660 MT/s |

*Note: the i7-14700HX is a 14-core/20-thread mobile chip and the DDR5-5660 is high-bandwidth for a laptop — but with only 8 GB of VRAM, the 35B-A3B MoE has to split attention between GPU and CPU, which is why decode sits in the 30–40 t/s range rather than full-GPU speeds. The MoE architecture (3B active params) is what keeps it usable on this class of hardware at all.*

---

## 🎮 The Game

**Nova Runner** — a single-file, low-poly 3D space runner. No build step, no server, no dependencies beyond a Three.js CDN load. Just open the HTML file in a browser.

### Controls

| Input | Action |
|---|---|
| **↑ ↓ ← →** | Fly the ship (banks as you turn) |
| **Space** | Fire blaster |
| **P / Esc** | Pause |
| **M** | Mute |
| **Enter / Click** | Start / restart |
| **Touch / Drag** | Mobile steering + FIRE button |

### Features (current build)

**Core**
- Procedural low-poly asteroids & starfield, fog, sector-based color-shifting environments
- Hull system (multi-hit survival) with damage feedback, instead of one-hit death
- Engine trail & explosion particles, screen shake juice
- WebAudio-generated SFX (no audio files), mute preference persisted
- High score persistence via localStorage

**Combat & progression**
- Visible weapon pods on the ship model + muzzle flash
- Blaster with heat meter — overheat on rapid fire, but firing while hot is a faster (risky) mode
- Auto-aim reticle that locks the nearest meteor or boss
- XP system: destroyed meteors drop XP shards that level you up
- Threat tiers: difficulty scales as you level, with tier readouts in the HUD
- Magnet upgrade — vacuums up nearby drops and XP

**World & meta**
- Capital-ship boss fights with health bars
- Mystery events that alter the run
- Power-up drops: shield, 2x score, boost
- Salvage shop between runs (spend what you collected on upgrades)
- Difficulty sectors with banners, combos, and score grazing
- Achievements + daily seed runs

### Version history

| Version | What it added |
|---|---|
| **v1** (16 KB) | First playable prototype: ship, asteroids, score, game over |
| **v2** (28 KB) | Hull system, power-ups, sectors, WebAudio SFX, particles |
| **v3** (46 KB) | Heat meter, combos, grazing, salvage shop, achievements, daily seed |
| **v4+** (current) | XP & leveling, threat tiers, boss fights, auto-aim reticle, magnet, weapon pod rework, split-file refactor |

All older snapshots live in `backup/`.

---

## 📁 Files

| File | What it is |
|---|---|
| `nova-runner.html` | **The game** — canonical single-file build (play this) |
| `nova-runner-split/` | Same game, separated into html/css/js modules — must stay at parity with the single file |
| `backup/` | Version snapshots v1–v4 (legacy builds; rule: backups live here, never in the root) |
| `main.md` | Agent-skill rule store for future sessions: plan→draft→implement, parity rule, backup rule, doc checks |
| `progress.md` | Feature inventory + bug-fix log |
| `prompt.md` | Log of every prompt given, with response summaries |
| `readme.md` | This file |

### nova-runner-split/

```
nova-runner-split/
  index.html          markup only
  style.css           all styles
  js/01-core.js       DOM refs, audio, toasts, THREE setup, starfield
  js/02-ship.js       ship, weapon pods, muzzle flash, reticle, XP/threat systems
  js/03-world.js      particles, obstacles, enemies, power-ups, lasers, bolts, rings
  js/04-events-boss.js mystery events + capital-ship boss
  js/05-meta.js       sectors, combo, achievements, daily seed, salvage shop
  js/06-game.js       game state, spawning, collisions, input, main loop, init
```

The modules are classic scripts that share the global scope (the original IIFE wrapper was removed,
`'use strict'` kept per file). Script order in `index.html` matters — keep it as-is. Both builds
are functionally identical and were verified with headless-browser runs.

---

## 📋 Verdict

Given the constraints — an unoptimized local setup, an 8 GB VRAM laptop GPU, and a 51k context window — the model produced a complete, playable game across multiple iterative expansion passes, with autonomous bug hunting (found and fixed 5 real bugs including one game-freezing crash), a clean split-file refactor at parity with the original, and self-maintained documentation (`main.md` as a durable rule store so future sessions don't drift). Decode speeds of 30–40 t/s made long agentic sessions slow but workable; the MoE architecture (3B active params) is what kept a 35B model usable on this class of hardware at all.
