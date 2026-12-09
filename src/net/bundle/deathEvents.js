// @ts-check
// BUNDLE-B1-3 (design bundle spec 02 sections 4, 9.4; 03 section 5; 06 section 6 PV-007): A DEATH IS ONE EVENT - one
// death_id, committed once however often it is redelivered; a knockdown outside the lethal tiers costs durability and
// nothing else; a lethal fall takes the tier's durability, half the UNBANKED shards (a banked shard is protected
// storage and never drops) and, in the Wild, what wildDropLaw.js already takes. And the CONTRIBUTION EVENT: credit
// for damage, healing, mitigation, control, scouting, delivery, labour, presence and warding over a raid's, a
// siege's or a boss's roster, a unique source_event_id each, a FIXED budget split by largest remainder - never a
// last hit. The OUTNUMBERED side loses no durability on death - the
// one arm, behind the PvP hold exactly as the underdog reward is (a PvP fall under the hold keeps the lethal loss; a PvE
// one is waived wherever the bundle is live). Pure over the books it is handed.
import { pvpOpen } from '../pvpHold.js';
import { tune } from './bundleTunables.js';
import { zonePolicyOf } from './zoneTiers.js';

/** @typedef {{ next: number, committed: Set<number> }} DeathBook */
/** @returns {DeathBook} */
export const newDeathBook = () => ({ next: 1, committed: new Set() });

/** The fall's record. @typedef {{ deathId: number|null, knockdown: boolean, durabilityLost: number, shardsDropped: number, shardsKept: number, bankedKept: number, cargoAtRisk: boolean, criminalRecord: boolean }} Fall */

/**
 * A FALL resolved (9.4): in a knockdown tier a CONSENSUAL fight (a duel, a sparring bout) knocks down - the knockdown
 * durability, no death event, nothing dropped, no record; everywhere else, and for any unprovoked blow, it is lethal -
 * one new death_id, LETHAL_DURABILITY, the drop share of the carried shards where the tier risks them (max(1, floor(50%))
 * of a carrier's), and a criminal record where the blow was ALLOW_CRIMINAL. An OUTNUMBERED victim (9.2, the same
 * continuous test the underdog reward reads) loses NO durability on a lethal fall - a PvP fall only while the hold is
 * open on this realm, a PvE fall wherever the bundle is live; a knockdown is not a death and keeps its own loss.
 * @param {DeathBook} book
 * @param {{ tier: string, consensual?: boolean, carriedShards?: number, bankedShards?: number, criminal?: boolean, outnumbered?: boolean, arena?: 'pvp'|'pve', open?: boolean }} d
 * @returns {Fall}
 */
export function resolveFall(book, { tier, consensual = false, carriedShards = 0, bankedShards = 0, criminal = false, outnumbered = false, arena = 'pvp', open = pvpOpen() }) {
  const policy = zonePolicyOf(tier);
  const banked = Math.max(0, bankedShards | 0);
  const carried = Math.max(0, carriedShards | 0);
  if (policy.knockdown && consensual) {
    return { deathId: null, knockdown: true, durabilityLost: tune('contests.bundle.medicine.KNOCKDOWN_DURABILITY'), shardsDropped: 0, shardsKept: carried, bankedKept: banked, cargoAtRisk: false, criminalRecord: false };
  }
  const deathId = book.next++;
  const dropped = policy.shardsAtRisk && carried >= 1 ? Math.max(1, Math.floor(carried * tune('contests.bundle.tithe.DROP_SHARE'))) : 0;
  const waived = outnumbered && (arena === 'pve' || open);
  return { deathId, knockdown: false, durabilityLost: waived ? 0 : tune('contests.bundle.medicine.LETHAL_DURABILITY'), shardsDropped: dropped, shardsKept: carried - dropped, bankedKept: banked, cargoAtRisk: policy.cargoAtRisk, criminalRecord: criminal };
}

/** PV-007: a death commits ONCE - the first delivery mints, every redelivery answers false and changes nothing. */
export function commitDeath(book, deathId) {
  if (!Number.isSafeInteger(deathId) || deathId < 1 || deathId >= book.next || book.committed.has(deathId)) return false;
  book.committed.add(deathId);
  return true;
}

// ── the contribution events ──
export const CONTRIBUTION_KINDS = Object.freeze(['damage', 'heal', 'mitigation', 'cc', 'scout', 'deliver', 'labour', 'presence', 'ward']);
/** @typedef {{ sourceEventId: string, objectiveId: string, account: string, kind: string, value: number, at: number }} ContributionEvent */
/** @typedef {{ seen: Set<string>, events: ContributionEvent[] }} ContributionLog */
/** @returns {ContributionLog} */
export const newContributionLog = () => ({ seen: new Set(), events: [] });

/** An event credited once: a repeated source_event_id, an unknown kind or a non-positive value credits nothing. */
export function creditContribution(log, ev) {
  if (!ev || typeof ev.sourceEventId !== 'string' || !ev.sourceEventId || log.seen.has(ev.sourceEventId)) return false;
  if (!CONTRIBUTION_KINDS.includes(ev.kind) || !(ev.value > 0) || typeof ev.account !== 'string' || !ev.account) return false;
  log.seen.add(ev.sourceEventId);
  log.events.push({ sourceEventId: ev.sourceEventId, objectiveId: String(ev.objectiveId), account: ev.account, kind: ev.kind, value: ev.value, at: Number(ev.at) || 0 });
  return true;
}

/**
 * LARGEST REMAINDER: a fixed integer budget over weights, the leftover units to the largest fractional parts, ties to
 * the lower index (a stable order both ends agree on); a zero weight gets nothing; a zero total mints nothing.
 * @param {number} budget @param {readonly number[]} weights
 */
export function splitBudget(budget, weights) {
  const total = weights.reduce((s, w) => s + (w > 0 ? w : 0), 0);
  if (!(total > 0) || !(budget > 0)) return weights.map(() => 0);
  const exact = weights.map((w) => (w > 0 ? (budget * w) / total : 0));
  const out = exact.map((x) => Math.floor(x));
  let left = Math.floor(budget) - out.reduce((s, x) => s + x, 0);
  const order = exact.map((x, i) => ({ i, frac: x - Math.floor(x) })).filter((o) => weights[o.i] > 0).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const o of order) { if (left <= 0) break; out[o.i] += 1; left -= 1; }
  return out;
}

/**
 * An account's credited value on an objective. `presence`
 * weighs only beside WORK - a non-presence credit of the same account on the same objective, or ADM work in the
 * window (`verified`, the host's list) - so the reward ledger agrees with the ADM's refusal and an account that only
 * stood there weighs 0. Every other kind weighs alike (a heal is a hit).
 * @param {ContributionLog} log @param {string} objectiveId @param {string} acct @param {readonly string[]} [verified]
 */
export function creditedValue(log, objectiveId, acct, verified = []) {
  const mine = log.events.filter((e) => e.objectiveId === objectiveId && e.account === acct);
  const worked = verified.includes(acct) || mine.some((e) => e.kind !== 'presence');
  return mine.reduce((s, e) => s + (worked || e.kind !== 'presence' ? e.value : 0), 0);
}

/**
 * An objective's shares: the budget over the ROSTER's accounts by their credited value (`creditedValue`: presence
 * only beside work), an account not on the roster credited nothing, a roster account with no event 0.
 * @param {ContributionLog} log @param {string} objectiveId @param {readonly string[]} roster @param {number} budget
 * @param {{ verified?: readonly string[] }} [o] the accounts with ADM work in the window
 * @returns {Record<string, number>}
 */
export function contributionShares(log, objectiveId, roster, budget, { verified = [] } = {}) {
  const weights = roster.map((acct) => creditedValue(log, objectiveId, acct, verified));
  const units = splitBudget(budget, weights);
  return Object.fromEntries(roster.map((acct, i) => [acct, units[i]]));
}
