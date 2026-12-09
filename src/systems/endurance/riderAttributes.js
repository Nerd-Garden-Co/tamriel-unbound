// @ts-check
// ER-6 (design "Attributes that matter"): the rider's weight division and what each Daggerfall attribute does in the
// mode - Endurance is the rider's own stamina in the saddle, Agility the balance, Willpower the composure, Strength the
// taming and loading checks, Personality the price of crew and passage, Intelligence the pedigree's depth (the books'
// speed is M2-11's), Speed the reaction window. Every effect is a pure read; the hosts feed the gauges and the clock.
import { tune } from './riderTunables.js';
import { GAITS } from './horseStats.js';

export const DIVISIONS = Object.freeze(['feather', 'light', 'middle', 'heavy']);
export const ATTRIBUTES = Object.freeze(['endurance', 'agility', 'willpower', 'strength', 'personality', 'intelligence', 'speed']);

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d = 0) => (Number.isFinite(v) ? /** @type {number} */ (v) : d);
const attr = (v) => clamp(num(v, 50), 0, 100);

/** @typedef {{ bodyKg?: number, armourKg?: number, kitKg?: number, tackKg?: number }} Load */

/** The rider's weight the horse carries: body plus armour plus kit, with tack unless `tackKg` says otherwise. @param {Load} l */
export const riderWeightKg = (l) => Math.max(0, num(l.bodyKg)) + Math.max(0, num(l.armourKg)) + Math.max(0, num(l.kitKg)) + Math.max(0, num(l.tackKg, tune('endurance.rider.TACK_KG')));

/** The placings division a weight rides in: feather to DIVISION_KG.feather, light, middle, heavy past DIVISION_KG.middle. */
export function weightDivision(kg) {
  const w = num(kg);
  if (w <= tune('endurance.rider.DIVISION_KG.feather')) return 'feather';
  if (w <= tune('endurance.rider.DIVISION_KG.light')) return 'light';
  if (w <= tune('endurance.rider.DIVISION_KG.middle')) return 'middle';
  return 'heavy';
}

/** The rider's Endurance as a factor on every drain: the horse Stamina's shape, 1 at the pivot. */
export const riderEnduranceFactor = (endurance) => 1 - (attr(endurance) - tune('endurance.rider.END_PIVOT')) / tune('endurance.rider.END_SPAN');

/** Rider stamina an hour in the saddle costs at a gait. */
export function saddleDrainPerHour(gait, endurance) {
  const g = GAITS.includes(gait) ? gait : 'walk';
  return tune(`endurance.rider.SADDLE_DRAIN_PER_H.${g}`) * riderEnduranceFactor(endurance);
}

/** Tailing a climb or leading a descent: rider stamina per kilometre on foot. */
export const footDrainPerKm = (kind, endurance) => (kind === 'tail' ? tune('endurance.rider.TAIL_DRAIN_PER_KM') : tune('endurance.rider.LEAD_DRAIN_PER_KM')) * riderEnduranceFactor(endurance);

/** The rider's stamina after hours in the saddle, kilometres on foot and minutes rested. @param {{ gait?: string, hours?: number, footKm?: number, foot?: string, restMinutes?: number }} s */
export function riderStaminaStep(stamina, endurance, s) {
  let v = num(stamina, tune('endurance.rider.STAMINA_MAX'));
  v -= saddleDrainPerHour(s.gait ?? 'walk', endurance) * Math.max(0, num(s.hours));
  v -= footDrainPerKm(s.foot ?? 'lead', endurance) * Math.max(0, num(s.footKm));
  v += tune('endurance.rider.RECOVER_PER_H_REST') * Math.max(0, num(s.restMinutes)) / 60;
  return clamp(v, 0, tune('endurance.rider.STAMINA_MAX'));
}

/** Under TIRED_AT the rider misses cues: the chance climbs to CUE_MISS_MAX at zero. */
export function cueMissChance(stamina) {
  const t = tune('endurance.rider.TIRED_AT');
  const v = clamp(num(stamina), 0, tune('endurance.rider.STAMINA_MAX'));
  return v >= t ? 0 : tune('endurance.rider.CUE_MISS_MAX') * (1 - v / t);
}

/** Under TIRED_AT the inputs lag, to INPUT_LAG_MAX_S at zero. */
export function inputLagS(stamina) {
  const t = tune('endurance.rider.TIRED_AT');
  const v = clamp(num(stamina), 0, tune('endurance.rider.STAMINA_MAX'));
  return v >= t ? 0 : tune('endurance.rider.INPUT_LAG_MAX_S') * (1 - v / t);
}

/** Agility is balance: a descent past DESCENT_FROM_DEG rolls a fall, FALL_PER_DEG a degree less FALL_PER_AGILITY a point; a seat technique makes the steeper descent safe. @param {{ descentDeg?: number, safeDeg?: number }} d */
export function fallChance(agility, d = {}) {
  const over = Math.max(0, num(d.descentDeg) - tune('endurance.rider.DESCENT_FROM_DEG') - Math.max(0, num(d.safeDeg)));
  return clamp(over * tune('endurance.rider.FALL_PER_DEG') - attr(agility) * tune('endurance.rider.FALL_PER_AGILITY'), 0, 1);
}

/** Staying on a bucking horse: the buck's intensity (0-100, ER-4's) against Agility. */
export const stayOnChance = (agility, buckIntensity) => clamp(1 - clamp(num(buckIntensity), 0, 100) / 100 + attr(agility) * tune('endurance.rider.STAY_PER_AGILITY'), 0, 1);

/** Willpower is composure: the chance the hand Pushes on its own when a rival passes; a Crazy horse is held from HOLD_CRAZY_WILL. @param {{ rivalPassing?: boolean, crazy?: boolean }} c */
export function composure(willpower, c = {}) {
  const w = attr(willpower);
  const urge = c.rivalPassing ? clamp(tune('endurance.rider.URGE_BASE') - w * tune('endurance.rider.URGE_PER_WILL'), 0, 1) : 0;
  return { pushUrge: urge, holdsCrazy: !c.crazy || w >= tune('endurance.rider.HOLD_CRAZY_WILL') };
}

/** Strength loads a horse that refuses (the rope and the pen are ER-4's reads of the same number). */
export const loadingChance = (strength) => clamp(tune('endurance.rider.LOAD_BASE') + attr(strength) * tune('endurance.rider.LOAD_PER_STRENGTH'), 0, 1);

/** Personality prices crew, stud and passage: a multiplier under 1 past the pivot, clamped. */
export const haggleMult = (personality) => clamp(1 - (attr(personality) - tune('endurance.rider.HAGGLE_PIVOT')) * tune('endurance.rider.HAGGLE_PER_POINT'), tune('endurance.rider.HAGGLE_MIN'), tune('endurance.rider.HAGGLE_MAX'));

/** Intelligence reads a pedigree PEDIGREE_PER_GEN points a generation, at least one, at most ER-2's six. */
export const pedigreeDepth = (intelligence) => clamp(Math.floor(attr(intelligence) / tune('endurance.rider.PEDIGREE_PER_GEN')), 1, tune('endurance.rider.PEDIGREE_MAX_GENS'));

/** Speed is the window to answer a spook or a stumble. */
export const reactionS = (speed) => Math.max(tune('endurance.rider.REACTION_MIN_S'), tune('endurance.rider.REACTION_BASE_S') - attr(speed) * tune('endurance.rider.REACTION_PER_SPEED'));

/** Every attribute read at once, for the sheet. @param {Record<string, number>} a */
export function riderReads(a) {
  return {
    enduranceFactor: riderEnduranceFactor(a.endurance),
    fallOnCliff: fallChance(a.agility, { descentDeg: 30 }),
    composure: composure(a.willpower, { rivalPassing: true, crazy: true }),
    loading: loadingChance(a.strength),
    haggle: haggleMult(a.personality),
    pedigreeGenerations: pedigreeDepth(a.intelligence),
    reactionS: reactionS(a.speed),
  };
}
