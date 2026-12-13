// render.js — all canvas painting: sky, hills, water, pier, angler, fish,
// line and particles. The HUD/panels are DOM (main.js); this keeps the water
// itself readable. One exported entry: drawScene(ctx, state).
import { VIEW_W, VIEW_H, WATER_Y, PIER_Y, ANGLER_X, ROD_BASE, clamp, lerp } from './config.js';
import { TIMES } from './spots.js';

// Deterministic pseudo-random from an integer, for stars/shimmer placement.
function hash01(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function drawScene(ctx, state) {
  const time = TIMES[state.timeIdx];
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((hash01(state.t * 60) - 0.5) * state.shake, (hash01(state.t * 60 + 9) - 0.5) * state.shake);
  }
  drawSky(ctx, state, time);
  drawHills(ctx, state, time);
  drawWater(ctx, state, time);
  drawSpotScenery(ctx, state, time);
  drawShadows(ctx, state);
  if (state.fight && state.fight.status === 'active') drawHookedFish(ctx, state);
  drawPier(ctx, state, time);
  drawAngler(ctx, state);
  drawRodAndLine(ctx, state);
  drawBobber(ctx, state);
  drawRipplesAndParticles(ctx, state);
  drawFireflies(ctx, state, time);
  ctx.restore();
}

function drawSky(ctx, state, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, time.sky[0]);
  grad.addColorStop(0.62, time.sky[1]);
  grad.addColorStop(1, time.sky[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, WATER_Y + 2);

  if (time.dark > 0.25) { // stars fade in with darkness
    for (let i = 0; i < 130; i++) {
      const x = hash01(i * 3 + 1) * VIEW_W;
      const y = hash01(i * 3 + 2) * (WATER_Y - 90);
      const tw = 0.55 + 0.45 * Math.sin(state.t * 2 + i);
      ctx.globalAlpha = time.dark * tw * (0.35 + hash01(i) * 0.65);
      ctx.fillStyle = '#fff8e0';
      ctx.fillRect(x, y, hash01(i * 7) > 0.85 ? 2.4 : 1.4, 1.4);
    }
    ctx.globalAlpha = 1;
  }

  // Sun by day, moon by night, travelling across the sky.
  const cx = lerp(180, 1100, time.sun);
  const cy = WATER_Y - 60 - Math.sin(time.sun * Math.PI) * 230;
  const isMoon = state.timeIdx === 5 || state.timeIdx === 4;
  const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, isMoon ? 130 : 190);
  glow.addColorStop(0, isMoon ? 'rgba(240,240,210,0.5)' : 'rgba(255,190,90,0.55)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 200, cy - 200, 400, 400);
  ctx.beginPath();
  ctx.arc(cx, cy, isMoon ? 34 : 42, 0, Math.PI * 2);
  ctx.fillStyle = isMoon ? '#f4ecd2' : '#ffd98a';
  ctx.fill();
  if (isMoon) { // crescent shadow + craters
    ctx.beginPath();
    ctx.arc(cx + 15, cy - 7, 29, 0, Math.PI * 2);
    ctx.fillStyle = time.sky[0];
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Slow drifting cloud bands.
  ctx.fillStyle = 'rgba(255,240,225,0.13)';
  for (let i = 0; i < 6; i++) {
    const x = ((hash01(i * 13) * 1400 + state.t * (4 + i)) % 1500) - 110;
    const y = 46 + i * 44 + hash01(i * 5) * 20;
    for (let puff = 0; puff < 5; puff++) {
      ellipse(ctx, x + puff * 34 - 68, y + Math.sin(puff * 1.7 + i) * 6,
        34 + hash01(i * 9 + puff) * 30, 11 + hash01(i + puff) * 7);
    }
  }
}

function drawHills(ctx, state, time) {
  const layers = [
    { base: WATER_Y - 66, amp: 52, color: mixDark('#4a5a7d', time.dark), pines: false },
    { base: WATER_Y - 26, amp: 38, color: mixDark('#2c3d33', time.dark), pines: true },
  ];
  for (const layer of layers) {
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y + 2);
    for (let x = 0; x <= VIEW_W; x += 32) {
      const y = layer.base - Math.abs(Math.sin(x * 0.004 + layer.amp)) * layer.amp
        - Math.sin(x * 0.013 + layer.base) * 10;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(VIEW_W, WATER_Y + 2);
    ctx.closePath();
    ctx.fillStyle = layer.color;
    ctx.fill();
    if (layer.pines) {
      ctx.fillStyle = mixDark('#1d2c24', time.dark);
      for (let i = 0; i < 46; i++) {
        const x = hash01(i * 17 + 4) * VIEW_W;
        const y = layer.base - Math.abs(Math.sin(x * 0.004 + layer.amp)) * layer.amp + 6;
        const h = 22 + hash01(i * 3) * 30;
        pineTree(ctx, x, y, h);
      }
    }
  }
}

function pineTree(ctx, x, y, h) {
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x - h * 0.24, y);
  ctx.lineTo(x + h * 0.24, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - 1.5, y - 2, 3, 6);
}

function drawWater(ctx, state, time) {
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, VIEW_H);
  grad.addColorStop(0, time.water[0]);
  grad.addColorStop(0.35, time.water[1]);
  grad.addColorStop(1, '#050c16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, VIEW_W, VIEW_H - WATER_Y);

  // Reflection column under the sun/moon: broken shimmering dashes.
  const cx = lerp(180, 1100, time.sun);
  for (let row = 0; row < 26; row++) {
    const y = WATER_Y + 8 + row * 11;
    const spread = 26 + row * 7;
    for (let k = 0; k < 4; k++) {
      const seed = row * 31 + k * 7 + Math.floor(state.t * 2.2);
      const x = cx + (hash01(seed) - 0.5) * spread * 2;
      const w = 12 + hash01(seed + 1) * (18 + row * 1.6);
      ctx.globalAlpha = (0.5 - row * 0.013) * (0.5 + hash01(seed + 2) * 0.5);
      ctx.fillStyle = state.timeIdx >= 4 ? '#f6e3ae' : '#ffe9bd';
      ctx.fillRect(x - w / 2, y, w, 2.4);
    }
  }
  ctx.globalAlpha = 1;

  // Gentle moving wavelets across the whole surface.
  ctx.strokeStyle = 'rgba(220,240,255,0.13)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 34; i++) {
    const y = WATER_Y + 14 + hash01(i * 11) * 250;
    const x = (hash01(i * 7) * VIEW_W + state.t * (6 + hash01(i) * 10)) % (VIEW_W + 120) - 60;
    const w = 26 + hash01(i * 3) * 54;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w / 2, y - 3.5, x + w, y);
    ctx.stroke();
  }
  // Horizon light line.
  ctx.fillStyle = 'rgba(255,220,170,0.35)';
  ctx.fillRect(0, WATER_Y - 1, VIEW_W, 2);
}

function drawSpotScenery(ctx, state, time) {
  const dark = time.dark;
  if (state.spotId === 'reed' || state.spotId === 'lily') {
    // Reed clumps framing the right bank.
    ctx.strokeStyle = mixDark('#3d5c3a', dark);
    ctx.lineWidth = 3;
    for (let i = 0; i < 26; i++) {
      const x = 1060 + hash01(i * 7) * 210;
      const h = 90 + hash01(i * 3) * 110;
      const sway = Math.sin(state.t * 1.3 + i) * 5;
      ctx.beginPath();
      ctx.moveTo(x, VIEW_H);
      ctx.quadraticCurveTo(x + sway * 0.4, VIEW_H - h * 0.6, x + sway, VIEW_H - h);
      ctx.stroke();
      ctx.fillStyle = mixDark('#6b4a2c', dark);
      ellipse(ctx, x + sway, VIEW_H - h - 8, 4, 13);
    }
  }
  if (state.spotId === 'lily') {
    for (let i = 0; i < 15; i++) {
      const x = 560 + hash01(i * 19) * 620;
      const y = 500 + hash01(i * 23) * 170;
      const r = 20 + hash01(i * 5) * 26;
      ctx.fillStyle = mixDark(i % 3 ? '#2e6b46' : '#3a7d52', dark);
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.32, 0, 0.35, Math.PI * 2 - 0.35);
      ctx.lineTo(x, y);
      ctx.fill();
      if (i % 5 === 0) { // a pink lotus bloom
        ctx.fillStyle = '#f2a8c0';
        for (let p = -1; p <= 1; p++) ellipse(ctx, x + p * 7, y - 9 - Math.abs(p) * -3, 6, 10);
      }
    }
  }
  if (state.spotId === 'channel') {
    // Channel marker buoys bobbing in the deep water.
    for (const bx of [760, 1010]) {
      const by = 452 + Math.sin(state.t * 1.6 + bx) * 4;
      ctx.fillStyle = '#c84a3a';
      ctx.beginPath();
      ctx.moveTo(bx - 13, by + 12);
      ctx.lineTo(bx, by - 22);
      ctx.lineTo(bx + 13, by + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f6e3ae';
      ctx.fillRect(bx - 8, by - 2, 16, 5);
      rippleRing(ctx, bx, by + 14, 26 + Math.sin(state.t * 2 + bx) * 5, 0.25);
    }
  }
  if (state.spotId === 'pier') {
    // Old broken posts out in the water.
    ctx.fillStyle = mixDark('#4a3826', dark);
    for (const [px, ph] of [[640, 66], [700, 44], [980, 80]]) {
      ctx.fillRect(px, 520 - ph, 13, ph + 130);
      ctx.fillRect(px - 3, 520 - ph, 19, 7);
    }
  }
}

function drawPier(ctx, state, time) {
  const wood = mixDark('#6b4a2f', time.dark * 0.7);
  const woodDark = mixDark('#4a3220', time.dark * 0.7);
  // Support posts into the water.
  ctx.fillStyle = woodDark;
  for (const px of [40, 170, 330, 478]) ctx.fillRect(px, PIER_Y, 16, 150);
  // Deck planks with perspective edge.
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.moveTo(0, PIER_Y + 26);
  ctx.lineTo(516, PIER_Y - 6);
  ctx.lineTo(516, PIER_Y + 22);
  ctx.lineTo(0, PIER_Y + 58);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,18,8,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const x = i * 54;
    ctx.beginPath();
    ctx.moveTo(x, PIER_Y + 24 - i * 3.6);
    ctx.lineTo(x + 8, PIER_Y + 56 - i * 3.6);
    ctx.stroke();
  }
  // Lantern posts: warm glow pools on the deck and water.
  for (const lx of [86, 492]) {
    const ly = PIER_Y - (lx > 200 ? 118 : 96);
    ctx.fillStyle = woodDark;
    ctx.fillRect(lx - 4, ly, 8, PIER_Y - ly + 20);
    const flicker = 0.9 + Math.sin(state.t * 9 + lx) * 0.06 + Math.sin(state.t * 23 + lx) * 0.04;
    const glow = ctx.createRadialGradient(lx, ly - 12, 4, lx, ly - 12, 120 * flicker);
    glow.addColorStop(0, 'rgba(255,190,90,0.55)');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 130, ly - 140, 260, 280);
    ctx.fillStyle = '#2c1e10';
    ctx.fillRect(lx - 11, ly - 30, 22, 30);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(lx - 7, ly - 26, 14, 22);
    ctx.fillStyle = '#fff3d0';
    ellipse(ctx, lx, ly - 15, 4, 7);
  }
  // Creel basket beside the angler.
  ctx.fillStyle = mixDark('#8a6238', time.dark * 0.6);
  ctx.beginPath();
  ctx.moveTo(ANGLER_X - 78, PIER_Y - 2);
  ctx.lineTo(ANGLER_X - 70, PIER_Y - 42);
  ctx.lineTo(ANGLER_X - 26, PIER_Y - 42);
  ctx.lineTo(ANGLER_X - 18, PIER_Y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,24,10,0.6)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(ANGLER_X - 76 + i * 2, PIER_Y - 12 - i * 11);
    ctx.lineTo(ANGLER_X - 20 - i * 2, PIER_Y - 12 - i * 11);
    ctx.stroke();
  }
}

function drawAngler(ctx, state) {
  const x = ANGLER_X;
  const feet = PIER_Y - 4;
  const lean = state.fight ? clamp(state.fight.tension / 100, 0, 1) * 7 : 0;
  const bob = Math.sin(state.t * 1.8) * 1.6;
  ctx.fillStyle = '#26334d';
  // Legs and boots.
  ctx.fillRect(x - 15, feet - 58, 11, 58);
  ctx.fillRect(x + 5, feet - 58, 11, 58);
  ctx.fillRect(x - 18, feet - 7, 19, 7);
  ctx.fillRect(x + 3, feet - 7, 19, 7);
  // Coat body leaning into the fight.
  ctx.beginPath();
  ctx.moveTo(x - 21, feet - 52);
  ctx.quadraticCurveTo(x - 24 + lean, feet - 118 + bob, x - 4 + lean, feet - 126 + bob);
  ctx.quadraticCurveTo(x + 20 + lean, feet - 122 + bob, x + 19, feet - 52);
  ctx.closePath();
  ctx.fill();
  // Amber scarf accent.
  ctx.fillStyle = '#e08a3a';
  ctx.fillRect(x - 6 + lean, feet - 128 + bob, 20, 8);
  ctx.fillRect(x - 12 + lean, feet - 122 + bob, 7, 26 + Math.sin(state.t * 2.4) * 3);
  // Head and wide-brim hat.
  ctx.fillStyle = '#31415e';
  ctx.beginPath();
  ctx.arc(x + 5 + lean, feet - 140 + bob, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c2114';
  ellipse(ctx, x + 5 + lean, feet - 150 + bob, 27, 6);
  ctx.fillRect(x - 7 + lean, feet - 166 + bob, 24, 17);
  ctx.fillStyle = '#e08a3a';
  ctx.fillRect(x - 7 + lean, feet - 153 + bob, 24, 4);
  // Arm reaching to the rod grip.
  ctx.strokeStyle = '#26334d';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 12 + lean, feet - 112 + bob);
  ctx.lineTo(ROD_BASE.x - 4, ROD_BASE.y + 4);
  ctx.stroke();
}

// Rod tip bends with cast charge or fight tension; exported for line math.
export function rodTipFor(state) {
  let bend = 0;
  if (state.phase === 'charging') bend = state.castPower / 100;
  if (state.fight && state.fight.status === 'active') bend = clamp(state.fight.tension / 95, 0, 1.1);
  const back = state.phase === 'charging' ? bend * 90 : 0;
  return {
    x: ROD_BASE.x + 196 - back + bend * 26,
    y: ROD_BASE.y - 128 + bend * 74,
    bend,
  };
}

function drawRodAndLine(ctx, state) {
  const tip = rodTipFor(state);
  // Rod: tapered curve from grip through a bent mid-point to the tip.
  const midX = ROD_BASE.x + (tip.x - ROD_BASE.x) * 0.52;
  const midY = ROD_BASE.y + (tip.y - ROD_BASE.y) * 0.52 - 16 + tip.bend * 30;
  ctx.strokeStyle = '#3a2a18';
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(ROD_BASE.x - 26, ROD_BASE.y + 18);
  ctx.quadraticCurveTo(midX, midY, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(ROD_BASE.x + 30, ROD_BASE.y - 22);
  ctx.quadraticCurveTo(midX, midY, tip.x, tip.y);
  ctx.stroke();
  // Reel spool.
  ctx.fillStyle = '#c8a24a';
  ctx.beginPath();
  ctx.arc(ROD_BASE.x + 6, ROD_BASE.y + 14, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d4517';
  ctx.beginPath();
  ctx.arc(ROD_BASE.x + 6, ROD_BASE.y + 14, 4.5, 0, Math.PI * 2);
  ctx.fill();

  const target = lineTarget(state);
  if (!target) return;
  const tension = state.fight ? state.fight.tension : 12;
  const sag = state.fight ? lerp(26, 2, clamp(tension / 90, 0, 1)) : 44;
  ctx.strokeStyle = tension > 86 ? '#ff6a5a' : tension > 62 ? '#ffd76a' : 'rgba(240,246,255,0.85)';
  ctx.lineWidth = state.fight ? 2.2 : 1.6;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + target.x) / 2, (tip.y + target.y) / 2 + sag, target.x, target.y);
  ctx.stroke();
}

// Where the line ends: bobber, flying lure, or the hooked fish's mouth.
export function lineTarget(state) {
  if (state.fight && state.fight.status === 'active') {
    const p = hookedFishPos(state);
    return { x: p.x + p.size * 0.52 * p.dir, y: p.y - 4 }; // the mouth
  }
  if (state.bobber && state.bobber.visible) return { x: state.bobber.x, y: state.bobber.y - 8 };
  return null;
}

export function hookedFishPos(state) {
  const f = state.fight;
  const frac = clamp(f.distance / 34, 0.04, 1);
  const lunge = f.surging ? Math.sin(state.t * 14) * 10 : 0;
  return {
    x: lerp(540, 1085, frac) + lunge * f.direction,
    y: 474 + Math.sin(state.t * 3.1) * 11 - (f.surging ? 14 : 0),
    size: clamp(56 + f.lengthCm * 1.55, 70, 190),
    dir: f.direction >= 0 ? 1 : -1,
    angle: Math.sin(state.t * 5.2) * 0.16 + (f.surging ? -0.22 * f.direction : 0),
  };
}

function drawHookedFish(ctx, state) {
  const p = hookedFishPos(state);
  // Wake and splash rings around the fighting fish.
  rippleRing(ctx, p.x, p.y + p.size * 0.22, p.size * 0.62, 0.4);
  rippleRing(ctx, p.x, p.y + p.size * 0.22, p.size * 0.42 + Math.sin(state.t * 6) * 5, 0.55);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  drawFish(ctx, 0, 0, p.size, state.fight.species, p.dir, state.t);
  ctx.restore();
}

function drawShadows(ctx, state) {
  for (const s of state.shadows || []) {
    ctx.save();
    ctx.globalAlpha = s.alpha ?? 0.5;
    ctx.translate(s.x, s.y);
    drawFish(ctx, 0, 0, s.size, s.species, s.dir, state.t + s.phase, true);
    ctx.restore();
  }
}

// A species-shaped fish: body, tail, fins, pattern, gill and eye.
// size = body length in px. silhouette=true draws a dark underwater shadow.
export function drawFish(ctx, x, y, size, species, dir = 1, t = 0, silhouette = false) {
  const [body, belly, accent] = silhouette ? ['#0a1626', '#0a1626', '#0a1626'] : species.colors;
  const L = size;
  const H = size * 0.34;
  const wag = Math.sin(t * 7) * 0.14;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);

  // Tail fin (wagging).
  ctx.save();
  ctx.translate(-L * 0.46, 0);
  ctx.rotate(wag);
  ctx.fillStyle = accent;
  ctx.globalAlpha = silhouette ? 1 : 0.9;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-L * 0.22, -H * 0.72, -L * 0.26, -H * 0.8);
  ctx.quadraticCurveTo(-L * 0.16, 0, -L * 0.26, H * 0.8);
  ctx.quadraticCurveTo(-L * 0.22, H * 0.72, 0, 0);
  ctx.fill();
  ctx.restore();

  // Dorsal fin.
  ctx.fillStyle = accent;
  ctx.globalAlpha = silhouette ? 1 : 0.85;
  ctx.beginPath();
  ctx.moveTo(-L * 0.18, -H * 0.42);
  ctx.quadraticCurveTo(L * 0.02, -H * 0.95, L * 0.2, -H * 0.4);
  ctx.quadraticCurveTo(0, -H * 0.28, -L * 0.18, -H * 0.42);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Body.
  const bodyPath = new Path2D();
  bodyPath.moveTo(-L * 0.5, 0);
  bodyPath.quadraticCurveTo(-L * 0.2, -H * 0.62, L * 0.18, -H * 0.5);
  bodyPath.quadraticCurveTo(L * 0.46, -H * 0.34, L * 0.52, 0);
  bodyPath.quadraticCurveTo(L * 0.46, H * 0.36, L * 0.16, H * 0.52);
  bodyPath.quadraticCurveTo(-L * 0.22, H * 0.6, -L * 0.5, 0);
  const grad = ctx.createLinearGradient(0, -H * 0.6, 0, H * 0.6);
  grad.addColorStop(0, body);
  grad.addColorStop(0.72, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.fill(bodyPath);

  if (!silhouette) {
    ctx.save();
    ctx.clip(bodyPath);
    drawFishPattern(ctx, species, L, H, accent, belly);
    // Belly sheen.
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ellipse(ctx, L * 0.05, H * 0.34, L * 0.34, H * 0.2);
    ctx.restore();
    // Pectoral fin.
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.8;
    ctx.save();
    ctx.translate(L * 0.2, H * 0.18);
    ctx.rotate(0.7 + Math.sin(t * 7) * 0.18);
    ctx.beginPath();
    ctx.ellipse(0, H * 0.22, L * 0.07, H * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
    // Gill curve, mouth, eye.
    ctx.strokeStyle = 'rgba(20,26,34,0.45)';
    ctx.lineWidth = Math.max(1.6, L * 0.016);
    ctx.beginPath();
    ctx.arc(L * 0.3, 0, H * 0.42, -1.1, 1.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(L * 0.52, H * 0.06);
    ctx.quadraticCurveTo(L * 0.44, H * 0.14, L * 0.38, H * 0.1);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(L * 0.38, -H * 0.16, clamp(L * 0.034, 2.6, 10), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10161f';
    ctx.beginPath();
    ctx.arc(L * 0.395, -H * 0.16, clamp(L * 0.02, 1.5, 5.5), 0, Math.PI * 2);
    ctx.fill();
    if (species.id === 'velvet-catfish') { // whiskers
      ctx.strokeStyle = belly;
      ctx.lineWidth = 2;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(L * 0.5, H * 0.08);
        ctx.quadraticCurveTo(L * 0.66, H * (0.08 + s * 0.3), L * 0.6, H * (0.2 + s * 0.55));
        ctx.stroke();
      }
    }
    if (species.pattern === 'glow') { // lantern lure light
      const glow = ctx.createRadialGradient(L * 0.1, -H * 0.7, 2, L * 0.1, -H * 0.7, L * 0.4);
      glow.addColorStop(0, 'rgba(255,230,140,0.85)');
      glow.addColorStop(1, 'rgba(255,230,140,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-L * 0.4, -H * 1.6, L, H * 1.8);
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(L * 0.32, -H * 0.4);
      ctx.quadraticCurveTo(L * 0.2, -H * 0.85, L * 0.1, -H * 0.7);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFishPattern(ctx, species, L, H, accent, belly) {
  ctx.fillStyle = accent;
  if (species.pattern === 'bars') {
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 5; i++) {
      const x = -L * 0.34 + i * L * 0.16;
      ctx.beginPath();
      ctx.ellipse(x, 0, L * 0.045, H * 0.58, 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'stripe') {
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.ellipse(0, -H * 0.05, L * 0.48, H * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.ellipse(0, H * 0.16, L * 0.44, H * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (species.pattern === 'spots' || species.pattern === 'glow') {
    ctx.globalAlpha = species.pattern === 'glow' ? 0.95 : 0.6;
    for (let i = 0; i < 16; i++) {
      const x = -L * 0.42 + hash01(i * 3 + L) * L * 0.82;
      const y = (hash01(i * 7 + 2) - 0.5) * H * 0.8;
      ctx.beginPath();
      ctx.arc(x, y, L * (0.018 + hash01(i) * 0.02), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'patches') {
    ctx.globalAlpha = 0.75;
    for (let i = 0; i < 6; i++) {
      const x = -L * 0.38 + hash01(i * 11) * L * 0.76;
      const y = (hash01(i * 5) - 0.5) * H * 0.6;
      ctx.beginPath();
      ctx.ellipse(x, y, L * (0.07 + hash01(i) * 0.06), H * 0.3, hash01(i * 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = belly;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(L * 0.3, -H * 0.2, L * 0.07, H * 0.26, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (species.pattern === 'scales') {
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 1.6;
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(-L * 0.4 + i * L * 0.11 + (row % 2) * L * 0.05, -H * 0.28 + row * H * 0.28, L * 0.055, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawBobber(ctx, state) {
  const b = state.bobber;
  if (!b || !b.visible || (state.fight && state.fight.status === 'active')) return;
  const dip = b.dip || 0;
  const y = b.y + Math.sin(state.t * 2.6) * 2.4 + dip;
  rippleRing(ctx, b.x, y + 7, 20 + Math.sin(state.t * 3) * 3 + dip * 1.4, 0.45);
  rippleRing(ctx, b.x, y + 7, 34 + Math.sin(state.t * 2.2) * 5, 0.22);
  // Stem, red top, white bottom.
  ctx.strokeStyle = '#f6e3ae';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(b.x, y - 20);
  ctx.lineTo(b.x, y + 4);
  ctx.stroke();
  ctx.fillStyle = '#e04a3a';
  ctx.beginPath();
  ctx.arc(b.x, y, 10, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f8f4e8';
  ctx.beginPath();
  ctx.arc(b.x, y, 10, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(b.x, y - 21, 3.6, 0, Math.PI * 2);
  ctx.fill();
  if (state.phase === 'bite') { // the "!" burst
    const pulse = 1 + Math.sin(state.t * 18) * 0.14;
    ctx.save();
    ctx.translate(b.x, y - 58);
    ctx.scale(pulse, pulse);
    ctx.font = '900 46px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(60,20,8,0.85)';
    ctx.strokeText('!', 0, 0);
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('!', 0, 0);
    ctx.restore();
  } else if (state.phase === 'waiting' && state.nibbling) {
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,243,208,0.9)';
    ctx.fillText('…', b.x + 22, y - 26 + Math.sin(state.t * 6) * 2);
  }
}

function drawRipplesAndParticles(ctx, state) {
  for (const r of state.ripples || []) {
    rippleRing(ctx, r.x, r.y, r.r, r.alpha);
  }
  for (const p of state.particles || []) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFireflies(ctx, state, time) {
  if (time.dark < 0.4) return;
  for (let i = 0; i < 26; i++) {
    const x = 420 + hash01(i * 13) * 820 + Math.sin(state.t * 0.7 + i * 2) * 26;
    const y = 430 + hash01(i * 17) * 210 + Math.cos(state.t * 0.9 + i) * 16;
    const blink = Math.max(0, Math.sin(state.t * 1.7 + i * 2.4));
    ctx.globalAlpha = time.dark * blink * 0.9;
    ctx.fillStyle = '#ffe98a';
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function rippleRing(ctx, x, y, r, alpha) {
  ctx.strokeStyle = `rgba(230,244,255,${alpha})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.3, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Darken a hex color toward night by factor 0..1.
function mixDark(hex, dark) {
  const n = parseInt(hex.slice(1), 16);
  const f = 1 - dark * 0.55;
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}
