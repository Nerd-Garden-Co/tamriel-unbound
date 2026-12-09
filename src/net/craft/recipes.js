// @ts-check
// CRAFT-C2 (CRAFTING-DESIGN.md 8): CRAFT_RECIPES READ - the pattern table both clients and the service read
// (tables/craft_recipes.json, written by tools/craft-tables.mjs from recipeTable.js's derivation and held to it by
// test), with the fill law over it: what a fill must hold to be lawful (`fillCheck`), what a craft spends for it
// (`fillSpends`), and the compatibility door (`resolveRecipe`: a legacy id or a pattern id, either way a pattern and a
// fill). A `discovered: false` row stays hidden until its schematic is found - the book item that reveals one is C5's
// listable `book:<pattern>`; the reveal itself (a per-account set of patterns) is C3's tally's neighbour, not built
// here: `recipeDiscovered(row, found)` is the one door it will come through.
import TABLE from './tables/craft_recipes.json' with { type: 'json' };
import { legacyFill, legacyRecipe } from './recipeTable.js';
import { slotsOf, slotOf, fillOk } from './slots.js';
import { parseGradedKey } from './grades.js';
import { foundAsFill, foundFillKeyGraded } from './rungs.js';   // CRAFT-C3: found gear as a slot fill

/** @typedef {import('./recipeTable.js').CraftRecipeRow} CraftRecipeRow */
/** @typedef {import('./slots.js').Fill} Fill */
/** @typedef {readonly (readonly [string, number])[]} Extras */

const T = /** @type {{ v: number, legacy: number, recipes: CraftRecipeRow[] }} */ (/** @type {any} */ (TABLE.CRAFT_RECIPES));
/** Every pattern, in the windows' order. */
export const CRAFT_RECIPES = /** @type {readonly CraftRecipeRow[]} */ (/** @type {any} */ (Object.freeze(T.recipes.map((r) => Object.freeze({ ...r, slots: Object.freeze({ ...r.slots }), optional: Object.freeze([...r.optional]), extra: Object.freeze(r.extra.map((e) => Object.freeze([String(e[0]), Number(e[1])]))), recipes: Object.freeze([...r.recipes]) })))));
export const CRAFT_RECIPES_VERSION = T.v;
/** How many legacy recipes the table was derived from (the design's 830 -> 161, plus the medical and alchemy rows: 830 -> 176 today). */
export const CRAFT_RECIPES_LEGACY = T.legacy;
const BY_ID = new Map(CRAFT_RECIPES.map((r) => [r.id, r]));
const BY_LEGACY = new Map(CRAFT_RECIPES.flatMap((r) => r.recipes.map((id) => [id, r])));
/** A pattern's row by its id (`longsword`), or null. */
export const craftRecipeOf = (/** @type {unknown} */ id) => (typeof id === 'string' ? BY_ID.get(id) ?? null : null);
/** The pattern a legacy id (`longsword:mithril`) belongs to, or null. */
export const patternOfLegacy = (/** @type {unknown} */ id) => (typeof id === 'string' ? BY_LEGACY.get(id) ?? null : null);
/** Whether a row may be crafted now: discovered by the table, or found by this account (`found` the set of pattern ids). */
export const recipeDiscovered = (/** @type {CraftRecipeRow|null} */ row, /** @type {ReadonlySet<string>|null} */ found = null) => !!row && (row.discovered || !!found?.has(row.id));

/**
 * THE ONE DOOR A CRAFT ASKS BY: a legacy id (its pattern and the default fill its inputs make - the fill the player
 * may then change slot by slot) or a pattern id with a fill of the caller's. Answers `{ row, legacy, fill, extra }`
 * or null for an id no table knows. A legacy id with no assembly (arrows, a siege work) answers its row with no fill.
 * @param {unknown} id @param {Fill|null} [fill] a fill handed in beside a pattern id (or over a legacy one)
 */
export function resolveRecipe(id, fill = null) {
  const legacy = legacyRecipe(id);   // first: a medical or alchemy id is its own pattern's word too, and the legacy door carries the default fill
  if (!legacy) {
    const row = craftRecipeOf(id);
    return row ? { row, legacy: null, fill: fill ?? null, extra: row.extra } : null;
  }
  const byRow = patternOfLegacy(legacy.id);
  if (!byRow) return null;
  const def = legacyFill(legacy.id);
  return { row: byRow, legacy, fill: fill ?? def?.fill ?? null, extra: def?.extra ?? byRow.extra };
}
/**
 * WHETHER A FILL IS LAWFUL for a pattern - null when it is, else the refusal word (the first found) and the slot:
 * `fill-shape` not a map of `{ key, n }`; `fill-slot` a slot the family has not; `fill-missing` a slot the pattern
 * needs empty; `fill-kind` a key no slot of that id takes; `fill-key` a key no grade law spells; `fill-count` fewer
 * units than the pattern asks of the slot (more are never spent - the count is the pattern's).
 * @param {CraftRecipeRow|null} row @param {unknown} fill
 * @returns {{ error: string, slot?: string }|null}
 */
export function fillCheck(row, fill) {
  if (!row || !row.family) return { error: 'fill-family' };
  if (!fill || typeof fill !== 'object' || Array.isArray(fill)) return { error: 'fill-shape' };
  const f = normalFill(row, /** @type {Record<string, any>} */ (fill));
  for (const id of Object.keys(f)) if (!slotOf(row.family, id)) return { error: 'fill-slot', slot: id };
  for (const s of slotsOf(row.family) ?? []) {
    const unit = f[s.id];
    const need = row.slots[s.id] ?? 0;
    if (unit == null) { if (need > 0 && !row.optional.includes(s.id)) return { error: 'fill-missing', slot: s.id }; continue; }
    if (isFoundUnit(unit) && unit.key == null) return { error: 'fill-found', slot: s.id };   // CRAFT-C3: a piece no slot takes (a potion, a book, a stack)
    if (typeof unit !== 'object' || typeof unit.key !== 'string' || !Number.isSafeInteger(unit.n) || unit.n < 1) return { error: 'fill-shape', slot: s.id };
    if (!parseGradedKey(unit.key)) return { error: 'fill-key', slot: s.id };
    if (!fillOk(s, unit.key)) return { error: 'fill-kind', slot: s.id };
    if (unit.n < Math.max(1, need)) return { error: 'fill-count', slot: s.id };
  }
  return null;
}
/** THE LEGACY RECIPE A FILL STANDS FOR - the pattern's recipe whose own inputs name the fill's first material-bearing
 *  slot's bare key (Mithril in the blade -> `longsword:mithril`), else the pattern's first: what the record (`r`) and
 *  the mint read until C3's fill-aware record lands. */
export function legacyOfFill(/** @type {CraftRecipeRow} */ row, /** @type {Fill|null} */ fill) {
  const ids = row.recipes;
  if (fill) {
    for (const s of slotsOf(row.family) ?? []) {
      const unit = fill[s.id];
      if (!unit || s.grade_only) continue;
      const bare = parseGradedKey(unit.key)?.key;
      const hit = ids.find((id) => legacyRecipe(id)?.inputs.some((i) => i.key === bare));
      if (hit) return legacyRecipe(hit);
    }
  }
  return legacyRecipe(ids[0]);
}
/** WHAT A CRAFT SPENDS for a lawful fill: each filled slot's key at the pattern's count (an optional slot filled is
 *  spent at one), then the pattern's own extras - `[{ key, n }]`, like keys summed. */
export function fillSpends(/** @type {CraftRecipeRow} */ row, /** @type {Fill} */ fill, /** @type {Extras} */ extra = row.extra) {
  /** @type {Map<string, number>} */
  const out = new Map();
  const add = (/** @type {string} */ k, /** @type {number} */ n) => out.set(k, (out.get(k) ?? 0) + n);
  /** @type {{ key: string, n: number, found: true, item: any }[]} */
  const found = [];
  for (const s of slotsOf(row.family) ?? []) {
    const unit = normalFill(row, fill)[s.id];
    if (!unit) continue;
    if (isFoundUnit(unit)) found.push({ key: unit.key, n: Math.max(1, row.slots[s.id] ?? 0), found: true, item: unit.item });   // CRAFT-C3: the PIECE is spent, not the Stores
    else add(unit.key, Math.max(1, row.slots[s.id] ?? 0));
  }
  for (const [k, n] of extra) add(k, n);
  return [...[...out].map(([key, n]) => ({ key, n })), ...found];
}

// ─── CRAFT-C3: FOUND GEAR AS A FILL (CRAFTING-DESIGN.md 6: event gear feeds a craft, never out-ranks it) ───

/** A fill unit that is a found piece: `{ item }` (a key is laid on by normalFill). */
export const isFoundUnit = (/** @type {any} */ unit) => !!unit && typeof unit === 'object' && unit.item != null && typeof unit.item === 'object';
/**
 * THE FILL WITH ITS FOUND PIECES RESOLVED: a unit `{ item }` becomes `{ key, n, item }` - the piece's make as a graded
 * key (rungs.js foundAsFill: a Gilded Dai-Katana is `ingot:daedric#4`), the count the slot's whole (one piece fills one
 * slot), the piece kept so the service takes IT. A piece no slot takes keeps no key, and fillCheck refuses it
 * (`fill-found`). A keyed unit passes through untouched, so every fill written before reads as it did.
 * @param {CraftRecipeRow|null} row @param {Record<string, any>|null} fill
 * @returns {Record<string, any>}
 */
export function normalFill(row, fill) {
  if (!fill || typeof fill !== 'object') return {};
  /** @type {Record<string, any>} */
  const out = {};
  for (const [slot, unit] of Object.entries(fill)) {
    if (!isFoundUnit(unit) || typeof unit.key === 'string') { out[slot] = unit; continue; }
    const f = foundAsFill(unit.item);
    out[slot] = f ? { key: foundFillKeyGraded(f), n: Math.max(1, row?.slots?.[slot] ?? 1), item: unit.item } : { item: unit.item, key: null };
  }
  return out;
}
