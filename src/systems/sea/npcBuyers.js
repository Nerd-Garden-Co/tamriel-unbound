// @ts-check
// THE NPC BUYERS - the ten lore titles the content rows stand at a place, their
// factions, their first lines (locale rows `sea.buyer.<title>.<bank>.<n>`; the content handoff writes the rest), the
// "Supplies" talk topic, the SELL list the trade window opens with (the place's needs at the day's scarcity prices), and a
// host-agnostic door the existing talk/keeper hosts call. The hosts are not edited here: each stands its keeper already;
// the door is the one call they add.
import { t, tDynamic, tDeclare } from '../textManager.js';   // tDeclare - the run-time keys' English declared at the tables, for the catalog
import { MERCHANTS_FACTION_ID } from '../guild/guilds.js';
import { seaRidOk } from '../../net/sea/seaContractLaw.js';
import { seaGoodById } from './seaGoods.js';
import { buyersOf, needRowOf, curveOf, weightOf, tradeTables } from './placeNeeds.js';
import { demandRowsAt, priceAt, acceptMax, supplySale, saleEffects, eventsAt, demandKey } from './demand.js';

export const BUYER_TITLES = Object.freeze(['steward', 'quartermaster', 'provisioner', 'abbot', 'guildmaster', 'mineReeve', 'farmReeve', 'harbourmaster', 'lampkeeper', 'sutler']);
export const SUPPLY_PATH = '/v1/sea/supply';
export const DEMAND_PATH = '/v1/sea/demand';
export const BUYER_BANKS = Object.freeze(['greet', 'need', 'accept', 'refuse', 'stocked', 'event', 'farewell']);

/** The one first line a title ships with (the plan's); every other line is the content handoff's. */
export const BUYER_FIRST_LINES = Object.freeze({
  steward: tDeclare('sea.buyer.steward.greet.1', "The castle's larder is the castle's shield. What do you carry?"),
  quartermaster: tDeclare('sea.buyer.quartermaster.greet.1', 'Iron, bread and bolts - in that order. Name your price, captain.'),
  provisioner: tDeclare('sea.buyer.provisioner.greet.1', 'A full cart is a short winter. Show me.'),
  abbot: tDeclare('sea.buyer.abbot.greet.1', 'The brothers fast gladly; the pilgrims less so.'),
  'guildmaster.fighters': tDeclare('sea.buyer.guildmaster.fighters.greet.1', 'Steel and leather, captain. The hall buys nothing softer.'),
  'guildmaster.mages': tDeclare('sea.buyer.guildmaster.mages.greet.1', 'Reagents, not relics. Show me what the hold carries.'),
  'guildmaster.thieves': tDeclare('sea.buyer.guildmaster.thieves.greet.1', 'Whatever it is, it was never yours. Lay it out.'),
  'guildmaster.tuo': tDeclare('sea.buyer.guildmaster.tuo.greet.1', 'Timber and iron for the hall. What have you brought?'),
  mineReeve: tDeclare('sea.buyer.mineReeve.greet.1', 'Timber props or we dig no deeper.'),
  farmReeve: tDeclare('sea.buyer.farmReeve.greet.1', "Tools, nails, a little iron - and I'll fill your hold with grain."),
  harbourmaster: tDeclare('sea.buyer.harbourmaster.greet.1', 'The quay takes stores and rations. Lay them on the board.'),
  lampkeeper: tDeclare('sea.buyer.lampkeeper.greet.1', 'Oil for the lamp, bread for the keeper.'),
  'sutler.lawful': tDeclare('sea.buyer.sutler.lawful.greet.1', "The watch pays in the king's silver."),
  'sutler.bandit': tDeclare('sea.buyer.sutler.bandit.greet.1', 'Coin or kind, no questions asked.'),
});
export const BUYER_TITLE_WORDS = Object.freeze({
  steward: tDeclare('sea.buyer.steward.title', 'Steward'), quartermaster: tDeclare('sea.buyer.quartermaster.title', 'Garrison Quartermaster'), provisioner: tDeclare('sea.buyer.provisioner.title', 'Provisioner'), abbot: tDeclare('sea.buyer.abbot.title', 'Abbot'), guildmaster: tDeclare('sea.buyer.guildmaster.title', 'Guildmaster'),
  mineReeve: tDeclare('sea.buyer.mineReeve.title', 'Mine Reeve'), farmReeve: tDeclare('sea.buyer.farmReeve.title', 'Farm Reeve'), harbourmaster: tDeclare('sea.buyer.harbourmaster.title', 'Harbormaster'), lampkeeper: tDeclare('sea.buyer.lampkeeper.title', 'Lamp-keeper'), sutler: tDeclare('sea.buyer.sutler.title', 'Sutler'),
});

/** The buyer standing at a place (at `standsAt` where the place has two, the city's provisioner and steward), or null. */
export function buyerAt(placeType, standsAt = null, tables = tradeTables()) {
  const rows = buyersOf(placeType, tables);
  return (standsAt && rows.find((r) => r.standsAt === standsAt)) ?? rows[0] ?? null;
}
/** The faction a buyer's reputation line reads: The Merchants by id; the crown, a temple's god, a hall's guild, the
 *  commoners from the host's context; a camp none. */
export function buyerFactionOf(row, ctx = {}) {
  switch (row?.faction) {
    case 'merchants': return MERCHANTS_FACTION_ID;
    case 'crown': return ctx.crownFaction ?? null;
    case 'temple': return ctx.templeFaction ?? null;
    case 'guild': return ctx.guildFaction ?? null;
    case 'commoners': return ctx.commonersFaction ?? null;
    default: return null;
  }
}
export const buyerTitle = (row) => tDynamic(`sea.buyer.${row.title}.title`, BUYER_TITLE_WORDS[row.title] ?? row.title);
/** A buyer's line from a bank: `sea.buyer.<title>.<bank>.<n>`; the first greeting is the shipped English, every other key's
 *  English a plain placeholder until the handoff's rows land. */
export function buyerLine(row, bank = 'greet', n = 1, args = null) {
  const key = `sea.buyer.${row.bank}.${bank}.${n}`;
  const en = bank === 'greet' && n === 1 ? (BUYER_FIRST_LINES[row.bank] ?? BUYER_FIRST_LINES[row.title] ?? 'What do you carry?')
    : bank === 'need' ? 'We are short of {good}.' : bank === 'accept' ? 'Done. Lay it on the scales.' : bank === 'refuse' ? 'Not at that price.'
    : bank === 'stocked' ? 'We have enough of that. Come back when the stores run low.' : bank === 'event' ? 'The {event} has emptied the stores.' : 'Fair winds, captain.';
  return tDynamic(key, en, args);
}
export const supplyTopic = () => ({ id: 'supplies', label: t('sea.buyer.topic', 'Supplies') });

/**
 * THE SELL LIST the trade window opens with at a buyer's door: one row a need - what the hold has of it, what the place
 * needs and holds, the unmet share, the day's price a unit, how many more it takes, what the hold's share fetches. The
 * shortest first (the unmet share, then the row's weight).
 */
export function sellListOf({ placeType, rows, cargo = {}, season = 'Fall', events = [], tables = tradeTables() }) {
  const list = rows.map((row) => {
    const need = needRowOf(placeType, row.good, tables);
    if (!need) return null;
    const p = priceAt({ need: row.need, stock: row.stock, base: need.base, curve: curveOf(need.curve, tables), good: row.good, season, events, tables });
    const have = Math.max(0, Math.floor(Number(cargo?.[row.good]) || 0));
    const max = acceptMax(row.need, row.stock);
    const sells = Math.min(have, max);
    return { good: row.good, name: seaGoodById(row.good)?.name ?? row.good, have, need: row.need, stock: row.stock, share: p.share, each: p.each, acceptMax: max, sells, worth: sells * p.each, weight: weightOf(row.good, placeType, tables), mirror: !!row.mirror };
  }).filter(Boolean);
  return list.sort((a, b) => b.share - a.share || b.weight - a.weight || a.good.localeCompare(b.good));
}

/** The body of a supply ask (S75 POST /v1/sea/supply) or `{ error }`. */
/** @param {any} [o] */
export function supplyRequest({ place, good, units, rid, character = null } = {}) {
  if (typeof place !== 'string' || !place) return { error: 'sea-place' };
  if (!seaGoodById(good)) return { error: 'sea-good' };
  const n = Math.floor(Number(units));
  if (!(n >= 1)) return { error: 'sea-units' };
  if (!seaRidOk(rid)) return { error: 'sea-rid' };
  return { place, good, units: n, rid, ...(character ? { character } : {}) };
}

/**
 * THE BUYER DOOR the keeper hosts call: `at(place)` the buyer, the rows and the list for the hold; `sell(place, good,
 * units)` the act - online the service's batch (its answer the truth), offline the session's own mirror moved by the same
 * law and the purse paid through `deps.pay`. Off (the Features row), no buyer stands and every sale is refused.
 * @param {{ on: () => boolean, tables?: () => any, nowS: () => number, day: () => number, season?: () => string, events?: (place: any) => any, pvpOpen?: () => boolean,
 *   server?: () => any, post?: ((path: string, body: any) => Promise<any>)|null, character?: () => string|null, rid?: () => string, pay?: (gold: number, barter: any) => void, noteAct?: (kind: string, n: number) => void }} deps
 */
export function createBuyerDoor(deps) {
  const tables = () => deps.tables?.() ?? tradeTables();
  /** @type {Map<string, number>} what this session sold where (the offline mirror's memory) */
  const moved = new Map();
  const ev = (place) => eventsAt({ ...(deps.events?.(place) ?? {}), pvpOpen: deps.pvpOpen?.() ?? false });
  const rowsOf = (place) => demandRowsAt({ placeKey: place.key, placeType: place.type, day: deps.day(), nowS: deps.nowS(), server: deps.server?.() ?? null, moved, tables: tables() });
  function at(place, cargo = {}) {
    if (!deps.on() || !place?.type) return null;
    const buyer = buyerAt(place.type, place.standsAt ?? null, tables());
    if (!buyer) return null;
    const rows = rowsOf(place);
    const { events, defenderNamed } = ev(place);
    return { buyer, title: buyerTitle(buyer), greet: buyerLine(buyer, 'greet', 1), rows, events, defenderNamed, list: sellListOf({ placeType: place.type, rows, cargo, season: deps.season?.() ?? 'Fall', events, tables: tables() }), topic: supplyTopic() };
  }
  async function sell(place, good, units) {
    if (!deps.on() || !place?.type) return { error: 'sea-off' };
    const buyer = buyerAt(place.type, place.standsAt ?? null, tables());
    if (!buyer) return { error: 'sea-no-buyer' };
    const { events, defenderNamed } = ev(place);
    const row = rowsOf(place).find((r) => r.good === good);
    if (!row) return { error: 'sea-not-wanted' };
    const sale = supplySale({ placeType: place.type, good, units, row, season: deps.season?.() ?? 'Fall', events, paysIn: buyer.paysIn, tables: tables() });
    if ('error' in sale) return sale;
    const effects = saleEffects({ units: sale.units, crown: place.crown ?? null, localFaction: buyerFactionOf(buyer, place), defenderNamed });
    if (deps.post && deps.server) {
      const body = supplyRequest({ place: place.key, good, units: sale.units, rid: deps.rid?.() ?? '', character: deps.character?.() ?? null });
      if ('error' in body) return body;
      const r = await deps.post(SUPPLY_PATH, body);
      if (!r?.ok) return { error: r?.error ?? 'sea-service' };
      return { ...sale, ...(r.data ?? {}), effects, online: true };
    }
    moved.set(demandKey(place.key, good), (moved.get(demandKey(place.key, good)) ?? 0) + sale.units);
    deps.pay?.(sale.gold, sale.barter);
    deps.noteAct?.('cargo-delivered', 1);
    return { ...sale, effects, online: false };
  }
  return { at, sell, moved: () => new Map(moved), lines: (buyer, bank, n, args) => buyerLine(buyer, bank, n, args) };
}
