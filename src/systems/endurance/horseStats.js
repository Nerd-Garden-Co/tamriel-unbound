// @ts-check
// ER-0 (design "The horse: stat block"): eleven stats, each a hidden Potential (0-100, fixed at conception) and a
// Condition (0..Potential, training up, idleness down); a body (frame, weight, sex, coat, gaits, adaptation). What the
// horse does on the day is Condition x age curve x boons and banes (horseAge.js, boons.js).
import { tune } from './enduranceTunables.js';

/** The eleven, in the design's order. */
export const STATS = Object.freeze(['topSpeed', 'acceleration', 'stamina', 'recovery', 'soundness', 'hardiness', 'power', 'courage', 'handling', 'heart', 'wit']);
/** The age-curve families (horseAge.js). */
export const STAT_FAMILY = Object.freeze({
  topSpeed: 'speed', acceleration: 'speed', power: 'speed',
  stamina: 'endurance', recovery: 'endurance', heart: 'endurance',
  soundness: 'soundness',
  hardiness: 'other', courage: 'other', handling: 'other', wit: 'other',
});
export const FRAMES = Object.freeze(['light', 'medium', 'heavy']);
export const SEXES = Object.freeze(['stallion', 'mare', 'gelding']);
export const GAITS = Object.freeze(['walk', 'trot', 'amble', 'canter', 'gallop']);
export const STANDARD_GAITS = Object.freeze(['walk', 'trot', 'canter', 'gallop']);
/** The gait gene's three readings (design "Gaits"): ambles naturally, can be taught, never. */
export const AMBLE = Object.freeze(['natural', 'teachable', 'never']);
export const BIOMES = Object.freeze(['steppe', 'desert', 'mountain', 'forest', 'marsh', 'river', 'other']);
/** Where a wild horse's adaptation is seeded (design "Herds and biomes"; the numbers are ER-0's defaults, ER-4 tunes the herds). */
const ADAPTATION_SEED = Object.freeze({
  steppe: { heat: 30, cold: 70, altitude: 40 },
  desert: { heat: 80, cold: 20, altitude: 20 },
  mountain: { heat: 30, cold: 60, altitude: 80 },
  forest: { heat: 40, cold: 40, altitude: 20 },
  marsh: { heat: 45, cold: 35, altitude: 10 },
  river: { heat: 40, cold: 40, altitude: 20 },
  other: { heat: 40, cold: 40, altitude: 30 },
});

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const clampStat = (v) => clamp(v, 0, tune('endurance.stats.POTENTIAL_MAX'));

/** The frame's weight in kilograms, the design's hard rules' basis. @param {string} frame */
export const frameWeightKg = (frame) => tune(`endurance.stats.FRAME_WEIGHT_KG.${FRAMES.includes(frame) ? frame : 'medium'}`);

/** The frame-linked trade-off: a heavy frame raises Power and Hardiness and lowers Recovery and Stamina per kilogram over
 *  medium; a light frame the reverse. @param {Record<string, number>} potential @param {string} frame */
export function frameTradeoff(potential, frame) {
  const d = (frameWeightKg(frame) - frameWeightKg('medium')) * tune('endurance.stats.FRAME_TRADE_PER_KG');
  const out = { ...potential };
  for (const k of ['power', 'hardiness']) out[k] = clampStat((potential[k] ?? 0) + d);
  for (const k of ['stamina', 'recovery']) out[k] = clampStat((potential[k] ?? 0) - d);
  return out;
}

/** The shared budget: a rolled set whose sum passes the budget is scaled down to it, so 90 Stamina and 90 Power exist only
 *  through a secret spec (ER-3's formulas pass `budgeted: false`). @param {Record<string, number>} potential */
export function applyBudget(potential) {
  const max = tune('endurance.stats.POTENTIAL_BUDGET_MAX');
  const sum = STATS.reduce((s, k) => s + (potential[k] ?? 0), 0);
  if (sum <= max) return { ...potential };
  const out = { ...potential };
  for (const k of STATS) out[k] = clampStat((potential[k] ?? 0) * max / sum);
  return out;
}

/** The rider's cost: rider plus tack over RIDER_LOAD_FREE of the horse's weight adds RIDER_LOAD_PER_PCT per point, and past
 *  RIDER_LOAD_HARD a growing penalty on top (the design's 25 % hard rule). Answers the multiplier on Energy and Soundness. */
export function riderLoadFactor(riderKg, horseKg) {
  if (!(horseKg > 0) || !(riderKg >= 0)) return 1;
  const share = riderKg / horseKg;
  const free = tune('endurance.stats.RIDER_LOAD_FREE');
  if (share <= free) return 1;
  const over = (share - free) * 100;
  const hard = Math.max(0, share - tune('endurance.stats.RIDER_LOAD_HARD')) * 100;
  return 1 + over * tune('endurance.stats.RIDER_LOAD_PER_PCT') + hard * tune('endurance.stats.RIDER_LOAD_HARD_PER_PCT');
}

/** The gait's speed in km/h, scaled by Top Speed (SPEED_SCALE either side of 50). @param {string} gait */
export function gaitSpeedKmh(gait, topSpeed) {
  const base = tune(`endurance.stats.GAIT_KMH.${GAITS.includes(gait) ? gait : 'walk'}`);
  const ts = clampStat(Number.isFinite(topSpeed) ? topSpeed : 50);
  return base * (1 + (ts - 50) / 50 * tune('endurance.stats.SPEED_SCALE'));
}

/** The gaits this horse offers: the four, plus the amble when it ambles naturally or has been taught. @param {{ amble?: string, skills?: string[] }} h */
export function gaitsOf(h) {
  const ambles = h.amble === 'natural' || (h.amble === 'teachable' && (h.skills ?? []).includes('Amble'));
  return ambles ? [...GAITS] : [...STANDARD_GAITS];
}

/** What a sex means to the block: how it breeds, the gelding's small Willingness bonus, the stallion's default quirk. @param {string} sex */
export function sexRules(sex) {
  switch (sex) {
    case 'stallion': return { breeds: 'many', willingness: 0, quirk: 'aggressive' };
    case 'mare': return { breeds: 'once-per-gestation', willingness: 0, quirk: null };
    default: return { breeds: 'never', willingness: tune('endurance.stats.GELDING_WILLING_BONUS'), quirk: null };
  }
}

/** The adaptation a horse is born with, by biome. @param {string} biome */
export const adaptationSeed = (biome) => ({ ...(ADAPTATION_SEED[biome] ?? ADAPTATION_SEED.other) });

/** A week in a biome moves the matching tolerance up, never past the birth seed plus the cap. @param {{ heat: number, cold: number, altitude: number }} born @param {{ heat: number, cold: number, altitude: number }} now @param {'heat'|'cold'|'altitude'} kind */
export function trainAdaptation(born, now, kind, weeks = 1) {
  const cap = born[kind] + tune('endurance.stats.ADAPTATION_TRAIN_CAP');
  return { ...now, [kind]: clampStat(Math.min(cap, now[kind] + tune('endurance.stats.ADAPTATION_WEEK_GAIN') * Math.max(0, weeks))) };
}

/** Condition starts at CONDITION_START_MIN..MAX of Potential (an untrained adult; the foal's start is ER-2's). @param {Record<string, number>} potential @param {number} share */
export function startingCondition(potential, share) {
  const lo = tune('endurance.stats.CONDITION_START_MIN'), hi = tune('endurance.stats.CONDITION_START_MAX');
  const s = clamp(Number.isFinite(share) ? share : lo, lo, hi);
  const out = {};
  for (const k of STATS) out[k] = (potential[k] ?? 0) * s;
  return out;
}

/** Condition never passes Potential and never drops under zero. @param {Record<string, number>} condition @param {Record<string, number>} potential */
export function clampCondition(condition, potential) {
  const out = {};
  for (const k of STATS) out[k] = clamp(condition[k] ?? 0, 0, potential[k] ?? 0);
  return out;
}

/**
 * A horse of the block, every field normalised: unknown stats read 0, the frame medium, the sex a gelding, the amble
 * never, the adaptation the biome's seed, the Condition the starting share when none is given.
 * @param {{ id?: string, potential?: Record<string, number>, condition?: Record<string, number>, frame?: string, sex?: string,
 *   amble?: string, biome?: string, adaptation?: { heat: number, cold: number, altitude: number }, skills?: string[], markers?: string[],
 *   ageYears?: number, bloomer?: 'early'|'late'|null, mileage?: { hardKm: number, slowKm: number } }} f
 */
export function newHorse(f) {
  const frame = FRAMES.includes(f.frame ?? '') ? /** @type {string} */ (f.frame) : 'medium';
  const raw = {};
  for (const k of STATS) raw[k] = clampStat(Number.isFinite(f.potential?.[k]) ? /** @type {number} */ (f.potential?.[k]) : 0);
  const potential = applyBudget(frameTradeoff(raw, frame));
  const biome = BIOMES.includes(f.biome ?? '') ? /** @type {string} */ (f.biome) : 'other';
  return Object.freeze({
    id: f.id ?? '',
    potential: Object.freeze(potential),
    condition: Object.freeze(clampCondition(f.condition ?? startingCondition(potential, tune('endurance.stats.CONDITION_START_MIN')), potential)),
    frame,
    weightKg: frameWeightKg(frame),
    sex: SEXES.includes(f.sex ?? '') ? /** @type {string} */ (f.sex) : 'gelding',
    amble: AMBLE.includes(f.amble ?? '') ? /** @type {string} */ (f.amble) : 'never',
    biome,
    adaptation: Object.freeze(f.adaptation ?? adaptationSeed(biome)),
    skills: Object.freeze([...(f.skills ?? [])]),
    markers: Object.freeze([...(f.markers ?? [])]),
    ageYears: Number.isFinite(f.ageYears) ? /** @type {number} */ (f.ageYears) : 5,
    bloomer: f.bloomer === 'early' || f.bloomer === 'late' ? f.bloomer : null,
    mileage: Object.freeze({ hardKm: f.mileage?.hardKm ?? 0, slowKm: f.mileage?.slowKm ?? 0 }),
  });
}
