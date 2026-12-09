// @ts-check
// BUNDLE-B3-2 (design bundle spec 04 sections 2.1, 6, 9.1; owner Q4/Q5 2026-11-29): CHARTERS, CAPACITIES AND THE
// ACTIVITY DEFENSE MULTIPLIER - the six charter kinds as rows (a column on a Seat, never a second system), the five
// regional capacity axes, the daily upkeep `base x n x (1 + k(n-1))` over weighted holdings under a cap with
// declared allied holdings aggregated (a shell guild gains nothing; social contact alone counts for nothing), the
// upkeep grace ring, and the ADM: a bounded multiplier from VERIFIED regional activity in the contribution ledgers
// (never presence, never chat), decaying weekly, published as a tier not a number, scaling capture timers up and
// vulnerability windows down. Pure; seats/turning.rs's Overreach and the map badge are the hosts.
import { tune } from './bundleTunables.js';

/** The six charter kinds (2.1): what each grants and what each may never claim. */
export const CHARTER_KINDS = Object.freeze([
  Object.freeze({ kind: 'homestead', authority: 'personal lease', roadTax: false, militarySovereignty: false, protection: 'full', services: 'full', riskDisclosed: false }),
  Object.freeze({ kind: 'royal', authority: 'kingdom recognizes the holding', roadTax: true, militarySovereignty: true, protection: 'full', services: 'full', riskDisclosed: false }),
  Object.freeze({ kind: 'clan', authority: 'local clan recognition', roadTax: true, militarySovereignty: true, protection: 'full', services: 'full', riskDisclosed: false }),
  Object.freeze({ kind: 'free', authority: 'independent frontier claim', roadTax: true, militarySovereignty: true, protection: 'limited', services: 'limited', riskDisclosed: true }),
  Object.freeze({ kind: 'daedric', authority: 'cult-backed ritual claim', roadTax: true, militarySovereignty: true, protection: 'limited', services: 'full', riskDisclosed: true, criminalImmunity: false, compulsoryWorship: false }),
  Object.freeze({ kind: 'outlaw', authority: 'unrecognized holding', roadTax: false, militarySovereignty: false, protection: 'none', services: 'restricted', riskDisclosed: true }),
]);
export const charterOf = (kind) => CHARTER_KINDS.find((c) => c.kind === kind) ?? null;
/** The five capacity axes (6; 05 section 5). */
export const CAPACITY_AXES = Object.freeze(['workforce', 'provisions', 'materials', 'authority', 'aetheric']);
/** A region's capacities as whole units per axis; a missing axis is 0 (a food-poor mining zone imports provisions). @param {Partial<Record<string, number>>} rows */
export const regionCapacities = (rows) => Object.freeze(Object.fromEntries(CAPACITY_AXES.map((a) => [a, Math.max(0, Math.floor(rows[a] ?? 0))])));
/** Whether a holding's needs fit the region's capacities (every axis). */
export const capacityOk = (caps, needs) => CAPACITY_AXES.every((a) => (needs[a] ?? 0) <= (caps[a] ?? 0));

/**
 * DAILY UPKEEP (6): base x n x (1 + k(n-1)) with n the holdings' weighted count (a holding's weight = its value share
 * of the mean, 1 by default), under a cap of base x n x UPKEEP_CAP_X; declared allied holdings are aggregated into n
 * so a chain of shell guilds pays as one.
 * @param {number} base @param {readonly number[]} weights
 */
export function upkeepDaily(base, weights) {
  const n = weights.length;
  if (!(base > 0) || n === 0) return 0;
  const w = weights.reduce((s, x) => s + Math.max(0, x), 0);
  const k = tune('contests.bundle.parcel.UPKEEP_K');
  const raw = base * w * (1 + k * (n - 1));
  return Math.round(Math.min(raw, base * n * tune('contests.bundle.parcel.UPKEEP_CAP_X')) * 100) / 100;
}
/** The holdings a guild answers upkeep for: its own plus every holding of a DECLARED ally/vassal (treaty rows), never a guild merely in contact. @param {{ own: readonly number[], declared: readonly (readonly number[])[], contacts?: readonly (readonly number[])[] }} h */
export const aggregateHoldings = (h) => [...h.own, ...h.declared.flat()];
/** The upkeep ring (2.1 lifecycle): paid -> active; unpaid -> delinquent; past the grace -> reclaimable notice; the notice is visible, never a silent deletion. */
export function upkeepState(paidThroughDay, nowDay) {
  if (nowDay <= paidThroughDay) return 'active';
  const late = nowDay - paidThroughDay;
  if (late <= tune('contests.bundle.parcel.UPKEEP_GRACE_DAYS')) return 'delinquent';
  if (late <= tune('contests.bundle.parcel.UPKEEP_GRACE_DAYS') + tune('contests.bundle.parcel.RECLAIM_DAYS')) return 'grace';
  return 'reclaimable';
}

// ── the Activity Defense Multiplier (9.1; PVP-D16, owner Q4) ──
/** The ledger kinds that count as verified activity (never presence, never chat). */
export const ADM_KINDS = Object.freeze(['pve_kill', 'craft', 'trade_settled', 'ward_work']);
/** @typedef {{ index: number, weekId: number|null, version: number }} Adm */
/** @returns {Adm} */
export const newAdm = () => ({ index: 0, weekId: null, version: 0 });
/** Verified activity credited in whole units; an unlisted kind credits nothing. */
export function creditActivity(a, kind, units) {
  if (!ADM_KINDS.includes(kind) || !(units > 0)) return 0;
  const u = Math.floor(units);
  a.index += u;
  a.version += 1;
  return u;
}
/** The WEEKLY DECAY, once per week id (a replayed week decays nothing). */
export function decayWeekly(a, weekId) {
  if (!Number.isSafeInteger(weekId) || (a.weekId != null && weekId <= a.weekId)) return false;
  const weeks = a.weekId == null ? 1 : weekId - a.weekId;
  a.index = Math.floor(a.index * tune('contests.bundle.parcel.ADM_DECAY_WEEKLY') ** weeks);
  a.weekId = weekId;
  a.version += 1;
  return true;
}
/** ADM = clamp(1 + index / ADM_ACTIVITY_UNIT, ADM_MIN, ADM_MAX). */
export function admOf(a) {
  const x = 1 + a.index / tune('contests.bundle.parcel.ADM_ACTIVITY_UNIT');
  return Math.min(tune('contests.bundle.parcel.ADM_MAX'), Math.max(tune('contests.bundle.parcel.ADM_MIN'), Math.round(x * 1000) / 1000));
}
export const admClamp = (adm) => Math.min(tune('contests.bundle.parcel.ADM_MAX'), Math.max(tune('contests.bundle.parcel.ADM_MIN'), adm));
/** The map shows a TIER, never the number. */
export function admTier(adm) {
  const lo = tune('contests.bundle.parcel.ADM_MIN');
  const hi = tune('contests.bundle.parcel.ADM_MAX');
  const r = hi > lo ? (admClamp(adm) - lo) / (hi - lo) : 0;
  return r >= 2 / 3 ? 'fortress' : r >= 1 / 3 ? 'lived_in' : 'shell';
}
/** Capture and hold timers scale UP by the ADM; vulnerability windows scale DOWN (EVE's 18 h / ADM). */
export const scaleTimerMin = (min, adm) => min * admClamp(adm);
export const scaleWindowH = (h, adm) => h / admClamp(adm);
