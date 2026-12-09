// @ts-check
// THE
// SMITH'S INPUTS PLANNED over the two routes the port already runs - Wanderfall's road caravans (S37's roadCaravanLaw,
// read, never written) and the settlements' demand rows (GUILD-SEA-B2's sea_demand, every MINED key a sea good of class
// material). Pure: the state comes in, the plan goes out; the service writes the rows the plan names.
import { ROAD_TRADER_BY_ID, ROAD_DWELL_HOURS } from '../../systems/mods/wanderfall-merchants/roadCaravanLaw.js';
import { ORDER_TUNABLES as T, DAY_S } from './ordersTunables.js';
import { inputWorth } from './orderShops.js';

/** Game hours until this caravan next stands in `town` (its own leg and dwell law), or null off the town's roads. */
export function caravanEtaHours(c, town) {
  const kind = ROAD_TRADER_BY_ID.get(c?.kind);
  if (!kind || c.from == null || c.to == null) return null;
  const leg = Math.max(4, 24 / Math.max(0.05, kind.speed));
  const parked = (c.dwell ?? 0) > 0;
  if (String(c.from) === String(town)) return parked ? 0 : (1 - c.t) * leg + ROAD_DWELL_HOURS + leg;
  if (String(c.to) === String(town)) return parked ? c.dwell + leg : (1 - c.t) * leg;
  return null;
}
/** A game hour on the server clock: the mod's day is `orders.npc.makeDayS`. */
export const hoursToS = (hours) => Math.round((hours * T['orders.npc.makeDayS']) / 24);

/**
 * One input's route: the soonest caravan of the shop's kind on the town's roads, else the place's demand (stock in hand
 * covers it now; short, the place needs it and the shop waits the sea days before importing at the markup).
 * @param {{ key: string, n: number, town: unknown, caravanKind: string, caravans?: any[], demandRow?: { stock?: number }|null }} o
 */
export function inputRoute({ key, n, town, caravanKind, caravans = [], demandRow = null }) {
  const worth = inputWorth(key, n);
  const bought = Math.round((worth * T['orders.npc.materials.markupPct']) / 100);
  let best = null;
  for (const c of caravans) {
    if (c?.kind !== caravanKind) continue;
    const h = caravanEtaHours(c, town);
    if (h != null && (best == null || h < best.hours)) best = { hours: h, id: c.id };
  }
  if (best) return { key, n, source: 'caravan', via: best.id, etaS: hoursToS(best.hours), cost: bought, need: 0 };
  const stock = Math.max(0, Number(demandRow?.stock) || 0);
  if (stock >= n) return { key, n, source: 'sea', via: null, etaS: 0, cost: bought, need: 0 };
  return { key, n, source: 'sea', via: null, etaS: T['orders.supply.seaDays'] * DAY_S, cost: Math.round((bought * T['orders.supply.importMarkupPct']) / 100), need: n - stock };
}

/** The whole plan: supplied inputs cost nothing and wait for nothing. @param {{ inputs: {key:string,n:number}[], supplied?: boolean, town: unknown, caravanKind: string, caravans?: any[], demand?: Record<string, any> }} o */
export function inputsPlan({ inputs, supplied = false, town, caravanKind, caravans = [], demand = {} }) {
  return inputs.map((i) => (supplied
    ? { key: i.key, n: i.n, source: 'supplied', via: null, etaS: 0, cost: 0, need: 0 }
    : inputRoute({ key: i.key, n: i.n, town, caravanKind, caravans, demandRow: demand[i.key] ?? null })));
}
/** When the smith's piece is ready: the last input's arrival, then the mod's days. */
export const npcReadyAt = (plan, npcDays, nowS) => nowS + Math.max(0, ...plan.map((p) => p.etaS)) + Math.max(1, npcDays | 0) * T['orders.npc.makeDayS'];
export const planCost = (plan) => plan.reduce((n, p) => n + (p.cost | 0), 0);
