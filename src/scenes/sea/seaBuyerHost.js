// @ts-check
// SEA-H (GUILD-SEA-PLAN 2b.2, 2b.4; GUILD-SEA-B2's host seams): THE BUYER HOST - one client's door into the demand layer
// for every keeper host that stands an NPC buyer (the town talk's keepers, the port's harbourmaster and lightkeeper, the
// camps' sutler): the place a keeper stands at read into the demand law's shape, the "Supplies" topic row the talk
// window lists (its answer opens the trade window's SELL list through the host's own door), the sale, and the
// shortage rumours a place raises set into the rumour mill on every read. Composed beside the keeper hosts, never over
// them: each hands in what it already knows (the site, the person, the hold). Off, every answer is nothing.
//
// deps = { on(), nowS(), day(), season(), events(place), pvpOpen(), server(), post(path, body) | null, character(),
//          rid(), pay(gold, barter), noteAct(kind, n), mill() -> RumorMill | null, regionId(), nowMinutes(),
//          hold() -> { good: units }, openSell(place, list) (the trade window's SELL mode, the host's door), say(text) }
import { createBuyerDoor, buyerLine } from '../../systems/sea/npcBuyers.js';
import { placeTypeOf } from '../../systems/sea/placeNeeds.js';
import { shortageRumours, setShortageRumours } from '../../systems/sea/seaRumours.js';
import { seaGoodById } from '../../systems/sea/seaGoods.js';
import { t } from '../../systems/textManager.js';

export const SUPPLIES_ROW = 'supplies';
export const SEA_BUYER_TEXT = Object.freeze({
  sold: (n, good, gold) => t('sea.buyer.sold', 'You sell {n} {good} for {gold} gold.', { n, good, gold }),
  barter: (n, good) => t('sea.buyer.barter', 'Part paid in kind: {n} {good}.', { n, good }),
});

export function createSeaBuyerHost(deps) {
  const on = () => !!deps.on?.();
  const door = createBuyerDoor({
    on, nowS: () => deps.nowS(), day: () => deps.day(), season: () => deps.season?.() ?? 'Fall', events: (p) => deps.events?.(p) ?? {}, pvpOpen: () => deps.pvpOpen?.() ?? false,
    server: () => deps.server?.() ?? null, post: deps.post ?? null, character: () => deps.character?.() ?? null, rid: () => deps.rid?.() ?? '', pay: (g, b) => deps.pay?.(g, b), noteAct: (k, n) => deps.noteAct?.(k, n),
  });
  /** A keeper's context read into the demand law's place: null where no buyer stands there (the type is unknown or off). */
  function placeOf(ctx) {
    if (!on() || !ctx) return null;
    const type = ctx.type ?? placeTypeOf(ctx);
    if (!type) return null;
    return { key: String(ctx.key ?? ctx.mapId ?? ''), type, name: ctx.name ?? '', standsAt: ctx.standsAt ?? null, crown: ctx.crown ?? null, crownFaction: ctx.crownFaction ?? null, templeFaction: ctx.templeFaction ?? null, guildFaction: ctx.guildFaction ?? null, commonersFaction: ctx.commonersFaction ?? null };
  }
  /** The buyer at a place with the hold's SELL list; the place's shortage rumours set in the mill on the same read. */
  function at(place, cargo = deps.hold?.() ?? {}) {
    const a = place ? door.at(place, cargo) : null;
    if (a) rumours(place, a.rows);
    return a;
  }
  /** The place's shortages into the region's talk: the old entries out, today's in (never piles). Answers how many stand. */
  function rumours(place, rows) {
    const mill = deps.mill?.();
    if (!mill || !place) return 0;
    return setShortageRumours(mill, place.key, shortageRumours({ placeKey: place.key, placeName: place.name, placeType: place.type, rows, regionId: deps.regionId?.() ?? -1, nowMinutes: deps.nowMinutes?.() ?? 0 }));
  }
  /** The talk window's "Supplies" row for a keeper (the legacyTopics door's shape): its question the topic's label,
   *  its answer the buyer's greeting - and the trade window's SELL list opened through the host's door. Nothing off. */
  function topicsFor(ctx) {
    const place = placeOf(ctx);
    const a = place ? at(place) : null;
    if (!a) return [];
    return [{ label: a.topic.label, supplies: true, legacy: { question: () => a.topic.label, answer: () => { deps.openSell?.(place, a.list); return `${a.title}: ${a.greet}`; } } }];
  }
  /** A keeper's plaque row (the port's and the camps' hover rows): `{ id, label }` where a buyer stands, else null. */
  function rowFor(ctx) {
    const place = placeOf(ctx);
    const a = place ? door.at(place, deps.hold?.() ?? {}) : null;
    return a ? { id: SUPPLIES_ROW, label: a.topic.label, press: () => { at(place); deps.openSell?.(place, a.list); deps.say?.(`${a.title}: ${a.greet}`); return true; } } : null;
  }
  /** The sale: the door's act (online the service's batch, offline the mirror), the buyer's word said. */
  async function sell(place, good, units) {
    const r = await door.sell(place, good, units);
    if ('error' in r) return r;
    const name = seaGoodById(good)?.name ?? good;
    deps.say?.(SEA_BUYER_TEXT.sold(r.units, name, r.gold));
    if (r.barter?.units > 0) deps.say?.(SEA_BUYER_TEXT.barter(r.barter.units, seaGoodById(r.barter.good)?.name ?? r.barter.good));
    const buyer = at(place)?.buyer;
    if (buyer) deps.say?.(buyerLine(buyer, 'accept', 1));
    return r;
  }
  return { on, placeOf, at, topicsFor, rowFor, sell, rumours, list: (place) => door.at(place, deps.hold?.() ?? {})?.list ?? [], moved: () => door.moved() };
}
