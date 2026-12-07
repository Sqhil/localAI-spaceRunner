/* Nova Runner - 03-world.js
   Particles, obstacles, enemy types, power-ups, lasers, weapons, bolts, rings
   Loaded as a classic script; shares global scope with the other modules.
   Order matters: 03-world.js must load after the files it depends on. */
'use strict';

// ---------- Particle system ----------
var P_COUNT = 500;
var pGeo = new THREE.BufferGeometry();
var pPos = new Float32Array(P_COUNT * 3);
var pCol = new Float32Array(P_COUNT * 3);
var parts = [];
for (var pi = 0; pi < P_COUNT; pi++) {
  parts.push({ x: 0, y: 9999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, r: 1, g: 1, b: 1 });
  pPos[pi * 3 + 1] = 9999;
}
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
var particlePoints = new THREE.Points(pGeo, new THREE.PointsMaterial({
  size: 0.45, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false
}));
particlePoints.frustumCulled = false;
scene.add(particlePoints);
var pNext = 0;
var _pc = new THREE.Color();

function spawnParticle(x, y, z, vx, vy, vz, life, color) {
  var p = parts[pNext];
  p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
  p.life = life; p.max = life;
  _pc.set(color);
  p.r = _pc.r; p.g = _pc.g; p.b = _pc.b;
  pNext = (pNext + 1) % P_COUNT;
}

function burst(pos, color, count, spd, life) {
  _pc.set(color);
  for (var i = 0; i < count; i++) {
    var dx = Math.random() - 0.5, dy = Math.random() - 0.5, dz = Math.random() - 0.5;
    var l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    var s = spd * (0.3 + Math.random() * 0.7);
    spawnParticle(pos.x, pos.y, pos.z, dx / l * s, dy / l * s, dz / l * s,
                  life * (0.5 + Math.random() * 0.5), color);
  }
}

function updateParticles(dt, worldSpeed) {
  for (var i = 0; i < P_COUNT; i++) {
    var p = parts[i];
    if (p.life > 0) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += (p.vz + worldSpeed * 0.35) * dt;
      var f = Math.max(0, p.life / p.max);
      pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z;
      pCol[i * 3] = p.r * f; pCol[i * 3 + 1] = p.g * f; pCol[i * 3 + 2] = p.b * f;
      if (p.life <= 0) pPos[i * 3 + 1] = 9999;
    } else if (pPos[i * 3 + 1] !== 9999) {
      pPos[i * 3 + 1] = 9999;
    }
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.color.needsUpdate = true;
}

// ---------- Obstacles ----------
var obstacles = [];
var AST_COLORS = [0x8d6e63, 0x78909c, 0x6d4c41, 0x546e7a, 0xa1887f];
var PLAY_X = 12, PLAY_Y = 7;
var SPAWN_Z = -200, KILL_Z = 15;

function makeAsteroid(rMin, rMax) {
  rMin = rMin || 1.2; rMax = rMax || 3.4;
  var r = rMin + Math.random() * (rMax - rMin);
  var geo = new THREE.IcosahedronGeometry(r, 0);
  var pos = geo.attributes.position;
  for (var i = 0; i < pos.count; i++) {
    pos.setXYZ(i,
      pos.getX(i) * (0.8 + Math.random() * 0.45),
      pos.getY(i) * (0.8 + Math.random() * 0.45),
      pos.getZ(i) * (0.8 + Math.random() * 0.45));
  }
  geo.computeVertexNormals();
  var m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: AST_COLORS[Math.floor(Math.random() * AST_COLORS.length)],
    flatShading: true, roughness: 1
  }));
  m.userData.radius = r * 0.9;
  m.userData.spin = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2);
  m.userData.grazed = false;
  return m;
}

function spawnObstacle(opts) {
  opts = opts || {};
  var kind = opts.kind || pickEnemyKind();
  var a;
  if (opts.rMin != null || opts.rMax != null) a = makeAsteroid(opts.rMin, opts.rMax);
  else if (kind === 'drone') a = makeDrone();
  else if (kind === 'turret') a = makeTurret();
  else if (kind === 'splitter') a = makeSplitter();
  else if (kind === 'pod') a = makePod();
  else a = makeAsteroid();
  a.position.set(
    ship.position.x + (Math.random() - 0.5) * 16,
    ship.position.y + (Math.random() - 0.5) * 10,
    (opts.z != null ? opts.z : SPAWN_Z - Math.random() * 30)
  );
  if (opts.x != null) a.position.x = opts.x;
  if (opts.y != null) a.position.y = opts.y;
  a.position.x = Math.max(-PLAY_X, Math.min(PLAY_X, a.position.x));
  a.position.y = Math.max(-PLAY_Y, Math.min(PLAY_Y, a.position.y));
  // Threat tiers scale spawn toughness with the player's level.
  if (a.userData.kind !== 'pod') {
    var tt = threatTier();
    a.userData.hp = (a.userData.hp || 1) + (tt >= 3 ? 1 : 0) + (tt >= 5 ? 1 : 0);
  }
  scene.add(a);
  obstacles.push(a);
  return a;
}

// ---------- Enemy types (drones / turrets / splitters) ----------
// Obstacles carry userData.kind: 'asteroid' (default), 'drone', 'turret', 'splitter'.
// Drones home toward the ship, turrets shoot back, splitters break into fragments.
function makeDrone() {
  var g = new THREE.Group();
  var body = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0),
    new THREE.MeshStandardMaterial({ color: 0xff2d55, flatShading: true, metalness: 0.4, roughness: 0.4 }));
  g.add(body);
  var halo = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.1, 5, 14),
    new THREE.MeshBasicMaterial({ color: 0xff9de2 }));
  g.add(halo);
  g.userData.radius = 1.05;
  g.userData.kind = 'drone';
  g.userData.hp = 1;
  g.userData.spin = new THREE.Vector3(0, 0, 2.5);
  g.userData.grazed = false;
  return g;
}

function makeTurret() {
  var g = new THREE.Group();
  var base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.5, 1.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x37474f, flatShading: true, metalness: 0.6, roughness: 0.4 }));
  base.rotation.x = Math.PI / 2;
  g.add(base);
  var barrel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 1.8),
    new THREE.MeshStandardMaterial({ color: 0xff2d55, flatShading: true }));
  barrel.position.z = 1.0;
  g.add(barrel);
  var light = new THREE.Mesh(new THREE.SphereGeometry(0.25, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xff1744 }));
  light.position.set(0, 0.9, 0.4);
  g.add(light);
  g.userData.radius = 1.6;
  g.userData.kind = 'turret';
  g.userData.hp = 3;
  g.userData.fireTimer = 1.5 + Math.random();
  g.userData.spin = new THREE.Vector3(0, 0, 0);
  g.userData.grazed = false;
  return g;
}

function makePod() {
  var g = new THREE.Group();
  var crate = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xffd700, flatShading: true, metalness: 0.5, roughness: 0.4 }));
  g.add(crate);
  var cage = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.8, 2.8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.5 }));
  g.add(cage);
  g.userData.radius = 2.0;
  g.userData.kind = 'pod';
  g.userData.hp = 1;
  g.userData.spin = new THREE.Vector3(0.4, 0.6, 0.2);
  g.userData.grazed = false;
  return g;
}

function collectPod(ob) {
  stats.podSalvage += 25;
  unlockAch('pod1');
  burst(ob.position, 0xffd700, 30, 10, 0.8);
  toast('SALVAGE POD +25 \u25C6', '#ffd700');
  sfx.pickup(980);
}

function makeSplitter() {
  var a = makeAsteroid(2.6, 3.8);
  a.material.color.set(0x9575cd);
  a.userData.kind = 'splitter';
  a.userData.hp = 2;
  return a;
}

// Sector-gated spawn table: sector 1 is rocks only, later sectors mix in
// drones / turrets / splitters with rising odds.
function pickEnemyKind() {
  if (sectorIdx === 0) return 'asteroid';
  var r = Math.random();
  if (sectorIdx === 1) return r < 0.82 ? 'asteroid' : r < 0.92 ? 'drone' : 'turret';
  if (sectorIdx === 2) return r < 0.58 ? 'asteroid' : r < 0.78 ? 'drone' : r < 0.9 ? 'turret' : 'splitter';
  return r < 0.45 ? 'asteroid' : r < 0.65 ? 'drone' : r < 0.85 ? 'turret' : 'splitter';
}

// ---------- Power-ups ----------
var powerups = [];
var PU_TYPES = [
  { key: 'shield', color: 0x00e5ff, label: 'SHIELD' },
  { key: 'x2',     color: 0xffd700, label: '2X SCORE' },
  { key: 'boost',  color: 0xff9100, label: 'BOOST' }
];
var puGeo = new THREE.OctahedronGeometry(0.9, 0);

function spawnPowerupAt(pos) {
  var t = PU_TYPES[Math.floor(Math.random() * PU_TYPES.length)];
  var m = new THREE.Mesh(puGeo, new THREE.MeshBasicMaterial({ color: t.color }));
  var wire = new THREE.Mesh(puGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.6 }));
  wire.scale.setScalar(1.25);
  m.add(wire);
  if (pos) m.position.copy(pos);
  else m.position.set((Math.random() - 0.5) * 2 * PLAY_X, (Math.random() - 0.5) * 2 * PLAY_Y, SPAWN_Z);
  m.position.x = Math.max(-PLAY_X + 1, Math.min(PLAY_X - 1, m.position.x));
  m.position.y = Math.max(-PLAY_Y + 1, Math.min(PLAY_Y - 1, m.position.y));
  m.userData.type = t;
  scene.add(m);
  powerups.push(m);
}

var puTimer = 5;
var shieldOn = false, x2Time = 0, boostTime = 0, invulnTime = 0;
var ionTime = 0, freezeTime = 0;

function applyPowerup(t) {
  if (t.key === 'shield') {
    shieldOn = true;
    shieldMesh.visible = true; shieldWire.visible = true;
    toast('SHIELD UP', '#00e5ff');
  } else if (t.key === 'x2') {
    x2Time = 8;
    toast('2X SCORE', '#ffd700');
  } else {
    boostTime = 3;
    toast('BOOST!', '#ff9100');
  }
  sfx.pickup(t.key === 'shield' ? 520 : t.key === 'x2' ? 700 : 840);
  burst(ship.position, t.color, 20, 7, 0.6);
}

// ---------- Lasers ----------
var lasers = [];
var laserGeo = new THREE.BoxGeometry(0.14, 0.14, 2.6);
var laserMat = new THREE.MeshBasicMaterial({ color: 0x7df9ff });
var heat = 0;           // 0..1, at 1 weapon is locked
var overheated = false; // true once heat hits 1; stays locked until heat vents to 0.3
var fireHeld = false;

// ---------- Weapons ----------
// 1/2/3 (or Q to cycle) swaps between blaster, spread shot and railgun.
var WEAPONS = [
  { key: 'BLASTER', heat: 0.22, shots: 1, spread: 0,    dmg: 1, pierce: false, cd: 0 },
  { key: 'SPREAD',  heat: 0.32, shots: 3, spread: 0.13, dmg: 1, pierce: false, cd: 0 },
  { key: 'RAILGUN', heat: 0.5,  shots: 1, spread: 0,    dmg: 2, pierce: true,  cd: 0.4 }
];
var weaponIdx = 0, weaponCd = 0;
var railGeo = new THREE.BoxGeometry(0.22, 0.22, 4.2);
var railMat = new THREE.MeshBasicMaterial({ color: 0xff9de2 });

function setWeapon(i) {
  if (i === weaponIdx || i < 0 || i >= WEAPONS.length) return;
  weaponIdx = i;
  setWeaponVisual(i);
  var wl = document.getElementById('weapon-label');
  if (wl) wl.textContent = 'WEAPON: ' + WEAPONS[i].key + ' [1/2/3]';
  toast('WEAPON: ' + WEAPONS[i].key, '#7df9ff');
  sfx.pickup(760);
}

function fireLaser() {
  if (state !== STATE.PLAYING || paused || overheated || heat >= 1 || weaponCd > 0) return;
  var w = WEAPONS[weaponIdx];
  heat = Math.min(1, heat + w.heat * (1 - 0.15 * upLevels.coolant));
  if (heat >= 1) {
    // Proper overheat lock: without this, per-frame cooling dropped heat below
    // 1 immediately and the weapon could be fired continuously while "maxed".
    overheated = true;
    toast('WEAPON OVERHEATED', '#ff2244');
    sfx.hitTick();
  }
  weaponCd = w.cd;
  muzzleTime = 0.07;
  muzzleFlash.visible = true;
  var autoTgt = w.shots === 1 ? findAutoTarget() : null;
  for (var s = 0; s < w.shots; s++) {
    var m = new THREE.Mesh(w.pierce ? railGeo : laserGeo, w.pierce ? railMat : laserMat);
    m.position.set(ship.position.x, ship.position.y, ship.position.z - 2.5);
    if (w.shots > 1) {
      var ang = (s - (w.shots - 1) / 2) * w.spread;
      m.userData.vx = Math.sin(ang) * 60;
    } else if (autoTgt) {
      // Auto-aim: single-shot weapons fly toward the locked target.
      _v.copy(autoTgt.position).sub(m.position);
      var al = _v.length() || 1;
      m.userData.vx = _v.x / al * 150;
      m.userData.vy = _v.y / al * 150;
    }
    m.userData.dmg = w.dmg;
    m.userData.pierce = w.pierce;
    scene.add(m);
    lasers.push(m);
  }
  sfx.laser();
}

function killAsteroid(ob) {
  var kind = ob.userData.kind || 'asteroid';
  burst(ob.position, 0xffb703, 22, 10, 0.6);
  burst(ob.position, kind === 'asteroid' ? 0x8d6e63 : 0xff2d55, 18, 8, 0.7);
  var idx = obstacles.indexOf(ob);
  if (idx !== -1) obstacles.splice(idx, 1);
  scene.remove(ob);
  score += (kind === 'asteroid' ? 25 : 40) * comboMult();
  stats.kills++;
  spawnXPOb(ob.position, XP_VAL[kind] != null ? XP_VAL[kind] : 1);
  if (stats.kills === 1) unlockAch('firstkill');
  if (stats.kills === 100) unlockAch('kill100');
  addCombo();
  sfx.kill();
  freezeTime = 0.03;
  if (!flags.firstKill) { flags.firstKill = true; toast('TARGET DOWN'); }
  if (kind === 'splitter') {
    // Splitters break into fast drifting fragments — punish lazy kills.
    var frags = 2 + Math.floor(Math.random() * 2);
    for (var f = 0; f < frags; f++) {
      var frag = makeAsteroid(0.6, 1.2);
      frag.position.copy(ob.position);
      frag.position.z += (Math.random() - 0.5) * 4;
      frag.userData.vx = (Math.random() - 0.5) * 8;
      frag.userData.vy = (Math.random() - 0.5) * 8;
      scene.add(frag);
      obstacles.push(frag);
    }
    if (Math.random() < 0.3) spawnPowerupAt(ob.position);
  } else if (Math.random() < (kind === 'asteroid' ? 0.15 : 0.3)) {
    spawnPowerupAt(ob.position);
  }
}

// ---------- Enemy bolts ----------
var bolts = [];
var boltGeo = new THREE.SphereGeometry(0.28, 6, 6);
var boltMat = new THREE.MeshBasicMaterial({ color: 0xff5470 });

function fireBolt(from, speed, spread, size) {
  var m = new THREE.Mesh(boltGeo, boltMat);
  m.position.copy(from);
  _v.copy(ship.position).sub(m.position);
  var len = Math.sqrt(_v.x * _v.x + _v.y * _v.y + _v.z * _v.z) || 1;
  var dx = _v.x / len, dy = _v.y / len, dz = _v.z / len;
  if (spread) {
    var c = Math.cos(spread), s = Math.sin(spread);
    var nx = dx * c - dy * s, ny = dx * s + dy * c;
    dx = nx; dy = ny;
  }
  m.userData.vx = dx * speed;
  m.userData.vy = dy * speed;
  m.userData.vz = dz * speed;
  if (size) m.scale.setScalar(size);
  scene.add(m);
  bolts.push(m);
  sfx.enemyShot();
}

function updateBolts(dt) {
  for (var b = bolts.length - 1; b >= 0; b--) {
    var bm = bolts[b];
    bm.position.x += bm.userData.vx * dt;
    bm.position.y += bm.userData.vy * dt;
    bm.position.z += bm.userData.vz * dt;
    var gone = bm.position.z > KILL_Z || bm.position.z < SPAWN_Z - 60 ||
               Math.abs(bm.position.x) > PLAY_X + 12 || Math.abs(bm.position.y) > PLAY_Y + 10;
    if (!gone && invulnTime <= 0) {
      _v.copy(bm.position).sub(ship.position);
      if (_v.lengthSq() < 1.7 * 1.7) {
        damageFrom(bm.position);
        burst(bm.position, 0xff5470, 12, 8, 0.4);
        gone = true;
      }
    }
    if (gone) { scene.remove(bm); bolts.splice(b, 1); }
  }
}

// ---------- Energy rings ----------
var rings = [];
var ringGeo = new THREE.TorusGeometry(3.2, 0.28, 6, 24);
var ringMat = new THREE.MeshBasicMaterial({ color: 0xffd700 });

function spawnRing(nearCenter) {
  var m = new THREE.Mesh(ringGeo, ringMat);
  m.position.set(
    nearCenter ? (Math.random() - 0.5) * 6 : (Math.random() - 0.5) * 16,
    nearCenter ? (Math.random() - 0.5) * 4 : (Math.random() - 0.5) * 9,
    SPAWN_Z
  );
  m.position.y = Math.max(-PLAY_Y + 2, Math.min(PLAY_Y - 2, m.position.y));
  m.userData.prevZ = m.position.z;
  scene.add(m);
  rings.push(m);
}

var ringTimer = 12;

