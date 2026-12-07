/* Nova Runner - 06-game.js
   Game state, spawning, collisions, input, main loop, debug hook, init
   Loaded as a classic script; shares global scope with the other modules.
   Order matters: 06-game.js must load after the files it depends on. */
'use strict';

// ---------- Game state ----------
var STATE = { MENU: 0, PLAYING: 1, DEAD: 2 };
var state = STATE.MENU;
var keys = {};
var paused = false;
var speed, score, bestScore, spawnTimer, nextMilestone, shakeTime;
var timeScale = 1;
var hull = 3, maxHull = 3;
var stats;
var pointerActive = false;
var targetX = 0, targetY = 0;

var DIFFS = {
  casual:  { ramp: 0.003, hull: 5, spawn: 0.8 },
  normal:  { ramp: 0.005, hull: 3, spawn: 1.0 },
  extreme: { ramp: 0.008, hull: 1, spawn: 1.3 }
};
var diffKey = 'normal';
try {
  diffKey = localStorage.getItem('novaRunnerDiff') || 'normal';
  if (!DIFFS[diffKey]) diffKey = 'normal';
} catch (e) {}

function refreshDiffButtons() {
  for (var i = 0; i < diffBtns.length; i++) {
    var b = diffBtns[i];
    if (b.getAttribute('data-d') === diffKey) b.classList.add('sel');
    else b.classList.remove('sel');
  }
}
function setDiff(d) {
  if (!DIFFS[d]) return;
  diffKey = d;
  refreshDiffButtons();
  try { localStorage.setItem('novaRunnerDiff', d); } catch (e) {}
}
(function () {
  for (var i = 0; i < diffBtns.length; i++) {
    (function (b) {
      b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      b.addEventListener('click', function (e) { e.stopPropagation(); ensureAudio(); setDiff(b.getAttribute('data-d')); });
    })(diffBtns[i]);
  }
})();
refreshDiffButtons();

try { bestScore = parseInt(localStorage.getItem('novaRunnerBest') || '0', 10) || 0; }
catch (e) { bestScore = 0; }

function updateHullHUD() {
  var filled = '', empty = '';
  for (var i = 0; i < maxHull; i++) filled += i < hull ? '\u25AE ' : '';
  for (var j = 0; j < (maxHull - hull); j++) empty += '\u25AF ';
  hullLabelEl.textContent = 'HULL ' + filled + empty;
  hullLabelEl.style.color = hull === 1 ? '#ff2244' : '#ff5470';
}

function clearList(arr) {
  for (var i = 0; i < arr.length; i++) scene.remove(arr[i]);
  arr.length = 0;
}

function resetGame() {
  clearList(obstacles);
  clearList(powerups);
  clearList(lasers);
  clearList(rings);
  clearList(bolts);
  clearList(xpOrbs);
  clearBoss();
  ship.position.set(0, 0, 0);
  ship.rotation.set(0, 0, 0);
  ship.visible = true;
  speed = 0.9;
  score = 0;
  spawnTimer = 0;
  nextMilestone = 500;
  shakeTime = 0;
  timeScale = 1;
  heat = 0; fireHeld = false; overheated = false;
  puTimer = 5; ringTimer = 12; eventTimer = 18;
  evt.type = null;
  shieldOn = false; x2Time = 0; boostTime = 0; invulnTime = 0;
  shieldMesh.visible = false; shieldWire.visible = false;
  comboCount = 0; comboTimer = 0;
  maxHull = DIFFS[diffKey].hull + upLevels.hull;
  hull = maxHull;
  stats = { kills: 0, grazes: 0, rings: 0, time: 0, bestCombo: 0, bossKills: 0, podSalvage: 0 };
  ionTime = 0;
  freezeTime = 0;
  weaponCd = 0;
  xp = 0; xpLevel = 1; xpNext = 10;
  reticle.visible = false;
  muzzleFlash.visible = false;
  setWeaponVisual(weaponIdx);
  updateXPHud();
  applyDailySeed();
  sectorIdx = 0;
  targetBg.set(SECTORS[0].bg);
  sectorLabelEl.textContent = SECTORS[0].name;
  scoreEl.textContent = '0';
  speedEl.textContent = '1.0';
  powerupsEl.textContent = '';
  comboLabelEl.textContent = '';
  heatFillEl.style.width = '0%';
  updateHullHUD();
  for (var i = 0; i < P_COUNT; i++) { parts[i].life = 0; pPos[i * 3 + 1] = 9999; }
}

function startGame() {
  ensureAudio();
  resetGame();
  state = STATE.PLAYING;
  paused = false;
  startScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  startEngine();
  playTone(440, 0.15, 'triangle', 0.12, 880);
}

function flashHit() {
  hitFlashEl.style.transition = 'none';
  hitFlashEl.style.opacity = '0.95';
  setTimeout(function () {
    hitFlashEl.style.transition = 'opacity .5s';
    hitFlashEl.style.opacity = '0';
  }, 60);
}

function damageShip() {
  hull--;
  updateHullHUD();
  flashHit();
  shakeTime = 0.45;
  invulnTime = 1.5;
  breakCombo();
  if (hull <= 0) {
    die();
  } else {
    sfx.shieldHit();
    if (hull === 1 && !flags.hullCritical) {
      flags.hullCritical = true;
      toast('\u26A0 HULL CRITICAL', '#ff2244');
    } else {
      toast('HULL -1', '#ff5470');
    }
  }
}

// Shared "ship got hit" path: shield absorbs first, hull after.
function damageFrom(pos) {
  if (invulnTime > 0) return;
  if (shieldOn) {
    shieldOn = false;
    shieldMesh.visible = false; shieldWire.visible = false;
    invulnTime = 1.2;
    shakeTime = 0.4;
    burst(pos, 0x00e5ff, 30, 12, 0.7);
    sfx.shieldHit();
    toast('SHIELD DOWN', '#00e5ff');
  } else {
    damageShip();
  }
}

function doGraze() {
  var pts = 15 * comboMult();
  score += pts;
  stats.grazes++;
  addCombo();
  sfx.graze();
  toast('CLOSE CALL +' + pts, '#7df9ff');
}

function die() {
  state = STATE.DEAD;
  ship.visible = false;
  shieldMesh.visible = false; shieldWire.visible = false;
  shakeTime = 0.8;
  timeScale = 0.3;
  setTimeout(function () { timeScale = 1; }, 900);
  burst(ship.position, 0xff5470, 40, 14, 1.0);
  burst(ship.position, 0xffb703, 30, 10, 0.8);
  burst(ship.position, 0x7df9ff, 25, 12, 0.7);
  sfx.crash();
  stopEngine();
  var s = Math.floor(score);
  finalScoreEl.textContent = s;
  finalSectorEl.textContent = SECTORS[sectorIdx].name;
  var isNewBest = s > bestScore;
  if (isNewBest) {
    bestScore = s;
    try { localStorage.setItem('novaRunnerBest', String(bestScore)); } catch (e) {}
  }
  bestScoreEl.textContent = bestScore;
  var earned = Math.round((Math.floor(s / 100) + stats.kills * 2 + stats.bossKills * 150 + stats.podSalvage) * (1 + 0.25 * upLevels.rich));
  salvage += earned;
  saveMeta();
  finalSalvageEl.textContent = '+' + earned;
  renderShop();
  if (stats.rings >= 10) unlockAch('ring10');
  if (dailyMode) {
    var dbest = 0;
    try { dbest = parseInt(localStorage.getItem('novaRunnerDailyBest') || '0', 10) || 0; } catch (e) {}
    if (s > dbest) {
      dbest = s;
      try { localStorage.setItem('novaRunnerDailyBest', String(dbest)); } catch (e2) {}
    }
    var dEl = document.getElementById('daily-best');
    if (dEl) dEl.textContent = dbest;
    var dLine = document.getElementById('daily-line');
    if (dLine) dLine.classList.remove('hidden');
    unlockAch('daily1');
  }
  runStatsEl.textContent =
    'TIME ' + Math.round(stats.time) + 's' +
    '  \u00B7  KILLS ' + stats.kills +
    '  \u00B7  CLOSE CALLS ' + stats.grazes +
    '  \u00B7  RINGS ' + stats.rings +
    '  \u00B7  BOSSES ' + stats.bossKills +
    '  \u00B7  BEST COMBO x' + (1 + Math.min(4, Math.floor(stats.bestCombo / 5)));
  setTimeout(function () {
    gameOverScreen.classList.remove('hidden');
    if (isNewBest) toast('NEW BEST SCORE!', '#ffd700');
  }, 900);
}

function togglePause() {
  if (state !== STATE.PLAYING) return;
  paused = !paused;
  pauseOverlay.classList.toggle('hidden', !paused);
}

// ---------- Input ----------
window.addEventListener('keydown', function (e) {
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].indexOf(e.key) !== -1) e.preventDefault();
  keys[e.key] = true;
  if (e.key === 'Enter' && state !== STATE.PLAYING) startGame();
  if (e.key === ' ') fireLaser();
  if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape')) togglePause();
  if (e.key === 'm' || e.key === 'M') { ensureAudio(); toggleMute(); }
  if (state !== STATE.PLAYING) {
    if (e.key === '1') setDiff('casual');
    if (e.key === '2') setDiff('normal');
    if (e.key === '3') setDiff('extreme');
  }
});
window.addEventListener('keyup', function (e) { keys[e.key] = false; });

function pointerToWorld(e) {
  var nx = (e.clientX / window.innerWidth) * 2 - 1;
  var ny = -((e.clientY / window.innerHeight) * 2 - 1);
  targetX = nx * (PLAY_X + 2);
  targetY = ny * (PLAY_Y + 2);
}

window.addEventListener('pointerdown', function (e) {
  if (e.target === fireBtn) {
    fireHeld = true;
    fireLaser();
    return;
  }
  ensureAudio();
  if (state !== STATE.PLAYING) { startGame(); return; }
  pointerActive = true;
  pointerToWorld(e);
});
window.addEventListener('pointermove', function (e) {
  if (pointerActive && state === STATE.PLAYING) pointerToWorld(e);
});
window.addEventListener('pointerup', function () { pointerActive = false; fireHeld = false; });
window.addEventListener('pointercancel', function () { pointerActive = false; fireHeld = false; });
fireBtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); fireHeld = true; fireLaser(); });
fireBtn.addEventListener('pointerup', function (e) { e.stopPropagation(); fireHeld = false; });

window.addEventListener('resize', function () {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Main loop ----------
var clock = new THREE.Clock();
var _v = new THREE.Vector3();

function updateHUD() {
  scoreEl.textContent = Math.floor(score);
  speedEl.textContent = speed.toFixed(1);
  var labels = [];
  if (shieldOn) labels.push('SHIELD');
  if (x2Time > 0) labels.push('2x SCORE ' + x2Time.toFixed(1));
  if (boostTime > 0) labels.push('BOOST ' + boostTime.toFixed(1));
  powerupsEl.textContent = labels.join('  \u00B7  ');
  if (comboTimer > 0 && comboCount >= 2) {
    comboLabelEl.textContent = 'COMBO x' + comboMult() + ' (' + comboCount + ')';
  } else {
    comboLabelEl.textContent = '';
  }
  var hp = Math.round((1 - heat) * 100);
  heatFillEl.style.width = hp + '%';
  heatFillEl.style.background = (overheated || heat > 0.7) ? '#ff2244' : '#7df9ff';
  updateXPHud();
  if (heatLabelEl) heatLabelEl.textContent = overheated ? 'OVERHEATED \u2014 VENTING' : 'WEAPON HEAT';
}

function animate() {
  requestAnimationFrame(animate);
  var dt = Math.min(clock.getDelta(), 0.05) * timeScale;
  if (freezeTime > 0) {
    // Hit-stop: hold the world for a few frames on kills/boss hits.
    freezeTime -= dt;
    renderer.render(scene, camera);
    return;
  }

  // Stars drift (faster while playing, decaying after death)
  var starSpeed = (state === STATE.PLAYING ? speed * 60 : state === STATE.DEAD ? speed * 20 : 8) * dt;
  for (var i = 0; i < STAR_COUNT; i++) {
    starPos[i * 3 + 2] += starSpeed;
    if (starPos[i * 3 + 2] > 10) {
      starPos[i * 3 + 2] -= DEPTH;
      starPos[i * 3] = (Math.random() - 0.5) * SPREAD_X;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * SPREAD_Y;
    }
  }
  starGeo.attributes.position.needsUpdate = true;

  if (state === STATE.PLAYING && !paused) {
    tickMusic();
    stats.time += dt;

    // --- Difficulty ramps up (per selected difficulty) ---
    speed += dt * DIFFS[diffKey].ramp;
    var worldSpeed = speed * 42 * (boostTime > 0 ? 1.8 : 1);

    // --- Timed effects ---
    if (x2Time > 0) x2Time -= dt;
  if (weaponCd > 0) weaponCd -= dt;
  if (ionTime > 0) {
    ionTime -= dt;
    if (ionTime <= 0) document.body.classList.remove('ion');
  }
    if (boostTime > 0) boostTime -= dt;
    if (invulnTime > 0) invulnTime -= dt;
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) { comboCount = 0; }
    }
    var mult = comboMult() * (x2Time > 0 ? 2 : 1);

    // --- Controls: keyboard takes priority, else pointer drag ---
    var moveSpeed = (boostTime > 0 ? 22 : 16) * dt;
    var usingKeys = keys['ArrowLeft'] || keys['ArrowRight'] || keys['ArrowUp'] || keys['ArrowDown'];
    var targetRoll = 0, targetPitch = 0;
    if (usingKeys) {
      pointerActive = false;
      if (keys['ArrowLeft'])  { ship.position.x -= moveSpeed; targetRoll = 0.6; }
      if (keys['ArrowRight']) { ship.position.x += moveSpeed; targetRoll = -0.6; }
      if (keys['ArrowUp'])    { ship.position.y += moveSpeed; targetPitch = -0.25; }
      if (keys['ArrowDown'])  { ship.position.y -= moveSpeed; targetPitch = 0.25; }
    } else if (pointerActive) {
      var dx = targetX - ship.position.x;
      var dy = targetY - ship.position.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 0.02) {
        var step = Math.min(d, moveSpeed);
        ship.position.x += dx / d * step;
        ship.position.y += dy / d * step;
        targetRoll = Math.max(-0.6, Math.min(0.6, dx * 0.25));
        targetPitch = Math.max(-0.25, Math.min(0.25, -dy * 0.08));
      }
    }
    ship.position.x = Math.max(-PLAY_X, Math.min(PLAY_X, ship.position.x));
    ship.position.y = Math.max(-PLAY_Y, Math.min(PLAY_Y, ship.position.y));
    ship.rotation.z += (targetRoll - ship.rotation.z) * Math.min(1, dt * 8);
    ship.rotation.x += (targetPitch - ship.rotation.x) * Math.min(1, dt * 8);

    // Engine glow flicker + exhaust trail (cyan normally, orange during boost)
    engineMesh.scale.setScalar(0.8 + Math.random() * 0.5);
    var trailColor = boostTime > 0 ? 0xff8c1a : 0x73f2ff;
    var trailCount = boostTime > 0 ? 3 : 1;
    for (var t = 0; t < trailCount; t++) {
      spawnParticle(
        ship.position.x + (Math.random() - 0.5) * 0.3,
        ship.position.y + (Math.random() - 0.5) * 0.3,
        ship.position.z + 1.3,
        (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, 6 + Math.random() * 5,
        0.35 + Math.random() * 0.2, trailColor
      );
    }

    // --- Heat ---
    if (fireHeld) fireLaser();
    heat = Math.max(0, heat - dt * 0.5);
    // Hysteresis: once overheated, the weapon stays locked until heat vents to 30%.
    if (overheated && heat <= 0.3) overheated = false;

    // --- Spawn obstacles (paused while a capital ship is alive) ---
    if (!boss) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnObstacle();
        spawnTimer = Math.max(0.25, 0.9 - speed * 0.04) / (DIFFS[diffKey].spawn * SECTORS[sectorIdx].rate * (1 + (threatTier() - 1) * 0.07));
      }
    }

    // --- Spawn power-ups & rings on timers ---
    puTimer -= dt;
    if (puTimer <= 0) {
      spawnPowerupAt(null);
      puTimer = 5 + Math.random() * 5;
    }
    ringTimer -= dt;
    if (ringTimer <= 0) {
      spawnRing();
      ringTimer = 12 + Math.random() * 6;
    }

    // --- Event waves (paused while a capital ship is alive) ---
    if (!boss) {
      eventTimer -= dt;
      if (eventTimer <= 0 && !evt.type) {
        triggerEvent();
        eventTimer = 18 + Math.random() * 8;
      }
    }
    if (evt.type) {
      evt.tick -= dt;
      if (evt.tick <= 0) {
        doEventSpawn();
        evt.count--;
        evt.tick = evt.type === 'shower' ? 0.35 : evt.type === 'gates' ? 0.55 : 0.2;
        if (evt.count <= 0) evt.type = null;
      }
    }

    // --- Boss scheduling & update ---
    if (bossDelay > 0) {
      bossDelay -= dt;
      if (bossDelay <= 0 && !boss) spawnBoss();
    }
    if (boss) updateBoss(dt);

    // --- Enemy bolts ---
    updateBolts(dt);

    // --- Lasers ---
    for (var l = lasers.length - 1; l >= 0; l--) {
      var lm = lasers[l];
      lm.position.z -= 170 * dt;
      if (lm.userData.vx) lm.position.x += lm.userData.vx * dt;
      if (lm.userData.vy) lm.position.y += lm.userData.vy * dt;
      var laserDead = lm.position.z < SPAWN_Z - 40;
      if (!laserDead) {
        for (var o2 = obstacles.length - 1; o2 >= 0; o2--) {
          var ob2 = obstacles[o2];
          if (Math.abs(ob2.position.z - lm.position.z) < ob2.userData.radius + 1.5) {
            var ldx = ob2.position.x - lm.position.x;
            var ldy = ob2.position.y - lm.position.y;
            var lr = ob2.userData.radius + 0.7;
            if (ldx * ldx + ldy * ldy < lr * lr && lm.userData.lastHit !== ob2) {
              var dmg = lm.userData.dmg || 1;
              if ((ob2.userData.hp || 1) > dmg) {
                ob2.userData.hp -= dmg;
                burst(lm.position, 0xffb703, 8, 7, 0.3);
                sfx.hitTick();
              } else {
                killAsteroid(ob2);
              }
              if (lm.userData.pierce) {
                // Railgun passes through: one hit per target, keeps flying.
                lm.userData.lastHit = ob2;
                continue;
              }
              scene.remove(lm);
              lasers.splice(l, 1);
              laserDead = true;
              break;
            }
          }
        }
        // Lasers also damage a capital ship when one is on screen.
        if (!laserDead && boss && !boss.entering) {
          var bpos = boss.mesh.position;
          if (Math.abs(bpos.z - lm.position.z) < 6.5) {
            var bdx = bpos.x - lm.position.x, bdy = bpos.y - lm.position.y;
            if (bdx * bdx + bdy * bdy < 36) {
              hitBoss();
              scene.remove(lm);
              lasers.splice(l, 1);
              laserDead = true;
            }
          }
        }
      }
      if (laserDead && lasers.indexOf(lm) !== -1) {
        scene.remove(lm);
        lasers.splice(l, 1);
      }
    }

    // --- Move obstacles, collisions, grazes, scoring ---
    for (var o = obstacles.length - 1; o >= 0; o--) {
      var ob = obstacles[o];
      var obKind = ob.userData.kind || 'asteroid';
      var prevZ = ob.position.z;
      ob.position.z += worldSpeed * dt * (obKind === 'turret' ? 0.55 : 1);
      if (obKind === 'drone') {
        // Drones steer toward the ship while the world rushes in.
        var ddx = ship.position.x - ob.position.x;
        var ddy = ship.position.y - ob.position.y;
        var dl = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
        var dspd = 6 + sectorIdx * 1.5;
        ob.position.x = Math.max(-PLAY_X - 2, Math.min(PLAY_X + 2, ob.position.x + ddx / dl * dspd * dt));
        ob.position.y = Math.max(-PLAY_Y - 2, Math.min(PLAY_Y + 2, ob.position.y + ddy / dl * dspd * dt));
      } else if (obKind === 'turret') {
        ob.userData.fireTimer -= dt;
        if (ob.userData.fireTimer <= 0 && ob.position.z > SPAWN_Z + 50 && ob.position.z < ship.position.z - 10) {
          fireBolt(ob.position, 46 + sectorIdx * 4, 0, 1);
          ob.userData.fireTimer = Math.max(1.0, 2.4 - sectorIdx * 0.25) + Math.random() * 0.8;
        }
      }
      if (ob.userData.vx || ob.userData.vy) {
        ob.position.x += (ob.userData.vx || 0) * dt;
        ob.position.y += (ob.userData.vy || 0) * dt;
        ob.position.x = Math.max(-PLAY_X, Math.min(PLAY_X, ob.position.x));
        ob.position.y = Math.max(-PLAY_Y, Math.min(PLAY_Y, ob.position.y));
      }
      ob.rotation.x += ob.userData.spin.x * dt;
      ob.rotation.y += ob.userData.spin.y * dt;
      ob.rotation.z += ob.userData.spin.z * dt;

      // Magnet upgrade physically drags nearby salvage pods toward the ship.
      if (obKind === 'pod' && upLevels.magnet > 0) {
        _v.copy(ship.position).sub(ob.position);
        var podR = 4 + upLevels.magnet * 4;
        if (_v.lengthSq() < podR * podR && ob.position.z < ship.position.z + 4) {
          ob.position.addScaledVector(_v.normalize(), Math.min(_v.length(), (7 + upLevels.magnet * 5) * dt));
        }
      }

      if (ob.position.z > KILL_Z) {
        scene.remove(ob);
        obstacles.splice(o, 1);
        score += 10 * mult;
        sfx.pass();
        continue;
      }

      if (ob.position.z > ship.position.z - 2.2 && ob.position.z < ship.position.z + 2.2) {
        _v.copy(ob.position).sub(ship.position);
        var dist2 = _v.lengthSq();
        var hitDist = ob.userData.radius + 0.9;
        if (dist2 < hitDist * hitDist) {
          if (obKind === 'pod') {
            collectPod(ob);
            scene.remove(ob);
            obstacles.splice(o, 1);
            continue;
          }
          if (invulnTime > 0) continue;
          damageFrom(ob.position);
          scene.remove(ob);
          obstacles.splice(o, 1);
          if (state !== STATE.PLAYING) break;
        } else if (!ob.userData.grazed && invulnTime <= 0 && dist2 < (hitDist + 1.7) * (hitDist + 1.7)) {
          ob.userData.grazed = true;
          doGraze();
        }
      }
    }
    if (state !== STATE.PLAYING) { updateHUD(); renderer.render(scene, camera); return; }

    // --- Rings ---
    for (var r = rings.length - 1; r >= 0; r--) {
      var ring = rings[r];
      var rz = ring.position.z;
      ring.position.z += worldSpeed * dt;
      ring.rotation.z += dt * 0.8;
      if (!ring.userData.passed && rz <= ship.position.z && ring.position.z > ship.position.z) {
        ring.userData.passed = true;
        var rx = ring.position.x - ship.position.x;
        var ry = ring.position.y - ship.position.y;
        if (rx * rx + ry * ry < 3.0 * 3.0) {
          score += 50 * mult;
          stats.rings++;
          burst(ship.position, 0xffd700, 30, 10, 0.8);
          sfx.pickup();
          toast('RING +' + (50 * mult), '#ffd700');
        }
      }
      if (ring.position.z > KILL_Z) {
        scene.remove(ring);
        rings.splice(r, 1);
      }
    }

    // --- Power-ups ---
    for (var pu = powerups.length - 1; pu >= 0; pu--) {
      var p = powerups[pu];
      p.position.z += worldSpeed * dt;
      p.rotation.y += dt * 3;
      p.rotation.x += dt * 2;
      if (p.position.z > KILL_Z) {
        scene.remove(p);
        powerups.splice(pu, 1);
        continue;
      }
      _v.copy(p.position).sub(ship.position);
      // Magnet upgrade: loot in range gets pulled in, not just collided with.
      var magR = 3 + upLevels.magnet * 4;
      if (upLevels.magnet > 0 && p.position.z > ship.position.z - 60 && _v.lengthSq() < magR * magR) {
        p.position.addScaledVector(_v.normalize(), Math.min(_v.length(), (9 + upLevels.magnet * 6) * dt));
      }
      _v.copy(p.position).sub(ship.position);
      var puR = 2.4 + upLevels.magnet * 0.3;
      if (_v.lengthSq() < puR * puR) {
        applyPowerup(p.userData.type);
        burst(p.position, p.userData.type.color, 25, 9, 0.6);
        scene.remove(p);
        powerups.splice(pu, 1);
      }
    }

    // --- Score over distance ---
    score += worldSpeed * dt * 0.6 * mult;
    if (score >= nextMilestone) {
      nextMilestone += 500;
      sfx.milestone();
    }

    // --- Sector progress (handles banner, label, background tint, fanfare) ---
    checkSector();
    bgColor.lerp(targetBg, Math.min(1, dt * 1.2));

    // --- Shield bubble ---
    if (shieldOn) {
      shieldMesh.position.copy(ship.position);
      shieldWire.position.copy(ship.position);
      var s = 1 + Math.sin(performance.now() * 0.006) * 0.06;
      shieldMesh.scale.setScalar(s);
      shieldWire.scale.setScalar(s);
    }

    // --- Invulnerability blink ---
    if (invulnTime > 0) ship.visible = Math.floor(performance.now() / 80) % 2 === 0;
    else ship.visible = true;

    // --- XP orbs drift toward the ship (magnet speeds up the pull) ---
    for (var xo = xpOrbs.length - 1; xo >= 0; xo--) {
      var orb = xpOrbs[xo];
      orb.userData.age += dt;
      orb.rotation.y += dt * 4;
      orb.position.z += worldSpeed * dt * 0.3;
      _v.copy(ship.position).sub(orb.position);
      var od = _v.length();
      if (od < 30 || orb.userData.age > 2) {
        var pullSpd = 13 + upLevels.magnet * 5;
        orb.position.addScaledVector(_v.normalize(), Math.min(od, pullSpd * dt));
      }
      if (od < 1.7) {
        gainXP(orb.userData.value);
        burst(orb.position, 0x69f0ae, 8, 6, 0.35);
        scene.remove(orb);
        xpOrbs.splice(xo, 1);
      } else if (orb.position.z > KILL_Z || orb.userData.age > 9) {
        scene.remove(orb);
        xpOrbs.splice(xo, 1);
      }
    }

    // --- Auto-aim reticle locks the nearest hostile ---
    var autoT = findAutoTarget();
    if (autoT) {
      reticle.visible = true;
      reticle.position.copy(autoT.position);
      reticle.rotation.z += dt * 2.2;
      var wantR = (autoT.userData.radius || 2.2) + 1.4;
      reticle.scale.setScalar(wantR / 2.2 * (1 + Math.sin(performance.now() * 0.006) * 0.08));
    } else {
      reticle.visible = false;
    }

    // --- Muzzle flash timer ---
    if (muzzleTime > 0) {
      muzzleTime -= dt;
      if (muzzleTime <= 0) muzzleFlash.visible = false;
    }

    updateHUD();
  }

  updateParticles(dt, state === STATE.PLAYING ? speed * 42 : 8);

  if (state !== STATE.PLAYING || paused) {
    camera.position.x += (0 - camera.position.x) * Math.min(1, dt * 2);
    camera.position.y += (3.2 - camera.position.y) * Math.min(1, dt * 2);
  } else {
    // --- Camera follow ---
    camera.position.x += (ship.position.x * 0.65 - camera.position.x) * Math.min(1, dt * 5);
    camera.position.y += (ship.position.y * 0.65 + 3.2 - camera.position.y) * Math.min(1, dt * 5);
  }
  camera.position.z = 9;

  // Dynamic FOV: widens with speed, extra during boost
  var targetFov = 70 + (state === STATE.PLAYING ? (speed - 0.9) * 3 + (boostTime > 0 ? 10 : 0) : 0);
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
  camera.updateProjectionMatrix();

  if (shakeTime > 0) {
    shakeTime -= dt;
    camera.position.x += (Math.random() - 0.5) * shakeTime * 1.5;
    camera.position.y += (Math.random() - 0.5) * shakeTime * 1.5;
  }

  camera.lookAt(ship.position.x * 0.5, ship.position.y * 0.5, -20);
  renderer.render(scene, camera);
}

// Small hidden debug hook (used by automated tests; no gameplay effect).
window.__novaDebug = function () {
  return {
    state: state, paused: paused, heat: heat, overheated: overheated,
    weaponCd: weaponCd, weaponIdx: weaponIdx, lasers: lasers.length,
    boss: !!boss, bossEntering: boss ? boss.entering : null, sector: sectorIdx,
    score: Math.floor(score),
    xp: xp, xpLevel: xpLevel, xpNext: xpNext, threat: threatTier(),
    target: !!findAutoTarget(), orbs: xpOrbs.length
  };
};

resetGame();
animate();
