// @ts-check
// The words a ClientAction's intents carry (net/goGateway.js encodes them), on a leaf of their own: the heal, rest and
// cure systems read them, and goGateway.js's import graph reaches those systems, so a copy once stood in each.
/** A rest the client finished: 1 a short rest (half of what is missing), 2 a whole one (a night, a paid bed), 3 rested hours (each at DFU's Medical rate). The server owns the amount and the pace. */
export const REST_KIND = Object.freeze({ SHORT: 1, WHOLE: 2, HOURS: 3 });
export const CURE_KIND = Object.freeze({ DISEASE: 1, POISON: 2, PARALYZE: 4, DRAIN: 8, CONTINUOUS: 16 });
export const CURE_SOURCE = Object.freeze({ POTION: 1, TEMPLE: 2, ITEM: 3, INDOOR: 4, OTHER: 5 });
/** HealIntent's sources (ClientAction 16): the server decides each amount from its own tables (Option B); heal.<name>.max_pct is its backstop. */
export const HEAL_SOURCE = Object.freeze({ MEAL: 1, BANDAGE: 2, STONE: 3, GUILD: 4, WORN: 5, POWER: 6, FORAGE: 7, DRINK: 8, TRAVEL: 9, ARENA: 10, CANDLE: 11, SPEND: 12 });
