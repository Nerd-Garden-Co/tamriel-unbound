// @ts-check
// ER-7 (design "Where money comes from"; ENDURANCE-PLAN defaults 7 + 8): a purse is the entry fees plus the city's
// and the registry's funds - no tote. Fees lock at entry (BUNDLE-B1's escrow shape: lock, settle or refund once,
// conservation), a scratch before the start takes half back, the rest and every fee after the start is the purse's;
// at the result the purse pays the places and the Best Condition prize, the remainder back to the sponsor. Station
// contracts pay local breeders per leg and per clean post-leg check. The purse is the server's book.
import { tune } from './circuitTunables.js';
import { TIERS } from './formats.js';

/** @typedef {{ next: number, locks: Map<string, { owner: string, amount: number, state: 'locked'|'settled'|'refunded' }> }} FeeBook */
/** @returns {FeeBook} */
export const newFeeBook = () => ({ next: 1, locks: new Map() });
/** An entrant's fee locked out of the purse (whole gold, more than nothing). */
export function lockFee(book, owner, amount) {
  if (!(amount > 0) || !Number.isSafeInteger(amount)) return null;
  const ref = `fee-${book.next++}`;
  book.locks.set(ref, { owner, amount, state: 'locked' });
  return ref;
}
/** A scratch: before the start SCRATCH_REFUND of the fee goes back and the rest to the purse; after the start the whole fee is the purse's. */
export function scratch(book, ref, { started = false } = {}) {
  const l = book.locks.get(ref);
  if (!l || l.state !== 'locked') return null;
  l.state = 'refunded';
  const back = started ? 0 : Math.floor(l.amount * tune('endurance.purse.SCRATCH_REFUND'));
  return { to: l.owner, refunded: back, toPurse: l.amount - back };
}
/** The fees settle into the purse once; a settled or refunded lock settles nothing again. */
export function settleFees(book) {
  let gold = 0;
  for (const l of book.locks.values()) if (l.state === 'locked') { l.state = 'settled'; gold += l.amount; }
  return gold;
}
/** Conservation: locked = held + settled + refunded. */
export const feeTotals = (book) => [...book.locks.values()].reduce((t, l) => ({ ...t, [l.state]: t[l.state] + l.amount, total: t.total + l.amount }), { locked: 0, settled: 0, refunded: 0, total: 0 });

/** The purse: the fees' share, the city's gold for the tier when a city sponsors, a guild's pledge, the registry's championship fund capped at a share of the rest. */
export function purseOf({ tier, fees = 0, city = false, guildGold = 0, registryFund = 0 }) {
  const entries = Math.floor(Math.max(0, fees) * tune('endurance.purse.ENTRY_TO_PURSE'));
  const cityGold = city && TIERS.includes(tier) ? tune(`endurance.purse.CITY_GOLD.${tier}`) : 0;
  const guild = Math.max(0, Math.floor(guildGold));
  const rest = entries + cityGold + guild;
  const registry = Math.min(Math.max(0, Math.floor(registryFund)), Math.floor(rest * tune('endurance.purse.REGISTRY_FUND_MAX_SHARE')));
  return Object.freeze({ total: rest + registry, entries, city: cityGold, guild, registry });
}
/**
 * The split: the places' shares in order, the Best Condition prize to its horse's rider, whatever a vacant place or
 * prize leaves goes back to the sponsor. Whole gold; the rounding's crumbs are the sponsor's too.
 * @param {readonly string[]} order @param {string|null} bestCondition
 */
export function purseSplit(total, order, bestCondition = null) {
  const pay = [];
  let paid = 0;
  for (const place of [1, 2, 3]) {
    const who = order[place - 1];
    if (!who) continue;
    const gold = Math.floor(total * tune(`endurance.purse.PLACE_SHARE.${place}`));
    pay.push(Object.freeze({ who, place, gold })); paid += gold;
  }
  if (bestCondition) { const gold = Math.floor(total * tune('endurance.purse.BC_SHARE')); pay.push(Object.freeze({ who: bestCondition, place: 'bc', gold })); paid += gold; }
  return Object.freeze({ pay: Object.freeze(pay), paid, sponsor: total - paid });
}
/** The crew's cut of a rider's prize at the share ER-5's crew law names. */
export const crewCut = (prize, share) => Math.floor(Math.max(0, prize) * Math.min(1, Math.max(0, share)));
/** A tote: held (default 8). The word is the refusal. */
export const tote = () => (tune('endurance.purse.TOTE_HELD') === 1 ? Object.freeze({ ok: false, why: 'held' }) : Object.freeze({ ok: true, why: null }));
/** A match race's stakes: both sides' agreed gold, the winner takes the lot (no house). */
export const matchStakes = (stakes, winner) => Object.freeze({ to: winner, gold: 2 * Math.max(0, Math.floor(stakes)) });

/** A station contract: the breeder's horses paid per leg run, a bonus for each that passed its post-leg check. */
export function stationPay({ legsRun = 0, cleanChecks = 0 }) {
  const legs = Math.max(0, Math.floor(legsRun)), clean = Math.min(legs, Math.max(0, Math.floor(cleanChecks)));
  return Object.freeze({ legs, clean, gold: legs * tune('endurance.purse.STATION_LEG_GOLD') + clean * tune('endurance.purse.STATION_CLEAN_BONUS_GOLD') });
}
