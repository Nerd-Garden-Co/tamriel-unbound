// @ts-check
// HOUSE-BAY (HOUSING-DESIGN.md 6.1, 6.2): LOCKDOWNS AND SECURES BY CLASS (UO's words, Outlands' flat formula) - every
// standing piece is a lockdown the moment it stands (TUO has no loose state), a storage piece is a secure counted apart,
// a display fixture one lockdown with its slot pieces free, the yard's pieces inside the house's total; an expansion
// adds one secure and a secure's worth of lockdowns, kept on the deed. decorLaw.js's DECOR_CAP stays an existing deed's
// floor. Pure: the class and the expansions in, the counts out.
import { HOUSING_TUNABLES as T, housingPriceOf } from './housingTunables.js';
import { rulesetRows } from '../rulesetRows.js';   // every caller prices the expansion bought: the online ruleset's price row by default
import { houseClassOk } from './housingKinds.js';

/** THE COUNTS of a class with `expansions` bought: secures, lockdowns (a deed never below the floor), expansions left. */
export function housingCountsOf(cls, expansions = 0, { deed = false } = {}) {
  if (!houseClassOk(cls)) return { secures: 0, lockdowns: 0, expansionsLeft: 0 };
  const n = Number.isSafeInteger(expansions) && expansions > 0 ? Math.min(expansions, T[`housing.class.expansions.${cls}`]) : 0;
  const secures = T[`housing.class.secures.${cls}`] + n;
  const lockdowns = Math.max(deed ? T['housing.lockdown.deedFloor'] : 0, secures * T['housing.lockdownPerSecure']);
  return { secures, lockdowns, expansionsLeft: T[`housing.class.expansions.${cls}`] - n };
}
/** The nth expansion's price (1-based): housing.expand.price x n. */
export const expansionPrice = (n, tunables = rulesetRows()) => (Number.isSafeInteger(n) && n >= 1 ? housingPriceOf('housing.expand.price', tunables) * n : 0);
/** AN EXPANSION judged: the class has one left; the price of the next. */
export function expandOk(cls, expansions = 0) {
  const c = housingCountsOf(cls, expansions);
  if (!houseClassOk(cls)) return { error: 'house-class' };
  if (c.expansionsLeft <= 0) return { error: 'house-expansions-full' };
  return { ok: true, price: expansionPrice((expansions ?? 0) + 1), expansions: (expansions ?? 0) + 1, counts: housingCountsOf(cls, (expansions ?? 0) + 1) };
}
/** What a piece counts: a lockdown, a secure, or nothing (a piece in a fixture's slot). */
export function pieceCountOf(piece) {
  if (!piece) return { lockdowns: 0, secures: 0 };
  if (piece.slot != null) return { lockdowns: 0, secures: 0 };
  return { lockdowns: 1, secures: piece.storage ? 1 : 0 };
}
/** A PLACING judged against the counts: `standing` what stands now (lockdowns, secures), `piece` what is placed. */
export function placePieceOk(counts, standing, piece) {
  const add = pieceCountOf(piece);
  if (add.secures && (standing?.secures ?? 0) + add.secures > counts.secures) return { error: 'decor-secures-full' };
  if (add.lockdowns && (standing?.lockdowns ?? 0) + add.lockdowns > counts.lockdowns) return { error: 'decor-lockdowns-full' };
  return { ok: true, lockdowns: (standing?.lockdowns ?? 0) + add.lockdowns, secures: (standing?.secures ?? 0) + add.secures };
}
/** The counts a tenant's room or a tavern's bed allows (9.1, 9.2); a whole-house lease the house's class. */
export function leaseCountsOf(kind, { cls = 'small' } = {}) {
  if (kind === 'room') return { secures: T['housing.lease.roomSecures'], lockdowns: T['housing.lease.roomLockdowns'] };
  if (kind === 'inn') return { secures: T['housing.inn.secures'], lockdowns: T['housing.inn.lockdowns'] };
  return housingCountsOf(cls);
}
/** A camp's counts (4.5). */
export const campCounts = () => ({ secures: T['housing.camp.secures'], lockdowns: T['housing.camp.lockdowns'] });
