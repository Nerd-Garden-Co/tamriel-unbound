// @ts-check
// DROPS1 (the owner, 2026-11-23: the spoils "rolled server-side"): THE SERVICE'S DRAWS - what `/v1/<contest>/claim` answers
// on the claim it gives the spoils to, read off the wire here. The client rolled every contest's spoils from the relay's
// seed; a modified client rolled whatever it liked (review/PARITY-2026-11-22 D12). Now ONLINE the service rolls the drop
// table's draws (systems/loot/dropRates.js's rows: the Legendary among the pieces, the set piece, the Gilded record) and
// the client mints the pieces it names; OFFLINE (no session: no signed-in account, or a service that cannot be asked) the
// client rolls the table itself off its own seed - the same makers, `draws` null.
//
// THE WIRE: `spoils: { pieces: ['legendary'|'rare'|'magic', ...], set: <aetheric record id>|null, gilded: <gilded record
// id>|null }` - `pieces` the tier of each laddered piece in the maker's order, `set` and `gilded` the record the service
// drew or null. A `spoils: true` (the service from before DROPS1) says the spoils are this claim's and names no draws:
// the client rolls (readSpoilsDraws answers null). Anything else is no draws.
//
// Not a DFU member. Ledger A (DROPS1).

/** The words a piece's tier may wear on the wire. */
export const DRAW_TIERS = Object.freeze(['magic', 'rare', 'legendary']);
/** The most pieces a draw names (every maker's count is under it). */
export const DRAWS_PIECES_MAX = 8;

/** @typedef {{ pieces: ReadonlyArray<string>, set: string|null, gilded: string|null }} SpoilsDraws */

/** The draws a claim's answer carries, frozen, or null (none, or not a draw). @param {any} data @returns {Readonly<SpoilsDraws>|null} */
export function readSpoilsDraws(data) {
  const s = data?.spoils;
  if (!s || typeof s !== 'object' || Array.isArray(s) || !Array.isArray(s.pieces) || s.pieces.length > DRAWS_PIECES_MAX) return null;
  if (!s.pieces.every((t) => DRAW_TIERS.includes(t))) return null;
  const id = (v) => (typeof v === 'string' && v.length > 0 && v.length <= 64 ? v : null);
  return Object.freeze({ pieces: Object.freeze([...s.pieces]), set: id(s.set), gilded: id(s.gilded) });
}

/** Whether an answer says the spoils are this claim's: the service's draws, or its `spoils: true` from before them. */
export const spoilsGiven = (data) => data?.spoils === true || readSpoilsDraws(data) != null;
