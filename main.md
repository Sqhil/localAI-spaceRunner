---
name: nova-runner-project
description: Rules and workflow for the Nova Runner browser game project. Use this skill when working in the nova-runner folder: adding features, fixing bugs, editing the game, or answering questions about it. Covers the plan/draft/implement workflow, split-vs-single-file parity, doc checks, and backup hygiene.
---

# Nova Runner — Project Rules & Workflow

This file is the rule store for future sessions and agents working on this project.
Read it before touching anything in the `nova-runner` folder.

## When to use this skill

- Any request to add a feature, fix a bug, or change the game.
- Any question about how the game is built or where things live.
- Any session that starts fresh in this folder (read this first, then the docs).

## Core rules (always apply)

### 1. Plan -> Draft -> Implement
For every new idea or feature, never jump straight to code:
1. **Plan**: list what changes, which files/sections are affected, and risks.
2. **Draft**: write the design into `progress.md` (what/why/how, kept brief).
3. **Implement**: only then edit code. After implementing, verify (see Verification).

### 2. Parity between split and single-file versions (HARD RULE)
The game exists in two forms that must stay functionally identical:
- **Single file (canonical)**: `nova-runner.html`
- **Split version**: `nova-runner-split/` -> `index.html`, `style.css`, `js/01-core.js` ... `js/06-game.js`

Every change MUST be applied to BOTH versions in the same session:
- Edit `nova-runner.html` first, verify it, then port the identical change to the split modules.
- Split-module map (where each section of the single file lives):
  - `js/01-core.js` — DOM refs, audio, toasts/achievements helpers, THREE setup, starfield
  - `js/02-ship.js` — player ship, weapon pods, auto-aim reticle, XP/levels/threat tiers
  - `js/03-world.js` — particles, obstacles, enemy types, power-ups, lasers/weapons, bolts, rings
  - `js/04-events-boss.js` — mystery event waves, capital-ship boss
  - `js/05-meta.js` — sectors, combo, achievements, daily seed, salvage & shop
  - `js/06-game.js` — game state, spawning, collisions, input, main loop, debug hook, init
- After porting, re-run the headless test against BOTH builds before calling it done.

### 3. Backups live in `backup/` (HARD RULE)
- Version backups go in the `backup/` folder, named `nova-runner-vN-backup.html`.
- Never leave backup files in the project root.
- Take a new backup BEFORE any risky refactor or large feature batch (copy current `nova-runner.html` -> `backup/nova-runner-vN-backup.html`, incrementing N).
- Existing backups: v1 (core game), v2 (enemies/boss/shop), v3 (weapons/events/daily/achievements), v4 (XP/threat/magnet/auto-aim/gun pods).

### 4. Check the docs when unsure
Before designing or implementing, consult:
- `readme.md` — project overview, hardware/test context, versions & file structure.
- `prompt.md` — numbered history of every user request and what was done.
- `progress.md` — detailed feature log and bug-fix records.
If a request references past work ("that thing you added..."), search these files (or the conversation) instead of guessing.

### 5. Update docs after finishing
After any feature/fix batch, append to `progress.md` (what/why/verification) and `prompt.md` (numbered entry). Update `readme.md` only if structure or usage changed.

## Verification (required after every change batch)

1. **Static**: brace/paren balance check on `nova-runner.html` (extract inline `<script>`, count).
2. **Headless runtime**: Chrome headless with a test page that:
   - injects a `requestAnimationFrame -> setTimeout(16ms)` shim (rAF does not advance under `--virtual-time-budget`),
   - captures `window.onerror` into an array,
   - dispatches `Enter` to start, spaces on an interval to fire,
   - reads `window.__novaDebug()` (state, xp, xpLevel, threat, target, orbs, boss, score),
   - writes results into a `<pre id="test-output">`, then run:
     `chrome --headless=new --disable-gpu --no-sandbox --virtual-time-budget=40000 --dump-dom <test page>`
   - PASS = zero JS errors + expected state changes.
3. **Delete all test artifacts** afterwards (test pages, output dumps).
4. Useful test tricks learned the hard way:
   - `resetGame()` overwrites `xp/xpLevel` at boot — to test high levels, patch the `resetGame` line in a THROWAWAY copy only.
   - Upgrades persist in `localStorage['novaRunnerUpgrades']` — preset it before load to test shop effects (e.g. magnet pull).
   - The game reads THREE from CDN; headless runs need network.

## Key paths

| What | Path |
|---|---|
| Canonical game | `nova-runner.html` |
| Split build | `nova-runner-split/index.html` (+ `style.css`, `js/*.js`) |
| Backups | `backup/nova-runner-vN-backup.html` |
| Rules (this file) | `main.md` |
| Docs | `readme.md`, `prompt.md`, `progress.md` |

## Debug hook reference

`window.__novaDebug()` returns: `state` (0=menu, 1=playing, 2=game over), `paused`, `heat`, `overheated`, `weaponCd`, `weaponIdx`, `lasers`, `boss`, `bossEntering`, `sector`, `score`, `xp`, `xpLevel`, `xpNext`, `threat`, `target` (auto-aim lock active), `orbs` (XP orbs in flight). No gameplay effect; do not remove it.
