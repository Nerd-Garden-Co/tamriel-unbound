// @ts-check
// ER-2 (design "Mares, stallions and foals"): a mare carries one foal for eleven horse-months - about nine real days at
// ER-0's clock - cannot race in the last third, and foals once per cycle. A stallion covers up to twenty mares a season
// and must be physically present: no covering at a distance, which is why moving a top stallion is a convoy and a
// target. Foaling is a timed event with a dystocia roll that a player Vet cuts sharply; a foal needs twelve
// horse-months with the dam. Feed and handling in gestation move where Condition starts, never the ceiling.
import { tune } from './geneticsTunables.js';
import { tune as tuneBlock } from './enduranceTunables.js';
import { stream } from './seedStream.js';
import { fertility } from './horseAge.js';

/** The carry, in real days at ER-0's HORSE_YEAR_REAL_DAYS. */
export const gestationDays = () => tuneBlock('endurance.age.HORSE_YEAR_REAL_DAYS') * tune('endurance.gest.HORSE_MONTHS') / 12;
/** How far along, 0..1. */
export const gestationProgress = (daysCarried) => Math.min(1, Math.max(0, (Number.isFinite(daysCarried) ? daysCarried : 0) / gestationDays()));
/** The last third is closed to racing. */
export const inFoalMayRace = (daysCarried) => gestationProgress(daysCarried) < tune('endurance.gest.RACE_BAN_FROM');
/** The foal stays with the dam this long, in real days. */
export const foalWithDamDays = () => tuneBlock('endurance.age.HORSE_YEAR_REAL_DAYS') * tune('endurance.gest.FOAL_WITH_DAM_MONTHS') / 12;

/** Whether a covering may happen at all, and why not when it may not. Presence is the host's: a stallion at a distance
 *  never covers. @param {{ sex: string, ageYears: number, daysSinceFoaling?: number, inFoal?: boolean }} mare
 *  @param {{ sex: string, ageYears: number, coveringsThisSeason?: number }} stallion */
export function mayCover(mare, stallion, { present = true, F = 0 } = {}) {
  if (!present) return { may: false, why: 'the stallion is not here' };
  if (mare.sex !== 'mare') return { may: false, why: 'the dam must be a mare' };
  if (stallion.sex !== 'stallion') return { may: false, why: 'the sire must be a stallion' };
  if (mare.inFoal === true) return { may: false, why: 'the mare is already in foal' };
  if ((mare.daysSinceFoaling ?? Infinity) < tune('endurance.gest.MARE_REST_DAYS')) return { may: false, why: 'the mare is still resting from her last foal' };
  const mf = fertility('mare', mare.ageYears);
  const sf = fertility('stallion', stallion.ageYears);
  if (!(mf > 0)) return { may: false, why: 'the mare is past or short of her fertile years' };
  if (!(sf > 0)) return { may: false, why: 'the stallion is past or short of his fertile years' };
  if ((stallion.coveringsThisSeason ?? 0) >= tune('endurance.gest.STALLION_SEASON_MARES')) return { may: false, why: 'the stallion has covered his season' };
  const inbreed = Math.max(0, 1 - Math.max(0, (Number.isFinite(F) ? F : 0) - tune('endurance.inbreed.F_WARN')) * tune('endurance.inbreed.FERTILITY_PER_F'));
  return { may: true, why: null, chance: mf * sf * inbreed };
}

/** The foaling: a dystocia roll, cut by a Vet at the design's 50, then what the night cost. @param {string} seedKey */
export function foaling(seedKey, { veterinary = 0, F = 0 } = {}) {
  const draw = stream(seedKey, 'foaling');
  const vet = (Number.isFinite(veterinary) ? veterinary : 0) >= tune('endurance.gest.VET_SKILL');
  const mult = vet ? tune('endurance.gest.DYSTOCIA_VET_MULT') : 1;
  const sickly = Math.min(1, Math.max(0, (Number.isFinite(F) ? F : 0) - tune('endurance.inbreed.F_FLAG')) * tune('endurance.inbreed.SICKLY_PER_F'));
  const dystocia = draw() < tune('endurance.gest.DYSTOCIA_CHANCE') * (1 + sickly);
  const foalLost = dystocia && draw() < tune('endurance.gest.DYSTOCIA_FOAL_LOSS') * mult;
  const mareLost = dystocia && draw() < tune('endurance.gest.DYSTOCIA_MARE_LOSS') * mult;
  return Object.freeze({ dystocia, vet, foalLost, mareLost, sicklyChance: sickly });
}

/** Where the foal's Condition starts: ER-0's 20-40 % of Potential off its own seed, the mare's mash and a well-fed
 *  gestation adding points on top - the start, never the ceiling. @param {string} seedKey */
export function foalConditionStart(seedKey, { mash = false, fedWell = false } = {}) {
  const lo = tuneBlock('endurance.stats.CONDITION_START_MIN');
  const hi = tuneBlock('endurance.stats.CONDITION_START_MAX');
  const share = lo + stream(seedKey, 'condition')() * (hi - lo);
  const bonus = (mash ? tune('endurance.gest.MASH_CONDITION') : 0) + (fedWell ? tune('endurance.gest.GEST_FEED_CONDITION') : 0);
  return Object.freeze({ share, bonusPoints: bonus });
}

/** Where it was foaled, read as adaptation: a winter foal rolls cold, one born at altitude rolls altitude. */
export function foalingCircumstance({ season = null, altitude = false } = {}) {
  const out = { heat: 0, cold: 0, altitude: 0 };
  if (season === 'winter') out.cold += tune('endurance.gest.WINTER_COLD_ADAPT');
  if (season === 'summer') out.heat += tune('endurance.gest.SUMMER_HEAT_ADAPT');
  if (altitude) out.altitude += tune('endurance.gest.ALTITUDE_ADAPT');
  return Object.freeze(out);
}
