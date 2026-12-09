// @ts-check
// GUILD-SEA-C (GUILD-SEA-PLAN 3.1, 1.3 "escort bonus"): THE DEED RECEIPT - an AI pirate ended by the holder's hand is a
// receipt the relay signs on a board claim or a sink (navalWire.js claims; captainLedger DEED_STANDING's three kinds),
// the same receipt the harbour board's hunt is paid on. An escort's bonus is paid per DISTINCT ship the receipts name,
// capped at the contract's deeds; the crown's thanks per kind. Pure: the service counts by these answers.
import { SEA_PROTECT_TUNABLES as T } from './seaProtectTunables.js';
import { seaIdOk } from './seaContractLaw.js';

export const DEED_KINDS = Object.freeze(['sunk', 'taken', 'repelled']);
/** The deeds a bounty on a named pirate pays on: she must be ended, not merely repelled. */
export const DEED_KINDS_ENDED = Object.freeze(['sunk', 'taken']);
const int = (n) => Number.isSafeInteger(n) && n >= 0;

/** A receipt as the relay signs it: `{ kind, ship (her seed id), by (the holder), at (s), sig? }` - the shape, or null. */
export function deedReceiptOf(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? /** @type {any} */ (raw) : null;
  if (!r || !DEED_KINDS.includes(r.kind)) return null;
  if (typeof r.ship !== 'string' || !r.ship || r.ship.length > 64) return null;
  if (typeof r.by !== 'string' || !r.by) return null;
  if (!int(r.at)) return null;
  return { kind: r.kind, ship: r.ship, by: r.by, at: r.at, sig: typeof r.sig === 'string' ? r.sig.slice(0, 128) : null };
}
export const deedReceiptOk = (raw) => deedReceiptOf(raw) != null;

/**
 * THE DEEDS COUNTED for a holder: the receipts in the holder's name, of the kinds asked, inside [since, until], one per
 * ship (a ship ended once is one deed whatever the relay said twice), at most `max`. Answers `{ deeds, ships }`.
 */
/** @param {any} receipts @param {any} [o] */
export function countDeeds(receipts, { holder, since = 0, until = Infinity, kinds = DEED_KINDS, max = T['seaProtect.deed.max'] } = {}) {
  const ships = [];
  if (!int(max) || max < 1) return { deeds: 0, ships };
  for (const raw of Array.isArray(receipts) ? receipts : []) {
    const r = deedReceiptOf(raw);
    if (!r || r.by !== holder || !kinds.includes(r.kind) || r.at < since || r.at > until) continue;
    if (!ships.includes(r.ship)) ships.push(r.ship);
    if (ships.length >= max) break;
  }
  return { deeds: ships.length, ships };
}

/** AN ESCORT'S BONUS (1.3): the deeds counted times the deed's pay, the contract's own caps (A's terms carry them). */
/** @param {any} contract @param {any} receipts @param {any} [o] */
export function escortBonusOf(contract, receipts, { since = contract?.accepted_at ?? 0, until = Infinity } = {}) {
  const terms = contract?.terms ?? {};
  const max = Math.min(int(terms.deeds_max) ? terms.deeds_max : 0, T['seaProtect.deed.max']);
  const per = Math.min(int(terms.bonus_per_deed) ? terms.bonus_per_deed : 0, T['seaProtect.deed.bonusMax']);
  const holder = contract?.holder_id ?? contract?.captain ?? null;
  const counted = holder ? countDeeds(receipts, { holder, since, until, max }) : { deeds: 0, ships: [] };
  return { deeds: counted.deeds, ships: counted.ships, bonus: counted.deeds * per };
}

/** THE CROWN'S THANKS for the receipts (DEED_STANDING per kind), one per ship as the deeds are counted. */
export function deedStandingOf(receipts, holder) {
  const seen = new Set();
  let standing = 0;
  for (const raw of Array.isArray(receipts) ? receipts : []) {
    const r = deedReceiptOf(raw);
    if (!r || r.by !== holder || seen.has(r.ship)) continue;
    seen.add(r.ship);
    standing += r.kind === 'sunk' ? T['seaProtect.deed.standingSunk'] : r.kind === 'taken' ? T['seaProtect.deed.standingTaken'] : T['seaProtect.deed.standingRepelled'];
  }
  return standing;
}

/** A receipt names the contract it was earned under, or none (the harness ties them by the holder and the clock). */
export const receiptContractOk = (r, contractId) => !r?.contract || (seaIdOk(r.contract) && r.contract === contractId);
