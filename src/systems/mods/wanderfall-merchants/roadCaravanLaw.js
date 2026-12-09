// @ts-check
// ROAD-MERCHANTS — THE LAW. A later update, kept in its own folder on purpose.
//
// WHERE THIS COMES FROM: WanderFall (Nexus 1416, RedRoryOTheGlen) is an overland
// travel mode — a world map you walk across, with a time scale, vitals that drain on
// the road, and an encounter roll while you travel. Its encounter system is powered by
// Warm Ashes, which TUO does not carry ("all SquidKamer/Kamer allowed except Warm
// Ashes"), so NOTHING of WanderFall's encounter tables or assets is used here. What is
// taken is the SHAPE a travel mode implies for trade: if the player is walking the
// roads over game-days, then merchants are not only behind shop doors — some of them
// are ON the road, moving between towns, and you meet them.
//
// PURE STATE ONLY. No DOM, no renderer, no network, no clock of its own: this file
// answers "which caravan is where", "did the road put one in front of you", and
// "what does it carry", and a host does the drawing. That is what lets it sit closed
// until the travel mode lands without changing anything else in the tree.
//
// NOT WIRED YET — and deliberately. The gate is OFF by default
// (`roadMerchantsEnabled()`), so importing this module costs nothing. Turn it on when
// the travel mode ships; see README.md in this folder for the four host calls it needs.
/** The pack's own version, so a save can record which one laid a caravan down. */
export const ROAD_MERCHANTS_VERSION = 1;

/** Kinds of road trader. `wares` names the shop's stock families (systems/shopStock.js's own keys). */
export const ROAD_TRADER_KINDS = Object.freeze([
  Object.freeze({ id: 'peddler', label: 'Peddler', wares: ['general', 'clothing'], beasts: 1, carts: 1, speed: 0.55, haggle: 0.9 }),
  Object.freeze({ id: 'caravan', label: 'Caravan', wares: ['general', 'weapons', 'armor'], beasts: 4, carts: 3, speed: 0.35, haggle: 1.0 }),
  Object.freeze({ id: 'alchemist', label: 'Wandering Alchemist', wares: ['potions', 'ingredients'], beasts: 1, carts: 1, speed: 0.5, haggle: 1.15 }),
  Object.freeze({ id: 'smuggler', label: 'Smuggler', wares: ['stolen', 'weapons'], beasts: 2, carts: 1, speed: 0.75, haggle: 0.75 }),
]);
export const ROAD_TRADER_BY_ID = Object.freeze(new Map(ROAD_TRADER_KINDS.map((k) => [k.id, k])));

/** How likely a road-day puts a caravan in front of the player, by the road's own traffic. */
export const ROAD_ENCOUNTER_BASE = 0.18;
/** The floor and ceiling of that roll, whatever the modifiers. */
export const ROAD_ENCOUNTER_MIN = 0.02;
export const ROAD_ENCOUNTER_MAX = 0.6;
/** Hours a trader rests in a town before the road calls it again. */
export const ROAD_DWELL_HOURS = 20;

let _s = fresh();
function fresh() {
  return {
    /** @type {Map<string, any>} id -> caravan { id, kind, from, to, t, gold, stock, seenAt } */
    caravans: new Map(),
    /** The day the roads were last rolled, so one game day is one roll. */
    lastRoadDay: -1,
    /** @type {any[]} what the last roll put in front of the player */
    meets: [],
    enabled: false,
  };
}
export const _resetRoadMerchantsForTests = () => { _s = fresh(); };

/** The gate. OFF until a host opens it — this module is a patch for later. */
export const roadMerchantsEnabled = () => _s.enabled;
/** @param {boolean} on */
export function setRoadMerchantsEnabled(on) { _s.enabled = !!on; return _s.enabled; }

/**
 * Lay the roads' traders down for a world. One caravan per town pair, seeded from the
 * world's own ids so the same save always puts the same trader on the same road.
 * @param {Array<{id:number|string}>} towns
 * @param {() => number} [rand]
 */
export function seedRoadCaravans(towns, rand = Math.random) {
  if (!_s.enabled) return 0;
  _s.caravans.clear();
  const list = (towns ?? []).map((t) => t?.id).filter((id) => id != null);
  if (list.length < 2) return 0;
  let made = 0;
  for (let i = 0; i < list.length; i++) {
    const kind = ROAD_TRADER_KINDS[i % ROAD_TRADER_KINDS.length];
    const from = list[i];
    const to = list[(i + 1 + Math.floor(rand() * (list.length - 1))) % list.length];
    if (from === to) continue;
    const id = `road:${from}:${to}:${kind.id}`;
    _s.caravans.set(id, {
      id, kind: kind.id, from, to,
      t: rand(),                                  // 0 at `from`, 1 at `to`
      gold: Math.round(200 + rand() * 800),
      stock: Object.freeze([...kind.wares]),
      seenAt: -1,
    });
    made++;
  }
  return made;
}

/** Everyone on the roads right now. */
export const roadCaravans = () => [..._s.caravans.values()];

/**
 * Advance every caravan by game hours. `t` wraps, and a wrap means the trader reached
 * its town: it dwells (ROAD_DWELL_HOURS) and then reverses, so a road is never left
 * without a trader for long.
 */
/** @param {number} hours */
export function tickRoadCaravans(hours) {
  if (!_s.enabled || !(hours > 0)) return 0;
  let moved = 0;
  for (const c of _s.caravans.values()) {
    const kind = ROAD_TRADER_BY_ID.get(c.kind);
    if (!kind) continue;
    if (c.dwell > 0) { c.dwell -= hours; continue; }         // parked in town
    const legHours = Math.max(4, 24 / Math.max(0.05, kind.speed));
    c.t += hours / legHours;
    while (c.t >= 1) {
      c.t -= 1;
      [c.from, c.to] = [c.to, c.from];                       // turn round at the far town
      c.dwell = ROAD_DWELL_HOURS;
    }
    moved++;
  }
  return moved;
}

/**
 * Roll the road once a game day. `roads` is the traffic share of the leg the player is
 * on (0 = a game trail, 1 = a highway); the answer is the caravans now in reach, and
 * their `seenAt` is stamped so the same trader is not met twice in one day.
 * @param {number} gameDay
 * @param {number} roads
 * @param {() => number} [rand]
 */
export function rollRoadMeets(gameDay, roads = 0.5, rand = Math.random) {
  if (!_s.enabled) return [];
  if (gameDay === _s.lastRoadDay) return _s.meets;
  _s.lastRoadDay = gameDay;
  _s.meets = [];
  const p = Math.max(ROAD_ENCOUNTER_MIN, Math.min(ROAD_ENCOUNTER_MAX, ROAD_ENCOUNTER_BASE * (0.5 + roads)));
  for (const c of _s.caravans.values()) {
    if (c.seenAt === gameDay) continue;
    if (rand() > p) continue;
    c.seenAt = gameDay;
    _s.meets.push(c);
  }
  return _s.meets;
}

/** The meets this day. */
export const roadMeets = () => _s.meets;

/** The haggling multiplier a trader's kind carries (systems/tradeModes.js may read it). */
/** @param {string} caravanId */
export function roadHaggle(caravanId) {
  const c = _s.caravans.get(caravanId);
  return ROAD_TRADER_BY_ID.get(c?.kind)?.haggle ?? 1;
}

/** How much gold a trader still has after a sale. */
/** @param {string} caravanId @param {number} amount */
export function spendRoadGold(caravanId, amount) {
  const c = _s.caravans.get(caravanId);
  if (!c) return 0;
  const take = Math.max(0, Math.min(c.gold, Math.round(Number(amount) || 0)));
  c.gold -= take;
  return take;
}
