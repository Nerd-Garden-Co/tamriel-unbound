// @ts-check
// ER-8 (ENDURANCE-PLAN row ER-8): what ER-5's race laws take of a rider - a pair's lightSeat, the controls' rateSkill and
// Horsemanship, a shortcut's snowyRiverSeat, the plank's blindfold, the Wayfinding technique NAMES, the crew's Field
// Care - read once off ER-6's granted techniques and line levels, so no host spells the mapping twice. The numbers ER-5
// has no field for yet (the tailing saves, Night Riding, the race-off's Heart, the Drafting technique) ride beside them
// for the host.
import { techniqueEffects, LINES } from './skillLines.js';
import { WAYFINDING_TECHNIQUES } from './wayfinding.js';

const ATTRIBUTES = Object.freeze(['endurance', 'agility', 'strength', 'willpower', 'personality', 'intelligence', 'speed']);
const WAYFINDING_FLAG = Object.freeze({ 'Ribbon Sight': 'ribbonSight', 'Route Memory': 'routeMemory', 'Terrain Reading': 'terrainReading', 'Weather Sense': 'weatherSense', 'Herd Tracking': 'herdTracking', 'Map Making': 'mapMaking' });

/**
 * @param {{ lines?: Record<string, number>, granted?: readonly string[] }|null|undefined} rider
 * @param {Partial<Record<'endurance'|'agility'|'strength'|'willpower'|'personality'|'intelligence'|'speed', number>>} a the rider's attributes in the mode
 */
export function riderReads(rider, a = {}) {
  const te = techniqueEffects([...(rider?.granted ?? [])]);
  const lines = rider?.lines ?? {};
  /** @type {Record<string, number>} */
  const level = {};
  for (const l of LINES) level[l] = Number.isFinite(lines[l]) ? Math.min(100, Math.max(0, lines[l])) : 0;
  /** @type {Record<string, number|null>} */
  const attrs = {};
  for (const k of ATTRIBUTES) attrs[k] = Number.isFinite(a[k]) ? /** @type {number} */ (a[k]) : null;
  return Object.freeze({
    lines: Object.freeze(level),
    attrs: Object.freeze(attrs),
    horsemanship: level.horsemanship, wayfinding: level.wayfinding, veterinary: level.veterinary,
    lightSeat: te.lightSeat, rateSkill: te.rateTheHorse, pushTiming: te.pushTiming, draftingTechnique: te.drafting,
    snowyRiverSeat: te.snowyRiverDeg > 0, safeDeg: te.snowyRiverDeg, blindfold: te.sailorsBlindfold, nightRiding: te.nightRiding,
    tailingSave: te.tailingSave, leadSoundSave: te.leadSoundSave, raceOffHeart: te.raceOffHeart,
    fieldCare: te.fieldCare, horseSense: te.horseSense, herdTracking: te.herdTracking, mapMaking: te.mapMaking,
    techniques: Object.freeze(WAYFINDING_TECHNIQUES.filter((n) => te[WAYFINDING_FLAG[n]])),
  });
}
