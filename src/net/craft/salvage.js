// @ts-check
// CRAFT-C4 (CRAFTING-DESIGN.md 6): SALVAGE - the sink's return path. A piece comes apart into its slots' materials at
// SALVAGE.share of each slot's count (ceil(n / 2)): the material slot (the hit slot - the blade, the plate, the stave)
// yields the piece's OWN make (rungs.js foundFillKey: a Daedric blade is Daedric ingots, chain is Steel, a bow its
// wood), every other slot its kind's plain unit (slots.js SLOT_DEFAULTS; a slot whose kind has none - a gem, a herb -
// yields nothing). The grade: a found piece's by its rarity (common Rough .. legendary Prime; Aetheric, Artifact and
// Gilded Flawless AND one `essence:prestige` - prestige only, a lineage line at a later mint, no stat); a crafted rung
// piece its slots' grade one below (FOUND_FILL_GRADE - crafted_grade_drop); a botched record Rough throughout. A SPENT
// piece salvages as any other - it is the only exit for one - and a broken one too (the design: "still an item").
// The remains/IronMan finder salvages what it holds (S25's escrowed piece becomes salvageable by its holder - S52).
//
// PURE: the item is read, never written; the act (acts.js salvageAct) answers the Stores' gain, the service credits it.
import { SALVAGE } from './durability.js';
import { patternOfItem, hitSlotOf } from './repair.js';
import { slotsOf, SLOT_DEFAULTS } from './slots.js';
import { foundFillKey, FOUND_FILL_GRADE } from './rungs.js';
import { isCraftRung } from './ladder.js';

/** @typedef {import('./durability.js').Piece} Piece */
/** @typedef {{ ok: true, pattern: string, family: string, grade: number, yields: { key: string, n: number }[], prestige: { key: string, n: number }|null, botched: boolean }} SalvageYield */

/** The grade a piece's salvage comes out at: a botched record's Rough, a rung piece's one under its fill grade, a found tier's by rarity (none = common). */
export function salvageGradeOf(/** @type {Piece|null|undefined} */ item) {
  if (!item) return SALVAGE.gradeByRarity.common ?? 0;
  if (item.botched === true) return SALVAGE.botchedGrade;
  if (isCraftRung(item.rarity)) return Math.max(0, (FOUND_FILL_GRADE[/** @type {string} */ (item.rarity)] ?? 0) - SALVAGE.craftedGradeDrop);
  return SALVAGE.gradeByRarity[typeof item.rarity === 'string' ? item.rarity : 'common'] ?? SALVAGE.gradeByRarity.common ?? 0;
}
/** Whether a piece's salvage mints prestige: a found record of the three fixed tiers, never a crafted one (its lineage is its maker's). */
export const salvagePrestige = (/** @type {Piece|null|undefined} */ item) => !!item && item.botched !== true && typeof item.rarity === 'string' && SALVAGE.prestigeFrom.includes(item.rarity) && typeof item.provenance !== 'string';
/** Why a piece cannot be salvaged, or null: `salvage-not` - no pattern makes it (a potion, a book, a DFU-only template) or no slot yields. */
export function salvageRefusal(/** @type {Piece|null|undefined} */ item) {
  const y = salvageYield(item);
  return y && y.yields.length ? null : 'salvage-not';
}
/** A graded Stores key (grades.js's one spelling: Plain is the bare key). */
const graded = (/** @type {string} */ key, /** @type {number} */ g) => (g === 1 ? key : `${key}#${g}`);
/**
 * WHAT A PIECE COMES APART INTO, or null for one no pattern makes: each slot's units at the share, the material slot
 * the piece's own make, the rest their kind's plain unit; the prestige essence beside them for a fixed-tier record.
 * @param {Piece|null|undefined} item @returns {SalvageYield|null}
 */
export function salvageYield(item) {
  const row = patternOfItem(item);
  const slots = slotsOf(row?.family);
  if (!item || !row || !row.family || !slots?.length) return null;
  const hit = hitSlotOf(row.family);
  const make = foundFillKey(/** @type {any} */ (item));
  const g = salvageGradeOf(item);
  /** @type {Map<string, number>} */
  const out = new Map();
  for (const s of slots) {
    const count = row.slots[s.id] ?? 0;
    if (count <= 0) continue;
    const key = s.id === hit ? make : (s.fills.map((k) => SLOT_DEFAULTS[k] ?? null).find((k) => k != null) ?? null);
    if (!key) continue;
    const k = graded(key, g);
    out.set(k, (out.get(k) ?? 0) + Math.max(1, Math.ceil(count * SALVAGE.share)));
  }
  const prestige = salvagePrestige(item) ? { key: SALVAGE.prestigeKey, n: SALVAGE.prestigeN } : null;
  return { ok: true, pattern: row.id, family: row.family, grade: g, yields: [...out].map(([key, n]) => ({ key, n })), prestige, botched: item.botched === true };
}
export { SALVAGE };
