// species.js — the lake's fish: identity, look, where/when they feed, how hard
// they fight, and what they are worth. Pure logic, no DOM.
import { clamp } from './config.js';

// rarity: base encounter weight. depth: preferred 0 (surface) .. 1 (deep).
// group: which lure family attracts them. strength/stamina drive the fight.
export const SPECIES = [
  { id: 'reed-minnow', name: 'Reed Minnow', rarity: 'common', group: 'panfish',
    colors: ['#9db8a4', '#e8e4c8', '#5d7a63'], pattern: 'stripe', len: [9, 16], kgPerCm: 0.0012,
    valuePerKg: 60, spots: ['reed', 'lily'], times: [0, 1, 2, 3], depth: 0.15, strength: 0.35, stamina: 26 },
  { id: 'amber-perch', name: 'Amber Perch', rarity: 'common', group: 'panfish',
    colors: ['#d9903a', '#f6ddae', '#8a4f1d'], pattern: 'bars', len: [16, 30], kgPerCm: 0.004,
    valuePerKg: 55, spots: ['reed', 'lily', 'pier'], times: [0, 1, 2, 3, 4], depth: 0.35, strength: 0.55, stamina: 42 },
  { id: 'duskfin-chub', name: 'Duskfin Chub', rarity: 'common', group: 'panfish',
    colors: ['#7d8fa3', '#dfe6ea', '#46586b'], pattern: 'scales', len: [18, 34], kgPerCm: 0.0045,
    valuePerKg: 48, spots: ['reed', 'channel', 'pier'], times: [1, 2, 3, 4], depth: 0.45, strength: 0.6, stamina: 48 },
  { id: 'copper-dace', name: 'Copper Dace', rarity: 'common', group: 'panfish',
    colors: ['#b56a45', '#f0c9a0', '#6e3a22'], pattern: 'spots', len: [14, 26], kgPerCm: 0.003,
    valuePerKg: 58, spots: ['lily', 'reed'], times: [0, 1, 3, 4], depth: 0.25, strength: 0.5, stamina: 38 },
  { id: 'lily-sunfish', name: 'Lily Sunfish', rarity: 'uncommon', group: 'panfish',
    colors: ['#e3b83c', '#fdf0b8', '#2e7d6b'], pattern: 'bars', len: [15, 27], kgPerCm: 0.005,
    valuePerKg: 95, spots: ['lily'], times: [1, 2, 3], depth: 0.2, strength: 0.65, stamina: 52 },
  { id: 'starback-bass', name: 'Starback Bass', rarity: 'uncommon', group: 'predator',
    colors: ['#4d7a52', '#d8e6c0', '#223d2a'], pattern: 'spots', len: [28, 52], kgPerCm: 0.009,
    valuePerKg: 110, spots: ['lily', 'pier', 'channel'], times: [0, 3, 4, 5], depth: 0.5, strength: 0.95, stamina: 78 },
  { id: 'moonstripe-trout', name: 'Moonstripe Trout', rarity: 'uncommon', group: 'predator',
    colors: ['#8fa8c8', '#eef3fb', '#e08bb0'], pattern: 'stripe', len: [26, 48], kgPerCm: 0.007,
    valuePerKg: 130, spots: ['channel', 'pier'], times: [0, 4, 5], depth: 0.55, strength: 1.0, stamina: 74 },
  { id: 'velvet-catfish', name: 'Velvet Catfish', rarity: 'uncommon', group: 'deep',
    colors: ['#4a4460', '#9a92b8', '#241f38'], pattern: 'plain', len: [38, 74], kgPerCm: 0.014,
    valuePerKg: 90, spots: ['channel', 'pier'], times: [4, 5], depth: 0.85, strength: 1.05, stamina: 92 },
  { id: 'glass-pike', name: 'Glass Pike', rarity: 'rare', group: 'predator',
    colors: ['#a8d4d8', '#f2fbfb', '#3d7a8a'], pattern: 'spots', len: [48, 88], kgPerCm: 0.01,
    valuePerKg: 190, spots: ['channel', 'lily'], times: [0, 4], depth: 0.45, strength: 1.3, stamina: 88 },
  { id: 'lantern-koi', name: 'Lantern Koi', rarity: 'rare', group: 'panfish',
    colors: ['#e8703a', '#fff3e0', '#b03a2a'], pattern: 'patches', len: [30, 58], kgPerCm: 0.011,
    valuePerKg: 240, spots: ['lily', 'pier'], times: [3, 4, 5], depth: 0.3, strength: 0.9, stamina: 84 },
  { id: 'silt-sturgeon', name: 'Silt Sturgeon', rarity: 'rare', group: 'deep',
    colors: ['#6b6250', '#c9bfa4', '#38312a'], pattern: 'scales', len: [70, 130], kgPerCm: 0.02,
    valuePerKg: 165, spots: ['channel'], times: [2, 3, 5], depth: 0.95, strength: 1.42, stamina: 114 },
  { id: 'ember-salmon', name: 'Ember Salmon', rarity: 'rare', group: 'predator',
    colors: ['#c8503c', '#f6c8a8', '#5d2a3a'], pattern: 'spots', len: [44, 80], kgPerCm: 0.012,
    valuePerKg: 210, spots: ['channel', 'pier'], times: [0, 1, 4], depth: 0.6, strength: 1.4, stamina: 104 },
  { id: 'aurora-lanternfish', name: 'Aurora Lanternfish', rarity: 'legendary', group: 'deep',
    colors: ['#3a6bb8', '#b8f0e0', '#ffd76a'], pattern: 'glow', len: [36, 64], kgPerCm: 0.013,
    valuePerKg: 520, spots: ['channel', 'pier'], times: [5], depth: 0.8, strength: 1.55, stamina: 112 },
];

export const RARITY_WEIGHT = { common: 100, uncommon: 42, rare: 13, legendary: 2.2 };
export const RARITY_COLOR = { common: '#c8d4dc', uncommon: '#7fd48a', rare: '#6ab8f0', legendary: '#ffd76a' };
export const speciesById = (id) => SPECIES.find((s) => s.id === id);

// Encounter weight: spot and time must matter, depth must matter, lure helps its group.
export function encounterWeight(species, spotId, timeIdx, depth, lure) {
  let w = RARITY_WEIGHT[species.rarity];
  w *= species.spots.includes(spotId) ? 1 : 0.06;
  w *= species.times.includes(timeIdx) ? 1 : 0.12;
  const depthGap = Math.abs(species.depth - depth);
  w *= clamp(1.15 - depthGap * 1.5, 0.08, 1.15);
  if (lure && lure.group === species.group) w *= lure.groupBonus;
  if (lure && lure.group === 'any') w *= lure.groupBonus;
  return w;
}

// Roll which fish bites, with its length/weight. Returns a catch record skeleton.
export function rollSpecies(rng, spotId, timeIdx, depth, lure) {
  const species = rng.weighted(SPECIES, (s) => encounterWeight(s, spotId, timeIdx, depth, lure));
  const t = Math.pow(rng.next(), 1.35); // big fish are rarer within the species
  const lengthCm = species.len[0] + t * (species.len[1] - species.len[0]);
  const weightKg = Math.max(0.02, lengthCm * species.kgPerCm * (0.85 + t * 0.5));
  return { species, lengthCm, weightKg, value: fishValue(species, weightKg) };
}

export function fishValue(species, weightKg) {
  const rarityBonus = { common: 1, uncommon: 1.25, rare: 1.6, legendary: 2.4 }[species.rarity];
  return Math.max(2, Math.round(weightKg * species.valuePerKg * rarityBonus));
}
