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