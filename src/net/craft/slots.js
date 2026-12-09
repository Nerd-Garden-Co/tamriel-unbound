// @ts-check
// THE SLOT SYSTEM - what a product is
// assembled FROM. Every craftable piece is a family of slots (a blade's blade, guard, hilt, wrap and pommel; a plate's
// plate, liner and fittings; a potion's base, agent and flux), each with its weight in the assembly, the material
// KINDS that may fill it, whether it reads its unit's grade alone (`grade_only` - EVE's rule: a Flawless iron hilt is as
// good as a Flawless ebony one, so tier-1 materials are in every Exquisite piece) and the stat it carries into the piece
// (C3's stat law reads `stat`; nothing here mints a line).
//
// PURE and a LEAF: its own table and the grade law (a leaf too). The weighted mean, the key's tier and the ceilings
// that read the material registry are assembly.js's. The numbers are the table's (tables/craft_slots.json, the
// `{"CRAFT_SLOTS": doc}` form crates/tuo-tables runtime.rs loads and a server ruleset replaces - S32).
import TABLE from './tables/craft_slots.json' with { type: 'json' };
import { parseGradedKey } from './grades.js';

/** @typedef {{ id: string, w: number, fills: readonly string[], grade_only: boolean, stat: string }} SlotDef */
/** @typedef {{ key: string, n: number }} SlotFill */
/** @typedef {Record<string, SlotFill>} Fill */

/** @type {{ slot_cap: number, kinds: Record<string, string[]>, defaults: Record<string, string|null>, families: Record<string, SlotDef[]>,
 *   kind_family: Record<string, string|null>, product_family: Record<string, string>, material_ceiling: [number|null, string][], grade_ceiling: string[] }} */
const T = /** @type {any} */ (TABLE.CRAFT_SLOTS);

/** The fixed tier a grade_only slot hands the mean (design 3's SLOT_CAP): its unit's grade is all that moves it. */
export const SLOT_CAP = T.slot_cap;
/** The fill kinds, each the key prefixes (or whole keys) that are of it. */
export const SLOT_KINDS = Object.freeze(Object.fromEntries(Object.entries(T.kinds).map(([k, v]) => [k, Object.freeze([...v])])));
export const SLOT_KIND_IDS = Object.freeze(Object.keys(SLOT_KINDS));
/** A kind's default key - what an OPEN slot (one the recipe's own inputs do not fill) is filled with by default; null
 *  for a kind with no plain unit everyone holds (a gem, a herb): such a slot is optional where no input claims it. */
export const SLOT_DEFAULTS = Object.freeze({ ...T.defaults });
/** Every family's slots, in the assembly's order. */
export const SLOT_FAMILIES = Object.freeze(Object.fromEntries(Object.entries(T.families).map(([f, slots]) => [f, Object.freeze(slots.map((s) => Object.freeze({ ...s, fills: Object.freeze([...s.fills]) })))])));
export const SLOT_FAMILY_IDS = Object.freeze(Object.keys(SLOT_FAMILIES));
/** A recipe KIND's family, and the product ids that are not their kind's (a mace is a hammer, not a blade). */
export const KIND_FAMILY = Object.freeze({ ...T.kind_family });
export const PRODUCT_FAMILY = Object.freeze({ ...T.product_family });
/** The rung the assembly's weighted tier A reaches (design 3): `[below, rung]`, the last row open. */
export const MATERIAL_CEILING = Object.freeze(T.material_ceiling.map((r) => Object.freeze(/** @type {[number|null, string]} */ ([r[0], r[1]]))));
/** The rung a work grade G (0..4) may stand at (design 4): [common, legendary, fine, masterwork, exquisite]. */
export const GRADE_CEILING = Object.freeze([...T.grade_ceiling]);

/** A family's slots, or null for a word the table has no family for. */
export const slotsOf = (/** @type {unknown} */ family) => (typeof family === 'string' && SLOT_FAMILIES[family] ? SLOT_FAMILIES[family] : null);
/** One slot of a family, or null. */
export const slotOf = (/** @type {unknown} */ family, /** @type {unknown} */ id) => slotsOf(family)?.find((s) => s.id === id) ?? null;
/** The family a recipe assembles in: its product's own word first (mace -> hammer), then its kind's; null for a kind
 *  that is no assembly (arrows, a siege work) or a recipe no table knows. @param {{ product?: string, kind?: string }|null} r */
export function familyOf(r) {
  if (!r) return null;
  if (typeof r.product === 'string' && Object.hasOwn(PRODUCT_FAMILY, r.product)) return PRODUCT_FAMILY[r.product];
  if (typeof r.kind === 'string' && Object.hasOwn(KIND_FAMILY, r.kind)) return KIND_FAMILY[r.kind];
  return null;
}
/** The kind a Stores key is of (by its BARE key's prefix - a graded key is its material's kind), or null. */
export function kindOfKey(/** @type {unknown} */ key) {
  const bare = parseGradedKey(key)?.key;
  if (!bare) return null;
  for (const kind of SLOT_KIND_IDS) {
    for (const p of SLOT_KINDS[kind]) if (bare === p || (p.endsWith(':') && bare.startsWith(p))) return kind;
  }
  return null;
}
/** Whether a key may fill a slot: its kind is one the slot takes. */
export const fillOk = (/** @type {SlotDef|null} */ slot, /** @type {unknown} */ key) => {
  const kind = kindOfKey(key);
  return !!slot && kind != null && slot.fills.includes(kind);
};
/** The first default a slot's kinds offer, or null (an optional slot). */
export const slotDefault = (/** @type {SlotDef|null} */ slot) => slot?.fills.map((k) => SLOT_DEFAULTS[k] ?? null).find((k) => k != null) ?? null;
/** The rung A reaches on the material ceiling. */
export function materialCeiling(/** @type {number} */ A) {
  if (!Number.isFinite(A)) return MATERIAL_CEILING[0][1];
  for (const [below, rung] of MATERIAL_CEILING) if (below == null || A < below) return rung;
  return MATERIAL_CEILING[MATERIAL_CEILING.length - 1][1];
}
/** The rung a work grade may stand at; a grade off the ladder is Botched's. */
export const gradeCeiling = (/** @type {number} */ G) => GRADE_CEILING[Number.isInteger(G) ? Math.max(0, Math.min(GRADE_CEILING.length - 1, G)) : 0];
