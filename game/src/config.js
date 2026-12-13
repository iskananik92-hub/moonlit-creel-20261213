// config.js — shared constants for Moonlit Creel: canvas size, day length,
// layout anchors (pier, angler, waterline) and small formatting helpers.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WATER_Y = 408;          // horizon / waterline
export const PIER_Y = 512;           // top of the pier deck
export const ANGLER_X = 302;         // where the angler stands on the pier
export const ROD_BASE = { x: 326, y: 408 };
export const CASTS_PER_DAY = 18;     // 3 casts per time phase, dawn -> night
export const START_COINS = 40;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const fmtCoins = (n) => `${Math.round(n)} coins`;
export const fmtWeight = (kg) => (kg < 1 ? `${Math.round(kg * 1000)} g` : `${kg.toFixed(2)} kg`);
export const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());
