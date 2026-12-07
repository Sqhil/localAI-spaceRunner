/* Nova Runner - 05-meta.js
   Difficulty sectors, combo, achievements, daily seed, salvage & meta shop
   Loaded as a classic script; shares global scope with the other modules.
   Order matters: 05-meta.js must load after the files it depends on. */
'use strict';

// ---------- Difficulty sectors ----------
var SECTORS = [
  { at: 0,     name: 'AZURE DRIFT',    bg: 0x02030d, rate: 1.0 },
  { at: 1200,  name: 'CRIMSON REEF',   bg: 0x160309, rate: 1.2 },
  { at: 3500,  name: 'EMERALD NEBULA', bg: 0x03140a, rate: 1.45 },
  { at: 7000,  name: 'AMBER BELT',     bg: 0x150e02, rate: 1.7 },
  { at: 12000, name: 'VOID CORE',      bg: 0x0b0216, rate: 2.0 }
];
var sectorIdx = 0;
var targetBg = new THREE.Color(0x02030d);

function showBanner(text) {
  sectorBanner.textContent = text;
  sectorBanner.style.opacity = '1';
  setTimeout(function () { sectorBanner.style.opacity = '0'; }, 2400);
}

function checkSector() {
  var next = sectorIdx + 1;
  if (next < SECTORS.length && score >= SECTORS[next].at) {
    sectorIdx = next;
    var s = SECTORS[sectorIdx];
    targetBg.set(s.bg);
    sectorLabelEl.textContent = s.name;
    showBanner('\u25C6 SECTOR ' + (sectorIdx + 1) + ' \u2014 ' + s.name + ' \u25C6');
    sfx.sector();
    toast('NEW SECTOR REACHED');
    // Capital ships guard sector 3 and sector 5.
    if (sectorIdx === 2 || sectorIdx === 4) bossDelay = 4;
    if (sectorIdx === 4) unlockAch('sector5');
  }
}

// ---------- Combo ----------
var comboCount = 0, comboTimer = 0;
function comboMult() { return 1 + Math.min(4, Math.floor(comboCount / 5)); }
function addCombo() {
  comboCount++;
  comboTimer = 3;
  var m = comboMult();
  if (m >= 2 && !flags['combo' + m]) {
    flags['combo' + m] = true;
    toast('COMBO x' + m + (m === 5 ? ' — MAX!' : ''), '#ff9de2');
  }
}
function breakCombo() {
  comboCount = 0; comboTimer = 0;
}

// ---------- Achievements ----------
var ACH_LIST = [
  { id: 'firstkill', name: 'FIRST BLOOD' },
  { id: 'kill100',   name: 'EXTERMINATOR' },
  { id: 'combo5',    name: 'COMBO MASTER' },
  { id: 'ring10',    name: 'RING RUNNER' },
  { id: 'sector5',   name: 'VOID WALKER' },
  { id: 'boss1',     name: 'CAPITAL HUNTER' },
  { id: 'pod1',      name: 'SALVAGER' },
  { id: 'daily1',    name: 'DAILY DEVOTE' }
];
var achUnlocked = {};
try { achUnlocked = JSON.parse(localStorage.getItem('novaRunnerAch') || '{}') || {}; } catch (e) { achUnlocked = {}; }
function unlockAch(id) {
  if (achUnlocked[id]) return;
  achUnlocked[id] = 1;
  try { localStorage.setItem('novaRunnerAch', JSON.stringify(achUnlocked)); } catch (e) {}
  for (var j = 0; j < ACH_LIST.length; j++) {
    if (ACH_LIST[j].id === id) toast('ACHIEVEMENT: ' + ACH_LIST[j].name, '#ffd700');
  }
  sfx.milestone();
  var cEl = document.getElementById('ach-count');
  if (cEl) cEl.textContent = achCount();
}
function achCount() {
  var n = 0;
  for (var i = 0; i < ACH_LIST.length; i++) if (achUnlocked[ACH_LIST[i].id]) n++;
  return n;
}

// ---------- Daily challenge seed ----------
// 'D' on the menu toggles a date-seeded run (same spawns for everyone that day).
var dailyMode = false;
var origRandom = Math.random;
function applyDailySeed() {
  if (!dailyMode) { Math.random = origRandom; return; }
  var d = new Date();
  var seedStr = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
  var seed = 7;
  for (var i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) | 0;
  seed = seed >>> 0;
  Math.random = function () {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

// ---------- Salvage & meta shop ----------
// Salvage is earned per run (score + kills + bosses) and spent between runs
// on permanent upgrades stored in localStorage.
var UPGRADES = [
  { key: 'hull',    name: 'HULL PLATING',  desc: '+1 max hull',         max: 3, base: 150 },
  { key: 'coolant', name: 'COOLANT SYS',   desc: '-15% weapon heat',    max: 3, base: 120 },
  { key: 'magnet',  name: 'SCRAP MAGNET',  desc: 'MAGNET PULL: drags in loot & pods',  max: 3, base: 100 },
  { key: 'rich',    name: 'SALVAGE RIG',   desc: '+25% salvage earned', max: 3, base: 200 }
];
var upLevels = { hull: 0, coolant: 0, magnet: 0, rich: 0 };
var salvage = 0;
try {
  salvage = parseInt(localStorage.getItem('novaRunnerSalvage') || '0', 10) || 0;
  var savedUps = JSON.parse(localStorage.getItem('novaRunnerUpgrades') || '{}');
  for (var uk in upLevels) {
    if (typeof savedUps[uk] === 'number') upLevels[uk] = Math.max(0, savedUps[uk] | 0);
  }
} catch (e) {}

function upCost(u) { return u.base * (upLevels[u.key] + 1); }
function saveMeta() {
  try {
    localStorage.setItem('novaRunnerSalvage', String(salvage));
    localStorage.setItem('novaRunnerUpgrades', JSON.stringify(upLevels));
  } catch (e) {}
}
function refreshSalvageLabels() {
  startSalvageEl.textContent = salvage;
  bankSalvageEl.textContent = salvage;
}
function renderShop() {
  shopListEl.innerHTML = '';
  for (var i = 0; i < UPGRADES.length; i++) {
    (function (u) {
      var lvl = upLevels[u.key];
      var row = document.createElement('div');
      row.className = 'shop-row';
      var info = document.createElement('span');
      info.innerHTML = u.name + ' <span class="lvl">LV ' + lvl + '/' + u.max + '</span> &mdash; ' + u.desc;
      row.appendChild(info);
      var btn = document.createElement('button');
      btn.className = 'shop-buy';
      if (lvl >= u.max) { btn.textContent = 'MAX'; btn.disabled = true; }
      else {
        var cost = upCost(u);
        btn.textContent = '\u25C6 ' + cost;
        btn.disabled = salvage < cost;
      }
      btn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      btn.addEventListener('click', function (e) { e.stopPropagation(); ensureAudio(); buyUpgrade(u.key); });
      row.appendChild(btn);
      shopListEl.appendChild(row);
    })(UPGRADES[i]);
  }
  refreshSalvageLabels();
}
function buyUpgrade(key) {
  var u = null;
  for (var i = 0; i < UPGRADES.length; i++) if (UPGRADES[i].key === key) u = UPGRADES[i];
  if (!u || upLevels[key] >= u.max) return;
  var cost = upCost(u);
  if (salvage < cost) { toast('NOT ENOUGH SALVAGE', '#ff5470'); return; }
  salvage -= cost;
  upLevels[key]++;
  saveMeta();
  renderShop();
  toast(u.name + ' LV ' + upLevels[key], '#ffd700');
  sfx.pickup(880);
}
refreshSalvageLabels();
renderShop();
var achEl0 = document.getElementById('ach-count');
if (achEl0) achEl0.textContent = achCount();
window.addEventListener('keydown', function (e) {
  if ((e.key === 'd' || e.key === 'D') && state !== STATE.PLAYING) {
    dailyMode = !dailyMode;
    applyDailySeed();
    toast(dailyMode ? 'DAILY RUN ARMED — SEEDED SPAWNS' : 'DAILY RUN OFF', '#7df9ff');
  }
  if (state === STATE.PLAYING && !paused) {
    if (e.key === '1') setWeapon(0);
    else if (e.key === '2') setWeapon(1);
    else if (e.key === '3') setWeapon(2);
    else if (e.key === 'q' || e.key === 'Q') setWeapon((weaponIdx + 1) % WEAPONS.length);
  }
});
var shareBtnEl = document.getElementById('share-btn');
if (shareBtnEl) {
  shareBtnEl.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  shareBtnEl.addEventListener('click', function (e) {
    e.stopPropagation();
    var txt = 'NOVA RUNNER DAILY ' + new Date().toISOString().slice(0, 10) + ' — SCORE ' + Math.floor(score);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt);
      toast('RESULT COPIED', '#ffd700');
    }
  });
}

