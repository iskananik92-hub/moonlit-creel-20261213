// shots.js — deterministic screenshot states (?shot=fight|cast|catch|shop).
// Each sets up a real game state through the same structures play uses, so the
// screenshots are honest renders of the game's own code.
import { speciesById, fishValue } from './species.js';
import { createFight } from './fight.js';

function makeCatch(speciesId, lengthCm) {
  const species = speciesById(speciesId);
  const weightKg = Math.max(0.02, lengthCm * species.kgPerCm * 1.15);
  return {
    speciesId, name: species.name, rarity: species.rarity,
    lengthCm, weightKg, value: fishValue(species, weightKg),
  };
}

function fillCreel(state, entries) {
  state.creel = entries.map(([id, len]) => makeCatch(id, len));
  for (const c of state.creel) state.discovered.add(c.speciesId);
}

// Returns true when a shot state was applied (main then freezes the clock).
export function applyShot(state, shotName, rng) {
  if (!shotName) return false;
  state.phase = 'idle';
  state.openPanel = null;
  state.bobber.visible = false;
  state.shadows = [];
  state.fight = null;

  if (shotName === 'fight') {
    // COVER: dusk, a big Glass Pike surging on a taut amber line.
    state.timeIdx = 4; state.castsUsed = 13; state.spotId = 'channel';
    state.coins = 186; state.t = 12.3;
    state.gear.rod = 'bamboo'; state.gear.line = 'braid'; state.gear.lure = 'minnow-lure';
    state.gear.owned.rod.push('bamboo');
    state.gear.owned.line.push('braid');
    state.gear.owned.lure.push('minnow-lure');
    fillCreel(state, [['amber-perch', 24], ['starback-bass', 41], ['moonstripe-trout', 38],
      ['duskfin-chub', 27], ['lily-sunfish', 21], ['ember-salmon', 57]]);
    const pike = speciesById('glass-pike');
    const roll = { species: pike, lengthCm: 74, weightKg: 0.92, value: fishValue(pike, 0.92) };
    state.fight = createFight(rng, roll, state.gear, 26);
    state.fight.distance = 14.5;
    state.fight.tension = 74;
    state.fight.stamina = state.fight.staminaMax * 0.52;
    state.fight.surging = true;
    state.fight.direction = -1; // turned toward the pier, mouth to the line
    state.phase = 'fight';
    state.shake = 3;
    state.ripples = [{ x: 772, y: 512, r: 96, alpha: 0.4 }, { x: 772, y: 512, r: 64, alpha: 0.55 }];
    state.particles = Array.from({ length: 22 }, (_, i) => ({
      x: 690 + (i * 37) % 180, y: 486 - (i * 23) % 44, vx: 0, vy: 0,
      life: 0.8, maxLife: 0.85, size: 2 + (i % 3), color: '#dff0ff', grav: 0,
    }));
    return true;
  }

  if (shotName === 'cast') {
    // Morning in Lily Cove: bobber down, shadows circling, nibbles building.
    state.timeIdx = 1; state.castsUsed = 4; state.spotId = 'lily';
    state.coins = 92; state.t = 6.8;
    fillCreel(state, [['reed-minnow', 13], ['copper-dace', 20]]);
    state.phase = 'waiting';
    state.nibbling = true;
    state.castPower = 74;
    state.depth = 0.38;
    state.bobber = { visible: true, x: 884, y: 514, dip: 5 };
    state.shadows = [
      { x: 800, y: 566, size: 92, dir: 1, species: speciesById('lily-sunfish'), phase: 0, alpha: 0.55 },
      { x: 968, y: 592, size: 118, dir: -1, species: speciesById('starback-bass'), phase: 2, alpha: 0.5 },
      { x: 878, y: 624, size: 70, dir: 1, species: speciesById('copper-dace'), phase: 4, alpha: 0.45 },
    ];
    state.ripples = [
      { x: 884, y: 522, r: 44, alpha: 0.35 },
      { x: 884, y: 522, r: 70, alpha: 0.18 },
    ];
    return true;
  }

  if (shotName === 'catch') {
    // A Lantern Koi just landed: catch card plus the creel log beside it.
    state.timeIdx = 4; state.castsUsed = 12; state.spotId = 'lily';
    state.coins = 128; state.t = 9.4;
    fillCreel(state, [['amber-perch', 25], ['lily-sunfish', 23], ['copper-dace', 19],
      ['starback-bass', 44], ['lantern-koi', 47]]);
    state.lastCatch = state.creel[state.creel.length - 1];
    state.lastCatchIsNew = true;
    state.phase = 'catch';
    state.openPanel = 'log';
    return true;
  }

  if (shotName === 'shop') {
    // Night: shop open over the lake, creel ready to sell.
    state.timeIdx = 5; state.castsUsed = 15; state.spotId = 'pier';
    state.coins = 214; state.t = 15.6;
    state.gear.rod = 'bamboo'; state.gear.line = 'braid'; state.gear.lure = 'fly';
    state.gear.owned.rod.push('bamboo');
    state.gear.owned.line.push('braid');
    state.gear.owned.lure.push('fly', 'minnow-lure');
    fillCreel(state, [['velvet-catfish', 58], ['moonstripe-trout', 40],
      ['amber-perch', 26], ['duskfin-chub', 29]]);
    state.phase = 'idle';
    state.openPanel = 'shop';
    return true;
  }
  return false;
}
