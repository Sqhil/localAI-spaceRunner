/* Nova Runner - 01-core.js
   DOM refs, audio engine, toasts, Three.js scene, starfield
   Loaded as a classic script; shares global scope with the other modules.
   Order matters: 01-core.js must load after the files it depends on. */
'use strict';


// ---------- DOM ----------
var scoreEl = document.getElementById('score');
var speedEl = document.getElementById('speed');
var sectorLabelEl = document.getElementById('sector-label');
var hullLabelEl = document.getElementById('hull-label');
var powerupsEl = document.getElementById('powerups');
var comboLabelEl = document.getElementById('combo-label');
var heatFillEl = document.getElementById('heat-fill');
var heatLabelEl = document.getElementById('heat-label');
var hitFlashEl = document.getElementById('hit-flash');
var toastBoxEl = document.getElementById('toast-box');
var muteBtn = document.getElementById('mute-btn');
var fireBtn = document.getElementById('fire-btn');
var sectorBanner = document.getElementById('sector-banner');
var startScreen = document.getElementById('start-screen');
var gameOverScreen = document.getElementById('game-over-screen');
var pauseOverlay = document.getElementById('pause-overlay');
var finalScoreEl = document.getElementById('final-score');
var bestScoreEl = document.getElementById('best-score');
var finalSectorEl = document.getElementById('final-sector');
var runStatsEl = document.getElementById('run-stats');
var diffBtns = document.querySelectorAll('.diff-btn');
var bossWrapEl = document.getElementById('boss-wrap');
var bossBarFillEl = document.getElementById('boss-bar-fill');
var shopListEl = document.getElementById('shop-list');
var finalSalvageEl = document.getElementById('final-salvage');
var bankSalvageEl = document.getElementById('bank-salvage');
var startSalvageEl = document.getElementById('start-salvage');

// ---------- Audio (WebAudio, no files needed) ----------
var audioCtx = null, masterGain = null;
var muted = false;
try { muted = localStorage.getItem('novaRunnerMuted') === '1'; } catch (e) {}

function ensureAudio() {
  if (!audioCtx) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = muted ? 0 : 1;
    masterGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function toneAt(freq, when, dur, type, vol, slideTo) {
  if (!audioCtx || !masterGain) return;
  var osc = audioCtx.createOscillator();
  var gain = audioCtx.createGain();
  osc.type = type || 'square';
  osc.frequency.setValueAtTime(freq, when);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), when + dur);
  gain.gain.setValueAtTime(vol || 0.12, when);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(gain); gain.connect(masterGain);
  osc.start(when); osc.stop(when + dur + 0.02);
}

function playTone(freq, dur, type, vol, slideTo) {
  if (!audioCtx) return;
  toneAt(freq, audioCtx.currentTime, dur, type, vol, slideTo);
}

// ----- Procedural ambient music -----
var musicNext = 0, musicStep = 0;
var PENTA = [0, 3, 5, 7, 10];                    // minor pentatonic
var SECTOR_TRANSPOSE = [0, -3, 2, 5, -5];       // per sector
function tickMusic() {
  if (!audioCtx || muted || state !== STATE.PLAYING || paused) { musicNext = 0; return; }
  var now = audioCtx.currentTime;
  if (musicNext === 0) musicNext = now + 0.1;
  // If the tab was throttled or backgrounded, the scheduler falls far behind and
  // would dump a burst of past-due notes at once (the background buzz). Clamp it.
  if (musicNext < now) musicNext = now + 0.05;
  var transpose = SECTOR_TRANSPOSE[sectorIdx] || 0;
  while (musicNext < now + 0.25) {
    var semi = transpose + PENTA[musicStep % 5] + (Math.floor(musicStep / 5) % 2 ? 12 : 0);
    toneAt(220 * Math.pow(2, semi / 12), musicNext, 0.22, 'triangle', 0.032);
    if (musicStep % 8 === 0) {
      toneAt(110 * Math.pow(2, transpose / 12), musicNext, 0.5, 'sine', 0.05);
    }
    musicNext += 0.22;
    musicStep++;
  }
}

var engineOsc = null, engineGain = null;
function startEngine() {
  if (!audioCtx || engineOsc) return;
  engineOsc = audioCtx.createOscillator();
  engineGain = audioCtx.createGain();
  var engineFilter = audioCtx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 160; // smooths the raw sawtooth buzz into a soft rumble
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.setValueAtTime(48, audioCtx.currentTime);
  engineGain.gain.setValueAtTime(0.0, audioCtx.currentTime);
  engineGain.gain.linearRampToValueAtTime(0.05, audioCtx.currentTime + 0.5);
  engineOsc.connect(engineFilter); engineFilter.connect(engineGain); engineGain.connect(masterGain);
  engineOsc.start();
}
function stopEngine() {
  if (!engineOsc) return;
  try {
    engineGain.gain.linearRampToValueAtTime(0.0001, audioCtx.currentTime + 0.3);
    engineOsc.stop(audioCtx.currentTime + 0.35);
  } catch (e) {}
  engineOsc = null; engineGain = null;
}

var sfx = {
  pass:      function () { playTone(880, 0.08, 'square', 0.06, 1320); },
  milestone: function () { playTone(523, 0.1, 'triangle', 0.1, 1046); setTimeout(function(){ playTone(784, 0.12, 'triangle', 0.1, 1568); }, 100); },
  laser:     function () { playTone(1250, 0.12, 'square', 0.07, 320); },
  kill:      function () { playTone(220, 0.2, 'sawtooth', 0.13, 55); playTone(660, 0.1, 'square', 0.06, 990); },
  graze:     function () { playTone(1500, 0.06, 'sine', 0.06, 2100); },
  ring:      function () { playTone(880, 0.12, 'triangle', 0.1, 1760); setTimeout(function(){ playTone(1320, 0.15, 'triangle', 0.09, 1980); }, 90); },
  shieldHit: function () { playTone(300, 0.3, 'sawtooth', 0.2, 80); playTone(1200, 0.15, 'sine', 0.08, 2400); },
  sector:    function () { playTone(392, 0.15, 'triangle', 0.1); setTimeout(function(){ playTone(523, 0.15, 'triangle', 0.1); }, 120); setTimeout(function(){ playTone(784, 0.3, 'triangle', 0.11, 1046); }, 240); },
  pickup:    function (f) { playTone(f || 660, 0.09, 'triangle', 0.11, (f || 660) * 1.5); setTimeout(function(){ playTone((f || 660) * 1.5, 0.12, 'triangle', 0.1, (f || 660) * 2); }, 80); },
  enemyShot: function () { playTone(340, 0.1, 'sawtooth', 0.05, 140); },
  hitTick:   function () { playTone(500, 0.05, 'square', 0.05, 300); },
  bossHit:   function () { playTone(150, 0.08, 'square', 0.08, 95); },
  bossWarn:  function () { playTone(220, 0.3, 'sawtooth', 0.12, 110); setTimeout(function () { playTone(220, 0.3, 'sawtooth', 0.12, 110); }, 380); },
  bossDeath: function () {
    playTone(110, 0.9, 'sawtooth', 0.22, 30);
    playTone(55, 1.1, 'square', 0.2, 25);
    setTimeout(function () { playTone(330, 0.4, 'triangle', 0.12, 60); }, 200);
  },
  crash:     function () {
    playTone(220, 0.6, 'sawtooth', 0.25, 40);
    playTone(110, 0.8, 'square', 0.2, 30);
    if (!audioCtx) return;
    var len = audioCtx.sampleRate * 0.4;
    var buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = audioCtx.createBufferSource(); src.buffer = buf;
    var g = audioCtx.createGain(); g.gain.value = 0.25;
    src.connect(g); g.connect(masterGain); src.start();
  }
};

function toggleMute() {
  muted = !muted;
  muteBtn.innerHTML = muted ? '&#128263;' : '&#128266;';
  if (masterGain) masterGain.gain.value = muted ? 0 : 1;
  try { localStorage.setItem('novaRunnerMuted', muted ? '1' : '0'); } catch (e) {}
}
if (muted) muteBtn.innerHTML = '&#128263;';
muteBtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
muteBtn.addEventListener('click', function (e) { e.stopPropagation(); ensureAudio(); toggleMute(); });

// ---------- Toasts / achievements ----------
var flags = {};
function toast(msg, color) {
  var d = document.createElement('div');
  d.className = 'toast';
  if (color) { d.style.color = color; d.style.textShadow = '0 0 10px ' + color; }
  d.textContent = msg;
  toastBoxEl.appendChild(d);
  setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2100);
  while (toastBoxEl.children.length > 4) toastBoxEl.removeChild(toastBoxEl.firstChild);
}

// ---------- Three.js setup ----------
var scene = new THREE.Scene();
var bgColor = new THREE.Color(0x02030d);
scene.background = bgColor;
scene.fog = new THREE.Fog(0x02030d, 60, 220);
scene.fog.color = bgColor;

var camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 500);
var renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.id = 'game-canvas';
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0x8899ff, 0.55));
var keyLight = new THREE.DirectionalLight(0xffffff, 0.9);
keyLight.position.set(5, 10, 7);
scene.add(keyLight);
var rimLight = new THREE.DirectionalLight(0x3366ff, 0.4);
rimLight.position.set(-5, -3, -5);
scene.add(rimLight);

// ---------- Starfield ----------
var STAR_COUNT = 900;
var starGeo = new THREE.BufferGeometry();
var starPos = new Float32Array(STAR_COUNT * 3);
var SPREAD_X = 120, SPREAD_Y = 70, DEPTH = 400;
function seedStars() {
  for (var i = 0; i < STAR_COUNT; i++) {
    starPos[i * 3]     = (Math.random() - 0.5) * SPREAD_X;
    starPos[i * 3 + 1] = (Math.random() - 0.5) * SPREAD_Y;
    starPos[i * 3 + 2] = -Math.random() * DEPTH;
  }
}
seedStars();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
var stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, sizeAttenuation: true }));
scene.add(stars);

