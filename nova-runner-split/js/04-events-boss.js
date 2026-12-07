/* Nova Runner - 04-events-boss.js
   Mystery event waves and the capital-ship boss
   Loaded as a classic script; shares global scope with the other modules.
   Order matters: 04-events-boss.js must load after the files it depends on. */
'use strict';

// ---------- Event waves ----------
var evt = { type: null, tick: 0, count: 0, gap: 0 };
var eventTimer = 18;

function triggerEvent() {
  var types = ['shower', 'gates', 'wall', 'pod', 'storm', 'ambush'];
  var t = types[Math.floor(Math.random() * types.length)];
  if (t === 'shower') {
    showBanner('! METEOR SHOWER !');
    evt = { type: 'shower', tick: 0, count: 8, gap: 0 };
  } else if (t === 'gates') {
    showBanner('! GATE RUN !');
    evt = { type: 'gates', tick: 0, count: 5, gap: 0 };
  } else if (t === 'pod') {
    showBanner('! SALVAGE POD DETECTED !');
    evt = { type: 'pod', tick: 0, count: 1, gap: 0 };
  } else if (t === 'storm') {
    showBanner('! ION STORM !');
    ionTime = 10;
    document.body.classList.add('ion');
    toast('HUD SCRAMBLED — HOLD ON', '#ff9de2');
    evt = { type: null, tick: 0, count: 0 };
  } else if (t === 'ambush') {
    showBanner('! PIRATE AMBUSH !');
    evt = { type: 'ambush', tick: 0, count: 6, gap: 0 };
  } else {
    showBanner('! DEBRIS WALL !');
    evt = { type: 'wall', tick: 0, count: 1, gap: Math.floor(Math.random() * 7) };
  }
  sfx.milestone();
}

// Spawns one wave-tick worth of an active event. Pacing (count/tick) is
// handled by the caller in animate() so the counters are never decremented twice.
function doEventSpawn() {
  if (evt.type === 'shower') {
    spawnObstacle({ rMin: 0.6, rMax: 1.3 });
  } else if (evt.type === 'gates') {
    spawnRing(true);
  } else if (evt.type === 'pod') {
    spawnObstacle({ kind: 'pod' });
  } else if (evt.type === 'ambush') {
    var dr = makeDrone();
    dr.position.set(
      Math.max(-PLAY_X, Math.min(PLAY_X, ship.position.x + (Math.random() - 0.5) * 10)),
      Math.max(-PLAY_Y, Math.min(PLAY_Y, ship.position.y + (Math.random() - 0.5) * 6)),
      SPAWN_Z - 10
    );
    scene.add(dr);
    obstacles.push(dr);
  } else if (evt.type === 'wall') {
    var wx = ship.position.x + (Math.random() - 0.5) * 6;
    for (var k = 0; k < 7; k++) {
      if (k === evt.gap) continue;
      var a = makeAsteroid(1.0, 1.5);
      a.position.set(
        Math.max(-PLAY_X, Math.min(PLAY_X, wx + (Math.random() - 0.5) * 3)),
        -7 + k * 2.3,
        SPAWN_Z - 40
      );
      scene.add(a); obstacles.push(a);
    }
  }
}

// ---------- Boss: capital ship ----------
// Spawns on entering sector 3 and sector 5. Normal obstacle/event spawning
// pauses while a boss is alive; power-ups and rings keep flowing.
var boss = null;
var bossDelay = 0;
var BOSS_Z = -70;

function makeBossMesh() {
  var g = new THREE.Group();
  var core = new THREE.Mesh(new THREE.IcosahedronGeometry(4.2, 1),
    new THREE.MeshStandardMaterial({ color: 0x4a148c, flatShading: true, metalness: 0.5, roughness: 0.4 }));
  g.add(core);
  var ring = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.45, 6, 28),
    new THREE.MeshBasicMaterial({ color: 0xff2d55 }));
  g.add(ring);
  var spikeMat = new THREE.MeshStandardMaterial({ color: 0x880e4f, flatShading: true });
  for (var i = 0; i < 6; i++) {
    var spike = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.6, 4), spikeMat);
    var ang = i / 6 * Math.PI * 2;
    spike.position.set(Math.cos(ang) * 5.2, Math.sin(ang) * 5.2, 0);
    spike.rotation.z = ang - Math.PI / 2;
    g.add(spike);
  }
  var eye = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff1744 }));
  eye.position.z = 3.6;
  g.add(eye);
  g.userData.ring = ring;
  g.userData.eye = eye;
  return g;
}

function spawnBoss() {
  var g = makeBossMesh();
  g.position.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 4, SPAWN_Z);
  g.userData.radius = 6;
  scene.add(g);
  var hp = 40 + sectorIdx * 10;
  boss = {
    mesh: g, hp: hp, maxHp: hp, phase: 1,
    fireTimer: 2.5, minionTimer: 6,
    strafeDir: Math.random() < 0.5 ? 1 : -1,
    entering: true
  };
  bossWrapEl.classList.remove('hidden');
  bossBarFillEl.style.width = '100%';
  showBanner('! CAPITAL SHIP INBOUND !');
  toast('DESTROY IT TO CLEAR THE SECTOR', '#ff9de2');
  sfx.bossWarn();
}

function updateBoss(dt) {
  var b = boss;
  var m = b.mesh;
  m.userData.ring.rotation.z += dt * 1.4;
  m.rotation.y += dt * 0.4;
  m.userData.eye.scale.setScalar(1 + Math.sin(performance.now() * 0.008) * 0.25);

  if (b.entering) {
    m.position.z += (BOSS_Z - m.position.z) * Math.min(1, dt * 1.2);
    // The ship lerps toward BOSS_Z from farther out, so it approaches from below
    // and never exceeds BOSS_Z + 2 — check proximity on both sides instead.
    if (Math.abs(m.position.z - BOSS_Z) < 2) b.entering = false;
    return;
  }
  m.position.z += (BOSS_Z - m.position.z) * Math.min(1, dt * 2);
  m.position.x += b.strafeDir * (5 + b.phase * 2) * dt;
  if (m.position.x > 10) { m.position.x = 10; b.strafeDir = -1; }
  if (m.position.x < -10) { m.position.x = -10; b.strafeDir = 1; }
  m.position.y += Math.sin(performance.now() * 0.0012) * 1.5 * dt;
  m.position.y = Math.max(-PLAY_Y + 1, Math.min(PLAY_Y - 1, m.position.y));

  // Attack patterns scale with phase: more shots, wider volleys, faster cadence.
  b.fireTimer -= dt;
  if (b.fireTimer <= 0) {
    var shots = b.phase === 1 ? 2 : b.phase === 2 ? 3 : 5;
    for (var i = 0; i < shots; i++) {
      fireBolt(m.position, 50 + b.phase * 6, (i - (shots - 1) / 2) * 0.16, b.phase >= 2 ? 1.6 : 1.2);
    }
    b.fireTimer = (b.phase === 1 ? 1.7 : b.phase === 2 ? 1.25 : 0.95) - sectorIdx * 0.05;
  }
  b.minionTimer -= dt;
  if (b.minionTimer <= 0) {
    if (b.phase >= 2) { spawnObstacle({ kind: 'drone' }); spawnObstacle({ kind: 'drone' }); }
    else spawnObstacle({ kind: 'asteroid' });
    b.minionTimer = b.phase >= 2 ? 4.5 : 7;
  }
}

function hitBoss() {
  if (!boss) return;
  boss.hp--;
  burst(boss.mesh.position, 0xff9de2, 10, 9, 0.35);
  sfx.bossHit();
  freezeTime = 0.03;
  var frac = boss.hp / boss.maxHp;
  if (frac <= 0.6 && boss.phase === 1) {
    boss.phase = 2;
    toast('CAPITAL SHIP ENRAGED', '#ff9de2');
  } else if (frac <= 0.3 && boss.phase === 2) {
    boss.phase = 3;
    toast('CORE EXPOSED — FINISH IT', '#ff2244');
  }
  bossBarFillEl.style.width = Math.max(0, frac * 100) + '%';
  if (boss.hp <= 0) killBoss();
}

function killBoss() {
  var m = boss.mesh.position;
  burst(m, 0xff9de2, 60, 16, 1.2);
  burst(m, 0xffb703, 50, 14, 1.0);
  burst(m, 0xffffff, 30, 18, 0.8);
  score += 1500 * comboMult() * (x2Time > 0 ? 2 : 1);
  stats.bossKills++;
  for (var xb = 0; xb < 8; xb++) spawnXPOb(m, 3);
  unlockAch('boss1');
  addCombo();
  showBanner('\u25C6 CAPITAL SHIP DESTROYED \u25C6');
  toast('CAPITAL SHIP DESTROYED — +1500', '#ffd700');
  sfx.bossDeath();
  shakeTime = 0.9;
  for (var k = 0; k < 3; k++) {
    spawnPowerupAt(new THREE.Vector3(m.x + (Math.random() - 0.5) * 6, m.y + (Math.random() - 0.5) * 4, m.z + 10));
  }
  scene.remove(boss.mesh);
  boss = null;
  bossWrapEl.classList.add('hidden');
}

function clearBoss() {
  if (boss) { scene.remove(boss.mesh); boss = null; }
  bossDelay = 0;
  bossWrapEl.classList.add('hidden');
}

