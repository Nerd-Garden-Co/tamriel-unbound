// @ts-check
// THE ELEVEN-TIER LADDER AS A TABLE -
// the twin of `systems/loot/lootRarity.js`'s live words, in the `{"CRAFT_LADDER": doc}` form crates/tuo-tables
// runtime.rs loads and a server ruleset replaces (S33). The LIVE law is the ladder's own module; this is the table
// both clients and the service read, and test/systems/craftc1_ladder.test.js holds the two equal, so there is one
// ladder and no drift.
//
// The seven FOUND tiers are the drop ladder's, unchanged. The four CRAFTED-ONLY rungs - Fine, Superior, Masterwork,
// Exquisite - sit ABOVE Gilded (PLAN.md's decision). C1 lands the WORDS and the ORDER only: what a rung does to a
// stat is C3's law, and nothing here multiplies anything.
//
// PURE and a LEAF: it imports its own table and nothing else.
import TABLE from './tables/craft_ladder.json' with { type: 'json' };

/** @typedef {{ rank: number, label: string, colour: string, tint: number[]|null, rung?: number }} LadderRow */
const L = /** @type {{ order: string[], found: string[], craftable: string[], fixed: string[], tiers: Record<string, LadderRow> }} */ (TABLE.CRAFT_LADDER);

/** Every tier, lowest first - the found seven, then the four crafted-only rungs. */
export const LADDER_ORDER = Object.freeze([...L.order]);
/** The seven the DROP ladder wears. A card, a gate spoil and an unleveled find are drawn from these alone. */
export const FOUND_TIERS = Object.freeze([...L.found]);
/** What a craft may mint (design 1): the found four a crafter can still reach, and the four rungs. */
export const CRAFTABLE_TIERS = Object.freeze([...L.craftable]);
/** What a craft may NEVER mint - a set's, DFU's and the Hourlock's records. */
export const FIXED_TIERS = Object.freeze([...L.fixed]);
/** The four crafted-only rungs, lowest first. */
export const CRAFT_RUNGS = Object.freeze(LADDER_ORDER.filter((t) => L.tiers[t]?.rung != null));

/** A tier's row: `{ rank, label, colour, tint, rung? }` - or null for a word the ladder has no rung for. */
export const ladderTier = (/** @type {unknown} */ id) => (typeof id === 'string' && L.tiers[id] ? L.tiers[id] : null);
/** A tier's rank, -1 for none. */
export const ladderRank = (/** @type {unknown} */ id) => ladderTier(id)?.rank ?? -1;
/** A crafted-only rung's k (fine 1 .. exquisite 4), null for every found tier. C3's stat law reads this. */
export const rungOf = (/** @type {unknown} */ id) => ladderTier(id)?.rung ?? null;
/** Whether a tier is one of the four a craft alone mints. */
export const isCraftRung = (/** @type {unknown} */ id) => rungOf(id) != null;
/** Whether a tier is one of the seven the drop ladder wears. */
export const isFoundTier = (/** @type {unknown} */ id) => typeof id === 'string' && FOUND_TIERS.includes(id);
