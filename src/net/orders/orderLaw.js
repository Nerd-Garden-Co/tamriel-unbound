// @ts-check
// THE ORDER LAW - the one row between a buyer, a shop and whoever makes the piece, as a
// pure twin both ends read: the state machine, every act judged, the escrow, the time boxes (the claim window, the
// owner's week, the expiry), the verdicts' statements and the crafter's reputation. Nothing here moves gold or a piece -
// the service's batch does, by these answers; offline the local book does, by the same ones.
import { WRIT_ID_RE, WRIT_RID_RE, commissionQualityOk, commissionFilledBy } from '../writLaw.js';
import { recipeOpen } from '../recipeLaw.js';
import { ORDER_TUNABLES as T, DAY_S } from './ordersTunables.js';
import { orderShopOf, orderRecipeOf, npcCanMake, npcFeeOf, npcDaysOf, inputsOf, inputsWorth, materialTierOf } from './orderShops.js';

export const ORDER_STATE = Object.freeze({
  posted: 'posted', claimed: 'claimed', delivered: 'delivered', npc_pending: 'npc_pending', npc_making: 'npc_making', ready: 'ready',
  collected: 'collected', cancelled: 'cancelled', expired: 'expired', disputed: 'disputed',
});
export const ORDER_OPEN = Object.freeze([ORDER_STATE.posted, ORDER_STATE.claimed, ORDER_STATE.delivered, ORDER_STATE.npc_pending, ORDER_STATE.npc_making, ORDER_STATE.ready]);
export const ORDER_CLOSED = Object.freeze([ORDER_STATE.collected, ORDER_STATE.cancelled, ORDER_STATE.expired]);
/** The acts, and the state each leaves the row in. */
export const ORDER_ACTS = Object.freeze({
  claim: Object.freeze({ from: [ORDER_STATE.posted], to: ORDER_STATE.claimed }),
  unclaim: Object.freeze({ from: [ORDER_STATE.claimed], to: ORDER_STATE.posted }),
  lapse: Object.freeze({ from: [ORDER_STATE.claimed], to: ORDER_STATE.posted }),
  deliver: Object.freeze({ from: [ORDER_STATE.claimed], to: ORDER_STATE.delivered }),
  fallback: Object.freeze({ from: [ORDER_STATE.posted], to: ORDER_STATE.npc_pending }),
  supplied: Object.freeze({ from: [ORDER_STATE.npc_pending], to: ORDER_STATE.npc_making }),
  made: Object.freeze({ from: [ORDER_STATE.npc_making], to: ORDER_STATE.ready }),
  collect: Object.freeze({ from: [ORDER_STATE.delivered, ORDER_STATE.ready], to: ORDER_STATE.collected }),
  cancel: Object.freeze({ from: [ORDER_STATE.posted], to: ORDER_STATE.cancelled }),
  expire: Object.freeze({ from: [ORDER_STATE.posted], to: ORDER_STATE.expired }),
  dispute: Object.freeze({ from: [ORDER_STATE.collected, ORDER_STATE.expired, ORDER_STATE.cancelled], to: ORDER_STATE.disputed }),
  settle: Object.freeze({ from: [ORDER_STATE.disputed], to: ORDER_STATE.collected }),
});
export const ORDER_PAY_KINDS = Object.freeze(['pay', 'tax', 'fee', 'refund', 'collateral_return', 'collateral_forfeit']);
export const ORDER_ID_RE = WRIT_ID_RE;
export const ORDER_RID_RE = WRIT_RID_RE;
/** A holder is an account AND a character (the sea law's rule), so one account's characters count as one. */
export const ORDER_HOLDER_RE = /^[A-Za-z0-9_-]{1,64}:[A-Za-z0-9_-]{1,64}$/;
export const orderIdOk = (id) => typeof id === 'string' && ORDER_ID_RE.test(id);
export const orderRidOk = (rid) => typeof rid === 'string' && ORDER_RID_RE.test(rid);
export const orderHolderOk = (h) => typeof h === 'string' && ORDER_HOLDER_RE.test(h);
export const holderAccount = (holder) => (typeof holder === 'string' ? holder.slice(0, holder.indexOf(':')) : '');
const int = (n) => Number.isSafeInteger(n) && n >= 0;

/** The next state for `act` from `state`, or null for an act the state does not take. */
export function orderTransition(state, act) {
  const a = ORDER_ACTS[act];
  return a && a.from.includes(state) ? a.to : null;
}

/**
 * A POST judged: the row's shape, or `{ error }`. `open` the buyer's open orders, `shopOpen` the shop's, `stores(key)` the
 * buyer's Stores at a key (the supplied materials come out of them in the service's batch). Offline `afterDays` is the
 * offline window (nobody is there to claim).
 * @param {any} [o]
 */
export function orderPostOk({ buyer, shop, recipe, quality = null, pay, supplied = false, fallback = true, open = 0, shopOpen = 0, stores = () => 0, now, held = false, guest = false, offline = false } = {}) {
  if (guest) return { error: 'order-account' };
  if (held) return { error: 'order-held' };
  if (!orderHolderOk(buyer)) return { error: 'order-holder' };
  const row = orderShopOf(shop?.type);
  if (!row || typeof shop?.key !== 'string' || !shop.key) return { error: 'order-shop' };
  const r = orderRecipeOf(recipe);
  if (!r) return { error: 'order-recipe' };
  if (!row.families.includes(r.family)) return { error: 'order-shop-family' };
  if (!commissionQualityOk(r.id, quality)) return { error: 'order-quality' };
  if (!int(pay) || pay < 1 || pay > T['orders.pay.max']) return { error: 'order-pay' };
  if (!int(now)) return { error: 'order-clock' };
  if (open >= T['orders.posts.max']) return { error: 'order-posts-full' };
  if (shopOpen >= T['orders.shop.max']) return { error: 'order-shop-full' };
  const inputs = inputsOf(r);
  if (supplied && inputs.some((i) => (stores(i.key) | 0) < i.n)) return { error: 'order-stores' };
  const npcAble = npcCanMake({ recipe: r.id, buildingType: shop.type, quality: shop.quality });
  const npcFee = npcFeeOf(r, !!supplied);
  const wantsNpc = !!fallback && npcAble;
  const afterDays = offline ? T['orders.npc.afterDaysOffline'] : T['orders.npc.afterDays'];
  return {
    ok: true, state: ORDER_STATE.posted, buyer, shop_key: shop.key, shop_type: shop.type, shop_quality: shop.quality | 0,
    recipe: r.id, pattern: r.name, family: r.family, tier: materialTierOf(r), quality, pay, supplied: !!supplied, inputs,
    inputs_worth: inputsWorth(r), npc_able: npcAble, fallback: wantsNpc, npc_fee: npcFee, npc_days: npcDaysOf(r),
    escrow: wantsNpc ? Math.max(pay, npcFee) : pay, posted_at: now,
    fallback_at: wantsNpc ? now + afterDays * DAY_S : null, expires_at: now + T['orders.expire.days'] * DAY_S,
  };
}

/** A CLAIM judged: a human crafter who can make it (the crafting law's recipeOpen over their rank and choices). @param {any} [o] */
export function orderClaimOk({ order, crafter, rank = 0, specs = null, claims = 0, barredUntil = null, now, held = false, guest = false } = {}) {
  if (guest) return { error: 'order-account' };
  if (held) return { error: 'order-held' };
  if (!orderHolderOk(crafter)) return { error: 'order-holder' };
  if (!order || order.state !== ORDER_STATE.posted) return { error: 'order-state' };
  if (holderAccount(order.buyer) === holderAccount(crafter)) return { error: 'order-own' };
  if (!int(now)) return { error: 'order-clock' };
  if (!recipeOpen(orderRecipeOf(order.recipe), rank, specs)) return { error: 'order-rank' };
  if (claims >= T['orders.claims.max']) return { error: 'order-claims-full' };
  if (barredUntil != null && now < barredUntil) return { error: 'order-barred' };
  const collateral = order.supplied ? Math.round(((order.inputs_worth | 0) * T['orders.claim.collateralPct']) / 100) : 0;
  return { ok: true, state: ORDER_STATE.claimed, crafter, claimed_at: now, deliver_by: now + T['orders.claim.days'] * DAY_S, collateral };
}

/** The crafter lets a claim go: back on the board, their collateral home, a lapse on their record all the same. */
export function orderUnclaimOk({ order, crafter } = /** @type {any} */ ({})) {
  if (!order || order.state !== ORDER_STATE.claimed) return { error: 'order-state' };
  if (order.crafter !== crafter) return { error: 'order-crafter' };
  return { ok: true, state: ORDER_STATE.posted };
}

/** A DELIVERY judged: the claimant hands over a piece answering the ask (the commissions' rule: recipe, at least the quality). @param {any} [o] */
export function orderDeliverOk({ order, crafter, piece } = {}) {
  if (!order || order.state !== ORDER_STATE.claimed) return { error: 'order-state' };
  if (order.crafter !== crafter) return { error: 'order-crafter' };
  if (!commissionFilledBy({ recipe: order.recipe, quality: order.quality ?? null }, piece)) return { error: 'order-piece' };
  return { ok: true, state: ORDER_STATE.delivered };
}

/** The buyer collects at the shop: a delivered piece or the smith's ready one. @param {any} [o] */
export function orderCollectOk({ order, buyer } = {}) {
  if (!order || (order.state !== ORDER_STATE.delivered && order.state !== ORDER_STATE.ready)) return { error: 'order-state' };
  if (order.buyer !== buyer) return { error: 'order-buyer' };
  return { ok: true, state: ORDER_STATE.collected, verdict: order.state === ORDER_STATE.ready ? 'npc' : 'delivered' };
}

/** The buyer takes a posted order down: everything home. @param {any} [o] */
export function orderCancelOk({ order, buyer } = {}) {
  if (!order || order.state !== ORDER_STATE.posted) return { error: 'order-state' };
  if (order.buyer !== buyer) return { error: 'order-buyer' };
  return { ok: true, state: ORDER_STATE.cancelled };
}

/** The sweep's reads: a claim past its window lapses; a posted order the smith may take falls to them at the week; one nobody can make expires. */
export const orderLapseDue = (order, now) => !!order && order.state === ORDER_STATE.claimed && int(now) && now > (order.deliver_by ?? Infinity);
export const orderFallbackDue = (order, now) => !!order && order.state === ORDER_STATE.posted && !!order.fallback && !!order.npc_able && int(now) && order.fallback_at != null && now >= order.fallback_at;
export const orderExpireDue = (order, now) => !!order && order.state === ORDER_STATE.posted && !(order.fallback && order.npc_able) && int(now) && now >= (order.expires_at ?? Infinity);

/** The mod's DaysLeft: under 13 hours "later today" (0), under 36 "tomorrow" (1), else the days plus one; a ready order 0. */
export function daysLeftOf(readyAt, now) {
  if (!(readyAt > now)) return 0;
  const left = readyAt - now;
  const hours = Math.floor(left / 3600);
  if (hours < T['orders.hours.today']) return 0;
  if (hours < T['orders.hours.tomorrow']) return 1;
  return Math.floor(left / DAY_S) + 1;
}

/**
 * THE VERDICTS' STATEMENTS - each `{ to_kind, to_id, amount, kind }`, nothing minted: a human piece collected pays the
 * crafter less the tax and refunds the escrow's rest; the smith's piece takes the fee and refunds the rest; a cancel or
 * an expiry refunds whole; a lapse forfeits the claimant's collateral to the buyer; an unclaim returns it.
 */
export function orderVerdictPays(order, verdict) {
  const out = [];
  const add = (to_kind, to_id, amount, kind) => { if (amount > 0) out.push({ to_kind, to_id, amount, kind }); };
  const escrow = order.escrow | 0, pay = order.pay | 0, fee = order.npc_fee | 0, collateral = order.collateral | 0;
  if (verdict === 'delivered') {
    const tax = Math.floor((pay * T['orders.tax.pct']) / 100);
    add('character', order.crafter, pay - tax, 'pay');
    add('tax', null, tax, 'tax');
    add('character', order.buyer, escrow - pay, 'refund');
    add('character', order.crafter, collateral, 'collateral_return');
  } else if (verdict === 'npc') {
    add('shop', order.shop_key, Math.min(fee, escrow), 'fee');
    add('character', order.buyer, escrow - Math.min(fee, escrow), 'refund');
  } else if (verdict === 'cancel' || verdict === 'expire') {
    add('character', order.buyer, escrow, 'refund');
  } else if (verdict === 'lapse') {
    add('character', order.buyer, collateral, 'collateral_forfeit');
  } else if (verdict === 'unclaim') {
    add('character', order.crafter, collateral, 'collateral_return');
  }
  return out;
}

/** A dispute within the day of a verdict (the sea law's Q11): a moderator's case; the statements stand. */
export const orderDisputeOk = (order, now) => !!order && ORDER_ACTS.dispute.from.includes(order.state) && int(now) && int(order.closed_at) && now - order.closed_at <= T['orders.dispute.s'];

// ─── the crafter's reputation: deliveries done, claims let lapse ──────
export const orderRepEmpty = () => ({ done: 0, lapsed: 0, last_at: 0, lapses: [] });
/** @param {'done'|'lapse'} what */
export function orderRepApply(rep, what, now) {
  const r = { ...(rep ?? orderRepEmpty()), lapses: [...(rep?.lapses ?? [])] };
  r.last_at = now;
  if (what === 'done') r.done += 1;
  if (what === 'lapse') { r.lapsed += 1; r.lapses.push(now); }
  const since = now - T['orders.claim.lapses.windowDays'] * DAY_S;
  r.lapses = r.lapses.filter((at) => at >= since).slice(-T['orders.claim.lapses.bar']);
  return r;
}
/** The bar: this many lapses inside the window hold the crafter off the board for barDays past the last. */
export function orderRepBarredUntil(rep, now) {
  const since = now - T['orders.claim.lapses.windowDays'] * DAY_S;
  const recent = (rep?.lapses ?? []).filter((at) => at >= since);
  if (recent.length < T['orders.claim.lapses.bar']) return null;
  const until = Math.max(...recent) + T['orders.claim.barDays'] * DAY_S;
  return now < until ? until : null;
}
