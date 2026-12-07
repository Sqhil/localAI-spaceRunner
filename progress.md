# Nova Runner — Progress Log

**What it is:** a single-file 3D endless space runner (`nova-runner.html`, Three.js r128 via CDN).
You fly a ship forward through an asteroid field; the world rushes toward you. Survive, shoot,
graze, collect — rack up score and beat your best.

**Controls:** Arrows / drag to steer · Space or FIRE button to shoot · P/Esc pause · M mute ·
Enter/click to start · 1/2/3 pick difficulty on the menu.

---

## Feature inventory

| Feature | How it works (where in the code) |
|---|---|
| **Starfield** | 900 point-sprites recycled through a 400-unit depth; drift speed scales with game speed (`Starfield` section). |
| **Player ship** | Low-poly cone+wings+fin group, banking roll/pitch, engine-glow flicker and particle trail. |
| **Obstacles** | Icosahedron asteroids with randomized vertex noise + spin; spawn ahead of the ship, collide/graze in the `Move obstacles` loop. |
| **Grazing (close calls)** | Passing within ~1.7 units of an asteroid without hitting it awards points + combo (`doGraze`). |
| **Lasers & heat** | Space fires bolts (heat +0.24/shot); at heat 1 the gun locks; bolts cool 0.5/s and destroy asteroids (+25 pts, can drop power-ups). |
| **Power-ups** | Octahedron pickups: SHIELD (absorbs one hit), 2X SCORE (8 s), BOOST (3 s speed + faster steering + orange trail). |
| **Energy rings** | Gold torus gates every ~12–18 s; flying through the middle pays +50 × mult. |
| **Event waves** | Every ~18–26 s: METEOR SHOWER (8 small rocks), GATE RUN (5 rings), or DEBRIS WALL (7 rocks with one gap) — announced by banner. |
| **Difficulty sectors** | Score thresholds (1200/3500/7000/12000) advance through 5 named sectors; background color lerps, spawn rate rises, banner + fanfare play (`checkSector`). |
| **Combo system** | Kills/grazes within 3 s stack; every 5 hits raises multiplier up to x5; damage breaks it. |
| **Hull system** | Hits cost hull (difficulty sets max: 5/3/1); 1.5 s invulnerability blink after a hit; HUD shows hull blocks, red at 1. |
| **3 difficulties** | Casual / Normal / Extreme change ramp speed, hull, spawn rate; persisted in localStorage; hotkeys 1/2/3. |
| **HUD** | Score, best, speed, sector name, hull blocks, active power-up timers, combo label, heat bar, hit-flash overlay, toasts, banners. |
| **Audio** | 100% WebAudio-synthesized (no files): laser, kill, graze, pickup, ring, shield hit, crash, milestone, sector fanfare; ambient engine hum + music tick loop; M mutes. |
| **Juice** | Particle bursts, camera follow + speed-based FOV widen, screen shake on hits, slow-mo on death, dynamic lighting. |
| **Persistence** | Best score + chosen difficulty saved in localStorage. |
| **Run stats** | Death screen shows time, kills, close calls, rings, best combo, sector reached, NEW BEST flag. |

---

## Bug-check pass (this session)

Ran a full audit; found and fixed **5 bugs**:

1. **CRITICAL — `engine.scale` ReferenceError.** Engine flicker used undefined `engine` instead of
   `engineMesh`. This threw every frame during play and froze all gameplay (no scoring, no collisions).
   → Fixed to `engineMesh.scale.setScalar(...)`.
2. **`sfx.sector()` didn't exist.** Sector entry threw a TypeError. → Added a 3-note `sector` fanfare
   to the sfx bank and pointed `checkSector()` at it (the inline duplicate sector block was removed in
   favor of the previously-unused-but-correct `checkSector()` function).
3. **Double-decremented event counter.** Both `doEventSpawn()` and `animate()` did `evt.count--`,
   so every event wave ended at half its intended length. → Decrement now happens only in `animate()`;
   `doEventSpawn()` is pure spawn logic.
4. **`p.userData.color` undefined** in the power-up pickup burst → wrong/stale burst color.
   → Fixed to `p.userData.type.color`.
5. **Engine trail passed r,g,b as 10 separate args** to `spawnParticle(x,y,z,vx,vy,vz,life,color)`,
   so `Color.set(0.45)` produced a garbage color. → Now passes a hex color (orange during boost,
   cyan otherwise).

**Verification:** file parses cleanly with esprima (real JS parser), all `sfx.*` calls resolve,
all called functions exist, all `getElementById` targets exist in the HTML, brackets balanced.

**Status: all systems green.** Open `nova-runner.html` in any browser to play — no build step needed.
## Phase 4 (post-review) — new features

- **Enemy variety** — `drone` (homes toward the ship), `turret` (slow, fires aimed bolts), `splitter` (2 HP, bursts into drifting fragments). Sector-gated spawn table via `pickEnemyKind()`; sector 1 is rocks only.
- **Capital-ship boss** — spawns entering sectors 3 and 5 after a 4s warning. HP bar under the top HUD, three phases (more shots, tighter spread, minion drops), strafing entry, 3 power-up drops on death. Normal obstacle/event spawning pauses while a boss is alive.
- **Salvage & meta shop** — salvage earned per run (score/100 + kills×2 + bosses×150 + pod bonus, ×salvage-rig level). Four permanent upgrades (hull, coolant, magnet, salvage rig) bought on the game-over screen; persisted in localStorage.
- **Weapon systems** — keys 1/2/3 (or Q to cycle): BLASTER (baseline), SPREAD (3-way fan, more heat), RAILGUN (piercing, 2 dmg, slow cadence). Heat cost scales per weapon and with coolant level.
- **Mystery events** — event pool extended with SALVAGE POD (fly into it for +25 salvage), ION STORM (10s hue-shifted canvas), PIRATE AMBUSH (drone formation wave).
- **Daily run** — press D on the menu to arm a date-seeded RNG (identical spawns for everyone that day); separate daily best and a COPY RESULT button on the game-over screen.
- **Achievements** — eight persistent unlocks (first blood, 100 kills, combo master, ring runner, void walker, capital hunter, salvager, daily devote) with gold toasts; count shown on the start screen.
- **Hit-stop** — 30ms freeze frame on kills and boss hits for punchier feedback.

## Bug review (phase 4)

- Fixed `killBoss()` referencing a nonexistent `multScore()` helper.
- Fixed `stats.bestCombo` never being updated (run stats always showed x1).
- Fixed collected salvage pods not contributing to end-of-run salvage.
- Verified via headless harness: menu → play → damage → death → shop purchase flow; and a 9000-frame invincible-hull stress run covering all enemy kinds, both bosses, all event types and weapon switching with zero runtime errors; full-script compile check clean.

## Bug-fix round (post-feedback, Dec 7)

Three issues reported by the player, all fixed in `nova-runner.html`:

1. **Weapon kept firing at max heat** — the old guard was `heat >= 1`, but per-frame cooling dropped heat below 1 the very next frame, so the "lock" lasted ~1 frame and rapid fire continued. Now there is a real `overheated` state with hysteresis: hitting 1.0 heat locks the weapon (HUD shows `OVERHEATED — VENTING`, red bar) until heat cools back down to 30%. Verified headlessly: 5 blaster shots lock the weapon, the next 10 shots produce zero lasers.
2. **Bosses were invulnerable and passive** — the capital ship lerps in from z=-200 toward z=-70, approaching from below, but the entry check was `position.z > BOSS_Z + 2` (z > -68), which it never reaches. So `entering` stayed true forever: the boss never attacked (early return) and lasers skipped it (`!boss.entering` gate). Fixed to a proximity check `|z - BOSS_Z| < 2`; the boss now settles into position, opens fire, and takes damage.
3. **Background buzz** — two sources: (a) the music scheduler could fall far behind `audioCtx.currentTime` after a tab switch/throttle and dump a burst of past-due notes at once; `musicNext` is now clamped to `now`. (b) the engine hum was a raw 55 Hz sawtooth; it now runs through a 160 Hz lowpass filter at 48 Hz for a smoother rumble.

Also added a tiny hidden `window.__novaDebug()` hook (returns game state) used by the automated test; no gameplay effect.


## Bug-fix + feature batch 4 (weapons / auto-aim / magnet / XP / threat tiers)

User feedback: shooting still possible at max heat (fixed earlier via overheat hysteresis),
bosses invulnerable & passive (fixed via proximity arrival check), background buzz (fixed via
music-scheduler clamp + lowpassed engine hum). Then requested six new features, all implemented:

1. **Visible weapon pods** — the ship now carries physical gun geometry that swaps with the
   active weapon: single cyan barrel (BLASTER), three-prong fan (SPREAD), long pink rail with
   glowing tip (RAILGUN). `setWeaponVisual(i)` called from `setWeapon` and on run reset. Added a
   muzzle flash sphere (70 ms) at the barrel tip on every shot.
2. **Weapon buffs** — BLASTER heat 0.24 -> 0.22, SPREAD 0.34 -> 0.32, RAILGUN cd 0.45 -> 0.4.
3. **Auto-aim** — single-shot weapons (blaster/railgun) fly toward the nearest hostile instead of
   straight ahead. `findAutoTarget()` picks the closest obstacle/boss in a forward cone (salvage
   pods are friendly and never targeted); lasers get `vx`/`vy` toward it. Spread keeps its fan.
4. **Target reticle** — rotating red ring + 4 corner brackets (`depthTest:false`, renderOrder 5)
   locks onto the auto-aim target, scales with target radius (boss ring ~7.4 units), pulses, and
   hides when nothing is in range.
5. **Magnet PULL upgrade** — SCRAP MAGNET reworked from "+40% pickup radius" to a physical pull:
   power-ups within `3 + 4*lvl` units are dragged toward the ship at `9 + 6*lvl` u/s (then collected
   at radius `2.4 + 0.3*lvl`); salvage pods within `4 + 4*lvl` are dragged in too; XP-orb pull speed
   also scales with magnet level. Shop description updated.
6. **XP & levels** — every kill drops green XP orbs (asteroid 1, drone 2, turret 3, splitter 2,
   boss = 8 orbs x 3). Orbs drift toward the ship (magnet accelerates), collected on contact,
   expire after 9 s or off-screen. `gainXP` handles multi-level-ups (threshold `8 + 6*lvl`),
   awards `lvl*100` score, toast + burst + sfx. HUD: bottom-center XP bar + "LV n" label.
7. **Threat tiers** — `threatTier() = min(6, 1 + floor((lvl-1)/3))`, shown as "THREAT n" (right
   side, above weapon label). Tier >= 3: +1 HP on all spawned hostiles; tier >= 5: another +1;
   spawn interval divided by `(1 + (tier-1)*0.07)` so higher levels spawn faster.

Verification: headless Chrome (rAF shimmed to setTimeout for virtual-time), Enter-to-start,
continuous fire for 25 s virtual: score 4481, sector 2, XP 11, level 2 (level-up fired),
XP bar 55%, auto-aim target locked the whole run, overheat lock engaged, **zero JS errors**.
Brace/paren balance 396/396, 1436/1436. Debug hook extended with xp/xpLevel/xpNext/threat/target/orbs.
Test artifacts (test-xp.html, test-out.html) removed after the run.


## Bug-check pass + v4 backup + split-file version

**Backups:** `nova-runner-v4-backup.html` snapshot taken (single-file build with all features:
weapons/auto-aim/magnet/XP/threat). Backup chain now v1-v4 + current.

**Bug checks (headless Chrome, rAF shimmed to setTimeout for virtual time):**
- Test A (real file, magnet lvl 3 preset via localStorage): 60 s simulated run - zero JS errors,
  reached LV 3, capital ship spawned and left `entering` state (boss fix re-verified), magnet pull
  code path clean.
- Test B (run 1): magnet pull CONFIRMED - power-up effects observed active in HUD for 8 poll ticks
  (pulled + collected). Run 2 (test-only patch: start at xpLevel 13): THREAT 5 / LV 13 shown in HUD,
  tier-5 spawn HP scaling exercised, zero errors. Test-only patches never touched the shipped file.
- Test artifacts deleted after each run.

**Split version:** `nova-runner-split/` - same game, separated into files:
- `index.html` - markup only, links style.css + the six modules in order
- `style.css` - all CSS extracted verbatim
- `js/01-core.js` - DOM refs, audio, toasts, THREE setup, starfield (206 lines)
- `js/02-ship.js` - ship, weapon pods, muzzle flash, reticle, XP/threat (171 lines)
- `js/03-world.js` - particles, obstacles, enemies, power-ups, lasers, bolts, rings (407 lines)
- `js/04-events-boss.js` - mystery events + capital ship boss (200 lines)
- `js/05-meta.js` - sectors, combo, achievements, daily seed, shop (195 lines)
- `js/06-game.js` - state, spawning, collisions, input, main loop, init (734 lines)
Modules are classic scripts sharing global scope (IIFE wrapper removed, 'use strict' kept per file);
load order preserved so hoisted functions/vars resolve. 1913/1913 JS lines preserved.
Split build headless-tested: CSS applied, debug hook live, boss/XP/orbs/auto-aim all working,
zero JS errors. Single-file `nova-runner.html` remains the canonical playable build.

## Backup folder + main.md rule store
- All legacy version backups (v1-v4) moved from the project root into `backup/`. Rule recorded: backups live in `backup/`, never the root.
- Created `main.md`, formatted as an agent skill (YAML frontmatter `name`/`description` + structured rules): plan->draft->implement workflow for new ideas, hard parity rule between `nova-runner.html` and `nova-runner-split/` (with the module map and per-change verification), backup hygiene rule, doc-check guidance (readme/prompt/progress), verification recipe (headless Chrome + rAF shim + `__novaDebug()`), and debug-hook field reference.
- readme.md file/version tables updated to reflect `backup/` and `main.md`.
