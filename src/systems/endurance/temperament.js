// @ts-check
// ER-1 (design "Temperament and traits"): one core temperament shapes every ride, a streak is a second one at half
// strength, and the two combine into one numeric profile the hosts read - so Lazy is not simply bad and Crazy not simply
// good. Flags (what a horse refuses, who it trusts) come from the core alone; every number from core plus half the streak.
import { tune } from './husbandryTunables.js';
import { tune as tune0 } from './enduranceTunables.js';

export const CORES = Object.freeze(['willing', 'lazy', 'happy', 'brave', 'crazy', 'fighter', 'steady', 'nervous', 'stubborn']);
/** The line a life shifts a horse along (design "shaped by life"): one step toward Willing, one step toward Nervous. ER-1's reading of the order. */
export const TEMPER_SCALE = Object.freeze(['willing', 'happy', 'steady', 'brave', 'lazy', 'fighter', 'stubborn', 'crazy', 'nervous']);

/** The profile's numbers at their baseline: a horse with no temperament at all. */
function baseline() {
  return {
    pushDelayS: tune('endurance.temper.PUSH_DELAY_S.default'), driftDownS: 0, accelMod: 0, speedMod: 0, costBoon: 0,
    holdRefillMult: 1, recoveryMult: 1, moraleFloor: 0, courageFloor: 0, surge: 0, sulk: 0, hrSwing: 1, learnMult: 1,
    bondGainMult: 1, sourResist: 1, spookPerKm: 0, crowdRecoveryMult: 1, pushHorsemanshipMin: 0,
  };
}

/** What a core adds to the baseline (the multipliers as their distance from 1). @param {string} core */
function deltas(core) {
  switch (core) {
    case 'willing': return { pushDelayS: tune('endurance.temper.PUSH_DELAY_S.willing') - tune('endurance.temper.PUSH_DELAY_S.default'), bondGainMult: tune('endurance.temper.WILLING_BOND_GAIN') - 1, sourResist: tune('endurance.temper.WILLING_SOUR_RESIST') - 1 };
    case 'lazy': return { pushDelayS: tune('endurance.temper.PUSH_DELAY_S.lazy') - tune('endurance.temper.PUSH_DELAY_S.default'), driftDownS: tune('endurance.temper.LAZY_DRIFT_S'), accelMod: tune('endurance.temper.LAZY_ACCEL'), costBoon: tune0('endurance.boon.LAZY_COST'), holdRefillMult: tune('endurance.temper.LAZY_HOLD_REFILL') - 1 };
    case 'happy': return { costBoon: tune('endurance.temper.HAPPY_ENERGY_BOON'), moraleFloor: tune('endurance.temper.HAPPY_MORALE_FLOOR'), sourResist: tune('endurance.temper.HAPPY_SOUR_RESIST') - 1 };
    case 'brave': return { courageFloor: tune('endurance.temper.BRAVE_COURAGE_FLOOR') };
    case 'crazy': return { speedMod: tune('endurance.temper.CRAZY_SPEED'), accelMod: tune('endurance.temper.CRAZY_ACCEL'), spookPerKm: tune('endurance.temper.CRAZY_SPOOK_PER_KM') };
    case 'fighter': return { surge: tune('endurance.temper.FIGHTER_SURGE'), sulk: tune('endurance.temper.FIGHTER_SULK') };
    case 'steady': return { recoveryMult: tune0('endurance.boon.STEADY_RECOVERY'), hrSwing: tune('endurance.temper.STEADY_HR_SWING') - 1, learnMult: tune('endurance.temper.STEADY_LEARN') - 1 };
    case 'nervous': return { hrSwing: tune('endurance.temper.NERVOUS_HR_SWING') - 1, learnMult: tune('endurance.temper.NERVOUS_LEARN') - 1, crowdRecoveryMult: tune('endurance.temper.NERVOUS_CROWD_RECOVERY') - 1, spookPerKm: tune('endurance.temper.NERVOUS_SPOOK_PER_KM') };
    case 'stubborn': return { pushHorsemanshipMin: tune('endurance.temper.STUBBORN_HORSEMANSHIP') };
    default: return {};
  }
}

/**
 * The profile of a core with a streak: baseline + the core's deltas + STREAK_STRENGTH x the streak's. The flags are the
 * core's only (a half-strength refusal is no refusal). An unknown core reads as none; a streak equal to the core is none.
 * @param {string|null|undefined} core @param {string|null|undefined} [streak]
 */
export function temperamentProfile(core, streak) {
  const p = baseline();
  const c = CORES.includes(core ?? '') ? /** @type {string} */ (core) : null;
  const s = CORES.includes(streak ?? '') && streak !== c ? /** @type {string} */ (streak) : null;
  const add = (d, w) => { for (const k of Object.keys(d)) p[k] += d[k] * w; };
  if (c) add(deltas(c), 1);
  if (s) add(deltas(s), tune('endurance.temper.STREAK_STRENGTH'));
  p.pushDelayS = Math.max(0, p.pushDelayS);
  return Object.freeze({
    core: c, streak: s, ...p,
    baitImmune: c === 'stubborn',
    refusesStrangerWater: c === 'stubborn',
    crowdImmune: c === 'happy',
    riskyRoutes: c === 'brave',
    bondedOnlyFull: c === 'crazy',
    spookUnbondedOnly: c === 'crazy',
  });
}

/** Whether a Push is answered and after how long: a soured horse refuses; Stubborn ignores a rider under its threshold. @param {ReturnType<typeof temperamentProfile>} p @param {{ horsemanship?: number, soured?: boolean }} r */
export function pushResponse(p, r = {}) {
  if (r.soured) return { obeys: false, delayS: 0 };
  if ((r.horsemanship ?? 0) < p.pushHorsemanshipMin) return { obeys: false, delayS: 0 };
  return { obeys: true, delayS: p.pushDelayS };
}

/** A Lazy horse left unattended for `unattendedS` drops a gait. @param {ReturnType<typeof temperamentProfile>} p */
export const driftsDown = (p, unattendedS) => p.driftDownS > 0 && unattendedS >= p.driftDownS;

/** The Fighter's read of a rival `gapM` ahead (negative behind): the surge neck-and-neck, the sulk far off. @param {ReturnType<typeof temperamentProfile>} p */
export function rivalEffect(p, gapM) {
  const gap = Math.abs(Number.isFinite(gapM) ? gapM : Infinity);
  if (p.surge <= 0 && p.sulk <= 0) return { speedBoost: 0, costBane: 0 };
  if (gap <= tune('endurance.temper.FIGHTER_NECK_M')) return { speedBoost: p.surge, costBane: 0 };
  if (gap > tune('endurance.temper.FIGHTER_SULK_M')) return { speedBoost: 0, costBane: p.sulk };
  return { speedBoost: 0, costBane: 0 };
}

/** The chance per kilometre of a spook: Crazy only under a stranger, Nervous always, damped by Courage (the Brave floor counts). @param {ReturnType<typeof temperamentProfile>} p @param {{ bonded?: boolean, courage?: number }} r */
export function spookChancePerKm(p, r = {}) {
  let c = p.spookPerKm;
  if (p.spookUnbondedOnly && r.bonded) c = 0;
  const courage = Math.max(r.courage ?? 0, p.courageFloor);
  return Math.max(0, c * (1 - tune('endurance.temper.SPOOK_COURAGE_DAMP') * Math.min(100, Math.max(0, courage)) / 100));
}

/** The pulse's recovery multiplier in a crowd: Nervous slows, Happy does not notice. @param {ReturnType<typeof temperamentProfile>} p */
export const crowdRecovery = (p, inCrowd) => (inCrowd && !p.crowdImmune ? p.crowdRecoveryMult : 1);

/** The pulse's distance from its target, widened or narrowed by the swing: what the gauges' step sees as `hr`. @param {ReturnType<typeof temperamentProfile>} p */
export const swungHeartRate = (p, hr, target) => target + (hr - target) * p.hrSwing;

/** ER-0's boon context booleans, from a temperament: the full-strength core only (the numeric profile carries the streak). */
export function boonFlags(core, streak, quirks = []) {
  return { lazy: core === 'lazy', steady: core === 'steady', soured: quirks.includes('soured') };
}

/** The profile's numbers folded for a ride, with the Fighter's rival and the hold's crew: what a host adds to ER-0's mods. @param {ReturnType<typeof temperamentProfile>} p @param {{ gapM?: number }} r */
export function temperamentMods(p, r = {}) {
  const rival = rivalEffect(p, r.gapM ?? Infinity);
  return { costBoon: p.costBoon, costBane: rival.costBane, speedMod: p.speedMod + rival.speedBoost, accelMod: p.accelMod, recoveryMult: p.recoveryMult, refillMult: p.holdRefillMult, moraleFloor: p.moraleFloor };
}
