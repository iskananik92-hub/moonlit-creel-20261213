// spots.js — the four fishing spots and the six phases of the day. Spot depth
// and bite rate, plus time-of-day activity, decide what can bite. Pure logic.

// depth: 0 shallow .. 1 deep. biteRate: multiplier on how fast bites arrive.
export const SPOTS = [
  { id: 'reed', name: 'Reed Shallows', depth: 0.18, biteRate: 1.25, castX: 0.58,
    blurb: 'Warm shallows, quick small bites.' },
  { id: 'lily', name: 'Lily Cove', depth: 0.32, biteRate: 1.05, castX: 0.68,
    blurb: 'Sunfish and koi hide under the pads.' },
  { id: 'channel', name: 'Deep Channel', depth: 0.85, biteRate: 0.8, castX: 0.84,
    blurb: 'Cold deep water. Big, slow, valuable.' },
  { id: 'pier', name: 'Old Pier End', depth: 0.55, biteRate: 0.95, castX: 0.74,
    blurb: 'Structure fish gather at the posts.' },
];
export const spotById = (id) => SPOTS.find((s) => s.id === id);

// One phase per 3 casts. sky/water palettes drive the render mood; activity
// labels tell the player why the hour matters.
export const TIMES = [
  { name: 'Dawn', icon: '🌅', activity: 'Predators hunt the first light',
    sky: ['#2c3a6b', '#7a5a8a', '#f2a65a'], water: ['#33506e', '#16283e'], sun: 0.16, dark: 0.35 },
  { name: 'Morning', icon: '☀️', activity: 'Panfish feed in the shallows',
    sky: ['#5a8fc8', '#a8cbe8', '#f6e3b8'], water: ['#3d7096', '#1d4258'], sun: 0.34, dark: 0.05 },
  { name: 'Noon', icon: '🌞', activity: 'Bright and slow — go deep',
    sky: ['#4a90d8', '#9fd0f2', '#eaf6ff'], water: ['#3a7ca8', '#1c4a66'], sun: 0.52, dark: 0 },
  { name: 'Afternoon', icon: '🌤️', activity: 'Cove fish stir under the pads',
    sky: ['#5a7fc0', '#c8a878', '#f6c88a'], water: ['#38648c', '#1a3c54'], sun: 0.7, dark: 0.12 },
  { name: 'Dusk', icon: '🌇', activity: 'Dusk: predators active!',
    sky: ['#241a4a', '#8a3a5e', '#ff9a4a'], water: ['#2c3a5e', '#101c30'], sun: 0.86, dark: 0.55 },
  { name: 'Night', icon: '🌙', activity: 'Night: deep fish rise to lanterns',
    sky: ['#060a24', '#14204a', '#2c3a6b'], water: ['#14263e', '#060e1c'], sun: 0.52, dark: 0.92 },
];

export const timeIndexForCast = (castsUsed, castsPerDay) =>
  Math.min(TIMES.length - 1, Math.floor((castsUsed / castsPerDay) * TIMES.length));

// Short per-spot hint for the current hour, shown on the spot buttons.
export function spotActivityHint(spot, timeIdx) {
  const hints = {
    reed: ['minnows rising', 'busy shallows', 'warm & quiet', 'dace feeding', 'perch at dusk', 'sleepy'],
    lily: ['pads waking', 'sunfish busy', 'shade fish', 'koi stirring', 'bass ambush', 'koi glow'],
    channel: ['trout running', 'slow deep', 'sturgeon deep', 'salmon pass', 'pike hunting', 'lanternfish?'],
    pier: ['bass at posts', 'perch school', 'shade only', 'trout shade', 'predators!', 'catfish rise'],
  };
  return hints[spot.id][timeIdx];
}

// How lively the water is this hour (bite speed multiplier).
export const timeBiteFactor = (timeIdx) => [1.2, 1.05, 0.7, 0.95, 1.3, 1.0][timeIdx];
