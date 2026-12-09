// @ts-check
// GUILD-SEA-B3 (GUILD-SEA-PLAN 2b.5, S76): THE SEA OFFER WIRE - a NEW word, `so`, a SIBLING of `sv` and of the land
// `tg` on the cell foes frame, carried opaque by the relay as they are (no relay change; an older client drops the
// field). A seller's goods offers standing to peers in the room, said again on every full frame; the service keeps
// the rows (seaOffers.js), this word only tells the peer an offer stands for them. Nothing of `sv` or `tg` is touched.
import { validPeerId } from '../../systems/wagon/wagonSeats.js';
import { SEA_ID_RE } from './seaContractLaw.js';
import { MARKET_UNITS_MAX, MARKET_PRICE_MAX } from '../marketLaw.js';
import { SEA_OFFER_DELIVERY } from '../../systems/sea/seaOffers.js';

export const SO_WORD = 'so';
export const SO_OFFERS_MAX = 8;
export const SO_TAKEN_MAX = 8;
const idOk = (v) => typeof v === 'string' && SEA_ID_RE.test(v);
const goodOk = (g) => typeof g === 'string' && g.length > 0 && g.length <= 24;
const unitsOk = (n) => Number.isSafeInteger(n) && n >= 1 && n <= MARKET_UNITS_MAX;
const priceOk = (n) => Number.isSafeInteger(n) && n >= 1 && n <= MARKET_PRICE_MAX;
const dlvOk = (d) => typeof d === 'string' && SEA_OFFER_DELIVERY.includes(d);

/**
 * THE SELLER'S WORD: `of` [[offerId, peer, good, units, priceEach, delivery]...] the offers standing to peers in the
 * room. THE BUYER'S WORD: `tk` [[offerId, sellerPeer]...] the offers taken at the service, said until the seller's word
 * drops them. A field that is not one is dropped alone; null for nothing.
 */
export function validSeaOfferWord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = /** @type {any} */ (raw);
  /** @type {any} */ const out = {};
  if (Array.isArray(r.of)) {
    const seen = new Set(), of = [];
    for (const e of r.of.slice(0, SO_OFFERS_MAX)) if (Array.isArray(e) && e.length === 6 && idOk(e[0]) && validPeerId(e[1]) && goodOk(e[2]) && unitsOk(e[3]) && priceOk(e[4]) && dlvOk(e[5]) && !seen.has(e[0])) { seen.add(e[0]); of.push([e[0], e[1], e[2], e[3], e[4], e[5]]); }
    if (of.length) out.of = of;
  }
  if (Array.isArray(r.tk)) {
    const seen = new Set(), tk = [];
    for (const e of r.tk.slice(0, SO_TAKEN_MAX)) if (Array.isArray(e) && e.length === 2 && idOk(e[0]) && validPeerId(e[1]) && !seen.has(e[0])) { seen.add(e[0]); tk.push([e[0], e[1]]); }
    if (tk.length) out.tk = tk;
  }
  return Object.keys(out).length ? out : null;
}

/** The word as the frame carries it, or null when nothing stands (the field is then omitted). */
export function seaOfferWordOf({ offers = [], taken = [] } = {}) {
  /** @type {any} */ const out = {};
  if (offers.length) out.of = offers.slice(0, SO_OFFERS_MAX);
  if (taken.length) out.tk = taken.slice(0, SO_TAKEN_MAX);
  return Object.keys(out).length ? out : null;
}
export const seaOfferWordKey = (w) => JSON.stringify(w ?? null);
