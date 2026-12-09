// @ts-check
// CRAFT-C2 (CRAFTING-DESIGN.md 8): CRAFT_RECIPES DERIVED - one row per PATTERN, not per material. recipeLaw's RECIPES
// (and recipeMedAlchemy's) stand as the compatibility view: `longsword:mithril` is the pattern `longsword` with Mithril
// in the blade, and a legacy id resolves to its pattern plus the DEFAULT FILL its inputs make (`legacyFill`), so every
// writ, market row, record and pin written before this round still names what it named.
//
// THE DERIVATION is mechanical and both ends can replay it: each slot of the pattern's family CLAIMS the first of the
// recipe's inputs its kinds take (a longsword's three ingots go in the blade, the copper in the guard, the leather in
// the wrap); a slot no input fills is OPEN - one unit of its kind's default (the hilt's plank, the pommel's ingot) -
// or OPTIONAL where its kinds have no default (a ring's gem); what no slot claims is the recipe's `extra` (a bow's
// resin, a feast's third fruit), spent as it always was. tools/craft-tables.mjs writes the rows to
// tables/craft_recipes.json; test/net/craft/craftc2_recipes.test.js holds the file to this derivation.
import { RECIPES } from '../recipeLaw.js';
import { MEDICAL_ALCHEMY_RECIPES } from '../recipeMedAlchemy.js';
import { familyOf, slotsOf, fillOk, slotDefault, kindOfKey } from './slots.js';

/** @typedef {import('../recipeLaw.js').Recipe} Recipe */
/** @typedef {{ id: string, pattern: string, family: string|null, profession: string, kind: string, templateIndex: number, tier: number, rank: number,
 *   slots: Record<string, number>, optional: readonly string[], extra: readonly (readonly [string, number])[], station: string, discovered: boolean, recipes: readonly string[] }} CraftRecipeRow */

/** Every legacy recipe the table is derived from, in the windows' order. */
export const LEGACY_RECIPES = /** @type {readonly Recipe[]} */ (/** @type {any} */ (Object.freeze([...RECIPES, ...MEDICAL_ALCHEMY_RECIPES])));
const LEGACY_BY_ID = new Map(LEGACY_RECIPES.map((r) => [r.id, r]));
export const legacyRecipe = (/** @type {unknown} */ id) => (typeof id === 'string' ? LEGACY_BY_ID.get(id) ?? null : null);

/** The station a pattern is made at by default: the Medical the design notes's by hand, everything else a town Hearth. */
export const defaultStationOf = (/** @type {Recipe} */ r) => (/** @type {string} */ (r.profession) === 'medical' ? 'hand' : 'hearth');

/**
 * THE SLOTS A LEGACY RECIPE'S INPUTS FILL: `{ claimed: { slot: { key, n } }, open: [slotIds], extra: [[key, n]] }`.
 * @param {Recipe} r
 */
export function claimSlots(r) {
  const family = familyOf(r);
  const slots = slotsOf(family) ?? [];
  const left = r.inputs.map((i) => ({ key: i.key, n: i.n }));
  /** @type {Record<string, { key: string, n: number }>} */
  const claimed = {};
  /** @type {string[]} */
  const open = [];
  for (const s of slots) {
    const at = left.findIndex((i) => i.n > 0 && fillOk(s, i.key));
    if (at >= 0) { claimed[s.id] = { key: left[at].key, n: left[at].n }; left[at].n = 0; } else open.push(s.id);
  }
  return { family, claimed, open, extra: left.filter((i) => i.n > 0).map((i) => /** @type {[string, number]} */ ([i.key, i.n])) };
}
/** An OPEN slot's default unit for a legacy recipe: the recipe's own metal or wood where the slot takes it, else the
 *  kind's default; null for an optional slot. @param {Recipe} r @param {import('./slots.js').SlotDef} s */
export function openSlotKey(r, s) {
  if (r.metal && fillOk(s, r.metal) && kindOfKey(r.metal) === 'metal') return r.metal;
  if (r.wood && fillOk(s, r.wood)) return r.wood;
  return slotDefault(s);
}
/**
 * THE DEFAULT FILL of a legacy recipe (the compatibility view: what `longsword:mithril` means as a fill), or null
 * for a recipe that is no assembly. `{ pattern, fill: { slot: { key, n } }, extra }`.
 * @param {unknown} recipeId
 */
export function legacyFill(recipeId) {
  const r = legacyRecipe(recipeId);
  if (!r) return null;
  const { family, claimed, open, extra } = claimSlots(r);
  if (!family) return null;
  /** @type {Record<string, { key: string, n: number }>} */
  const fill = { ...claimed };
  for (const id of open) {
    const s = /** @type {import('./slots.js').SlotDef} */ (slotsOf(family)?.find((x) => x.id === id));
    const key = openSlotKey(r, s);
    if (key) fill[id] = { key, n: 1 };
  }
  return { pattern: r.product, fill, extra };
}
/** The rows, derived now. @returns {CraftRecipeRow[]} */
export function deriveCraftRecipes() {
  /** @type {Map<string, { id: string, pattern: string, family: string|null, profession: string, kind: string, templateIndex: number, tier: number, rank: number, slots: Record<string, number>, optional: string[], extra: [string, number][], station: string, discovered: boolean, recipes: string[] }>} */
  const rows = new Map();
  for (const r of LEGACY_RECIPES) {
    const { family, claimed, open, extra } = claimSlots(r);
    let row = rows.get(r.product);
    if (!row) {
      row = { id: r.product, pattern: r.pattern, family, profession: r.profession, kind: r.kind, templateIndex: r.templateIndex, tier: r.tier, rank: r.rank,
        slots: {}, optional: [], extra, station: defaultStationOf(r), discovered: /** @type {any} */ (r).discovered !== false, recipes: [] };
      for (const s of slotsOf(family) ?? []) row.slots[s.id] = 0;
      rows.set(r.product, row);
    }
    row.tier = Math.min(row.tier, r.tier);
    row.rank = Math.min(row.rank, r.rank);
    row.recipes.push(r.id);
    for (const s of slotsOf(family) ?? []) {
      const n = claimed[s.id]?.n ?? (openSlotKey(r, s) ? 1 : 0);
      row.slots[s.id] = Math.max(row.slots[s.id], n);
      if (n === 0 && !row.optional.includes(s.id)) row.optional.push(s.id);
    }
    if (open.length === 0 && extra.length === 0) continue;
  }
  return [...rows.values()];
}
