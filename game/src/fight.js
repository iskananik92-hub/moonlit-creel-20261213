// fight.js — pure fight logic: tension, stamina, distance and the surge
// schedule. No DOM, so node can simulate thousands of fights to tune balance.
// Reading the fish (release on surges) must beat mashing (always reel).
import { clamp } from './config.js';
import { equippedLine, equippedRod } from './gear.js';

export const TENSION_GREEN = [22, 68]; // sweet zone: stamina drains fastest
export const TENSION_RED = 86;         // above this the line is about to snap

// A hooked fish. distance in metres from the pier; stamina/tension 0..100.
export function createFight(rng, catchRoll, gear, castDistanceM) {
  const { species, weightKg } = catchRoll;
  const sizeFactor = clamp(weightKg / 1.2, 0.35, 2.4);
  const staminaMax = species.stamina * (0.75 + sizeFactor * 0.45);
  return {
    species, weightKg, lengthCm: catchRoll.lengthCm, value: catchRoll.value,
    distance: castDistanceM, startDistance: castDistanceM,
    stamina: staminaMax, staminaMax,
    tension: 18, redTime: 0, slipTime: 0, t: 0, status: 'active', // active | caught | snapped
    surging: false, surgeEndsAt: 0,
    nextSurgeAt: rng.range(1.6, 3.4),
    surgeCount: 0, direction: rng.chance(0.5) ? -1 : 1,
    strength: species.strength * (0.85 + Math.min(sizeFactor, 1.25) * 0.25),
    rod: equippedRod(gear), line: equippedLine(gear),
    rngState: rng, lastEvent: '',
  };
}

function scheduleNextSurge(f) {
  const tired = 1 - f.stamina / f.staminaMax;
  f.nextSurgeAt = f.t + f.rngState.range(2.6, 4.6) * (1 + tired * 0.9) / Math.max(0.6, f.strength);
}

// Advance one tick. reeling = player holds. Returns event string or ''.
export function stepFight(f, reeling, dt) {
  if (f.status !== 'active') return '';
  f.t += dt;
  let event = '';

  // Surge telegraphing: surges start/end on schedule, fish lunges away.
  if (!f.surging && f.t >= f.nextSurgeAt) {
    f.surging = true;
    f.surgeCount++;
    f.direction = f.rngState.chance(0.5) ? -1 : 1;
    f.surgeEndsAt = f.t + f.rngState.range(1.1, 1.9) * Math.min(1.5, f.strength);
    f.tension += f.rngState.range(7, 17) * Math.sqrt(f.strength) / f.line.tolerance; // the jolt
    event = 'surge-start';
  } else if (f.surging && f.t >= f.surgeEndsAt) {
    f.surging = false;
    scheduleNextSurge(f);
    event = 'surge-end';
  }

  const tolerance = f.line.tolerance;
  if (reeling) {
    // Gaining line. Reeling into a surge spikes tension twice as fast.
    const tiredBoost = 1 + (1 - f.stamina / f.staminaMax) * 0.7;
    f.distance -= f.rod.reelRate * tiredBoost * dt / (0.68 + f.strength * 0.62);
    const rise = (f.surging ? 58 : 27) * (0.25 + Math.pow(f.strength, 1.5) * 0.75) / tolerance;
    f.tension += rise * dt;
    const inGreen = f.tension >= TENSION_GREEN[0] && f.tension <= TENSION_GREEN[1];
    f.stamina -= (inGreen ? 6.4 : 3.3) * dt * (f.surging ? 0.55 : 1);
  } else {
    // Letting it run: tension bleeds off, fish takes line and recovers a little.
    f.tension -= 26 * dt;
    f.distance += (f.surging ? 3.3 : 1.05) * Math.min(1.6, f.strength) * dt;
    f.stamina += 1.7 * dt;
    if (f.surging) f.tension += 10 * f.strength / tolerance * dt; // still pulling
  }

  // A long fight exhausts any fish — no soft-locks.
  if (f.t > 42) f.stamina -= (f.t - 42) * 0.35 * dt;
  f.distance = clamp(f.distance, 0, f.startDistance + 7);
  f.stamina = clamp(f.stamina, 0, f.staminaMax);
  f.tension = clamp(f.tension, 0, 100);

  // Red-zone grace: brief excursions are survivable, camping there snaps.
  if (f.tension > TENSION_RED) {
    f.redTime += dt * (f.tension > 97 ? 2.2 : 1);
    if (f.redTime > f.line.redGrace) {
      f.status = 'snapped';
      return 'snapped';
    }
  } else {
    f.redTime = Math.max(0, f.redTime - dt * 1.6);
  }

  // Slack line: let tension collapse (worst during a surge) and the hook slips.
  if (f.tension < 11) {
    f.slipTime += dt * (f.surging ? 1.25 : 0.45);
    if (f.slipTime > 1.5 / Math.max(0.5, f.strength)) {
      f.status = 'escaped';
      return 'escaped';
    }
  } else if (f.tension > 22) {
    f.slipTime = Math.max(0, f.slipTime - dt * 2);
  }

  if (f.distance <= 1.6 || f.stamina <= 0) {
    f.status = 'caught';
    return 'caught';
  }
  f.lastEvent = event;
  return event;
}

// Auto-players used by the balance simulation (and honest about the design):
// the reader releases on surges and high tension; the masher never lets go.
export function readerDecision(f) {
  // Human-ish reaction time: the decision only changes every ~0.42 s.
  if (f._readerAt === undefined || f.t - f._readerAt >= 0.42) {
    f._readerAt = f.t;
    f._readerHold = !f.surging && f.tension <= 68;
  }
  return f._readerHold;
}
export const masherDecision = () => true;

// Run one whole fight headlessly. Returns {status, seconds, surges}.
export function simulateFight(rng, catchRoll, gear, castDistanceM, decide) {
  const f = createFight(rng, catchRoll, gear, castDistanceM);
  const dt = 1 / 30;
  let guard = 0;
  while (f.status === 'active' && guard++ < 30 * 180) {
    stepFight(f, decide(f), dt);
  }
  return { status: f.status, seconds: f.t, surges: f.surgeCount, staminaLeft: f.stamina };
}
