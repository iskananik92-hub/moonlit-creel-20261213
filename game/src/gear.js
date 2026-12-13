// gear.js — rods, lines and lures: three tiers each that visibly change cast
// power, hook window, tension tolerance and which fish come. Pure logic.

export const RODS = [
  { id: 'willow', name: 'Willow Switch', price: 0, castPower: 1.0, hookWindow: 0.7, reelRate: 2.1,
    blurb: 'A bent branch and hope.' },
  { id: 'bamboo', name: 'Bamboo Rod', price: 90, castPower: 1.18, hookWindow: 0.9, reelRate: 2.5,
    blurb: 'Longer casts, surer hooks.' },
  { id: 'lantern', name: 'Lantern Rod', price: 260, castPower: 1.38, hookWindow: 1.15, reelRate: 3.0,
    blurb: 'Casts to the channel, hooks like a dream.' },
];

export const LINES = [
  { id: 'twine', name: 'Hemp Twine', price: 0, tolerance: 1.0, redGrace: 0.7,
    blurb: 'Snaps if you bully it.' },
  { id: 'braid', name: 'River Braid', price: 80, tolerance: 1.3, redGrace: 1.0,
    blurb: 'Forgives a hard surge.' },
  { id: 'moonwire', name: 'Moonwire Line', price: 240, tolerance: 1.65, redGrace: 1.45,
    blurb: 'Nearly sings instead of snapping.' },
];

// group matches species.group; biteBonus speeds bites, groupBonus tilts species.
export const LURES = [
  { id: 'worm', name: 'Garden Worm', price: 0, group: 'any', biteBonus: 1.0, groupBonus: 1.0,
    blurb: 'Everything nibbles a worm.' },
  { id: 'fly', name: 'Amber Fly', price: 60, group: 'panfish', biteBonus: 1.2, groupBonus: 1.9,
    blurb: 'Panfish cannot resist.' },
  { id: 'minnow-lure', name: 'Glass Minnow', price: 130, group: 'predator', biteBonus: 1.1, groupBonus: 2.1,
    blurb: 'Predators strike it hard.' },
  { id: 'glow', name: 'Glow Grub', price: 190, group: 'deep', biteBonus: 1.15, groupBonus: 2.2,
    blurb: 'Deep fish rise to the light.' },
];

export const gearById = (list, id) => list.find((g) => g.id === id) || list[0];

// Fresh ownership state: tier-0 gear owned and equipped.
export function freshGear() {
  return {
    rod: 'willow', line: 'twine', lure: 'worm',
    owned: { rod: ['willow'], line: ['twine'], lure: ['worm'] },
  };
}

export const equippedRod = (gear) => gearById(RODS, gear.rod);
export const equippedLine = (gear) => gearById(LINES, gear.line);
export const equippedLure = (gear) => gearById(LURES, gear.lure);
