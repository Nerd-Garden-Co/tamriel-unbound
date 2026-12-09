// @ts-check
// DROPS1 (the owner, 2026-11-23: "check every rare-item drop rate ... something like 8/100 for the top gear, scaling as the
// game grows"): THE DROP-RATE TABLE - every rare-item rate the contests and the titled foes roll, in one place, read off
// dropRates.json (the Rust tuo-tables twin loads the same file). The numbers were literals in nine makers; now every maker
// reads a row here, and a test greps the makers for any literal left (test/systems/drops1_rates.test.js).
//
// ONLINE THE TABLE IS THE SERVER'S. The account service rolls every contest's spoils from its own band's table and answers
// the draws on the claim (net/spoilsDraws.js); this copy is the OFFLINE game's and the display's. The header of the JSON
// documents the population bands and the two scaling factors.
import table from './dropRates.json' with { type: 'json' };

/** @typedef {{ pieces: number, legendary: number, set?: number, gilded?: number, stoodPieces?: number, stoodLegendary?: number }} ContestRates */
/** A row as the JSON writes it: a contest without pieces (the staff event's) carries the Legendary share alone.
 *  @typedef {{ pieces?: number, legendary: number, set?: number, gilded?: number, stoodPieces?: number, stoodLegendary?: number }} ContestRow */
/** @typedef {'sd'|'gate'|'serpent'|'raid'|'staff'|'rbossT1'|'rbossT2'} ContestName */

const share = (v, name) => {
  if (!(typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= 1)) throw new Error(`dropRates: ${name} is not a share in (0, 1]: ${v}`);
  return v;
};
const count = (v, name) => {
  if (!(Number.isSafeInteger(v) && v >= 1)) throw new Error(`dropRates: ${name} is not a count: ${v}`);
  return v;
};
const freezeDeep = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') freezeDeep(v); return Object.freeze(o); };

/** THE TABLE, frozen, every share checked at load (a band's table that breaks a bound never loads). */
export const DROP_RATES = freezeDeep({
  band: String(table.band),
  legendaryScale: share(table.legendaryScale, 'legendaryScale'),
  bossLadderScale: share(table.bossLadderScale, 'bossLadderScale'),
  contests: Object.fromEntries(Object.entries(/** @type {Record<ContestName, ContestRow>} */ (table.contests)).map(([k, c]) => [k, {
    ...(c.pieces != null ? { pieces: count(c.pieces, `${k}.pieces`) } : {}),
    legendary: share(c.legendary, `${k}.legendary`),
    ...(c.set != null ? { set: share(c.set, `${k}.set`) } : {}),
    ...(c.gilded != null ? { gilded: share(c.gilded, `${k}.gilded`) } : {}),
    ...(c.stoodPieces != null ? { stoodPieces: count(c.stoodPieces, `${k}.stoodPieces`), stoodLegendary: share(c.stoodLegendary, `${k}.stoodLegendary`) } : {}),
  }])),
  foes: {
    elite: { legendary: share(table.foes.elite.legendary, 'elite.legendary') },
    champion: { tierBoost: count(table.foes.champion.tierBoost, 'champion.tierBoost'), legendaryQuality: table.foes.champion.legendaryQuality, ladder: share(table.foes.champion.ladder, 'champion.ladder') },
  },
  ladder: { legendary: { base: table.ladder.legendary.base, perTier: table.ladder.legendary.perTier, cap: table.ladder.legendary.cap } },
});

/** The owner's ceiling: no contest's Legendary odds a clear stand above it. */
export const LEGENDARY_PER_CLEAR_MAX = 0.08;

/** A contest's rows, or a throw for a contest the table has no row for (a maker's typo is a load-time error, never a 0).
 * @param {ContestName} name @returns {Readonly<ContestRates>} */
export function contestRates(name) {
  const c = DROP_RATES.contests[name];
  if (!c) throw new Error(`dropRates: no contest row ${name}`);
  return c;
}

/** The tier words a clear's laddered pieces may wear. */
export const CLEAR_TIERS = Object.freeze(['rare', 'legendary']);

/**
 * THE CLEAR'S PIECES: ONE Legendary draw at the contest's odds (the owner's "8% per clear"), landing on one of its
 * `pieces` - the seed's choice, even over them - the rest Rare: every piece is Rare or better, and a clear carries a
 * Legendary exactly `legendary` of the time, whatever the count. With the service's `draws` (online) its tiers are the
 * answer; the seed's own draws are still spent, so the pieces' looks stay the seed's and a service that rolled what the
 * seed would have answers the same spoils.
 * @param {() => number} rolls @param {{ pieces: number, legendary: number }} rates
 * @param {{ pieces: ReadonlyArray<string> } | null} [draws] the service's (net/spoilsDraws.js), null for the table's own roll
 * @returns {string[]} */
export function clearTiers(rolls, rates, draws = null) {
  const n = rates.pieces;
  const hit = rolls() < rates.legendary;
  const which = hit ? Math.min(n - 1, Math.floor(rolls() * n)) : -1;
  if (draws) return Array.from({ length: n }, (_, i) => (CLEAR_TIERS.includes(draws.pieces[i]) ? draws.pieces[i] : 'rare'));
  return Array.from({ length: n }, (_, i) => (i === which ? 'legendary' : 'rare'));
}
