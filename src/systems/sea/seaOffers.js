// @ts-check
// PLAYER-TO-PLAYER OFFERS - a seller's `sea_offers` row (good, units, his price, where,
// how it is delivered: in hand at the trade window, by his land caravan, by sea convoy), the states, the bounds, the
// buyer's escrow at the take and the pay at the hand-over the hub witnesses. The land delivery READS the wagon group's
// `arr` (never writes it); the sea one calls A's witness law. Nothing here moves gold - the service's batch does (S76).
import { MARKET_TAX_PCT, MARKET_UNITS_MAX, priceOk } from '../../net/marketLaw.js';
import { seaWitnessOk, seaRidOk, seaHolderOk } from '../../net/sea/seaContractLaw.js';
import { seaGoodById, isContraband } from './seaGoods.js';
import { SEA_DEMAND_TUNABLES as T } from './demandTunables.js';

export const SEA_OFFER_DELIVERY = Object.freeze(['pickup', 'land_caravan', 'sea_convoy']);
export const SEA_OFFER_STATE = Object.freeze({ posted: 'posted', taken: 'taken', delivered: 'delivered', cancelled: 'cancelled', expired: 'expired' });
export const SEA_OFFER_ACTS = Object.freeze({
  take: { from: [SEA_OFFER_STATE.posted], to: SEA_OFFER_STATE.taken },
  deliver: { from: [SEA_OFFER_STATE.taken], to: SEA_OFFER_STATE.delivered },
  cancel: { from: [SEA_OFFER_STATE.posted, SEA_OFFER_STATE.taken], to: SEA_OFFER_STATE.cancelled },
  expire: { from: [SEA_OFFER_STATE.posted, SEA_OFFER_STATE.taken], to: SEA_OFFER_STATE.expired },
});
export const SEA_OFFER_PATHS = Object.freeze({ list: '/v1/sea/offers/list', post: '/v1/sea/offers/post', take: '/v1/sea/offers/take', cancel: '/v1/sea/offers/cancel', deliver: '/v1/sea/offers/deliver' });
const DAY_S = 86_400;
const int = (n) => Number.isSafeInteger(n);

export function seaOfferTransition(state, act) {
  const a = SEA_OFFER_ACTS[act];
  return a && a.from.includes(state) ? a.to : null;
}
export const seaOfferWorth = (o) => Math.max(0, (o?.units | 0) * (o?.price_each | 0));

/** AN OFFER judged at the post: the row, or `{ error }`. `open` the seller's posted offers; `hold` the units aboard. */
/** @param {any} [o] */
export function seaOfferOk({ seller, good, units, priceEach, where, delivery, expiresS, nowS, open = 0, hold = Infinity, held = false, guest = false, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (guest) return { error: 'sea-account' };
  if (held) return { error: 'sea-held' };
  if (!seaHolderOk(seller)) return { error: 'sea-holder' };
  if (!seaGoodById(good)) return { error: 'sea-good' };
  if (isContraband(good)) return { error: 'sea-contraband' };
  if (!int(units) || units < 1 || units > Math.min(MARKET_UNITS_MAX, hold)) return { error: 'sea-units' };
  if (!priceOk(priceEach)) return { error: 'sea-price' };
  if (typeof where !== 'string' || !where) return { error: 'sea-place' };
  if (!SEA_OFFER_DELIVERY.includes(delivery)) return { error: 'sea-delivery' };
  if (open >= T['seaDemand.offers.max']) return { error: 'sea-offers-max' };
  const maxExpires = nowS + T['seaDemand.offers.expiresDays'] * DAY_S;
  const expires = int(expiresS) && expiresS > nowS ? Math.min(expiresS, maxExpires) : maxExpires;
  return { seller, good, units, price_each: priceEach, where, delivery, expires, state: SEA_OFFER_STATE.posted, posted_at: nowS, buyer: null, taken_at: null };
}
/** THE TAKE: the buyer's gold into escrow (a pickup escrows nothing - the trade window's own settle is the exchange). */
/** @param {any} [o] */
export function seaOfferTakeOk({ offer, buyer, nowS, gold = 0 } = {}) {
  if (!offer || offer.state !== SEA_OFFER_STATE.posted) return { error: 'sea-state' };
  if (!seaHolderOk(buyer)) return { error: 'sea-holder' };
  if (buyer === offer.seller) return { error: 'sea-own-offer' };
  if (nowS > offer.expires) return { error: 'sea-expired' };
  const escrow = offer.delivery === 'pickup' ? 0 : seaOfferWorth(offer);
  if (gold < escrow) return { error: 'sea-gold' };
  return { escrow, state: SEA_OFFER_STATE.taken, buyer, taken_at: nowS };
}
/** The statements of an offer's end: a delivery pays the seller the escrow less the market's tax (burnt); a cancel or an
 *  expiry refunds the buyer; a pickup moved nothing here. */
export function seaOfferPays(offer, verdict, { taxPct = MARKET_TAX_PCT } = {}) {
  const escrow = offer?.delivery === 'pickup' || !offer?.buyer ? 0 : seaOfferWorth(offer);
  if (escrow <= 0) return [];
  if (verdict === 'deliver') {
    const tax = Math.floor((escrow * taxPct) / 100);
    return [{ to_kind: 'character', to_id: offer.seller, amount: escrow - tax, kind: 'pay' }, ...(tax > 0 ? [{ to_kind: 'burn', to_id: null, amount: tax, kind: 'tax' }] : [])];
  }
  return [{ to_kind: 'character', to_id: offer.buyer, amount: escrow, kind: 'refund' }];
}
/**
 * THE HAND-OVER WITNESSED by delivery: a pickup is the trade window in one room (both in `room`); a land caravan the
 * seller's wagon group's `arr` at the town (the land host's event, read); a sea convoy the hub's `sea_arr` receipt (A's
 * witness law over the convoy's arrivals).
 */
/** @param {any} [o] */
export function seaOfferWitness({ offer, room = [], landArr = null, seaArr = null } = {}) {
  if (!offer) return { ok: false, why: 'sea-state' };
  switch (offer.delivery) {
    case 'pickup': return room.includes(offer.seller) && room.includes(offer.buyer) ? { ok: true, by: 'room' } : { ok: false, why: 'sea-not-together' };
    case 'land_caravan': return landArr && landArr.id === offer.seller && landArr.town === offer.where ? { ok: true, by: 'land-arr' } : { ok: false, why: 'sea-no-arr' };
    default: {
      const w = seaArr ? seaWitnessOk(seaArr) : { ok: false, why: 'sea-no-arr' };
      return w.ok ? { ok: true, by: 'sea-arr', members: w.members } : { ok: false, why: w.why };
    }
  }
}
export const seaOfferRidOk = seaRidOk;
