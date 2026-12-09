// Dungeon Traps 1.2.1 (GoatBoy-11) - TrapRules.cs verbatim: where traps go and how hard they hit, without Unity.
import { randomOf } from './random.js';

/** TrapKind, by index. */
export const KIND = Object.freeze({
  Spikes: 0, Arrows: 1, Blade: 2, Crusher: 3, Boulder: 4, Rockfall: 5, Log: 6, Glyph: 7, Gas: 8, SquareCeiling: 9,
  RectCeiling: 10, BearTrap: 11, Dart: 12, Alarm: 13, Net: 14, FlameJet: 15, SpearWall: 16, Chest: 17, ClosingWalls: 18, TrappedDoor: 19,
});
export const KIND_NAMES = Object.freeze(Object.keys(KIND));
export const KIND_COUNT = 20;
export const DISARM = Object.freeze({ Disarmed: 'disarmed', Failed: 'failed', Triggered: 'triggered' });
export const BOULDER_STATE = Object.freeze({ Waiting: 0, Rolling: 1, Broken: 2, Disarmed: 3 });

/** Metres between any two traps. */
export const MIN_SPACING = 8;
/** No trap this close to the dungeon's entrance or start marker. */
export const SAFE_RADIUS = 10;
/** No trap this close to a door, lever, moving platform or quest marker. */
export const CLEAR_RADIUS = 3;
/** Metres within which the player may notice a hidden trap. */
export const DETECT_RANGE = 6;
export const ENEMIES_NEVER = 0, ENEMIES_NEAR_PLAYER = 1, ENEMIES_ALWAYS = 2;
/** Near Player: a monster sets a trap off only this close to the player (DFU's enemy hearing range). */
export const NEAR_PLAYER_DISTANCE = 25;

/** Damage(kind): the kind's range [min, max], by TrapRules' if-chain (anything unlisted is the spike range). */
const RANGES = { Spikes: [5, 12], Arrows: [4, 9], Blade: [8, 15], Crusher: [20, 35], Boulder: [25, 40], Rockfall: [10, 20], Log: [12, 22], Glyph: [10, 18], Ceiling: [12, 20], Bear: [6, 12], Dart: [2, 4], Flame: [10, 18], Spear: [9, 16] };
export function damageRange(kind) {
  switch (kind) {
    case KIND.Arrows: return RANGES.Arrows;
    case KIND.Blade: return RANGES.Blade;
    case KIND.Crusher: return RANGES.Crusher;
    case KIND.Boulder: return RANGES.Boulder;
    case KIND.Rockfall: return RANGES.Rockfall;
    case KIND.Log: return RANGES.Log;
    case KIND.Glyph: return RANGES.Glyph;
    case KIND.SquareCeiling: case KIND.RectCeiling: case KIND.ClosingWalls: return RANGES.Ceiling;
    case KIND.BearTrap: return RANGES.Bear;
    case KIND.Dart: return RANGES.Dart;
    case KIND.FlameJet: case KIND.Chest: case KIND.TrappedDoor: return RANGES.Flame;
    case KIND.SpearWall: return RANGES.Spear;
    default: return RANGES.Spikes;
  }
}

/** Whether a monster stepping on a trap this far from the player sets it off. */
export const enemySetsOff = (mode, distanceToPlayer) => mode === ENEMIES_ALWAYS || (mode === ENEMIES_NEAR_PLAYER && distanceToPlayer <= NEAR_PLAYER_DISTANCE);

/** Percent chance to notice a hidden trap: 10 + Stealth/2 + (Luck-50)/5 (+20 sneaking), 5-95; C# integer division. */
export function detectChance(stealth, luck, sneaking) {
  const chance = 10 + Math.trunc(stealth / 2) + Math.trunc((luck - 50) / 5) + (sneaking ? 20 : 0);
  return Math.max(5, Math.min(95, chance));
}

export function near(p, points, radius) {
  for (const q of points) {
    const dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2];
    if (dx * dx + dy * dy + dz * dz < radius * radius) return true;
  }
  return false;
}

export function comparePoints(a, b) {
  for (let k = 0; k < 3; k++) { if (a[k] < b[k]) return -1; if (a[k] > b[k]) return 1; }
  return 0;
}

/**
 * Indices of the candidates that get a trap: densityPercent of the candidates far enough from every safe and clear
 * point, at least MinSpacing apart. Sorted by position before the seeded shuffle, so the scene's order never matters.
 */
export function pickSites(seed, candidates, safe, clear, densityPercent) {
  const eligible = [];
  for (let i = 0; i < candidates.length; i++) if (!near(candidates[i], safe, SAFE_RADIUS) && !near(candidates[i], clear, CLEAR_RADIUS)) eligible.push(i);
  eligible.sort((a, b) => comparePoints(candidates[a], candidates[b]));
  const rng = randomOf(seed);
  for (let i = eligible.length - 1; i > 0; i--) { const j = rng.next(i + 1); const t = eligible[i]; eligible[i] = eligible[j]; eligible[j] = t; }
  const wanted = Math.round(eligible.length * Math.max(0, Math.min(100, densityPercent)) / 100);
  const picked = [], points = [];
  for (const i of eligible) {
    if (picked.length >= wanted) break;
    if (near(candidates[i], points, MIN_SPACING)) continue;
    picked.push(i);
    points.push(candidates[i]);
  }
  return picked;
}

/** Steal mode: a d100 of 96-100 is a fumble that sets the trap off; else the wire is cut at or under the skill (5-95). */
export function disarm(skill, roll) {
  if (roll >= 96) return DISARM.Triggered;
  return roll <= Math.max(5, Math.min(95, skill)) ? DISARM.Disarmed : DISARM.Failed;
}

/** One of the allowed kinds (indexed by TrapKind), each as likely; null if none. */
export function tryChooseKind(rng, allowed) {
  const kinds = [];
  for (let k = 0; k < allowed.length && k < KIND_COUNT; k++) if (allowed[k]) kinds.push(k);
  if (kinds.length === 0) return null;
  return kinds[rng.next(kinds.length)];
}

/** Health damage of one hit: the kind's range plus half the player's level, scaled by damagePercent; at least 1. */
export function damage(kind, playerLevel, damagePercent, rng) {
  const [min, max] = damageRange(kind);
  const roll = rng.range(min, max + 1) + Math.trunc(Math.max(0, playerLevel) / 2);
  return Math.max(1, Math.trunc(roll * damagePercent / 100));
}
