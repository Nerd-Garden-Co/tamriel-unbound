// @ts-check
// ER-7 (design "Entry and qualification"): each tier needs completions at the tier below, HELD ON THE HORSE, as real
// endurance does it; a rider's own qualification is separate for grand races and the Great Race (two Hundreds in the
// saddle and a Wayfinding threshold); juniors ride with a sponsor. The tier's numbers are ER-5's course law and come in
// as `req`; this law keeps the records, judges them and writes the entry card the breeder reads before risking a horse.
import { tune } from './circuitTunables.js';
import { FORMAT_IDS, TIERS, formatOf, runsAt, permadeath, stringOf, teamRiders } from './formats.js';

/** @typedef {{ completions: Readonly<Record<string, number>>, classicKm: number, hundreds: number, totalKm: number }} HorseRecord */
/** @typedef {{ hundredsRidden: number, totalKm: number, bestConditions: number }} RiderRecord */
/** @typedef {{ age?: number, ldCompletions?: number, classicKm?: number, hundreds?: number, riderHundreds?: number, riderWayfinding?: number }} TierReq */

/** @returns {HorseRecord} */
export const newHorseRecord = () => Object.freeze({ completions: Object.freeze(Object.fromEntries(TIERS.map((t) => [t, 0]))), classicKm: 0, hundreds: 0, totalKm: 0 });
/** @returns {RiderRecord} */
export const newRiderRecord = () => Object.freeze({ hundredsRidden: 0, totalKm: 0, bestConditions: 0 });

/** A finished event lands on the horse: the tier's completion, Classic kilometres, a Hundred counted by its distance. @param {HorseRecord} r */
export function recordCompletion(r, { tier, km, finished }) {
  if (!finished || !TIERS.includes(tier)) return r;
  const completions = { ...r.completions, [tier]: (r.completions[tier] ?? 0) + 1 };
  const kmN = Math.max(0, Number.isFinite(km) ? km : 0);
  return Object.freeze({
    completions: Object.freeze(completions),
    classicKm: r.classicKm + (tier === 'classic' ? kmN : 0),
    hundreds: r.hundreds + (tier === 'hundred' && kmN >= tune('endurance.entry.HUNDRED_KM') ? 1 : 0),
    totalKm: r.totalKm + kmN,
  });
}
/** The same event on the rider: a Hundred in the saddle, the kilometres, a Best Condition ridden. @param {RiderRecord} r */
export function recordRide(r, { tier, km, finished, bestCondition = false }) {
  if (!finished) return r;
  const kmN = Math.max(0, Number.isFinite(km) ? km : 0);
  return Object.freeze({
    hundredsRidden: r.hundredsRidden + (tier === 'hundred' && kmN >= tune('endurance.entry.HUNDRED_KM') ? 1 : 0),
    totalKm: r.totalKm + kmN,
    bestConditions: r.bestConditions + (bestCondition ? 1 : 0),
  });
}

/** The horse against the tier's requirement (ER-5's numbers): age, LD completions, Classic kilometres, Hundreds. @param {{ ageYears: number, record: HorseRecord }} h @param {TierReq} req */
export function horseQualifies(h, req) {
  if (req.age != null && !(h.ageYears >= req.age)) return { ok: false, why: 'age' };
  if (req.ldCompletions != null && (h.record.completions.ld ?? 0) < req.ldCompletions) return { ok: false, why: 'ld-completions' };
  if (req.classicKm != null && h.record.classicKm < req.classicKm) return { ok: false, why: 'classic-km' };
  if (req.hundreds != null && h.record.hundreds < req.hundreds) return { ok: false, why: 'hundreds' };
  return { ok: true, why: null };
}
/** The rider's own bar on the grand formats; a junior needs a sponsor who qualifies. @param {{ level: number, wayfinding: number, record: RiderRecord, sponsor?: { level: number, wayfinding: number, record: RiderRecord }|null }} rider @param {TierReq} req */
export function riderQualifies(rider, req) {
  const junior = rider.level < tune('endurance.entry.JUNIOR_LEVEL');
  if (junior && tune('endurance.entry.JUNIOR_SPONSOR') === 1) {
    if (!rider.sponsor) return { ok: false, why: 'sponsor', junior };
    const s = riderQualifies({ ...rider.sponsor, sponsor: null }, req);
    if (!s.ok) return { ok: false, why: `sponsor-${s.why}`, junior };
    return { ok: true, why: null, junior };
  }
  if (req.riderHundreds != null && rider.record.hundredsRidden < req.riderHundreds) return { ok: false, why: 'rider-hundreds', junior };
  if (req.riderWayfinding != null && rider.wayfinding < req.riderWayfinding) return { ok: false, why: 'rider-wayfinding', junior };
  return { ok: true, why: null, junior };
}

/** The entry fee: the tier's, or the format's own where it has one; a match race's stakes are its own. */
export function entryFee(id, tier, { stakes = 0 } = {}) {
  if (id === 'match') return Math.max(0, stakes);
  if (['relay', 'war', 'courier'].includes(id)) return tune(`endurance.entry.FEE_GOLD_FORMAT.${id}`);
  return TIERS.includes(tier) ? tune(`endurance.entry.FEE_GOLD.${tier}`) : 0;
}

/**
 * The entry card: the verdict with its reason, the fee, the death rule, the aids, the string and the riders, the
 * fit-to-sail flag on sea formats. A format that does not run at the tier, a horse or rider short of the bar, a team
 * short of riders or a string too long is refused with the word.
 * @param {{ format: string, tier: string, horses?: number, riders?: number, stakes?: number, fitToSail?: boolean|null }} e
 * @param {{ ageYears: number, record: HorseRecord }|null} horse @param {Parameters<typeof riderQualifies>[0]} rider @param {TierReq} req
 */
export function entryCard(e, horse, rider, req) {
  const f = formatOf(e.format);
  const base = { format: e.format, tier: e.tier, fee: entryFee(e.format, e.tier, { stakes: e.stakes }), permadeath: permadeath(e.format, e.tier), whips: f?.whips ?? false, spurs: f?.spurs ?? false, string: stringOf(e.format), riders: teamRiders(e.format) };
  const refuse = (why) => Object.freeze({ ...base, ok: false, why });
  if (!f || !FORMAT_IDS.includes(e.format)) return refuse('format');
  if (!runsAt(e.format, e.tier)) return refuse('tier');
  if ((e.horses ?? 1) > base.string && e.format !== 'relay') return refuse('string');
  if ((e.riders ?? 1) < base.riders) return refuse('riders');
  if (e.format !== 'relay') {
    if (!horse) return refuse('horse');
    const h = horseQualifies(horse, req);
    if (!h.ok) return refuse(h.why);
  }
  const r = riderQualifies(rider, req);
  if (!r.ok) return refuse(r.why);
  if (e.format === 'sail' && e.fitToSail === false) return refuse('fit-to-sail');
  return Object.freeze({ ...base, ok: true, why: null, junior: r.junior, sponsor: r.junior ? rider.sponsor ?? null : null });
}
