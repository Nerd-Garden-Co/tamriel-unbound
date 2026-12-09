// @ts-check
// CRAFT-C5 (CRAFTING-DESIGN.md 8, "Recipe books"): DISCOVERY - a `discovered: false` pattern (craft_recipes.json) becomes
// craftable for an account when FOUND, by one of three sources, each a pure law over what the account has done or
// holds: a CRAFT of the pattern's slots' materials at its station (every required slot of the hidden row filled, with
// a key its slot takes, in a craft of the same family at a station of its tier or better); a PAGE in a book carried
// (a page is the pattern made - reading it is the schematic); a bought BLUEPRINT, which is a Journeyman book holding
// one page (systems/professions/recipeBookItems.js mintBlueprint) and so the page source again. The set the sources
// make goes through the one door, recipes.js recipeDiscovered(row, found); nothing here writes state - the service
// derives the craft source from its prof_crafts rows and the page source from the page a re-use hands it.
import { CRAFT_RECIPES, craftRecipeOf, recipeDiscovered } from './recipes.js';
import { slotsOf, fillOk } from './slots.js';
import { stationTier } from './stations.js';
import { parseGradedKey } from './grades.js';
import { validPage } from './books.js';

/** @typedef {import('./recipeTable.js').CraftRecipeRow} CraftRecipeRow */
/** A craft as the source reads it: the pattern made, the station it stood at, the fill (slot -> `{ key }` or a graded key). */
/** @typedef {{ pattern: string, station?: string|null, fill?: Record<string, { key?: string }|string>|null }} CraftDone */

/** The rows the table hides. */
export const HIDDEN_RECIPES = Object.freeze(CRAFT_RECIPES.filter((r) => !r.discovered));
const keyOf = (/** @type {any} */ unit) => (typeof unit === 'string' ? unit : unit && typeof unit === 'object' && typeof unit.key === 'string' ? unit.key : null);

/**
 * WHETHER ONE CRAFT FINDS A HIDDEN ROW: the same family, a station whose tier reaches the row's, and every required slot
 * of the row filled in the craft with a key that slot takes (the pattern's own materials worked at its station).
 * @param {CraftRecipeRow} hidden @param {CraftDone} craft
 */
export function craftFinds(hidden, craft) {
  if (!hidden || hidden.discovered || !hidden.family) return false;
  const made = craftRecipeOf(craft?.pattern);
  if (!made || made.family !== hidden.family) return false;
  if (stationTier(craft.station ?? 'hand') < stationTier(hidden.station)) return false;
  const fill = craft.fill && typeof craft.fill === 'object' ? craft.fill : {};
  for (const s of slotsOf(hidden.family) ?? []) {
    const need = hidden.slots[s.id] ?? 0;
    if (need <= 0 || hidden.optional.includes(s.id)) continue;
    const key = keyOf(fill[s.id]);
    if (!key || !parseGradedKey(key) || !fillOk(s, key)) return false;
  }
  return true;
}
/** The hidden patterns a list of crafts finds. */
export function discoveredByCrafts(/** @type {readonly CraftDone[]} */ crafts, rows = HIDDEN_RECIPES) {
  const out = new Set();
  for (const row of rows) if (!out.has(row.id) && crafts.some((c) => craftFinds(row, c))) out.add(row.id);
  return out;
}
/** The patterns a list of pages carries (each a schematic read): only patterns the table knows. */
export function discoveredByPages(/** @type {readonly unknown[]} */ pages) {
  const out = new Set();
  for (const p of pages) if (validPage(p) && craftRecipeOf(/** @type {any} */ (p).pattern)) out.add(/** @type {any} */ (p).pattern);
  return out;
}
/** THE FOUND SET an account stands with: its crafts' finds and its pages' patterns, as one set for recipeDiscovered. */
export function foundSet(/** @type {{ crafts?: readonly CraftDone[], pages?: readonly unknown[] }} */ { crafts = [], pages = [] } = {}) {
  return new Set([...discoveredByCrafts(crafts), ...discoveredByPages(pages)]);
}
/** Every pattern craftable for an account: the table's open rows and the found set's. */
export const craftablePatterns = (/** @type {ReadonlySet<string>|null} */ found = null) => CRAFT_RECIPES.filter((r) => recipeDiscovered(r, found)).map((r) => r.id);
export { recipeDiscovered };
