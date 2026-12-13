// main.js — boot, input, the cast/bite/fight state machine, HUD and panels.
// Painting lives in render.js; rules live in species/spots/gear/fight.
import { VIEW_W, CASTS_PER_DAY, START_COINS, clamp, lerp, fmtWeight } from './config.js';
import { makeRng } from './random.js';
import { SPECIES, RARITY_COLOR, rollSpecies } from './species.js';
import { SPOTS, TIMES, spotById, spotActivityHint, timeBiteFactor, timeIndexForCast } from './spots.js';
import { RODS, LINES, LURES, freshGear, equippedRod, equippedLine, equippedLure } from './gear.js';
import { createFight, stepFight, TENSION_GREEN, TENSION_RED } from './fight.js';
import { drawScene, drawFish, rodTipFor, hookedFishPos } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const rng = makeRng(params.get('seed') ?? 'moonlit-creel');
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');

const state = {
  phase: 'title', // title|idle|charging|castFly|waiting|bite|fight|catch|summary
  t: 0, timeIdx: 0, castsUsed: 0, spotId: 'reed',
  coins: START_COINS, coinsEarned: 0, creel: [], discovered: new Set(),
  gear: freshGear(), fight: null, lastCatch: null, lastCatchIsNew: false,
  bobber: { visible: false, x: 820, y: 514, dip: 0 },
  shadows: [], particles: [], ripples: [],
  castPower: 0, powerDir: 1, depth: 0.3, castDistanceM: 20,
  holding: false, nibbling: false, shake: 0, openPanel: null,
  biteAt: 0, biteEndsAt: 0, nibbleAt: 0, pendingRoll: null,
  flyFrom: null, flyTo: null, flyT: 0, reelClickAt: 0, shotMode: false,
};

const creelValue = () => state.creel.reduce((sum, c) => sum + c.value, 0);
const creelWeight = () => state.creel.reduce((sum, c) => sum + c.weightKg, 0);

// ------------------------------------------------------------------ HUD
function refreshHud() {
  const time = TIMES[state.timeIdx];
  $('clockLabel').textContent = `${time.icon} ${time.name}`;
  $('castsLabel').textContent = String(Math.max(0, CASTS_PER_DAY - state.castsUsed));
  $('spotLabel').textContent = spotById(state.spotId).name;
  $('coinsLabel').textContent = String(state.coins);
  $('creelLabel').textContent = `${state.creel.length} fish · ${creelValue()} coins`;
  $('activityBanner').textContent = `${time.name} — ${time.activity}`;
  document.querySelectorAll('.spotBtn').forEach((btn) => {
    const spot = spotById(btn.dataset.spot);
    btn.classList.toggle('active', spot.id === state.spotId);
    btn.querySelector('span').textContent =
      `${spotActivityHint(spot, state.timeIdx)} · depth ${Math.round(spot.depth * 100)}%`;
  });
}

function buildSpotButtons() {
  const bar = $('spotBar');
  SPOTS.forEach((spot, i) => {
    const btn = document.createElement('button');
    btn.className = 'spotBtn';
    btn.dataset.spot = spot.id;
    btn.innerHTML = `<b>${i + 1}. ${spot.name}</b><span></span>`;
    btn.title = spot.blurb;
    btn.addEventListener('click', () => selectSpot(spot.id));
    bar.appendChild(btn);
  });
}

function selectSpot(spotId) {
  if (state.phase !== 'idle' && state.phase !== 'title') return;
  state.spotId = spotId;
  sfx.uiClick();
  refreshHud();
  toast(`${spotById(spotId).name} — ${spotById(spotId).blurb}`);
}

let toastTimer = 0;
function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ------------------------------------------------------------------ panels
function showPanel(name) {
  state.openPanel = name;
  $('shopPanel').classList.toggle('hidden', name !== 'shop');
  $('logPanel').classList.toggle('hidden', name !== 'log');
  if (name === 'shop') renderShop();
  if (name === 'log') renderLog();
  // Catch card shifts left when the log sits beside it.
  $('catchPanel').style.left = name === 'log' && state.phase === 'catch' ? '36%' : '50%';
}

function gearSection(title, items, kind, cols = 2) {
  const rows = items.map((item) => {
    const owned = state.gear.owned[kind].includes(item.id);
    const equipped = state.gear[kind] === item.id;
    const stats = kind === 'rod'
      ? `cast ×${item.castPower} · hook ${item.hookWindow}s · reel ${item.reelRate} m/s`
      : kind === 'line'
        ? `tolerance ×${item.tolerance} · red grace ${item.redGrace}s`
        : `${item.group} ×${item.groupBonus} · bites ×${item.biteBonus}`;
    const label = equipped ? 'Equipped ✓' : owned ? 'Equip' : `Buy · ${item.price} 🪙`;
    const disabled = equipped || (!owned && state.coins < item.price);
    return `<div class="shopItem ${equipped ? 'equipped' : ''}">
      <div class="info" title="${item.blurb}"><b>${item.name}</b><span>${item.blurb}</span><span>${stats}</span></div>
      <button data-kind="${kind}" data-id="${item.id}" ${disabled ? 'disabled' : ''}>${label}</button>
    </div>`;
  }).join('');
  return `<h3>${title}</h3><div class="shopGrid ${cols > 2 ? `cols${cols}` : ''}">${rows}</div>`;
}

function renderShop() {
  $('shopPanel').innerHTML = `
    <h2>🛒 Tackle Shop</h2>
    <div>Coins: <b style="color:#ffd98a">${state.coins} 🪙</b> ·
      Creel: ${state.creel.length} fish worth <b style="color:#ffd98a">${creelValue()} 🪙</b></div>
    <div class="row"><button id="sellAllShop" class="primary" ${state.creel.length ? '' : 'disabled'}>
      Sell all fish · +${creelValue()} 🪙</button>
      <button id="closeShop">Close (Esc)</button></div>
    ${gearSection('Rods — cast power & hook window', RODS, 'rod', 3)}
    ${gearSection('Lines — tension tolerance', LINES, 'line', 3)}
    ${gearSection('Lures — attract species groups', LURES, 'lure', 4)}`;
  $('sellAllShop').addEventListener('click', () => { sellAll(); renderShop(); });
  $('closeShop').addEventListener('click', () => showPanel(null));
  $('shopPanel').querySelectorAll('button[data-kind]').forEach((btn) => {
    btn.addEventListener('click', () => buyOrEquip(btn.dataset.kind, btn.dataset.id));
  });
}

function buyOrEquip(kind, id) {
  const list = { rod: RODS, line: LINES, lure: LURES }[kind];
  const item = list.find((g) => g.id === id);
  if (!state.gear.owned[kind].includes(id)) {
    if (state.coins < item.price) return;
    state.coins -= item.price;
    state.gear.owned[kind].push(id);
    sfx.coin();
    toast(`Bought ${item.name}!`);
  } else {
    sfx.uiClick();
  }
  state.gear[kind] = id;
  refreshHud();
  renderShop();
}

function sellAll() {
  if (!state.creel.length) return;
  const value = creelValue();
  state.coins += value;
  state.coinsEarned += value;
  state.creel = [];
  sfx.coin();
  toast(`Sold the creel for ${value} coins 🪙`);
  refreshHud();
}

function renderLog() {
  const rows = state.creel.length
    ? state.creel.map((c) => `<div class="logRow">
        <span style="color:${RARITY_COLOR[c.rarity]}">${c.name}</span>
        <span>${fmtWeight(c.weightKg)} · ${c.value} 🪙</span></div>`).join('')
    : '<div class="logRow"><span>Creel is empty — go catch something.</span></div>';
  const speciesRows = SPECIES.map((s) => {
    const found = state.discovered.has(s.id);
    return `<div class="${found ? '' : 'missing'}">${found ? '✓' : '?'} ${found ? s.name : 'Unknown fish'}</div>`;
  }).join('');
  $('logPanel').innerHTML = `
    <h2>📖 Creel & Species Log</h2>
    <h3>Today's catch — ${state.creel.length} fish</h3>
    ${rows}
    <div class="logTotals">Total weight ${creelWeight().toFixed(2)} kg ·
      total value ${creelValue()} 🪙<br>
      Coins in pocket ${state.coins} 🪙 · earned today ${state.coinsEarned} 🪙</div>
    <div class="row"><button id="sellAllLog" class="primary" ${state.creel.length ? '' : 'disabled'}>
      Sell all · +${creelValue()} 🪙</button>
      <button id="closeLog">Close (Esc)</button></div>
    <h3>Species discovered ${state.discovered.size} / ${SPECIES.length}</h3>
    <div class="speciesGrid">${speciesRows}</div>`;
  $('sellAllLog').addEventListener('click', () => { sellAll(); renderLog(); });
  $('closeLog').addEventListener('click', () => showPanel(null));
}

// ------------------------------------------------------------------ casting
function pressAction() {
  if (state.openPanel || state.shotMode) return;
  if (state.phase === 'idle') {
    state.phase = 'charging';
    state.castPower = 0;
    state.powerDir = 1;
  } else if (state.phase === 'waiting') {
    // Struck too soon: the fish spooks.
    toast('Too soon! The fish spooked… 🐟💨');
    sfx.splash();
    splashAt(state.bobber.x, state.bobber.y, 14);
    endCast();
  } else if (state.phase === 'bite') {
    hookFish();
  } else if (state.phase === 'fight') {
    state.holding = true;
  }
}

function releaseAction() {
  if (state.phase === 'charging') castLine();
  state.holding = false;
}

function castLine() {
  const spot = spotById(state.spotId);
  const rod = equippedRod(state.gear);
  const power = state.castPower;
  const sweet = power >= 62 && power <= 86;
  state.castDistanceM = clamp((9 + (power / 100) * 21) * rod.castPower, 8, 34);
  state.depth = clamp(spot.depth * 0.55 + (power / 100) * 0.55 + (sweet ? 0.06 : 0), 0.05, 1);
  const targetX = clamp(560 + (power / 100) * 520 * rod.castPower * (0.7 + spot.castX * 0.45), 580, 1150);
  state.flyFrom = rodTipFor(state);
  state.flyTo = { x: targetX, y: 500 + state.depth * 46 };
  state.flyT = 0;
  state.bobber.visible = true;
  state.phase = 'castFly';
  sfx.castWhoosh();
  if (sweet) toast('Sweet-spot cast! 🎯');
  else if (power > 93) toast('Overpowered — big splash!');
}

function landBobber() {
  state.bobber.x = state.flyTo.x;
  state.bobber.y = state.flyTo.y;
  state.bobber.dip = 0;
  state.phase = 'waiting';
  sfx.plop();
  splashAt(state.bobber.x, state.bobber.y, 12);
  addRipple(state.bobber.x, state.bobber.y + 6, 10);
  const spot = spotById(state.spotId);
  const lure = equippedLure(state.gear);
  const biteSpeed = spot.biteRate * timeBiteFactor(state.timeIdx) * lure.biteBonus;
  const delay = rng.range(2.6, 6.2) / biteSpeed * (state.castPower > 93 ? 1.5 : 1);
  state.biteAt = state.t + delay;
  state.nibbleAt = state.t + delay * rng.range(0.35, 0.6);
  state.nibbling = false;
  spawnWaitingShadows();
}

function spawnWaitingShadows() {
  state.shadows = [];
  const count = rng.int(2, 3);
  for (let i = 0; i < count; i++) {
    const roll = rollSpecies(rng, state.spotId, state.timeIdx, state.depth, equippedLure(state.gear));
    state.shadows.push({
      x: state.bobber.x + rng.range(-260, 260), y: state.bobber.y + rng.range(38, 110),
      size: clamp(46 + roll.lengthCm * 1.3, 56, 150), dir: rng.chance(0.5) ? 1 : -1,
      species: roll.species, phase: rng.range(0, 6), alpha: 0.5,
    });
  }
}

function startBite() {
  state.pendingRoll = rollSpecies(rng, state.spotId, state.timeIdx, state.depth, equippedLure(state.gear));
  state.phase = 'bite';
  state.biteEndsAt = state.t + equippedRod(state.gear).hookWindow;
  state.bobber.dip = 17;
  state.nibbling = false;
  sfx.bite();
  splashAt(state.bobber.x, state.bobber.y, 16);
  addRipple(state.bobber.x, state.bobber.y + 8, 16);
}

function hookFish() {
  state.fight = createFight(rng, state.pendingRoll, state.gear, state.castDistanceM);
  state.phase = 'fight';
  state.holding = false;
  state.bobber.visible = false;
  state.shadows = [];
  sfx.hook();
  const p = hookedFishPos(state);
  splashAt(p.x, p.y, 22);
  toast(`Hooked a ${state.fight.species.name}!`);
}

function landCatch() {
  const f = state.fight;
  const record = {
    speciesId: f.species.id, name: f.species.name, rarity: f.species.rarity,
    lengthCm: f.lengthCm, weightKg: f.weightKg, value: f.value,
  };
  state.lastCatchIsNew = !state.discovered.has(f.species.id);
  state.discovered.add(f.species.id);
  state.creel.push(record);
  state.lastCatch = record;
  state.phase = 'catch';
  state.shake = 5;
  sfx.splash();
  sfx.catchJingle();
  splashAt(486, 512, 34);
  showCatchCard(record);
  refreshHud();
}

function showCatchCard(record) {
  const species = SPECIES.find((s) => s.id === record.speciesId);
  $('catchRarity').textContent = record.rarity;
  $('catchRarity').style.color = RARITY_COLOR[record.rarity];
  $('catchName').textContent = record.name;
  $('newBadge').classList.toggle('hidden', !state.lastCatchIsNew);
  $('catchStats').innerHTML = `
    <div><b>${fmtWeight(record.weightKg)}</b><span>weight</span></div>
    <div><b>${Math.round(record.lengthCm)} cm</b><span>length</span></div>
    <div><b>${record.value} 🪙</b><span>value</span></div>
    <div><b>${state.creel.length}</b><span>in creel</span></div>`;
  const art = $('catchArt').getContext('2d');
  art.clearRect(0, 0, 840, 380);
  const glow = art.createRadialGradient(420, 190, 20, 420, 190, 330);
  glow.addColorStop(0, 'rgba(255,210,130,0.35)');
  glow.addColorStop(1, 'rgba(255,210,130,0)');
  art.fillStyle = glow;
  art.fillRect(0, 0, 840, 380);
  drawFish(art, 420, 196, clamp(300 + record.lengthCm * 4.4, 340, 640), species, 1, state.t);
  $('catchPanel').classList.remove('hidden');
}

function closeCatch(sellNow) {
  if (sellNow && state.lastCatch) {
    state.creel = state.creel.filter((c) => c !== state.lastCatch);
    state.coins += state.lastCatch.value;
    state.coinsEarned += state.lastCatch.value;
    sfx.coin();
    toast(`Sold ${state.lastCatch.name} for ${state.lastCatch.value} coins 🪙`);
  }
  $('catchPanel').classList.add('hidden');
  showPanel(null);
  endCast();
}

function endCast() {
  state.fight = null;
  state.bobber.visible = false;
  state.shadows = [];
  state.nibbling = false;
  state.holding = false;
  state.castsUsed++;
  state.timeIdx = timeIndexForCast(state.castsUsed, CASTS_PER_DAY);
  if (state.castsUsed >= CASTS_PER_DAY) {
    showSummary();
  } else {
    state.phase = 'idle';
  }
  refreshHud();
}

function showSummary() {
  state.phase = 'summary';
  const best = state.creel.reduce((a, c) => (!a || c.value > a.value ? c : a), null);
  const dayWorth = state.coinsEarned + creelValue();
  const score = dayWorth + state.discovered.size * 25 + state.creel.length * 10;
  let bestDay = 0;
  try {
    bestDay = Number(localStorage.getItem('moonlit-creel-best') || 0);
    if (score > bestDay) {
      bestDay = score;
      localStorage.setItem('moonlit-creel-best', String(score));
    }
  } catch { /* storage unavailable: score still shows */ }
  $('summaryBody').innerHTML = `
    Fish in creel: <b>${state.creel.length}</b> (${creelWeight().toFixed(2)} kg)<br>
    Coins earned selling: <b>${state.coinsEarned} 🪙</b> ·
    creel still worth <b>${creelValue()} 🪙</b><br>
    The day was worth <b>${dayWorth} coins</b><br>
    Best fish: <b>${best ? `${best.name} (${fmtWeight(best.weightKg)}, ${best.value} 🪙)` : '—'}</b><br>
    Species discovered: <b>${state.discovered.size} / ${SPECIES.length}</b>`;
  $('summaryScore').textContent = `Score ${score} · Best ${bestDay}`;
  $('summaryPanel').classList.remove('hidden');
}

function restartDay() {
  state.castsUsed = 0;
  state.timeIdx = 0;
  state.coins = START_COINS;
  state.coinsEarned = 0;
  state.creel = [];
  state.gear = freshGear();
  state.phase = 'idle';
  $('summaryPanel').classList.add('hidden');
  showPanel(null);
  refreshHud();
  toast('A new dawn on the lake 🌅');
}

// ------------------------------------------------------------------ effects
function splashAt(x, y, count) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + rng.range(-16, 16), y, vx: rng.range(-90, 90), vy: rng.range(-230, -60),
      life: rng.range(0.4, 0.85), maxLife: 0.85, size: rng.range(1.8, 4.2),
      color: rng.chance(0.3) ? '#ffe9bd' : '#cfe8ff', grav: 620,
    });
  }
}
function addRipple(x, y, r) {
  state.ripples.push({ x, y, r, alpha: 0.5 });
}

// ------------------------------------------------------------------ update
function update(dt) {
  state.t += dt;
  state.shake = Math.max(0, state.shake - dt * 14);

  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.grav || 0) * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const r of state.ripples) { r.r += dt * 46; r.alpha -= dt * 0.5; }
  state.ripples = state.ripples.filter((r) => r.alpha > 0);

  // Ambient / waiting fish shadows cruise and circle the bobber.
  for (const s of state.shadows) {
    const targetX = state.phase === 'waiting' || state.phase === 'bite'
      ? state.bobber.x + Math.sin(state.t * 0.8 + s.phase) * 90
      : s.x + s.dir * 26 * dt;
    s.dir = targetX >= s.x ? 1 : -1;
    s.x += clamp(targetX - s.x, -42 * dt, 42 * dt) + (state.phase === 'waiting' ? 0 : s.dir * 20 * dt);
    if (s.x > VIEW_W + 90) s.x = 470;
    if (s.x < 440) s.x = VIEW_W + 60;
    s.y += Math.sin(state.t * 1.7 + s.phase) * 7 * dt;
  }

  if (state.phase === 'charging') {
    state.castPower += state.powerDir * dt * 88;
    if (state.castPower >= 100) { state.castPower = 100; state.powerDir = -1; }
    if (state.castPower <= 0) { state.castPower = 0; state.powerDir = 1; }
  } else if (state.phase === 'castFly') {
    state.flyT += dt / 0.72;
    const k = clamp(state.flyT, 0, 1);
    state.bobber.x = lerp(state.flyFrom.x, state.flyTo.x, k);
    state.bobber.y = lerp(state.flyFrom.y, state.flyTo.y, k) - Math.sin(k * Math.PI) * 150;
    if (state.flyT >= 1) landBobber();
  } else if (state.phase === 'waiting') {
    if (!state.nibbling && state.t >= state.nibbleAt) {
      state.nibbling = true;
      state.bobber.dip = 5;
      sfx.nibble();
      addRipple(state.bobber.x, state.bobber.y + 7, 8);
    }
    if (state.nibbling) state.bobber.dip = 4 + Math.sin(state.t * 9) * 3;
    if (state.t >= state.biteAt) startBite();
  } else if (state.phase === 'bite') {
    state.bobber.dip = 15 + Math.sin(state.t * 16) * 4;
    if (state.t >= state.biteEndsAt) {
      toast('Too late — it spat the hook! 🐟');
      sfx.splash();
      endCast();
    }
  } else if (state.phase === 'fight' && state.fight) {
    const event = stepFight(state.fight, state.holding, dt);
    if (state.holding && state.t >= state.reelClickAt) {
      sfx.reelClick();
      state.reelClickAt = state.t + 0.11;
    }
    if (event === 'surge-start') {
      sfx.surge();
      state.shake = 4;
      const p = hookedFishPos(state);
      splashAt(p.x, p.y, 16);
    } else if (event === 'caught') {
      landCatch();
    } else if (event === 'snapped') {
      sfx.snap();
      toast(`💥 Line snapped! The ${state.fight.species.name} is gone…`);
      endCast();
    } else if (event === 'escaped') {
      sfx.splash();
      toast(`Slack line — the ${state.fight.species.name} slipped the hook…`);
      endCast();
    }
  }
}

// ------------------------------------------------------------------ prompt/meters
function refreshActionPanel() {
  const f = state.fight;
  const fighting = state.phase === 'fight' && f;
  $('actionPanel').classList.toggle('fightMode', !!fighting);
  $('actionPanel').style.visibility = state.openPanel === 'shop' ? 'hidden' : 'visible';
  $('activityBanner').style.visibility = state.openPanel === 'shop' ? 'hidden' : 'visible';
  $('fightWrap').classList.toggle('hidden', !fighting);
  $('powerWrap').classList.toggle('hidden', fighting);
  $('fightCue').classList.toggle('hidden', !fighting);
  $('powerFill').style.width = `${state.castPower}%`;
  $('depthLabel').textContent = state.phase === 'idle'
    ? `spot depth ${Math.round(spotById(state.spotId).depth * 100)}% · ${equippedRod(state.gear).name}`
    : `cast depth ${Math.round(state.depth * 100)}% · ${state.castDistanceM.toFixed(0)} m`;

  let prompt = '';
  let sub = '';
  if (state.phase === 'title') { prompt = 'Welcome to the lake'; sub = 'Press Start when you are ready.'; }
  else if (state.phase === 'idle') {
    prompt = 'Hold Space or mouse to charge your cast';
    sub = `${spotById(state.spotId).name}: ${spotActivityHint(spotById(state.spotId), state.timeIdx)} · lure ${equippedLure(state.gear).name}`;
  } else if (state.phase === 'charging') {
    prompt = 'Release in the pale sweet spot!';
    sub = `Power ${Math.round(state.castPower)}% — deeper casts reach deeper fish.`;
  } else if (state.phase === 'castFly') { prompt = 'Cast away…'; sub = ''; }
  else if (state.phase === 'waiting') {
    prompt = state.nibbling ? 'Nibbles… wait for the plunge' : 'Watch the bobber…';
    sub = 'Strike only when it plunges with a “!” — too early spooks the fish.';
  } else if (state.phase === 'bite') {
    prompt = 'STRIKE! Press Space / click!';
    sub = `Hook window ${equippedRod(state.gear).hookWindow}s (${equippedRod(state.gear).name})`;
  } else if (fighting) {
    prompt = `${f.species.name} — ${fmtWeight(f.weightKg)}`;
    sub = 'Hold to reel · release on SURGE! · keep tension green, never slack.';
    $('tensionMarker').style.left = `calc(${clamp(f.tension, 0, 100)}% - 2px)`;
    $('tensionLabel').textContent = f.tension > TENSION_RED
      ? '⚠ ABOUT TO SNAP!' : f.tension < 11 ? '⚠ TOO SLACK!'
        : f.tension >= TENSION_GREEN[0] && f.tension <= TENSION_GREEN[1] ? 'green — tiring it fast' : 'keep it green';
    $('staminaFill').style.width = `${clamp((f.stamina / f.staminaMax) * 100, 0, 100)}%`;
    $('staminaLabel').textContent = f.stamina / f.staminaMax < 0.3 ? 'tiring…' : '';
    $('distanceFill').style.width = `${clamp((1 - f.distance / 36) * 100, 0, 100)}%`;
    $('distanceLabel').textContent = `${f.distance.toFixed(1)} m`;
    const cue = $('fightCue');
    cue.textContent = f.surging ? '⚡ SURGE! GIVE LINE!' : f.stamina / f.staminaMax < 0.3 ? 'tiring… reel now!' : '';
    cue.classList.toggle('surge', f.surging);
  } else if (state.phase === 'catch') {
    prompt = 'Landed! 🎉';
    sub = 'Keep it in the creel or sell it now.';
  } else if (state.phase === 'summary') {
    prompt = 'Night has fallen 🌙';
    sub = 'See what the day was worth.';
  }
  if ($('promptText').textContent !== prompt) $('promptText').textContent = prompt;
  if ($('promptSub').textContent !== sub) $('promptSub').textContent = sub;
}

// ------------------------------------------------------------------ input
function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  $('stage').style.transform = `scale(${scale})`;
}
addEventListener('resize', fitStage);

addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) pressAction();
  } else if (e.key >= '1' && e.key <= '4') {
    selectSpot(SPOTS[Number(e.key) - 1].id);
  } else if (e.key === 's' || e.key === 'S') {
    if (state.phase === 'idle') showPanel(state.openPanel === 'shop' ? null : 'shop');
  } else if (e.key === 'l' || e.key === 'L') {
    if (state.phase === 'idle' || state.phase === 'catch') {
      showPanel(state.openPanel === 'log' ? null : 'log');
    }
  } else if (e.key === 'm' || e.key === 'M') {
    toggleMute();
  } else if (e.key === 'Escape') {
    showPanel(null);
  }
});
addEventListener('keyup', (e) => {
  if (e.code === 'Space') releaseAction();
});
canvas.addEventListener('mousedown', pressAction);
addEventListener('mouseup', releaseAction);
$('actionPanel').addEventListener('mousedown', pressAction);

function toggleMute() {
  setMuted(!isMuted());
  $('muteBtn').textContent = isMuted() ? '🔇' : '🔊';
}
$('muteBtn').addEventListener('click', toggleMute);
$('shopBtn').addEventListener('click', () => {
  if (state.phase === 'idle') showPanel(state.openPanel === 'shop' ? null : 'shop');
});
$('logBtn').addEventListener('click', () => {
  if (state.phase === 'idle' || state.phase === 'catch') {
    showPanel(state.openPanel === 'log' ? null : 'log');
  }
});
$('startBtn').addEventListener('click', () => {
  $('titlePanel').classList.add('hidden');
  state.phase = 'idle';
  sfx.uiClick();
  toast('Dawn — predators hunt the first light 🌅');
  refreshHud();
});
$('keepBtn').addEventListener('click', () => closeCatch(false));
$('sellNowBtn').addEventListener('click', () => closeCatch(true));
$('restartBtn').addEventListener('click', restartDay);

// ------------------------------------------------------------------ boot
buildSpotButtons();
fitStage();
try {
  const best = Number(localStorage.getItem('moonlit-creel-best') || 0);
  if (best > 0) $('bestDayLabel').textContent = `Best day score: ${best}`;
} catch { /* no storage */ }

// Ambient shadows so the title lake is alive.
state.shadows = [0, 1, 2].map((i) => ({
  x: 620 + i * 190, y: 560 + i * 42, size: 84 + i * 22, dir: i % 2 ? -1 : 1,
  species: SPECIES[i * 3 + 1], phase: i * 2.1, alpha: 0.42,
}));

const shotName = params.get('shot');
if (shotName && applyShot(state, shotName, rng)) {
  state.shotMode = true;
  $('titlePanel').classList.add('hidden');
  if (state.phase === 'catch' && state.lastCatch) showCatchCard(state.lastCatch);
  showPanel(state.openPanel);
  refreshHud();
  refreshActionPanel();
} else {
  refreshHud();
}

let lastFrame = performance.now();
function frame(now) {
  const dt = clamp((now - lastFrame) / 1000, 0, 0.05);
  lastFrame = now;
  if (!state.shotMode) update(dt);
  drawScene(ctx, state);
  refreshActionPanel();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
