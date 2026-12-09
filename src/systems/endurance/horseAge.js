// @ts-check
// ER-0 (design "Age"): one horse-year = HORSE_YEAR_REAL_DAYS real days; foal, yearling, young (backed at 3), a prime that
// depends on the family - endurance 8-12, speed and power 5-9, Soundness fragile before 5 and after 15 - Late and Early
// Bloomer shifting the curves two years, and a mileage budget on Soundness that a horse campaigned young spends early.
import { tune } from './enduranceTunables.js';
import { STATS, STAT_FAMILY } from './horseStats.js';
import { stream } from './seedStream.js';

export const STAGES = Object.freeze(['foal', 'yearling', 'young', 'adult', 'aged']);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** @param {number} ageYears */
export function stageOf(ageYears) {
  if (!(ageYears >= 1)) return 'foal';
  if (ageYears < 2) return 'yearling';
  if (ageYears < 4) return 'young';
  return ageYears < tune('endurance.age.PEAK_SOUNDNESS.1') ? 'adult' : 'aged';
}

/** @param {number} ageYears @param {number} realDays */
export const ageAfterDays = (ageYears, realDays) => ageYears + Math.max(0, realDays) / tune('endurance.age.HORSE_YEAR_REAL_DAYS');

/** The years a horse lives, LIFE_MIN..LIFE_MAX off its own seed (ER-6 reads it at the end). @param {string} id */
export function lifespanYears(id) {
  const lo = tune('endurance.age.LIFE_MIN'), hi = tune('endurance.age.LIFE_MAX');
  return lo + Math.floor(stream(id, 'life')() * (hi - lo + 1));
}

/** The family's peak years. @param {string} family */
export function peakYears(family) {
  const k = family === 'endurance' ? 'PEAK_ENDURANCE' : family === 'speed' ? 'PEAK_SPEED' : family === 'soundness' ? 'PEAK_SOUNDNESS' : 'PEAK_OTHER';
  return [tune(`endurance.age.${k}.0`), tune(`endurance.age.${k}.1`)];
}

/** The Soundness budget: MILEAGE_BUDGET_KM, plus the legs-up bonus once LEGS_UP_KM of slow work are in. @param {{ hardKm: number, slowKm: number }} m */
export const mileageBudgetKm = (m) => tune('endurance.age.MILEAGE_BUDGET_KM') + (m.slowKm >= tune('endurance.age.LEGS_UP_KM') ? tune('endurance.age.LEGS_UP_BONUS_KM') : 0);

/** Kilometres ridden: hard ones spend the budget (doubled before YOUNG_UNTIL), slow ones build the base. @param {{ hardKm: number, slowKm: number }} m */
export function spendMileage(m, km, ageYears, hard) {
  const k = Math.max(0, km);
  if (!hard) return { hardKm: m.hardKm, slowKm: m.slowKm + k };
  const mult = ageYears < tune('endurance.age.YOUNG_UNTIL') ? tune('endurance.age.YOUNG_SPEND_MULT') : 1;
  return { hardKm: m.hardKm + k * mult, slowKm: m.slowKm };
}

/** The years the Soundness curve is pushed along by a budget spent past MILEAGE_SPENT_FROM. @param {{ hardKm: number, slowKm: number }} m */
export function mileageAgeShift(m) {
  const from = tune('endurance.age.MILEAGE_SPENT_FROM');
  const share = clamp(m.hardKm / mileageBudgetKm(m), 0, 1);
  return share <= from ? 0 : (share - from) / (1 - from) * tune('endurance.age.MILEAGE_AGE_YEARS');
}

/** The age the curves read for a horse: a Late Bloomer two years younger, an Early one two older; the Soundness curve
 *  also the mileage shift older. @param {{ ageYears: number, bloomer?: string|null, mileage?: { hardKm: number, slowKm: number } }} h @param {string} family */
export function curveAge(h, family) {
  const shift = tune('endurance.age.BLOOMER_SHIFT_YEARS');
  let a = h.ageYears + (h.bloomer === 'early' ? shift : h.bloomer === 'late' ? -shift : 0);
  if (family === 'soundness' && h.mileage) a += mileageAgeShift(h.mileage);
  return a;
}

/** The curve's value at an age: UNBACKED under BACKED_AT, a rise over RISE_YEARS to the peak, 1 across it, a decline after. @param {number} a @param {string} family */
export function curveAt(a, family) {
  if (a < tune('endurance.age.BACKED_AT')) return tune('endurance.age.UNBACKED');
  const [ps, pe] = peakYears(family);
  const sound = family === 'soundness';
  const floor = sound ? tune('endurance.age.SOUND_RISE_FLOOR') : tune('endurance.age.RISE_FLOOR');
  const decline = sound ? tune('endurance.age.SOUND_DECLINE_PER_YEAR') : tune('endurance.age.DECLINE_PER_YEAR');
  const rise = tune('endurance.age.RISE_YEARS');
  if (a < ps) return floor + (1 - floor) * clamp((a - (ps - rise)) / rise, 0, 1);
  if (a <= pe) return 1;
  return Math.max(tune('endurance.age.DECLINE_FLOOR'), 1 - (a - pe) * decline);
}

/** The age factor of one stat for this horse. @param {{ ageYears: number, bloomer?: string|null, mileage?: { hardKm: number, slowKm: number } }} h @param {string} stat */
export const ageFactor = (h, stat) => curveAt(curveAge(h, STAT_FAMILY[stat] ?? 'other'), STAT_FAMILY[stat] ?? 'other');

/** What the horse does on the day before boons and banes: Condition x the age curve. @param {{ condition: Record<string, number>, ageYears: number, bloomer?: string|null, mileage?: { hardKm: number, slowKm: number } }} h @param {string} stat */
export const effectiveStat = (h, stat) => (h.condition[stat] ?? 0) * ageFactor(h, stat);

/** Every stat on the day. @param {{ condition: Record<string, number>, ageYears: number, bloomer?: string|null, mileage?: { hardKm: number, slowKm: number } }} h */
export function effectiveStats(h) {
  const out = {};
  for (const k of STATS) out[k] = effectiveStat(h, k);
  return out;
}

/** Fertility 0..1: mares MARE_FERTILE, stallions STALLION_FERTILE, rising over the edge years at both ends; geldings none. @param {string} sex @param {number} ageYears */
export function fertility(sex, ageYears) {
  const k = sex === 'mare' ? 'MARE_FERTILE' : sex === 'stallion' ? 'STALLION_FERTILE' : null;
  if (!k) return 0;
  const lo = tune(`endurance.age.${k}.0`), hi = tune(`endurance.age.${k}.1`), e = tune('endurance.age.FERTILITY_EDGE_YEARS') + 1;
  if (!(ageYears >= lo) || ageYears > hi) return 0;
  return Math.min(1, (ageYears - lo + 1) / e, (hi - ageYears + 1) / e);
}
