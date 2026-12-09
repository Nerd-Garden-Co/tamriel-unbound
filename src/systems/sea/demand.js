// @ts-check
// THE DEMAND LAW - a place's `sea_demand` rows settled lazily by the clock (the
// farming plots' rule: a read settles min(now - updated, cap)), the scarcity pay curve, the season and event multipliers,
// the castle/fort siege arm reading the pvp hold, what a supply sale moves (stock, gold, the standings), and the offline
// mirror the single-player game reads where no server row stands. Pure: nothing here moves gold or stock - the service's
// batch does (S75), by these answers; the client's own copy moves its session mirror by the same law.
import { mulberry32 } from '../../combat/blood/bloodArt.js';
import { hashKey } from '../../net/wire.js';
import { MERCHANTS_FACTION_ID } from '../guild/guilds.js';
import { seaGoodById } from './seaGoods.js';
import { demandKey, DEMAND_DAY_SALT } from './seaPrices.js';
import { needsOf, needRowOf, makesOf, curveOf, seasonMultOf, eventMultOf, tradeTables } from './placeNeeds.js';
import { SEA_DEMAND_TUNABLES as T } from './demandTunables.js';

export const DAY_S = 86_400;
const r6 = (x) => Math.round(x * 1e6) / 1e6;
const fin = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
export { demandKey };

/** A fresh row for a place's need: full to the week's need (a place begins stocked a week). */
export function newDemandRow(placeKey, placeType, need, nowS, stock = null) {
  return { place: placeKey, place_type: placeType, good: need.good, stock: r6(stock ?? need.needPerWeek), need: need.needPerWeek, updated_s: nowS, event: null, event_until: null, mirror: false };
}

/**
 * THE CLOCK: the row as it stands at `nowS` - the days since it was touched (capped) consume need/7 a day and the place's
 * own MAKES rows refill makes/7 a day; the stock never below nothing nor above the cap. Answers a new row touched now.
 */
export function settleRow(row, nowS, { makes = null, tables = tradeTables() } = {}) {
  const need = Math.max(0, fin(row.need));
  const elapsed = Math.max(0, fin(nowS) - fin(row.updated_s, nowS));
  const days = Math.min(elapsed, T['seaDemand.settle.capDays'] * DAY_S) / DAY_S;
  const made = makes ?? makesOf(row.place_type, row.good, tables);
  const cap = need * T['seaDemand.stock.capWeeks'];
  const stock = r6(Math.max(0, Math.min(cap, fin(row.stock) - (need / 7) * days + (made / 7) * days)));
  const event = row.event && Number.isFinite(row.event_until) && row.event_until > nowS ? row.event : null;
  return { ...row, stock, updated_s: nowS, event, event_until: event ? row.event_until : null };
}

/** The unmet share: (need - stock) / need in [-1, 1] - past 0 the place wants, under it the place is stocked over. */
export function unmetShareOf(need, stock) {
  const n = fin(need), s = Math.max(0, fin(stock));
  if (!(n > 0)) return 0;
  return Math.max(-1, Math.min(1, (n - s) / n));
}
/** THE PAY CURVE: unmet 100 % pays k_unmet, stocked a week past need pays k_stocked, linear between; clamped. */
export function curveK(share, curve) {
  const s = Math.max(-1, Math.min(1, fin(share)));
  const k = s >= 0 ? 1 + (curve.kUnmet - 1) * s : 1 - (1 - curve.kStocked) * -s;
  return Math.max(curve.floor, Math.min(curve.cap, k));
}

/** THE SIEGE ARM (2b.2): a seat battle this week at the place reads the pvp hold - held, it is the raid's day (x2) and no
 *  side is named; open (PTR), the defender's steward pays the siege's x3. A raid is a raid either way. */
export function eventsAt({ siege = false, raid = false, festival = false, plague = false, winterStorm = false, warZone = false, pvpOpen = false } = {}) {
  const events = [];
  let defenderNamed = false;
  if (siege && pvpOpen) { events.push('siege'); defenderNamed = true; } else if (siege || raid) events.push('raid');
  if (festival) events.push('festival');
  if (plague) events.push('plague');
  if (winterStorm) events.push('winter_storm');
  if (warZone && pvpOpen) events.push('war_zone');
  return { events, defenderNamed };
}

/** A unit's price at the place today: the row's base x the curve x the season x the events, never under a gold. */
export function priceAt({ need, stock, base, curve, good, season = 'Fall', events = [], tables = tradeTables() }) {
  const share = unmetShareOf(need, stock);
  const k = curveK(share, curve);
  const seasonMult = seasonMultOf(good, season, tables);
  const eventMult = eventMultOf(good, events, tables);
  return { share: r6(share), k: r6(k), seasonMult, eventMult, each: Math.max(1, Math.round(base * k * seasonMult * eventMult)) };
}

/** How many more units the place takes: its cap less the stock, whole. */
export const acceptMax = (need, stock) => Math.max(0, Math.floor(fin(need) * T['seaDemand.stock.capWeeks'] - Math.max(0, fin(stock))));

/** The offline mirror: the place's, the good's and the day's roll of a stock about the need - deterministic, every
 *  client the same (owner Q9); a row the server never answered reads as this. */
export function mirrorRow(placeKey, placeType, need, day) {
  const r = mulberry32((hashKey(`${placeKey}:${need.good}:needs`) ^ Math.imul((day | 0) + 1, DEMAND_DAY_SALT)) >>> 0);
  const stock = Math.floor(r() * need.needPerWeek * T['seaDemand.mirror.stockSpan']);
  return { place: placeKey, place_type: placeType, good: need.good, stock, need: need.needPerWeek, updated_s: 0, event: null, event_until: null, mirror: true };
}
/** The server's row for a place and a good where it has one (a Map or an object keyed `place:good`), else null. */
export function serverRowOf(server, placeKey, good) {
  if (!server) return null;
  const key = demandKey(placeKey, good);
  const r = server instanceof Map ? server.get(key) : server[key];
  if (!r || !Number.isFinite(Number(r.stock)) || !Number.isFinite(Number(r.need))) return null;
  return { place: placeKey, place_type: r.place_type ?? null, good, stock: Number(r.stock), need: Number(r.need), updated_s: Number.isFinite(Number(r.updated_s)) ? Number(r.updated_s) : null, event: r.event ?? null, event_until: Number.isFinite(Number(r.event_until)) ? Number(r.event_until) : null, mirror: false };
}

/**
 * THE ROWS IN FORCE at a place today, one per need: the server's row settled to now where it has one, else the mirror
 * (never settled: the day's roll is the mirror's whole truth) moved by what this session already sold there.
 * @param {{ placeKey: string, placeType: string, day: number, nowS: number, server?: any, moved?: Map<string, number>|null, tables?: any }} o
 */
export function demandRowsAt({ placeKey, placeType, day, nowS, server = null, moved = null, tables = tradeTables() }) {
  return needsOf(placeType, tables).map((need) => {
    const srv = serverRowOf(server, placeKey, need.good);
    if (srv) return settleRow({ ...srv, place_type: placeType, updated_s: srv.updated_s ?? nowS }, nowS, { tables });
    const m = mirrorRow(placeKey, placeType, need, day);
    const sold = moved?.get(demandKey(placeKey, need.good)) ?? 0;
    return { ...m, stock: r6(Math.min(need.needPerWeek * T['seaDemand.stock.capWeeks'], m.stock + Math.max(0, fin(sold)))) };
  });
}

/**
 * A SUPPLY SALE judged (2b.2): `units` of `good` handed to the place whose row stands as `row` (settled). One batch, one
 * price (the curve as the stock stood before the sale); the units past the cap refused; a buyer paying in kind takes a
 * share of the gold in his good. Answers `{ units, each, gold, barter, stock, share, k }` or `{ error }`.
 */
export function supplySale({ placeType, good, units, row, season = 'Fall', events = [], paysIn = ['gold'], tables = tradeTables(), on = true }) {
  if (!on) return { error: 'sea-off' };
  const need = needRowOf(placeType, good, tables);
  if (!need) return { error: 'sea-not-wanted' };
  const n = Math.floor(fin(units));
  if (n < 1 || n > T['seaDemand.sale.unitsMax']) return { error: 'sea-units' };
  const take = Math.min(n, acceptMax(row.need, row.stock));
  if (take < 1) return { error: 'sea-stocked' };
  const p = priceAt({ need: row.need, stock: row.stock, base: need.base, curve: curveOf(need.curve, tables), good, season, events, tables });
  let gold = p.each * take;
  let barter = null;
  const kind = paysIn.find((g) => g !== 'gold' && seaGoodById(g)?.base > 0);
  if (kind && T['seaDemand.barter.share'] > 0) {
    const base = seaGoodById(kind).base;
    const bu = Math.floor(Math.floor(gold * T['seaDemand.barter.share']) / base);
    if (bu > 0) { barter = { good: kind, units: bu }; gold -= bu * base; }
  }
  return { units: take, each: p.each, gold, barter, stock: r6(row.stock + take), share: p.share, k: p.k, seasonMult: p.seasonMult, eventMult: p.eventMult };
}

/**
 * WHAT A SALE MOVES besides gold (2b.2): The Merchants' reputation a unit-count, the place's crown's standing a run, the
 * local faction's a unit-count, renown a unit-count; the defender's thanks only where the siege arm named one. Statements
 * for the service's ledgers (the roll, the captain's ledger, the renown tracks); a zero line is not written.
 */
export function saleEffects({ units, crown = null, localFaction = null, defenderNamed = false }) {
  const n = Math.max(0, Math.floor(fin(units)));
  const rows = [];
  const line = (kind, o, delta) => { if (delta > 0) rows.push({ kind, ...o, delta }); };
  line('faction', { id: MERCHANTS_FACTION_ID }, Math.floor(n / T['seaDemand.rep.merchantsUnits']));
  if (crown) line('crown', { crown }, n > 0 ? T['seaDemand.rep.crownPerSale'] : 0);
  if (localFaction != null) line('faction', { id: localFaction }, Math.floor(n / T['seaDemand.rep.localUnits']));
  line('renown', {}, Math.floor(n / T['seaDemand.renown.units']));
  if (defenderNamed && n > 0) rows.push({ kind: 'standing', side: 'defender', delta: 1 });
  return rows;
}
