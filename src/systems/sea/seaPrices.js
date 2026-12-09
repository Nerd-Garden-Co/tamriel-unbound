// @ts-check
// THE EXCHANGE'S LAW EXTENDED, NOT REPLACED. `priceOf` (tradeGoods.js) is
// unchanged; the sea price is `priceOf x demandK`, the demand factor read from the server's demand state (a `sea_demand`
// row: place, good, stock, need) where one exists, else from a CLIENT-SIDE MIRROR seeded from the port, the good and the
// day - deterministic, the same for every client, so the single-player game has supply and demand too. Online the server's
// number wins. Off, every answer is the exchange's own.
import { priceOf, SPREAD, standOf } from '../naval/tradeGoods.js';
import { mulberry32 } from '../../combat/blood/bloodArt.js';
import { hashKey } from '../../net/wire.js';
import { seaGoodById, GOOD_CLASS } from './seaGoods.js';
import { SEA_TRADE_TUNABLES as T } from './seaTradeTunables.js';

/** The day's mix, the exchange's own (priceOf), so a port's demand day turns with its price day. */
export const DEMAND_DAY_SALT = 0x85ebca6b;

export const demandKey = (place, id) => `${place}:${id}`;
/** The demand factor of a row: ((need + 1) / (stock + 1)) ^ curve, clamped to the tunables' bounds. */
export function demandKOf(need, stock) {
  const n = Math.max(0, Number(need) || 0), s = Math.max(0, Number(stock) || 0);
  const k = Math.pow((n + 1) / (s + 1), T['seaTrade.price.demandCurve']);
  return Math.max(T['seaTrade.price.demandMin'], Math.min(T['seaTrade.price.demandMax'], k));
}
/** A `sea_demand` row from the state handed in: a Map or an object keyed `place:good`, or null where none. */
export function demandRowOf(demand, place, id) {
  if (!demand) return null;
  const key = demandKey(place, id);
  const r = demand instanceof Map ? demand.get(key) : demand[key];
  return r && Number.isFinite(Number(r.stock)) && Number.isFinite(Number(r.need)) ? { place, good: id, stock: Number(r.stock), need: Number(r.need), mirror: false } : null;
}
/** The offline mirror: the port's, the good's and the day's roll, leaned by the exchange's stand (a port holds more of
 *  what it makes, needs more of what it wants). */
export function offlineDemand(port, id, day) {
  const r = mulberry32((hashKey(`${port?.key ?? ''}:${id}:demand`) ^ Math.imul((day | 0) + 1, DEMAND_DAY_SALT)) >>> 0);
  let stock = Math.floor(r() * T['seaTrade.price.mirrorStock']);
  let need = Math.floor(r() * T['seaTrade.price.mirrorNeed']);
  const stand = seaGoodById(id)?.cls === GOOD_CLASS.cargo ? standOf(port, id) : 'neither';
  if (stand === 'makes') stock += T['seaTrade.price.mirrorStand'];
  else if (stand === 'wants') need += T['seaTrade.price.mirrorStand'];
  return { place: port?.key ?? '', good: id, stock, need, mirror: true };
}
/** The demand row in force: the server's where it has one for this port and good, else the mirror. */
export const demandAt = (port, id, day, demand = null) => demandRowOf(demand, port?.key ?? '', id) ?? offlineDemand(port, id, day);
/** @param {{ key: string, crown?: string|null, ether?: boolean }} port @param {string} id @param {number} day */
export function demandK(port, id, day, demand = null, on = true) {
  if (!on) return 1;
  const d = demandAt(port, id, day, demand);
  return demandKOf(d.need, d.stock);
}

const spread = (mid) => ({ sell: Math.max(1, Math.round(mid * (1 + SPREAD))), buy: Math.max(1, Math.round(mid * (1 - SPREAD))) });
/**
 * A GOOD'S SEA PRICE at a port on a day: a cargo good the exchange's `priceOf` times the demand factor; a ware family has
 * no price here (null - the shop's own); a material or provision its row's base times the factor, the exchange's spread
 * about it. Off, the exchange's price as it is (k 1).
 */
export function seaPriceOf(port, id, day, { demand = null, on = true } = {}) {
  const g = seaGoodById(id);
  if (!g) return null;
  if (g.cls === GOOD_CLASS.cargo) {
    const base = priceOf(port, id, day);
    if (!base) return null;
    if (!on) return { ...base, k: 1 };
    const k = demandK(port, id, day, demand, on);
    const mid = base.mid * k;
    return { ...base, k, mid, ...spread(mid) };
  }
  if (g.base == null) return null;
  const k = on ? demandK(port, id, day, demand, on) : 1;
  const mid = g.base * k;
  return { id, stand: 'neither', k, mid, ...spread(mid) };
}
/** What a manifest `{ id: units }` fetches at a port's quay today (the exchange's `buy` side); an unpriced good nothing. */
export function seaWorthOf(cargo, port, day, opts = {}) {
  let gold = 0;
  for (const [id, n] of Object.entries(cargo ?? {})) gold += (seaPriceOf(port, id, day, opts)?.buy ?? 0) * Math.max(0, Math.floor(Number(n) || 0));
  return gold;
}
