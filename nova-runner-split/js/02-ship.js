/* Nova Runner - 02-ship.js
   Player ship, weapon pods, muzzle flash, auto-aim reticle, XP/levels/threat
   Loaded as a classic script; shares global scope with the other modules.
   Order matters: 02-ship.js must load after the files it depends on. */
'use strict';

// ---------- Player ship ----------
var ship = new THREE.Group();
var hullMat = new THREE.MeshStandardMaterial({ color: 0xc0c8d8, flatShading: true, metalness: 0.4, roughness: 0.5 });
var accentMat = new THREE.MeshStandardMaterial({ color: 0xff5470, flatShading: true, metalness: 0.3, roughness: 0.6 });
var glowMat = new THREE.MeshBasicMaterial({ color: 0x7df9ff });

var nose = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.2, 4), hullMat);
nose.rotation.x = -Math.PI / 2;
ship.add(nose);
var wings = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.9), accentMat);
wings.position.z = 0.55;
ship.add(wings);
var fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.7), accentMat);
fin.position.set(0, 0.45, 0.7);
ship.add(fin);
var engineMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), glowMat);
engineMesh.position.z = 1.15;
ship.add(engineMesh);

// ---------- Visible weapon pods ----------
// The ship swaps physical gun geometry to match the active weapon, so the
// loadout is readable at a glance instead of living in a HUD corner.
var gunGroup = new THREE.Group();
gunGroup.position.z = -1.1;
ship.add(gunGroup);
var gunCyanMat = new THREE.MeshStandardMaterial({ color: 0x7df9ff, flatShading: true, emissive: 0x0d4a55, metalness: 0.7, roughness: 0.3 });
var gunPinkMat = new THREE.MeshStandardMaterial({ color: 0xff9de2, flatShading: true, emissive: 0x55103d, metalness: 0.7, roughness: 0.3 });
var gunTipMat = new THREE.MeshBasicMaterial({ color: 0xd6fdff });
var vBlaster = new THREE.Group();
var bBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 1.9), gunCyanMat);
bBarrel.position.z = -0.7;
vBlaster.add(bBarrel);
var bTip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), gunTipMat);
bTip.position.z = -1.7;
vBlaster.add(bTip);
var vSpread = new THREE.Group();
for (var gp = -1; gp <= 1; gp++) {
  var prong = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 1.4), gunCyanMat);
  prong.position.set(gp * 0.5, 0, -0.55);
  prong.rotation.y = -gp * 0.16;
  vSpread.add(prong);
  var pTip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 5, 5), gunTipMat);
  pTip.position.set(gp * 0.61, 0, -1.25);
  vSpread.add(pTip);
}
var vRail = new THREE.Group();
var rBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 3.0), gunPinkMat);
rBarrel.position.z = -1.2;
vRail.add(rBarrel);
var rTip = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff9de2 }));
rTip.position.z = -2.8;
vRail.add(rTip);
var gunVariants = [vBlaster, vSpread, vRail];
for (var gv = 0; gv < gunVariants.length; gv++) {
  gunVariants[gv].visible = gv === 0;
  gunGroup.add(gunVariants[gv]);
}
function setWeaponVisual(i) {
  for (var g2 = 0; g2 < gunVariants.length; g2++) gunVariants[g2].visible = g2 === i;
}
var muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.42, 6, 6),
  new THREE.MeshBasicMaterial({ color: 0xd6fdff, transparent: true, opacity: 0.95 }));
muzzleFlash.position.set(0, 0, -2.7);
muzzleFlash.visible = false;
ship.add(muzzleFlash);
var muzzleTime = 0;
ship.position.set(0, 0, 0);
scene.add(ship);

// Shield bubble
var shieldMesh = new THREE.Mesh(
  new THREE.IcosahedronGeometry(2.1, 1),
  new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.2 })
);
var shieldWire = new THREE.Mesh(
  new THREE.IcosahedronGeometry(2.1, 1),
  new THREE.MeshBasicMaterial({ color: 0x7df9ff, transparent: true, opacity: 0.5, wireframe: true })
);
shieldMesh.visible = false; shieldWire.visible = false;
scene.add(shieldMesh); scene.add(shieldWire);

// ---------- Auto-aim reticle ----------
var reticle = new THREE.Group();
var retMat = new THREE.MeshBasicMaterial({ color: 0xff2d55, transparent: true, opacity: 0.85, depthTest: false });
var retRing = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.1, 5, 26), retMat);
reticle.add(retRing);
for (var rb = 0; rb < 4; rb++) {
  var bracket = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.18, 0.18), retMat);
  var bang = rb * Math.PI / 2 + Math.PI / 4;
  bracket.position.set(Math.cos(bang) * 2.9, Math.sin(bang) * 2.9, 0);
  bracket.rotation.z = bang;
  reticle.add(bracket);
}
reticle.renderOrder = 5;
reticle.visible = false;
scene.add(reticle);

// Nearest hostile ahead (meteors / drones / turrets / splitters / boss).
// Salvage pods are friendly and never targeted. Cone check keeps the lock
// on things roughly in front of the ship.
function findAutoTarget() {
  var best = null, bestD = Infinity;
  for (var t = 0; t < obstacles.length; t++) {
    var ob = obstacles[t];
    if ((ob.userData.kind || 'asteroid') === 'pod') continue;
    var dz = ship.position.z - ob.position.z;
    if (dz < 4) continue;
    var dx = ob.position.x - ship.position.x;
    var dy = ob.position.y - ship.position.y;
    if (Math.abs(dx) > dz * 0.8 + 7 || Math.abs(dy) > dz * 0.5 + 5) continue;
    var d = dx * dx + dy * dy + dz * dz * 0.3;
    if (d < bestD) { bestD = d; best = ob; }
  }
  if (boss && !boss.entering) {
    var bp = boss.mesh.position;
    var bdz = ship.position.z - bp.z;
    var bdx = bp.x - ship.position.x, bdy = bp.y - ship.position.y;
    if (bdz > 4 && bdx * bdx + bdy * bdy < bdz * bdz * 0.64 && bdz * bdz * 0.3 < bestD) best = boss.mesh;
  }
  return best;
}

// ---------- XP, levels & threat tiers ----------
// Every kill drops XP orbs that drift to the ship. Levels raise the THREAT
// tier, which toughens spawns (more HP) and tightens spawn timing.
var xpOrbs = [];
var xpGeo = new THREE.OctahedronGeometry(0.45, 0);
var xpMat = new THREE.MeshBasicMaterial({ color: 0x69f0ae });
var xp = 0, xpLevel = 1, xpNext = 10;
var XP_VAL = { asteroid: 1, drone: 2, turret: 3, splitter: 2 };
var threatLabelEl = document.getElementById('threat-label');
var xpLabelEl = document.getElementById('xp-label');
var xpFillEl = document.getElementById('xp-fill');

function threatTier() { return Math.min(6, 1 + Math.floor((xpLevel - 1) / 3)); }

function spawnXPOb(pos, value) {
  var m = new THREE.Mesh(xpGeo, xpMat);
  m.position.copy(pos);
  m.position.x += (Math.random() - 0.5) * 2.5;
  m.position.y += (Math.random() - 0.5) * 2.5;
  m.userData.value = value;
  m.userData.age = 0;
  scene.add(m);
  xpOrbs.push(m);
}

function gainXP(n) {
  xp += n;
  var leveled = false;
  while (xp >= xpNext) {
    xp -= xpNext;
    xpLevel++;
    xpNext = 8 + xpLevel * 6;
    score += xpLevel * 100;
    leveled = true;
  }
  if (leveled) {
    toast('LEVEL UP \u2014 LV ' + xpLevel + (threatTier() > 1 ? '  \u00B7  THREAT ' + threatTier() : ''), '#69f0ae');
    sfx.pickup(1046);
    burst(ship.position, 0x69f0ae, 26, 10, 0.7);
  }
  updateXPHud();
}

function updateXPHud() {
  if (xpLabelEl) xpLabelEl.textContent = 'LV ' + xpLevel;
  if (xpFillEl) xpFillEl.style.width = Math.min(100, Math.round(xp / xpNext * 100)) + '%';
  if (threatLabelEl) threatLabelEl.textContent = 'THREAT ' + threatTier();
}

