// @ts-check
// SEA MERCHANTS - THE LAW. The road law's API (systems/mods/wanderfall-
// merchants/roadCaravanLaw.js) copied over the sea lanes, its OWN state: a sea caravan is a Wanderfall caravan at sea, a
// lane its road, the two ports its towns, a leg the lane's pixels over the kind's speed, a dwell the trade stop. The land
// law is read (transshipFromRoad) and never written; its tables, numbers and state are untouched.
//
// PURE STATE ONLY, as the road law: "which caravan is where", "did the lane put one in front of you", "what does it
// carry" - NAVAL-B's roaming convoys draw from `seaCaravanRows()` (the source of truth for which convoy sails where), a
// host draws. The gate is OFF by default (`seaMerchantsEnabled()`); the sea-trade switch opens it.
import { HULL } from '../naval/navalShips.js';
import { SEA_TRADE_TUNABLES as T } from './seaTradeTunables.js';

export const SEA_MERCHANTS_VERSION = 1;

/** Kinds of sea trader. `wares` the shop's stock families, `goods` the exchange's cargo ids laid in by the lot, `hull`
 *  navalShips' HULL, `escorts` the gunships that follow ('s convoy AI), `lawful` false for a smuggler. */
export const SEA_TRADER_KINDS = Object.freeze([
  Object.freeze({ id: 'coaster', label: 'Coaster', wares: Object.freeze(['general', 'clothing']), goods: Object.freeze([]), hull: HULL.LargeBoat, speed: 0.55, haggle: 0.95, escorts: 0, lawful: true }),
  Object.freeze({ id: 'merchantman', label: 'Merchantman', wares: Object.freeze(['general', 'weapons', 'armor']), goods: Object.freeze(['wine', 'grain', 'wool', 'iron']), hull: HULL.SmallShip, speed: 0.4, haggle: 1.0, escorts: 0, lawful: true }),
  Object.freeze({ id: 'carrack', label: 'Carrack convoy', wares: Object.freeze([]), goods: Object.freeze(['wine', 'grain', 'wool', 'iron', 'spice', 'silk', 'silver', 'ivory']), hull: HULL.Carrack, speed: 0.3, haggle: 1.05, escorts: 2, lawful: true }),
  Object.freeze({ id: 'smuggler', label: 'Smuggler lugger', wares: Object.freeze(['stolen', 'potions']), goods: Object.freeze([]), hull: HULL.LargeBoat, speed: 0.75, haggle: 0.75, escorts: 0, lawful: false }),
]);
export const SEA_TRADER_BY_ID = Object.freeze(new Map(SEA_TRADER_KINDS.map((k) => [k.id, k])));

let _s = fresh();
function fresh() {
  return {
    /** @type {Map<string, any>} id -> caravan { id, kind, lane, from, to, t, legHours, gold, stock, cargo, seenAt, dwell } */
    caravans: new Map(),
    lastSeaDay: -1,
    /** @type {any[]} */
    meets: [],
    enabled: false,
  };
}
export const _resetSeaMerchantsForTests = () => { _s = fresh(); };

export const seaMerchantsEnabled = () => _s.enabled;
/** @param {boolean} on */
export function setSeaMerchantsEnabled(on) { _s.enabled = !!on; return _s.enabled; }

/** A lane's length in map pixels: its own `px`, else its roadsteads' distance (seaLanes.js laneNetwork), else the default. */
export function lanePx(lane) {
  if (lane?.px > 0) return lane.px;
  const a = lane?.a?.road, b = lane?.b?.road;
  if (a && b) return Math.hypot(b.x - a.x, b.y - a.y);
  return T['seaTrade.caravan.legDefaultPx'];
}
/** A leg's hours: the lane's pixels, so many hours each, over the kind's speed - never shorter than the floor. */
export const legHoursOf = (lane, kind) => Math.max(T['seaTrade.caravan.legMinHours'], (lanePx(lane) * T['seaTrade.caravan.hoursPerPx']) / Math.max(0.05, kind.speed));

/**
 * Lay the lanes' traders down. One caravan per lane (seaLanes.js laneNetwork's `[{ key, a, b }]`, or bare pairs), the
 * kinds in turn, seeded from the lanes' own keys so the same world always puts the same trader on the same lane.
 * @param {Array<{ key?: string, a: { id: number|string, road?: { x: number, y: number } }, b: any, px?: number }>} lanes
 * @param {() => number} [rand]
 */
export function seedSeaCaravans(lanes, rand = Math.random) {
  if (!_s.enabled) return 0;
  _s.caravans.clear();
  _s.meets = [];
  const list = (lanes ?? []).filter((l) => l?.a?.id != null && l?.b?.id != null && l.a.id !== l.b.id);
  if (!list.length) return 0;
  let made = 0;
  for (let i = 0; i < list.length; i++) {
    const lane = list[i];
    const kind = SEA_TRADER_KINDS[i % SEA_TRADER_KINDS.length];
    const key = lane.key ?? `${lane.a.id}-${lane.b.id}`;
    const outward = rand() < 0.5;
    const [from, to] = outward ? [lane.a.id, lane.b.id] : [lane.b.id, lane.a.id];
    const id = `sea:${key}:${kind.id}`;
    const cargo = {};
    for (const g of kind.goods) cargo[g] = 1 + Math.floor(rand() * T['seaTrade.caravan.lotUnits']);
    _s.caravans.set(id, {
      id, kind: kind.id, lane: key, from, to,
      t: rand(),                                  // 0 at `from`, 1 at `to`
      legHours: legHoursOf(lane, kind),
      gold: Math.round(T['seaTrade.caravan.purseBase'] + rand() * T['seaTrade.caravan.purseSpan']),
      stock: Object.freeze([...kind.wares]),
      cargo,
      seenAt: -1,
    });
    made++;
  }
  return made;
}

/** Everyone on the lanes right now. */
export const seaCaravans = () => [..._s.caravans.values()];
/** The traders of one lane. */
export const seaCaravansOnLane = (key) => seaCaravans().filter((c) => c.lane === key);

/** Advance every caravan by game hours: a wrap of `t` is the far port reached - the trader dwells, then turns round. */
/** @param {number} hours */
export function tickSeaCaravans(hours) {
  if (!_s.enabled || !(hours > 0)) return 0;
  let moved = 0;
  for (const c of _s.caravans.values()) {
    if (!SEA_TRADER_BY_ID.has(c.kind)) continue;
    if (c.dwell > 0) { c.dwell -= hours; continue; }         // moored at the quay
    c.t += hours / c.legHours;
    while (c.t >= 1) {
      c.t -= 1;
      [c.from, c.to] = [c.to, c.from];                       // turn round at the far port
      c.dwell = T['seaTrade.caravan.dwellHours'];
    }
    moved++;
  }
  return moved;
}

/**
 * Roll the lanes once a game day. `laneKey` the lane the player sails (null: every lane), `traffic` its share
 * (0 = a lonely reach, 1 = a crowded strait); the answer is the caravans now in reach, their `seenAt` stamped so the
 * same trader is not met twice in one day.
 * @param {number} gameDay @param {string|null} [laneKey] @param {number} [traffic] @param {() => number} [rand]
 */
export function rollSeaMeets(gameDay, laneKey = null, traffic = 0.5, rand = Math.random) {
  if (!_s.enabled) return [];
  if (gameDay === _s.lastSeaDay) return _s.meets;
  _s.lastSeaDay = gameDay;
  _s.meets = [];
  const p = Math.max(T['seaTrade.caravan.encounterMin'], Math.min(T['seaTrade.caravan.encounterMax'], T['seaTrade.caravan.encounterBase'] * (0.5 + traffic)));
  for (const c of _s.caravans.values()) {
    if (laneKey != null && c.lane !== laneKey) continue;
    if (c.seenAt === gameDay) continue;
    if (rand() > p) continue;
    c.seenAt = gameDay;
    _s.meets.push(c);
  }
  return _s.meets;
}
/** The meets this day. */
export const seaMeets = () => _s.meets;

/** @param {string} caravanId */
export function seaHaggle(caravanId) {
  const c = _s.caravans.get(caravanId);
  return SEA_TRADER_BY_ID.get(c?.kind)?.haggle ?? 1;
}
/** @param {string} caravanId @param {number} amount */
export function spendSeaGold(caravanId, amount) {
  const c = _s.caravans.get(caravanId);
  if (!c) return 0;
  const take = Math.max(0, Math.min(c.gold, Math.round(Number(amount) || 0)));
  c.gold -= take;
  return take;
}

/** A trader's schedule: moored (`dwell`) at `port`, or underway to `next`; the hours until the next quay. */
/** @param {string} caravanId */
export function seaSchedule(caravanId) {
  const c = _s.caravans.get(caravanId);
  if (!c) return null;
  const moored = c.dwell > 0;
  return {
    phase: moored ? 'dwell' : 'underway', port: moored ? c.from : null, next: c.to,
    hoursToPort: moored ? c.dwell : (1 - c.t) * c.legHours, legHours: c.legHours, dwellHours: T['seaTrade.caravan.dwellHours'],
  };
}

/** The rows NAVAL-B's spawn tables read - a frozen copy of the state, never the state: which convoy sails where. */
export function seaCaravanRows() {
  return seaCaravans().map((c) => {
    const kind = SEA_TRADER_BY_ID.get(c.kind);
    return Object.freeze({
      id: c.id, kind: c.kind, hull: kind?.hull ?? HULL.LargeBoat, escorts: kind?.escorts ?? 0, lawful: kind?.lawful ?? true,
      lane: c.lane, from: c.from, to: c.to, t: c.t, phase: c.dwell > 0 ? 'dwell' : 'underway',
      stock: Object.freeze([...c.stock]), cargo: Object.freeze({ ...c.cargo }),
    });
  });
}

/**
 * THE TRANSSHIPMENT SEAM: a road trader resting in a port town (the land law's `dwell > 0`, its `from` the town just
 * reached) lays its wares in the sea caravans moored at that port, so the land's goods reach the sea. `road` is the land
 * law's `roadCaravans()` list, read and never written; `ports` the town ids that are ports (null: every id).
 * @param {any[]} road @param {Set<string>|Array<string|number>|null} [ports]
 */
export function transshipFromRoad(road, ports = null) {
  if (!_s.enabled) return 0;
  const portSet = ports == null ? null : new Set([...ports].map(String));
  const atPort = new Map();
  for (const r of road ?? []) {
    if (!(r?.dwell > 0)) continue;
    const town = String(r.from);
    if (portSet && !portSet.has(town)) continue;
    const wares = atPort.get(town) ?? new Set();
    for (const w of r.stock ?? []) wares.add(w);
    atPort.set(town, wares);
  }
  let topped = 0;
  for (const c of _s.caravans.values()) {
    if (!(c.dwell > 0)) continue;
    const wares = atPort.get(String(c.from));
    if (!wares) continue;
    const merged = [...c.stock];
    for (const w of wares) if (!merged.includes(w)) merged.push(w);
    if (merged.length === c.stock.length) continue;
    c.stock = Object.freeze(merged);
    topped++;
  }
  return topped;
}
