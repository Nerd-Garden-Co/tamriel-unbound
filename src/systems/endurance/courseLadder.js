// @ts-check
// ER-5 (design "The ladder", "Entry and qualification"): what a tier asks and gives - the horse's age and the completions
// held on it, the rider's own bar for grand races, the gates and holds, the riding hours of a staged ride, the camps
// every night's distance, the kit and water a rider may carry. The tiers' KM bands are courseSchema's.
import { tune } from './raceTunables.js';
import { TIERS, courseKm } from './courseSchema.js';

/** The marking a tier carries (design "Navigation": thinner with tier). */
export const MARKING = Object.freeze({
  street: Object.freeze({ ribbons: true, chalk: false, mapPins: true, signposts: true }),
  ld: Object.freeze({ ribbons: true, chalk: false, mapPins: true, signposts: true }),
  classic: Object.freeze({ ribbons: true, chalk: true, mapPins: false, signposts: true }),
  hundred: Object.freeze({ ribbons: true, chalk: true, mapPins: false, signposts: true }),
  staged: Object.freeze({ ribbons: false, chalk: false, mapPins: false, signposts: true }),
  grand: Object.freeze({ ribbons: false, chalk: false, mapPins: false, signposts: true }),
});

/** Everything the tier lays down, from the tunables. */
export function tierRules(tier) {
  const t = TIERS.includes(tier) ? tier : 'street';
  const gates = t === 'ld' || t === 'classic' || t === 'hundred' ? tune(`endurance.course.GATES.${t}`) : 0;
  const hold = t === 'classic' || t === 'hundred' ? tune(`endurance.course.HOLD_MIN.${t}`) : 0;
  return Object.freeze({
    tier: t,
    kmMin: tune(`endurance.course.TIER_KM.${t}.0`), kmMax: tune(`endurance.course.TIER_KM.${t}.1`),
    entryAge: tune(`endurance.course.ENTRY_AGE.${t}`),
    ldCompletions: t === 'classic' ? tune('endurance.course.ENTRY_LD_COMPLETIONS') : 0,
    classicKm: t === 'hundred' ? tune('endurance.course.ENTRY_CLASSIC_KM') : 0,
    hundreds: t === 'staged' || t === 'grand' ? tune(`endurance.course.ENTRY_HUNDREDS.${t}`) : 0,
    riderHundreds: t === 'grand' ? tune('endurance.course.RIDER_HUNDREDS.grand') : 0,
    riderWayfinding: t === 'grand' ? tune('endurance.course.RIDER_WAYFINDING.grand') : 0,
    gates, holdMin: hold,
    holdLongMin: t === 'hundred' ? tune('endurance.course.HOLD_LONG_MIN.hundred') : hold,
    holdLongCount: t === 'hundred' ? tune('endurance.course.HOLD_LONG_COUNT.hundred') : 0,
    staged: t === 'staged' || t === 'grand',
    ridingFromH: tune('endurance.course.RIDING_FROM_H'), ridingToH: tune('endurance.course.RIDING_TO_H'),
    restEveryDays: t === 'grand' ? tune('endurance.course.GRAND_REST_EVERY_DAYS') : 0,
    string: t === 'grand' ? tune('endurance.course.GRAND_STRING') : 1,
    signEveryM: tune(`endurance.course.SIGN_EVERY_M.${t}`), ribbonM: tune(`endurance.mark.RIBBON_M.${t}`),
    kitKg: tune(`endurance.hazard.KIT_KG.${t}`), carryWaterL: tune(`endurance.hazard.CARRY_WATER_L.${t}`),
    marking: MARKING[t],
  });
}

/** The hold at the n-th gate of the tier (1-based, gateCount in all): a Hundred's long holds fall on its even gates (the worked 40/50/40/50). */
export function holdAtGate(tier, n, gateCount) {
  const r = tierRules(tier);
  if (r.holdLongCount > 0 && n % 2 === 0 && n <= gateCount) return r.holdLongMin;
  return r.holdMin;
}

/** Whether the pair may enter: the horse's age and completions held on it, the rider's own bar above the Hundred. @param {{ ageYears: number, ldCompletions?: number, classicKm?: number, hundreds?: number }} horse @param {{ hundreds?: number, wayfinding?: number }} [rider] */
export function entryCheck(tier, horse, rider = {}) {
  const r = tierRules(tier);
  const why = [];
  if (!(horse.ageYears >= r.entryAge)) why.push('age');
  if ((horse.ldCompletions ?? 0) < r.ldCompletions) why.push('ld-completions');
  if ((horse.classicKm ?? 0) < r.classicKm) why.push('classic-km');
  if ((horse.hundreds ?? 0) < r.hundreds) why.push('hundreds');
  if ((rider.hundreds ?? 0) < r.riderHundreds) why.push('rider-hundreds');
  if ((rider.wayfinding ?? 0) < r.riderWayfinding) why.push('rider-wayfinding');
  return { ok: why.length === 0, why };
}

/** A staged ride's camps: one gate at every night's distance along the course, the finish closing the last day. */
export function stagedCamps(km) {
  const day = tune('endurance.course.STAGED_KM_PER_DAY');
  const out = [];
  for (let at = day; at < km; at += day) out.push(at);
  return out;
}

/** A night's camp as a gate: the hours outside the riding hours, in real minutes, held there (ENDURANCE-PLAN default 1). */
export const campHoldMin = () => (24 - (tune('endurance.course.RIDING_TO_H') - tune('endurance.course.RIDING_FROM_H'))) * 60 / tune('endurance.clock.NIRN_MIN_PER_REAL_MIN');

/** Nirn days a staged ride takes, and the rest days a grand race adds every fifth. */
export function stagedDays(tier, km) {
  const r = tierRules(tier);
  const days = Math.max(1, Math.ceil(km / tune('endurance.course.STAGED_KM_PER_DAY')));
  const rest = r.restEveryDays > 0 ? Math.floor((days - 1) / r.restEveryDays) : 0;
  return { ridingDays: days, restDays: rest, days: days + rest };
}

/** Whether the Nirn hour is inside the riding hours. */
export const withinRidingHours = (hour) => hour >= tune('endurance.course.RIDING_FROM_H') && hour < tune('endurance.course.RIDING_TO_H');

/** The days a course's length spans on the ladder, the loops a Hundred-shaped record carries. @param {import('./courseSchema.js').CourseRecord} c */
export function courseSummary(c) {
  const km = courseKm(c.points);
  const r = tierRules(c.tier);
  return { id: c.id, tier: c.tier, km, camps: r.staged ? stagedCamps(km) : [], ...(r.staged ? stagedDays(c.tier, km) : { ridingDays: 1, restDays: 0, days: 1 }), permadeath: c.permadeath, held: c.held ?? null };
}
