// @ts-check
// ER-6 (design "Welfare as a system"): a horse's welfare record - collapses, lameness pulls, whip penalties, neglect, a
// doping mark - is public on its registry page and travels with it when sold. Points stand POINTS_STAND_DAYS; crossing
// BAN_AT bans the rider from riding it BAN_DAYS, crossing LOSS_AT loses sanctioned entry LOSS_DAYS, in the spirit of
// the FEI's penalty-point system.
import { tune } from './riderTunables.js';

export const OFFENCES = Object.freeze(['collapse', 'lameness-pull', 'whip', 'neglect', 'doping']);

/** @typedef {{ kind: string, day: number, points: number, note: string|null }} Entry */
/** @typedef {{ entries: readonly Entry[], owners: readonly string[] }} WelfareRecord */

const num = (v, d = 0) => (Number.isFinite(v) ? /** @type {number} */ (v) : d);

/** A clean record under its first owner. @returns {WelfareRecord} */
export const newWelfareRecord = (owner = null) => ({ entries: [], owners: owner ? [owner] : [] });

/** The points an offence costs. */
export const offencePoints = (kind) => (OFFENCES.includes(kind) ? tune(`endurance.welfare.POINTS.${kind}`) : 0);

/** An offence onto the record; an unknown kind is refused. @param {WelfareRecord} r */
export function addOffence(r, kind, day, note = null) {
  if (!OFFENCES.includes(kind)) return { ok: false, reason: 'unknown-offence', record: r };
  const entry = { kind, day: num(day), points: offencePoints(kind), note: note ?? null };
  return { ok: true, reason: null, record: { entries: [...r.entries, entry], owners: [...r.owners] } };
}

/** The points standing on a day: every entry inside POINTS_STAND_DAYS. @param {WelfareRecord} r */
export const pointsAt = (r, day) => r.entries.filter((e) => e.day <= num(day) && num(day) - e.day < tune('endurance.welfare.POINTS_STAND_DAYS')).reduce((a, e) => a + e.points, 0);

/** The sanctions in force on a day: walked entry by entry, a ban or a loss starting the day its line was crossed. @param {WelfareRecord} r */
export function sanctions(r, day) {
  const d = num(day);
  let banFrom = null, lossFrom = null;
  for (let i = 0; i < r.entries.length; i++) {
    const e = r.entries[i];
    if (e.day > d) break;
    const after = r.entries.slice(0, i + 1).filter((x) => e.day - x.day < tune('endurance.welfare.POINTS_STAND_DAYS')).reduce((a, x) => a + x.points, 0);
    const before = after - e.points;
    if (before < tune('endurance.welfare.BAN_AT') && after >= tune('endurance.welfare.BAN_AT')) banFrom = e.day;
    if (before < tune('endurance.welfare.LOSS_AT') && after >= tune('endurance.welfare.LOSS_AT')) lossFrom = e.day;
  }
  const banUntil = banFrom == null ? null : banFrom + tune('endurance.welfare.BAN_DAYS');
  const lostUntil = lossFrom == null ? null : lossFrom + tune('endurance.welfare.LOSS_DAYS');
  return { points: pointsAt(r, d), banned: banUntil != null && d < banUntil, banUntil, sanctionedEntryLost: lostUntil != null && d < lostUntil, lostUntil };
}

/** The registry page's summary: counts per offence, the standing points and sanctions, the owners. @param {WelfareRecord} r */
export function welfareSummary(r, day) {
  const counts = {};
  for (const k of OFFENCES) counts[k] = r.entries.filter((e) => e.kind === k && e.day <= num(day)).length;
  return { counts, ...sanctions(r, day), owners: [...r.owners], entries: r.entries.filter((e) => e.day <= num(day)).length };
}

/** A sale carries the record whole; the buyer joins the owners. @param {WelfareRecord} r */
export const transferOnSale = (r, buyer) => ({ entries: [...r.entries], owners: buyer ? [...r.owners, buyer] : [...r.owners] });
