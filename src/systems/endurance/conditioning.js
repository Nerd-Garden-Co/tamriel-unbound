// @ts-check
// ER-1 (design "Condition rules"): Condition climbs toward Potential with diminishing returns - the last 10 % takes as
// long as the first 50 % - decays when the horse stands idle, and after a race the mode enforces rest. Base before
// speed is ER-0's mileage budget read here as `baseDone`.
import { tune } from './husbandryTunables.js';
import { tune as tune0 } from './enduranceTunables.js';
import { STATS, STAT_FAMILY } from './horseStats.js';
import { lamenessGrade } from './gauges.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** The share of Potential a Condition holds. */
export const fill = (cond, pot) => (pot > 0 ? clamp(cond / pot, 0, 1) : 0);

/** One session's gain on a stat: GAIN_POINTS per effort unit, shrinking as (1 - fill)^GAIN_CURVE. */
export function trainStat(cond, pot, effort) {
  if (!(pot > 0) || !(effort > 0)) return clamp(cond, 0, Math.max(0, pot));
  const f = fill(cond, pot);
  return Math.min(pot, cond + effort * tune('endurance.train.GAIN_POINTS') * Math.pow(1 - f, tune('endurance.train.GAIN_CURVE')));
}

/** Sessions of `effort` to lift a stat from one share of Potential to another (the pin's proof of the curve). */
export function sessionsTo(pot, fromShare, toShare, effort = 1) {
  let c = pot * fromShare, n = 0;
  const target = pot * toShare;
  while (c < target && n < 100000) { c = trainStat(c, pot, effort); n++; }
  return n;
}

/** Every stat after a session's effort units per stat. @param {Record<string, number>} condition @param {Record<string, number>} potential @param {Record<string, number>} efforts */
export function trainStats(condition, potential, efforts) {
  const out = {};
  for (const k of STATS) out[k] = efforts[k] > 0 ? trainStat(condition[k] ?? 0, potential[k] ?? 0, efforts[k]) : clamp(condition[k] ?? 0, 0, potential[k] ?? 0);
  return out;
}

/** Idle decay: past IDLE_DAYS unridden, each family loses its IDLE_DECAY a day (x the keeper's retention), never under
 *  IDLE_FLOOR_SHARE of Potential. @param {Record<string, number>} condition @param {Record<string, number>} potential */
export function idleDecay(condition, potential, idleDays, retentionMult = 1) {
  const days = Math.max(0, (Number.isFinite(idleDays) ? idleDays : 0) - tune('endurance.train.IDLE_DAYS'));
  const out = {};
  for (const k of STATS) {
    const pot = potential[k] ?? 0, cur = condition[k] ?? 0;
    const loss = days * tune(`endurance.train.IDLE_DECAY.${STAT_FAMILY[k] ?? 'other'}`) * Math.max(0, retentionMult);
    out[k] = clamp(Math.max(cur - loss, Math.min(cur, pot * tune('endurance.train.IDLE_FLOOR_SHARE'))), 0, pot);
  }
  return out;
}

/** Base before speed: LEGS_UP_KM of slow work are in. @param {{ slowKm: number }} m */
export const baseDone = (m) => (m.slowKm ?? 0) >= tune0('endurance.age.LEGS_UP_KM');

/** Mandatory rest after a race: REST_DAYS_LOW at REST_KM_LOW to REST_DAYS_HIGH at REST_KM_HIGH along a line, never under
 *  REST_MIN_DAYS; a collapse adds REST_COLLAPSE_DAYS, a serious injury REST_INJURY_DAYS. @param {{ collapsed?: boolean, injured?: boolean }} r */
export function restAfterRaceDays(km, r = {}) {
  const kl = tune('endurance.train.REST_KM_LOW'), kh = tune('endurance.train.REST_KM_HIGH');
  const dl = tune('endurance.train.REST_DAYS_LOW'), dh = tune('endurance.train.REST_DAYS_HIGH');
  const k = Math.max(0, Number.isFinite(km) ? km : 0);
  let days = Math.max(tune('endurance.train.REST_MIN_DAYS'), dl + (k - kl) * (dh - dl) / (kh - kl));
  if (r.collapsed) days += tune('endurance.train.REST_COLLAPSE_DAYS');
  if (r.injured) days += tune('endurance.train.REST_INJURY_DAYS');
  return days;
}

/** The damage that never heals: a share of the worst a horse was campaigned at, once grade 4 or 5. */
export function permanentFloor(peakDamage) {
  const d = Math.max(0, peakDamage ?? 0);
  if (d >= tune0('endurance.gauge.LAME_GRADE.4')) return d * tune('endurance.train.PERMANENT_SHARE_GRADE5');
  if (d >= tune0('endurance.gauge.LAME_GRADE.3')) return d * tune('endurance.train.PERMANENT_SHARE_GRADE4');
  return 0;
}

/** Rest days heal Soundness damage HEAL_PER_DAY a day while the grade is HEAL_MAX_GRADE or under (grade 3 waits for a vet, ER-6), never under the permanent floor. */
export function healDamage(damage, days, peakDamage = damage) {
  if (lamenessGrade(damage) > tune('endurance.train.HEAL_MAX_GRADE')) return damage;
  return Math.max(permanentFloor(peakDamage), damage - Math.max(0, days) * tune('endurance.train.HEAL_PER_DAY'));
}
