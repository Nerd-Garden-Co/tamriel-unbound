// @ts-check
// GUILD-SEA-B3 (GUILD-SEA-PLAN 2b.5, 11.2): THE SEA OFFER HOST SEAM - a seller's goods offers to the peers in the room
// and a buyer's takes, composed BESIDE phase A's convoy host and the land travel group host, never over them: it says
// its own word `so` beside `sv` and `tg` (the world.js one-liners are listed in GUILD-SEA-B3-report.md), judges every
// act by B2's offer law (systems/sea/seaOffers.js) before the service keeps the row, and escrows nothing itself - the
// buyer's gold goes into the service's escrow at the take (owner Q1: gold) and the seller is paid at the hand-over the
// hub witnesses (A's witness law; a pickup is the trade window's own settle). Off, every answer is nothing.
//
// deps = { selfId(), holder(), name(id), now() (ms), shared(), say(text), dirty(), on(), client (seaBookClient door's
//          `offers`), near() -> [{ id, distance }], hold() -> { good: units }, gold(), port() -> { key, name, px } | null,
//          rid(), nowS() }
import { seaOfferOk, seaOfferTakeOk, seaOfferWitness, seaOfferTransition, SEA_OFFER_STATE } from '../../systems/sea/seaOffers.js';
import { validSeaOfferWord, seaOfferWordOf, seaOfferWordKey } from '../../net/sea/seaOfferFrames.js';
import { TRAVEL_GROUP_TUNABLES } from '../../net/travelGroup.js';
import { RIDE_ASK_REACH } from '../../systems/wagon/wagonSeats.js';
import { seaGoodById } from '../../systems/sea/seaGoods.js';
import { SEA_CONTRACT_TEXT } from '../../net/sea/seaContractLaw.js';
import { t } from '../../systems/textManager.js';

export const SEA_OFFER_ACT = Object.freeze({ offer: 'sea.offer', take: 'sea.take' });
export const SEA_OFFER_ROW = Object.freeze({ cancel: 'sea:cancelOffer', deliver: 'sea:deliverOffer' });
export const SEA_OFFER_TEXT = Object.freeze({
  offer: () => t('sea.menu.offerGoods', 'Offer goods'),
  take: (who) => t('sea.menu.takeOffer', 'Take {who}\'s offer', { who }),
  notNear: () => t('sea.menu.notNear', 'They are not aboard or at the quay.'),
  noOffer: () => t('sea.menu.noGoodsOffer', 'They offer you no goods.'),
  nothingAboard: () => t('sea.menu.nothingAboard', 'You carry nothing to offer.'),
  offered: (who, n, good) => t('sea.said.offeredGoods', 'You offer {who} {n} {good}.', { who, n, good }),
  heard: (who, n, good, gold) => t('sea.said.heardGoods', '{who} offers you {n} {good} for {gold} gold.', { who, n, good, gold }),
  taken: (who) => t('sea.said.takenGoods', '{who} takes your offer: the gold is in escrow.', { who }),
  took: (who) => t('sea.said.tookGoods', 'You take {who}\'s offer: your gold is in escrow until the hand-over.', { who }),
  delivered: () => t('sea.said.deliveredGoods', 'Hand-over witnessed: the seller is paid.'),
  row: (o) => t('sea.office.offerRow', '{n} {good} at {gold} each, {delivery, select, pickup {in hand} land_caravan {by caravan} other {by convoy}}', { n: o.units, good: seaGoodById(o.good)?.name ?? o.good, gold: o.price_each, delivery: o.delivery }),
});

export function createSeaOfferHost(deps) {
  const me = () => deps.selfId?.() ?? null;
  const name = (id) => deps.name?.(id) || 'Someone';
  const on = () => !!deps.on?.();
  /** @type {Map<string, any>} */ const offers = new Map();   // id -> my row (sold or bought) as the service keeps it, + peer
  /** @type {Map<string, { id: string, good: string, units: number, price: number, delivery: string, at: number }>} */ const heard = new Map();   // seller peer -> the offer to me
  /** @type {Map<string, string>} */ const taken = new Map();   // offer id -> seller peer, said until the seller's word drops it
  let lastKey = seaOfferWordKey(null);
  const changed = () => { const k = seaOfferWordKey(word()); if (k !== lastKey) { lastKey = k; deps.dirty?.(); } };
  const inReach = (peer) => (deps.near?.() ?? []).some((p) => p.id === peer && p.distance <= RIDE_ASK_REACH);
  const mine = () => [...offers.values()].filter((o) => o.seller === deps.holder?.() && o.state === SEA_OFFER_STATE.posted);

  function actionsFor(peer) {
    if (!on()) return {};
    const h = heard.get(peer);
    const aboard = Object.values(deps.hold?.() ?? {}).some((n) => n > 0);
    return {
      canOfferGoods: inReach(peer) && aboard, whyNotOfferGoods: !inReach(peer) ? SEA_OFFER_TEXT.notNear() : !aboard ? SEA_OFFER_TEXT.nothingAboard() : null,
      canTakeOffer: !!h, whyNotTakeOffer: h ? null : SEA_OFFER_TEXT.noOffer(), takeOfferName: h ? name(peer) : null,
    };
  }
  function act(a) {
    if (!a || typeof a.k !== 'string') return false;
    if (a.k === SEA_OFFER_ACT.take) { takeOffer(a.peer); return true; }
    if (a.k === SEA_OFFER_ACT.offer && a.good) { offerGoods(a.peer, a.good, a.units | 0, a.price | 0, a.delivery ?? 'pickup'); return true; }
    return false;
  }
  /** I offer `peer` goods: the law judges, the service keeps the row, my word carries it until they take it or it lapses. */
  async function offerGoods(peer, good, units, priceEach, delivery = 'pickup') {
    if (!on() || !inReach(peer)) return { ok: false, error: 'sea-state' };
    const j = seaOfferOk({ seller: deps.holder?.(), good, units, priceEach, where: deps.port?.()?.key ?? 'here', delivery, nowS: deps.nowS(), open: mine().length, hold: deps.hold?.()?.[good] ?? 0, on: on() });
    if ('error' in j) { deps.say?.(SEA_CONTRACT_TEXT.refusal(j.error)); return { ok: false, error: j.error }; }
    const res = await deps.client.post({ character: deps.holder?.(), rid: deps.rid?.(), offer: { good, units, priceEach, where: j.where, delivery }, offered_to: peer });
    if (!res?.ok) { deps.say?.(SEA_CONTRACT_TEXT.refusal(res?.error)); return res ?? { ok: false, error: 'offline' }; }
    const id = res.data?.id ?? res.data?.offer?.id;
    offers.set(id, { ...j, id, peer });
    deps.say?.(SEA_OFFER_TEXT.offered(name(peer), units, seaGoodById(good)?.name ?? good));
    changed();
    return { ok: true, id };
  }
  /** I take `seller`'s offer: my gold into the service's escrow (a pickup escrows nothing); my word says it. */
  async function takeOffer(seller) {
    const h = heard.get(seller);
    if (!h) return { ok: false, error: 'sea-state' };
    const offer = { seller: `peer:${seller}`, good: h.good, units: h.units, price_each: h.price, delivery: h.delivery, state: SEA_OFFER_STATE.posted, expires: deps.nowS() + Math.floor(TRAVEL_GROUP_TUNABLES['travelGroup.invite.ttlMs'] / 1000) };
    const j = seaOfferTakeOk({ offer, buyer: deps.holder?.(), nowS: deps.nowS(), gold: deps.gold?.() ?? 0 });
    if ('error' in j) { deps.say?.(SEA_CONTRACT_TEXT.refusal(j.error)); return j; }
    const res = await deps.client.take({ character: deps.holder?.(), rid: deps.rid?.(), offer: h.id });
    if (!res?.ok) { deps.say?.(SEA_CONTRACT_TEXT.refusal(res?.error)); return res ?? { ok: false, error: 'offline' }; }
    offers.set(h.id, { id: h.id, seller: null, buyer: deps.holder?.(), good: h.good, units: h.units, price_each: h.price, delivery: h.delivery, state: SEA_OFFER_STATE.taken, peer: seller, escrow: res.data?.escrow ?? j.escrow });
    taken.set(h.id, seller);
    heard.delete(seller);
    deps.say?.(SEA_OFFER_TEXT.took(name(seller)));
    changed();
    return { ok: true, id: h.id };
  }
  async function cancel(id) { const o = offers.get(id); if (!o) return { ok: false }; const res = await deps.client.cancel({ character: deps.holder?.(), rid: deps.rid?.(), offer: id }); if (res?.ok) { o.state = seaOfferTransition(o.state, 'cancel') ?? o.state; changed(); } return res; }
  /** The hand-over at the office: the witness by delivery (the room, the land caravan's arr read, the sea convoy's), then the service pays. */
  async function deliver(id, { room = [], landArr = null, seaArr = null } = {}) {
    const o = offers.get(id);
    if (!o) return { ok: false, error: 'sea-state' };
    const w = seaOfferWitness({ offer: { ...o, seller: o.seller ?? `peer:${o.peer}`, buyer: o.buyer ?? `peer:${o.peer}` }, room, landArr, seaArr });
    if (!w.ok) { deps.say?.(SEA_CONTRACT_TEXT.refusal(w.why)); return { ok: false, error: w.why }; }
    const res = await deps.client.deliver({ character: deps.holder?.(), rid: deps.rid?.(), offer: id, room, landArr, seaArr });
    if (res?.ok) { o.state = SEA_OFFER_STATE.delivered; taken.delete(id); deps.say?.(SEA_OFFER_TEXT.delivered()); changed(); }
    return res;
  }

  // ── THE WORDS IN: a peer's `so`
  function hear(from, raw) {
    if (!on()) return;
    const w = raw == null ? null : validSeaOfferWord(raw);
    const my = me();
    const toMe = w?.of?.find((e) => e[1] === my) ?? null;
    if (toMe) { if (heard.get(from)?.id !== toMe[0]) { heard.set(from, { id: toMe[0], good: toMe[2], units: toMe[3], price: toMe[4], delivery: toMe[5], at: deps.now() }); deps.say?.(SEA_OFFER_TEXT.heard(name(from), toMe[3], seaGoodById(toMe[2])?.name ?? toMe[2], toMe[3] * toMe[4])); } }
    else if (heard.has(from)) heard.delete(from);
    if (w?.tk) for (const [id, seller] of w.tk) { const o = offers.get(id); if (seller === my && o && o.peer === from && o.state === SEA_OFFER_STATE.posted) { o.state = SEA_OFFER_STATE.taken; o.buyer = `peer:${from}`; deps.say?.(SEA_OFFER_TEXT.taken(name(from))); changed(); } }
  }
  function frame() {
    const now = deps.now();
    for (const [p, h] of [...heard]) if (now - h.at > TRAVEL_GROUP_TUNABLES['travelGroup.invite.ttlMs']) heard.delete(p);
    for (const [id, o] of [...offers]) if (o.state === SEA_OFFER_STATE.posted && o.seller === deps.holder?.() && deps.nowS() > o.expires) { o.state = SEA_OFFER_STATE.expired; changed(); }
    changed();
  }
  /** My `so`, for my foes frame - null off or with nothing standing. */
  function word() {
    if (!on()) return null;
    return seaOfferWordOf({ offers: mine().map((o) => [o.id, o.peer, o.good, o.units, o.price_each, o.delivery]), taken: [...taken.entries()] });
  }
  /** The harbour office's rows: my offers standing and the ones I took, with their presses. Null off. */
  function officeRows() {
    if (!on()) return null;
    return [...offers.values()].filter((o) => o.state !== SEA_OFFER_STATE.expired && o.state !== SEA_OFFER_STATE.cancelled).map((o) => ({
      id: o.id, title: SEA_OFFER_TEXT.row(o), words: name(o.peer), state: o.state,
      press: o.state === SEA_OFFER_STATE.posted && o.seller ? SEA_OFFER_ROW.cancel : o.state === SEA_OFFER_STATE.taken && o.delivery !== 'pickup' ? SEA_OFFER_ROW.deliver : null,
    }));
  }
  const press = (row, id, extra = {}) => (row === SEA_OFFER_ROW.cancel ? cancel(id) : row === SEA_OFFER_ROW.deliver ? deliver(id, extra) : Promise.resolve({ ok: false }));

  return { actionsFor, act, offerGoods, takeOffer, cancel, deliver, hear, frame, word, officeRows, press, on, offers: () => [...offers.values()], _heard: () => [...heard], clear() { offers.clear(); heard.clear(); taken.clear(); changed(); } };
}
