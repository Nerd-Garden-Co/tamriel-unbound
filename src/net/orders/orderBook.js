// @ts-check
// THE ORDER BOOK's client state over its door - the orders I posted at a shop, the open
// ones a crafter may claim, a quote before a post, every act judged by the law BEFORE the service is asked (the GuildBook's
// rule). Offline (no door) the same law runs over a local ledger on the save's shelf: nobody is there to claim, so the
// shop's own smith takes an order at once (orders.npc.afterDaysOffline), buys its inputs off the same two routes and the
// piece is ready on the local clock - the mod's own single-player flow.
//
// deps = { client (ordersClient.js door) | null, on(), holder() -> 'acct:char', guest()?, held()?, nowS(), rid(), rank(profession)?,
//          specs()?, stores(key)?, gold()?, pay(gold)?, credit(gold)?, town()?, caravans()?, demand()?, store?: { get(), set(rows) },
//          grant(order)? (offline: the piece into the pack), say(text)? }
import { ORDER_STATE, orderPostOk, orderClaimOk, orderUnclaimOk, orderDeliverOk, orderCollectOk, orderCancelOk, orderFallbackDue, orderLapseDue, orderExpireDue, orderVerdictPays, daysLeftOf, orderRepBarredUntil } from './orderLaw.js';
import { orderShopOf, orderRecipeOf, npcCanMake, npcFeeOf, npcDaysOf, inputsOf } from './orderShops.js';
import { inputsPlan, npcReadyAt } from './orderInputs.js';
import { ORDER_TEXT } from './orderText.js';

export function createOrderBook(deps) {
  const on = () => !!deps.on?.();
  const online = () => on() && !!deps.client;
  /** @type {any[]} */ let rows = [];
  let version = 0;
  let seq = 0;
  const refuse = (why) => { deps.say?.(ORDER_TEXT.refusal(why)); return { ok: false, error: why }; };
  const ask = (res) => { if (res?.ok) version += 1; else deps.say?.(ORDER_TEXT.refusal(res?.error)); return res ?? { ok: false, error: 'offline' }; };
  const me = () => ({ character: deps.holder?.(), rid: deps.rid?.() });
  const now = () => Math.floor(Number(deps.nowS?.() ?? 0));
  const local = () => { if (!rows.length && deps.store?.get) { const kept = deps.store.get(); rows = Array.isArray(kept?.orders) ? kept.orders : []; seq = kept?.seq | 0; } return rows; };
  const keep = () => { version += 1; deps.store?.set?.({ orders: rows, seq }); };
  const shopRows = (shop) => (online() ? rows : local()).filter((o) => o.shop_key === shop?.key);

  /** The book read at a shop: online the service's rows; offline the ledger swept on the local clock. */
  async function refresh(shop) {
    if (!on()) { rows = []; return []; }
    if (online()) {
      const res = await deps.client.list({ ...me(), shop: shop?.key ?? null });
      if (res?.ok) { rows = res.orders ?? []; version += 1; }
      return rows;
    }
    localSweep();
    return shopRows(shop);
  }
  const mine = (shop) => shopRows(shop).filter((o) => o.buyer === deps.holder?.() && o.state !== ORDER_STATE.collected && o.state !== ORDER_STATE.cancelled && o.state !== ORDER_STATE.expired);
  const open = (shop) => shopRows(shop).filter((o) => o.state === ORDER_STATE.posted && o.buyer !== deps.holder?.());
  const ready = (shop) => mine(shop).filter((o) => o.state === ORDER_STATE.ready || o.state === ORDER_STATE.delivered);
  const purse = () => rows.reduce((n, o) => n + (o.purse | 0), 0);

  /** What the smith would ask: the set fee, the mod's days, and whether they can at all. */
  function quote(shop, recipe, supplied = false) {
    const r = orderRecipeOf(recipe);
    if (!r) return null;
    return { recipe: r.id, name: r.name, fee: npcFeeOf(r, !!supplied), days: npcDaysOf(r), able: npcCanMake({ recipe: r.id, buildingType: shop?.type, quality: shop?.quality }), inputs: inputsOf(r) };
  }
  /** The mod's wait line for one of my orders. */
  const waitLine = (o) => (o.state === ORDER_STATE.posted || o.state === ORDER_STATE.claimed ? ORDER_TEXT.boardWait(o.pattern) : ORDER_TEXT.wait(o.pattern, daysLeftOf(o.ready_at ?? 0, now())));

  async function post(shop, { recipe, quality = null, pay, supplied = false, fallback = true }) {
    if (!on()) return refuse('withheld');
    const buyer = deps.holder?.();
    const j = orderPostOk({
      buyer, shop, recipe, quality, pay, supplied, fallback, open: rows.filter((o) => o.buyer === buyer && o.state === ORDER_STATE.posted).length,
      shopOpen: shopRows(shop).filter((o) => o.state !== ORDER_STATE.collected && o.state !== ORDER_STATE.cancelled && o.state !== ORDER_STATE.expired).length,
      stores: deps.stores ?? (() => 0), now: now(), held: !!deps.held?.(), guest: !!deps.guest?.(), offline: !online(),
    });
    if ('error' in j) return refuse(j.error);
    if (online()) return ask(await deps.client.post({ ...me(), shop, recipe, quality, pay, supplied: !!supplied, fallback: !!fallback }));
    if ((deps.gold?.() ?? 0) < j.escrow) return refuse('order-short');
    if (deps.pay && !deps.pay(j.escrow)) return refuse('order-short');
    const id = `local-${String(++seq).padStart(6, '0')}`;
    rows.push({ id, ...j, crafter: null, collateral: 0, ready_at: null, plan: null });
    localSweep();
    keep();
    return { ok: true, order: rows.find((o) => o.id === id) };
  }
  async function claim(id) {
    if (!online()) return refuse(on() ? 'offline' : 'withheld');
    const o = rows.find((x) => x.id === id);
    const r = orderRecipeOf(o?.recipe);
    const j = orderClaimOk({ order: o, crafter: deps.holder?.(), rank: r ? (deps.rank?.(r.profession) ?? 0) : 0, specs: deps.specs?.() ?? null, claims: rows.filter((x) => x.crafter === deps.holder?.() && x.state === ORDER_STATE.claimed).length, barredUntil: orderRepBarredUntil(deps.reputation?.(), now()), now: now(), held: !!deps.held?.(), guest: !!deps.guest?.() });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.claim({ ...me(), order: id }));
  }
  async function unclaim(id) {
    if (!online()) return refuse(on() ? 'offline' : 'withheld');
    const j = orderUnclaimOk({ order: rows.find((x) => x.id === id), crafter: deps.holder?.() });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.unclaim({ ...me(), order: id }));
  }
  async function deliver(id, piece) {
    if (!online()) return refuse(on() ? 'offline' : 'withheld');
    const j = orderDeliverOk({ order: rows.find((x) => x.id === id), crafter: deps.holder?.(), piece });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.deliver({ ...me(), order: id, provenance: piece?.provenance ?? null }));
  }
  async function collect(id) {
    if (!on()) return refuse('withheld');
    const o = (online() ? rows : local()).find((x) => x.id === id);
    const j = orderCollectOk({ order: o, buyer: deps.holder?.() });
    if ('error' in j) return refuse(j.error);
    if (online()) return ask(await deps.client.collect({ ...me(), order: id }));
    const pays = orderVerdictPays(o, j.verdict);
    for (const p of pays) if (p.kind === 'refund' && p.to_id === o.buyer) deps.credit?.(p.amount);
    o.state = ORDER_STATE.collected; o.closed_at = now(); o.pays = pays;
    deps.grant?.(o);
    keep();
    return { ok: true, order: o, pays };
  }
  async function cancel(id) {
    if (!on()) return refuse('withheld');
    const o = (online() ? rows : local()).find((x) => x.id === id);
    const j = orderCancelOk({ order: o, buyer: deps.holder?.() });
    if ('error' in j) return refuse(j.error);
    if (online()) return ask(await deps.client.cancel({ ...me(), order: id }));
    for (const p of orderVerdictPays(o, 'cancel')) deps.credit?.(p.amount);
    o.state = ORDER_STATE.cancelled; o.closed_at = now();
    keep();
    return { ok: true, order: o };
  }
  /** Offline: the service's sweep on the local clock - the smith takes the order, plans the inputs, makes it, it is ready. */
  function localSweep() {
    const t = now();
    let moved = false;
    for (const o of local()) {
      if (orderFallbackDue(o, t)) {
        const shop = orderShopOf(o.shop_type);
        o.plan = inputsPlan({ inputs: o.inputs, supplied: o.supplied, town: deps.town?.() ?? null, caravanKind: shop?.caravan ?? 'caravan', caravans: deps.caravans?.() ?? [], demand: deps.demand?.() ?? {} });
        o.ready_at = npcReadyAt(o.plan, o.npc_days, t);
        o.state = ORDER_STATE.npc_making; moved = true;
      }
      if (o.state === ORDER_STATE.npc_making && o.ready_at != null && t >= o.ready_at) { o.state = ORDER_STATE.ready; moved = true; }
      if (orderExpireDue(o, t)) { for (const p of orderVerdictPays(o, 'expire')) deps.credit?.(p.amount); o.state = ORDER_STATE.expired; o.closed_at = t; moved = true; }
      if (orderLapseDue(o, t)) { o.state = ORDER_STATE.posted; o.crafter = null; moved = true; }
    }
    if (moved) keep();
    return moved;
  }

  return { on, online, refresh, rows: () => rows, stores: (k) => deps.stores?.(k) ?? 0, mine, open, ready, purse, quote, waitLine, post, claim, unclaim, deliver, collect, cancel, localSweep, version: () => version };
}
