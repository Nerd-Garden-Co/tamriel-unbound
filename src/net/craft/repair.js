// @ts-check
// CRAFT-C4 (CRAFTING-DESIGN.md 6): REPAIR - the Mortal Online rule. A station repair mends a piece to 100% and takes
// REPAIR.wear off its maxCondition FOR GOOD (a share of the minted value: 2% a found piece, 1% a crafter's, 0.5% at
// Masterwork and above), until the piece is SPENT (durability.js: at or under the floor) and salvage is its only exit.
// It stands at a station of the piece's tier (a found piece or a found-tier craft at the Hearth; a rung piece at the
// station its rung needs - stations.js stationForRung), by a crafter of the pattern's rank, and costs units of the
// slot the damage hit (the family's material slot - the blade, the plate, the stave): a quarter of that slot's count
// (design 6's ceil(ingots / 4)) in the piece's own make at one grade below the piece's (a Gilded blade asks Prime
// Daedric; found gear repairs the same way, its make the fill it would stand in - rungs.js foundAsFill). NPC repair
// shops mend the same way at a price ladder by tier (SHOP_LADDER on DFU's CalculateItemRepairCost) and take the same
// permanent wear - the shop is dearer, never kinder. The field and smith's Repair Kits (recipeLaw KIT_*) are untouched:
// they mend a share up to their ceiling and take nothing off the maximum.
//
// PURE: no clock, no Stores (the act asks `held`), no window. The item is read, never written, except by repairApply.
import { REPAIR, SHOP_LADDER, isSpent, isBroken, mintedCondition, repairWearUnits, repairFloor, wearFamilyOf, isCraftedPiece } from './durability.js';
import { stationOf, stationTier, stationForRung } from './stations.js';
import { craftRecipeOf, patternOfLegacy, CRAFT_RECIPES } from './recipes.js';
import { slotsOf, familyOf } from './slots.js';
import { foundAsFill } from './rungs.js';
import { isCraftRung } from './ladder.js';
import { recipeById } from '../recipeLaw.js';
import { templateByIndex } from '../../systems/item/itemTemplates.js';

/** @typedef {import('./durability.js').Piece} Piece */
/** @typedef {import('./recipes.js').CraftRecipeRow} CraftRecipeRow */
/** @typedef {{ ok: true, slot: string, pattern: string|null, station: string, rank: number, profession: string, minted: number, floor: number, wear: number, from: { current: number, max: number }, to: { current: number, max: number }, left: number, spends: { key: string, n: number }[] }} RepairPlan */

const ARMOR_CHAIN = 0x0100, ARMOR_PLATE = 0x0200;
/** The slot family a found armour piece stands in by its make: plate, chain or leather (the three cuirass patterns share a template). */
function armorFamilyOf(/** @type {Piece} */ item) {
  const m = Number.isInteger(item.material) ? /** @type {number} */ (item.material) : 0;
  return m >= ARMOR_PLATE ? 'plate' : m === ARMOR_CHAIN ? 'chain' : 'leather';
}
/**
 * THE PATTERN A PIECE IS OF: a crafter's by its recipe (a legacy id's pattern, or a pattern id as it stands), a found
 * piece's by its template - and, armour, its make's family (a plate cuirass is `cuirass`, a mail one `chain-cuirass`).
 * Null for a piece no pattern makes (a potion, a book, a DFU-only template).
 * @param {Piece|null|undefined} item @returns {CraftRecipeRow|null}
 */
export function patternOfItem(item) {
  if (!item || !Number.isInteger(item.templateIndex)) return null;
  if (typeof item.recipe === 'string') {
    const row = craftRecipeOf(patternOfLegacy(item.recipe)?.id ?? item.recipe);
    if (row) return row;
  }
  const rows = CRAFT_RECIPES.filter((r) => r.templateIndex === item.templateIndex && r.family);
  if (!rows.length) return null;
  if (item.group === 'Armor' && !SHIELD_FAMILY.has(rows[0].family ?? '')) { const want = armorFamilyOf(item); return rows.find((r) => r.family === want) ?? rows[0]; }
  return rows[0];
}
const SHIELD_FAMILY = new Set(['shield']);
/** THE SLOT THE DAMAGE HITS - a family's material slot (the first the grade law does not cap: the blade, the head, the
 *  stave, the plate, the hide, the face, the setting); the first slot where every one is capped (a potion's base). */
export function hitSlotOf(/** @type {string|null|undefined} */ family) {
  const slots = slotsOf(family);
  if (!slots?.length) return null;
  return (slots.find((s) => !s.grade_only) ?? slots[0]).id;
}
/** The station a repair stands at: a rung piece's by its rung, every other piece at the Hearth. */
export const repairStationOf = (/** @type {Piece|null|undefined} */ item) => (item && isCraftRung(item.rarity) ? stationForRung(item.rarity) ?? REPAIR.stationFound : REPAIR.stationFound);
/** The rank a repair asks: a crafter's piece its recipe's, a found piece its pattern's; 0 for a piece of no pattern. */
export const repairRankOf = (/** @type {Piece|null|undefined} */ item) => (item && typeof item.recipe === 'string' ? recipeById(item.recipe)?.rank ?? patternOfItem(item)?.rank ?? 0 : patternOfItem(item)?.rank ?? 0);
/** The profession whose rank mends it: the pattern's (smithing, carpentry, outfitting, jewelcrafting); smithing for a piece of none. */
export const repairProfessionOf = (/** @type {Piece|null|undefined} */ item) => patternOfItem(item)?.profession ?? 'smithing';
/**
 * WHAT ONE REPAIR COSTS: ceil(the hit slot's count x unit_share) units of the piece's own make at one grade below the
 * piece's (never under Rough). A piece of no make (no pattern, no fill key) costs nothing - repairRefusal refuses it first.
 * @param {Piece|null|undefined} item @returns {{ key: string, n: number }[]}
 */
export function repairSpends(item) {
  const row = patternOfItem(item);
  const slot = hitSlotOf(row?.family);
  const f = foundAsFill(/** @type {any} */ (item));
  if (!row || !slot || !f) return [];
  const g = Math.max(0, f.grade - REPAIR.gradeBelow);
  const n = Math.max(1, Math.ceil((row.slots[slot] ?? 1) * REPAIR.unitShare));
  return [{ key: g === 1 ? f.key : `${f.key}#${g}`, n }];
}
/**
 * WHY A PIECE CANNOT BE REPAIRED HERE, or null: `repair-not` (never wears, no pattern, a template DFU marks unrepairable,
 * no condition), `repair-magic` (a DFU magic item or an artifact - its condition is its uses; the window's own refusal),
 * `repair-undamaged`, `repair-spent` (the floor - salvage only), `repair-station` (a lesser station than the piece's
 * tier), `repair-rank` (the crafter under the pattern's rank). In that order.
 * @param {Piece|null|undefined} item @param {{ station?: string|null, rank?: number }} [at]
 */
export function repairRefusal(item, { station = REPAIR.stationFound, rank = 0 } = {}) {
  if (!item || !wearFamilyOf(item) || !patternOfItem(item) || templateByIndex(item.templateIndex ?? -1)?.isNotRepairable || !((item.maxCondition ?? 0) > 0) || mintedCondition(item) <= 0 || !repairSpends(item).length) return 'repair-not';
  if (item.magic === true || item.artifact === true) return 'repair-magic';
  if ((item.currentCondition ?? 0) >= (item.maxCondition ?? 0)) return 'repair-undamaged';
  if (isSpent(item)) return 'repair-spent';
  const need = repairStationOf(item);
  if (!stationOf(station) || stationTier(station) < stationTier(need)) return 'repair-station';
  if (rank < repairRankOf(item)) return 'repair-rank';
  return null;
}
/**
 * THE PLAN of one station repair: the refusal, or what it does - mended to the new maximum, the maximum `wear` lower
 * (durability.js repairWearUnits), never under the floor (a repair that would cross it lands ON it: the next asks the
 * salvage), the units asked, how many repairs are left after this one.
 * @param {Piece|null|undefined} item @param {{ station?: string|null, rank?: number }} [at]
 * @returns {RepairPlan|{ error: string }}
 */
export function repairPlan(item, at = {}) {
  const error = repairRefusal(item, at);
  if (error || !item) return { error: error ?? 'repair-not' };
  const row = /** @type {CraftRecipeRow} */ (patternOfItem(item));
  const minted = mintedCondition(item), floor = repairFloor(item), wear = repairWearUnits(item);
  const max = item.maxCondition ?? 0;
  const to = Math.max(floor, max - wear);
  const after = { ...item, maxCondition: to, currentCondition: to };
  return { ok: true, slot: /** @type {string} */ (hitSlotOf(row.family)), pattern: row.id, station: repairStationOf(item), rank: repairRankOf(item), profession: repairProfessionOf(item), minted, floor, wear: max - to,
    from: { current: item.currentCondition ?? 0, max }, to: { current: to, max: to }, left: isSpent(after) ? 0 : Math.ceil((to - floor) / wear), spends: repairSpends(item) };
}
/**
 * THE REPAIR ON THE PIECE, in place: the plan's `to` (or the service's answer - `{ maxCondition }` - which the client
 * takes as the law: the service recomputes the maximum, S52). Answers whether it took; a plan of another piece's
 * numbers (a maximum above the piece's, or under its floor) changes nothing.
 * @param {Piece} item @param {{ to?: { max: number }, maxCondition?: number }} answer
 */
export function repairApply(item, answer) {
  const max = answer?.to?.max ?? answer?.maxCondition;
  if (!item || !Number.isInteger(max) || max == null || max <= 0 || max > (item.maxCondition ?? 0) || max < repairFloor(item)) return false;
  item.maxCondition = max;
  item.currentCondition = max;
  return true;
}
/** Every repair until the piece is spent, for the fixture and the window's "N repairs left": the plans in order. */
export function repairChain(/** @type {Piece} */ item, at = {}, most = 1000) {
  const out = [];
  const p = { ...item };
  for (let i = 0; i < most; i++) {
    const plan = repairPlan({ ...p, currentCondition: 0 }, at);
    if ('error' in plan) break;
    out.push(plan);
    repairApply(p, plan);
  }
  return out;
}

// ─── THE NPC SHOP ────────────────────────────────────────────────────

/** The shop's multiplier on a piece's repair price by tier; 1 for a piece of no tier. */
export const shopRepairLadder = (/** @type {unknown} */ rarity) => (typeof rarity === 'string' ? SHOP_LADDER[rarity] ?? 1 : 1);
/** DFU's repair cost for the piece through the ladder - whole gold, never under the cost it scales (a free repair stays free). */
export function shopRepairPrice(/** @type {number} */ cost, /** @type {Piece|null|undefined} */ item) {
  if (!(cost > 0)) return cost;
  return Math.max(cost, Math.round(cost * shopRepairLadder(item?.rarity)));
}
/** THE SHOP'S PERMANENT WEAR, in place - the same share a station takes (durability.js), never under the floor; a piece
 *  that never wears, has no mint or is spent is left as it is (repairService.repairRefusal refuses the spent one first).
 *  Answers the new maximum, or null when nothing moved. The caller mends to it (worldModes' instant branch, repairJobsAt). */
export function shopRepairDecay(/** @type {Piece} */ item) {
  if (!item || !wearFamilyOf(item) || mintedCondition(item) <= 0 || isSpent(item)) return null;
  const to = Math.max(repairFloor(item), (item.maxCondition ?? 0) - repairWearUnits(item));
  if (to >= (item.maxCondition ?? 0)) return null;
  item.maxCondition = to;
  if ((item.currentCondition ?? 0) > to) item.currentCondition = to;
  return to;
}
export { isSpent, isBroken, isCraftedPiece, familyOf };
