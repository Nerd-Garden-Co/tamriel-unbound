// @ts-check
// THE OUTNUMBERED REWARD (PVP-D15
// "Outnumbered") built on the two rows that were declared and read by nothing. The side the continuous test calls
// outnumbered earns a bonus over its objective shares scaled by HOW outnumbered it is: UNDERDOG_MIN (+30%, the spec's
// floor of the test range) at exactly the cap ratio, UNDERDOG_MAX (+100%) at UNDERDOG_FULL_RATIO and past it, linear
// between; locked once per scoring period (spec 7); paid as whole units over the contribution shares - never a combat
// stat, never raw sovereignty points. The 2a/2b guards: a side's presence counts LINKED OWNERS WITH WORK (a standing
// alt cannot make the other side look large, a person's characters count once), and the bonus is linear in the
// share, so a split never gains and a share of 0 gains 0. A PvP objective's arm stands only while the hold is open;
// a PvE objective across sides pays wherever the bundle is live. Pure over what it is handed.
import { pvpOpen, PVP_HELD_WORD } from '../pvpHold.js';
import { tune } from './bundleTunables.js';
import { outnumbered } from './hostility.js';
import { ownerOf } from './linkage.js';

const round6 = (x) => Math.round(x * 1e6) / 1e6;

/**
 * The bonus for a side `p` bodies strong against the largest other side: 0 unless the continuous test calls it
 * outnumbered, then UNDERDOG_MIN at CAP_RATIO rising to UNDERDOG_MAX at UNDERDOG_FULL_RATIO.
 * @param {number} p @param {number} largestOther
 */
export function underdogCurve(p, largestOther) {
  const ratio = tune('contests.bundle.hostility.CAP_RATIO');
  if (!(p > 0) || !(p * ratio < largestOther)) return 0;
  const lo = tune('contests.bundle.hostility.UNDERDOG_MIN');
  const hi = tune('contests.bundle.hostility.UNDERDOG_MAX');
  const full = tune('contests.bundle.hostility.UNDERDOG_FULL_RATIO');
  const x = largestOther / p;
  const t = full > ratio ? Math.min(1, Math.max(0, (x - ratio) / (full - ratio))) : 1;
  return round6(lo + (hi - lo) * t);
}

/** Each side's bonus over the field's presence - the same test `outnumbered` makes, then the curve. @param {readonly number[]} present */
export function underdogBonuses(present) {
  const flags = outnumbered(present);
  return present.map((p, i) => (flags[i] ? underdogCurve(p, Math.max(0, ...present.filter((_, j) => j !== i))) : 0));
}

/**
 * ACTIVE PRESENCE (the 2a/2b guard): per side, the bodies WITH WORK there - a non-presence credit on the objective,
 * or ADM work in the window (`verified`). A body that only stands counts for nothing (2a: standing alts cannot make
 * the other side look large); an owner whose bodies work on more than one side counts on neither (2b: nobody is
 * their own underdog, however the characters are split).
 * @param {readonly { who: string, side: number }[]} roster @param {number} nSides
 * @param {{ log?: import('./deathEvents.js').ContributionLog|null, objectiveId?: string, verified?: readonly string[], linkage?: import('./linkage.js').Linkage|null }} o
 */
export function activePresence(roster, nSides, { log = null, objectiveId = '', verified = [], linkage = null } = {}) {
  const worked = (who) => verified.includes(who) || (log != null && log.events.some((e) => e.objectiveId === objectiveId && e.account === who && e.kind !== 'presence'));
  const rows = roster
    .filter((r) => Number.isInteger(r.side) && r.side >= 0 && r.side < nSides && worked(r.who))
    .map((r) => ({ side: r.side, owner: linkage ? ownerOf(linkage, r.who) : r.who }));
  const sidesOf = new Map();
  for (const r of rows) sidesOf.set(r.owner, (sidesOf.get(r.owner) ?? new Set()).add(r.side));
  const counts = Array.from({ length: nSides }, () => 0);
  for (const r of rows) if (sidesOf.get(r.owner).size === 1) counts[r.side] += 1;
  return counts;
}

/** @typedef {{ periods: Map<string, number[]> }} UnderdogBook */
/** @returns {UnderdogBook} */
export const newUnderdogBook = () => ({ periods: new Map() });

/** LOCKED per scoring period (spec 7): the period's first reading stands for the whole period; a later presence changes nothing until the next. */
export function lockUnderdog(book, periodId, present) {
  const have = book.periods.get(periodId);
  if (have) return { bonuses: have, locked: false };
  const bonuses = underdogBonuses(present);
  book.periods.set(periodId, bonuses);
  return { bonuses, locked: true };
}

/**
 * THE REWARD: extra units over an objective's shares for the outnumbered side that WON or HELD it - floor(share x
 * bonus) each, linear, so a split never gains and a standing alt's 0 gains 0. A side that lost earns no bonus; a
 * PvP objective under the hold pays nothing, with the word.
 * @param {Record<string, number>} shares @param {number} bonus
 * @param {{ won?: boolean, arena?: 'pvp'|'pve', open?: boolean }} [o]
 * @returns {{ units: Record<string, number>, total: number, bonus: number, why: string|null }}
 */
export function underdogReward(shares, bonus, { won = true, arena = 'pvp', open = pvpOpen() } = {}) {
  const none = (why) => ({ units: Object.fromEntries(Object.keys(shares).map((a) => [a, 0])), total: 0, bonus: 0, why });
  if (arena === 'pvp' && !open) return none(PVP_HELD_WORD);
  if (!won) return none('not_held');
  if (!(bonus > 0)) return none(null);
  const units = Object.fromEntries(Object.entries(shares).map(([a, s]) => [a, Math.floor(Math.max(0, s) * bonus)]));
  return { units, total: Object.values(units).reduce((s, u) => s + u, 0), bonus, why: null };
}
