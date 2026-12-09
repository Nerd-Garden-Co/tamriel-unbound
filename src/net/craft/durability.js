// @ts-check
// DURABILITY AND DECAY - the sink's
// first law. Every wearable keeps DFU's condition pair (`currentCondition`/`maxCondition`, itemFields.js - no new field);
// what this adds is the RATE a piece wears at, when it is BROKEN, what it was MINTED at, and when it is SPENT:
//
//   wear     a blow's DFU amount (formulas.js damageEquipment: (10 x damage + 50) / 100, the 20% floor roll) through a
//            rate = family x material x tier. Found gear at Iron wears exactly as DFU's does (every rate 1); a finer
//            material wears a little slower on top of DFU's own pool ladder (conditionMultipliersByMaterial), and a
//            crafted rung slower again (fine 0.9 .. exquisite 0.6) on top of C3's RUNG_COND on its maxCondition. The
//            fraction is ROLLED, equip.js blowWear's way, so the average is the rate's exactly and a whole amount at a
//            rate of 1 draws no roll.
//   blocked  a swing the foe parried (the zero-damage branch of the melee resolve) wears the weapon by `blocked` x rate -
//            DFU wears nothing there; the design's "per swing landed OR blocked"
//   broken   at `broken.at` (0) a piece is BROKEN: equip.js isBrokenItem refuses it at the window, lowerCondition's break
//            unequips it, and so its stats are nothing - it stays an item, mendable or salvageable
//   minted   the maxCondition the piece was minted at, recomputed from its make (the one arithmetic every mint shares:
//            mintCondition's pool x the material ladder, a quality's QUALITY_EFFECTS, a tool's TOOL_LIFE, a rung's or a
//            hand's condition multiplier) - the SPENT floor is a share of it, so no new field is carried
//   spent    `maxCondition` at or under `repair.floor` x minted: worn past mending, salvage its only exit (repair.js)
//
// PURE: its own table, the ladder, the rung table, the item templates and the recipe law. The hooks that make a blow wear
// (the DFU seam and the parried swing) are systems/craftWear.js's; the repair and the salvage are repair.js's and
// salvage.js's; the service and the fixture read the law here.
import TABLE from './tables/craft_durability.json' with { type: 'json' };
import { isCraftRung, ladderRank } from './ladder.js';
import { mintCondMult, rungRow } from './rungs.js';
import { mintCondition, templateByIndex, isAmmunition } from '../../systems/item/itemTemplates.js';
import { QUALITY_EFFECTS, TOOL_LIFE, recipeById } from '../recipeLaw.js';

/** @typedef {'weapon'|'bow'|'armor'|'shield'|'garment'|'jewel'|'tool'|'kit'} WearFamily */
/** @typedef {{ group?: string, templateIndex?: number, material?: number, rarity?: string|null, quality?: number, recipe?: string|null, provenance?: string|null, maker?: string|null, currentCondition?: number, maxCondition?: number, magic?: boolean, artifact?: boolean, botched?: boolean }} Piece */
/** @type {{ wear: { family: Record<WearFamily, number>, material: number[], found: Record<string, number>, rung: Record<string, number>, blocked: number, bow_templates: number[], shield_templates: number[], kit_template: number, exempt: string[] },
 *   broken: { at: number }, repair: { wear: { found: number, crafted: number, masterwork_up: number }, floor: number, unit_share: number, grade_below: number, station_found: string },
 *   shop: { ladder: Record<string, number> }, salvage: { share: number, grade_by_rarity: Record<string, number>, crafted_grade_drop: number, prestige_from: string[], prestige_key: string, prestige_n: number, botched_grade: number },
 *   tunables: Record<string, string> }} */
const T = /** @type {any} */ (TABLE.CRAFT_DURABILITY);

/** The wear rates: per family, per DFU material index (0 Iron .. 9 Daedric), per found tier and per rung, and the parried swing's. */
export const WEAR = Object.freeze({ family: Object.freeze({ ...T.wear.family }), material: Object.freeze([...T.wear.material]), found: Object.freeze({ ...T.wear.found }), rung: Object.freeze({ ...T.wear.rung }), blocked: T.wear.blocked });
/** The condition a piece is broken at (and under). */
export const BROKEN_AT = T.broken.at;
/** The repair law's numbers: the permanent wear a station repair takes off maxCondition (a share of the MINTED value) by
 *  provenance, the SPENT floor, the share of the hit slot's units a repair costs, and the grade below the piece's the units are asked at. */
export const REPAIR = Object.freeze({ wear: Object.freeze({ ...T.repair.wear }), floor: T.repair.floor, unitShare: T.repair.unit_share, gradeBelow: T.repair.grade_below, stationFound: T.repair.station_found });
/** The NPC repair shop's price ladder by tier (a multiplier on DFU's CalculateItemRepairCost through REPAIR-RATE's third). */
export const SHOP_LADDER = Object.freeze({ ...T.shop.ladder });
/** The salvage law's numbers (salvage.js reads them; pinned here so the table has one reader of each part). */
export const SALVAGE = Object.freeze({ share: T.salvage.share, gradeByRarity: Object.freeze({ ...T.salvage.grade_by_rarity }), craftedGradeDrop: T.salvage.crafted_grade_drop, prestigeFrom: Object.freeze([...T.salvage.prestige_from]), prestigeKey: T.salvage.prestige_key, prestigeN: T.salvage.prestige_n, botchedGrade: T.salvage.botched_grade });
/** The `craft.durability.*` tunable each scalar answers to (the Rust twin declares the same names in tuo_tunables). */
export const DURABILITY_TUNABLES = Object.freeze({ ...T.tunables });
export const WEAR_FAMILIES = Object.freeze(/** @type {WearFamily[]} */ (Object.keys(T.wear.family)));

const BOW = new Set(T.wear.bow_templates);
const SHIELD = new Set(T.wear.shield_templates);
const EXEMPT = new Set(T.wear.exempt);
const ARMOR_CHAIN = 0x0100, ARMOR_PLATE = 0x0200;
const GARMENT_GROUPS = new Set(['MensClothing', 'WomensClothing']);

/**
 * THE FAMILY A PIECE WEARS AS, or null for one that never wears: a book, a charted map, a potion, an ingredient, an
 * arrow (DFU mints a quiver at 0 and it is spent, never worn), a piece of no template. A Repair Kit is its own family
 * (spent whole on use); a tool is one by its recipe's kind (TOOL_LIFE is its life).
 * @param {Piece|null|undefined} item @returns {WearFamily|null}
 */
export function wearFamilyOf(item) {
  if (!item || typeof item !== 'object' || !Number.isInteger(item.templateIndex) || typeof item.group !== 'string') return null;
  if (EXEMPT.has(item.group)) return null;
  if (item.templateIndex === T.wear.kit_template) return 'kit';
  if (typeof item.recipe === 'string' && recipeById(item.recipe)?.kind === 'tool') return 'tool';
  switch (item.group) {
    case 'Weapons': return isAmmunition(item) ? null : BOW.has(item.templateIndex) ? 'bow' : 'weapon';
    case 'Armor': return SHIELD.has(item.templateIndex) ? 'shield' : 'armor';
    case 'Jewellery': return 'jewel';
    default: return GARMENT_GROUPS.has(item.group) ? 'garment' : null;
  }
}
/** The DFU material index a piece's wear rate reads: a weapon's own, plate's metal, chain Steel (1), everything else Iron (0). */
export function wearMaterialIndex(/** @type {Piece} */ item) {
  const m = Number.isInteger(item.material) ? /** @type {number} */ (item.material) : 0;
  if (item.group === 'Weapons') return Math.max(0, Math.min(9, m));
  if (item.group === 'Armor') return m >= ARMOR_PLATE ? Math.max(0, Math.min(9, m - ARMOR_PLATE)) : m === ARMOR_CHAIN ? 1 : 0;
  return 0;
}
/** A tier's wear rate: a rung's, a found tier's, 1 for a piece of no tier. */
export const tierWearRate = (/** @type {unknown} */ rarity) => (typeof rarity === 'string' ? WEAR.rung[rarity] ?? WEAR.found[rarity] ?? 1 : 1);
/**
 * THE RATE A PIECE WEARS AT: family x material x tier; 0 for a piece that never wears. Found Iron common = 1 exactly
 * (DFU's own wear, WEAR-ONE kept); every other number only lowers it.
 * @param {Piece|null|undefined} item
 */
export function wearRate(item) {
  const f = wearFamilyOf(item);
  if (!f || !item) return 0;
  return WEAR.family[f] * (WEAR.material[wearMaterialIndex(item)] ?? 1) * tierWearRate(item.rarity);
}
/** A fractional wear ROLLED to a whole one (equip.js blowWear's law): the floor, and one more on the fraction's share of rolls. */
export function rollWear(/** @type {number} */ x, rolls = Math.random) {
  if (!(x > 0)) return 0;
  const n = Math.floor(x);
  return x > n && rolls() < x - n ? n + 1 : n;
}
/** A blow's wear ON THIS PIECE: DFU's amount (already on the port's scale - equip.js dfuBlowWear) through the rate, rolled. */
export function wearOf(/** @type {Piece|null|undefined} */ item, /** @type {number} */ amount, rolls = Math.random) {
  if (!(amount > 0)) return amount;
  const r = wearRate(item);
  return r === 1 ? amount : rollWear(amount * r, rolls);
}
/** DFU's DamageEquipment amount for a blow of `damage` (FormulaHelper.cs:1080-1118, formulas.js damageEquipment's `hit`):
 *  (10 x damage + 50) / 100 in whole numbers, and a 0 becomes 1 on a 20% roll - the one roll drawn, in that order. */
export function dfuHitAmount(/** @type {number} */ damage, rolls = Math.random) {
  let amount = Math.trunc((10 * damage + 50) / 100);
  if (amount === 0 && Math.floor(rolls() * 100) < 20) amount = 1;
  return amount;
}
/** A PARRIED swing's wear on the weapon - the design's "blocked": `blocked` x the rate, rolled; 0 for a hand (no weapon). */
export const blockedWearOf = (/** @type {Piece|null|undefined} */ item, rolls = Math.random) => (item ? rollWear(WEAR.blocked * wearRate(item), rolls) : 0);

// ─── BROKEN ──────────────────────────────────────────────────────────

/** A piece at or under the broken line - with a condition to be under at all. */
export const isBroken = (/** @type {Piece|null|undefined} */ item) => !!item && (item.maxCondition ?? 0) > 0 && (item.currentCondition ?? 0) <= BROKEN_AT;
/** What a broken piece is worth in play: nothing - it cannot be worn (equip.js isBrokenItem at the window, lowerCondition's
 *  break takes it off), so every stat it carries reaches no fold. Said here as the one predicate the windows and the
 *  item law read; `usable` is its complement for a piece that wears at all. */
export const usable = (/** @type {Piece|null|undefined} */ item) => !!item && (wearFamilyOf(item) === null || !isBroken(item));

// ─── MINTED AND SPENT ────────────────────────────────────────────────

/** Whether a piece is a crafter's: a provenance (a made piece, the service's record) or a rung (which only a craft mints). */
export const isCraftedPiece = (/** @type {Piece|null|undefined} */ item) => !!item && (typeof item.provenance === 'string' || isCraftRung(item.rarity));
/**
 * THE CONDITION A PIECE WAS MINTED AT, from its make - every mint's arithmetic in the order the mints lay it: the
 * template's pool through the material ladder (itemTemplates.js mintCondition; a tool TOOL_LIFE by its quality), a made
 * piece's quality (smithItems.js mintPiece: round(max x QUALITY_EFFECTS.condition), floored at 1), then a rung's RUNG_COND
 * (lootRarity applyRarity's rung arm, laid on every rung piece). A found tier lays nothing on here: a dropped piece's never
 * does, and a hand's found-tier mint (statLaw's FOUND_MULTS, up to 1.4) is not told from the old route's on the item - so
 * the floor stands over the quality mint, a touch under such a piece's true mint: a repair or two MORE, never fewer. A
 * piece with no condition pool mints 0. The SPENT floor and the repair's permanent wear are shares of this, so no `minted`
 * field rides the item (and a piece's temper, which re-mints, still fits).
 * @param {Piece|null|undefined} item
 */
export function mintedCondition(item) {
  if (!item || !Number.isInteger(item.templateIndex) || typeof item.group !== 'string') return 0;
  const q = Number.isInteger(item.quality) ? Math.max(0, Math.min(4, /** @type {number} */ (item.quality))) : null;
  if (wearFamilyOf(item) === 'tool') return q == null ? (templateByIndex(item.templateIndex)?.hitPoints ?? 0) : TOOL_LIFE[q];
  let max = mintCondition({ group: item.group, templateIndex: item.templateIndex, material: item.material }).maxCondition ?? 0;
  if (max <= 0) return 0;
  if (q != null && isCraftedPiece(item)) max = Math.max(1, Math.round(max * (QUALITY_EFFECTS[q]?.condition ?? 1)));
  const tier = isCraftRung(item.rarity) ? (rungRow(item.rarity)?.cond ?? 1) : 1;
  return tier === 1 ? max : Math.round(max * tier);
}
/** The share a station repair takes off maxCondition for this piece: a Masterwork or Exquisite's half a percent, a crafter's one, a found piece's two. */
export function repairWearShare(/** @type {Piece|null|undefined} */ item) {
  if (item && typeof item.rarity === 'string' && isCraftRung(item.rarity) && ladderRank(item.rarity) >= ladderRank('masterwork')) return REPAIR.wear.masterwork_up;
  return isCraftedPiece(item) ? REPAIR.wear.crafted : REPAIR.wear.found;
}
/** The units ONE repair takes off maxCondition: the share of the minted value, never less than one point. */
export const repairWearUnits = (/** @type {Piece|null|undefined} */ item) => (mintedCondition(item) > 0 ? Math.max(1, Math.round(mintedCondition(item) * repairWearShare(item))) : 0);
/** The floor under maxCondition: `repair.floor` of the minted value, rounded up; a piece at or under it is SPENT. */
export const repairFloor = (/** @type {Piece|null|undefined} */ item) => Math.ceil(mintedCondition(item) * REPAIR.floor);
/** SPENT: worn past mending - its maxCondition at or under the floor. A piece that never wears is never spent. */
export const isSpent = (/** @type {Piece|null|undefined} */ item) => !!item && wearFamilyOf(item) !== null && mintedCondition(item) > 0 && (item.maxCondition ?? 0) <= repairFloor(item);
/** How many station repairs a piece has left before it is spent (0 for a spent piece, a piece that never wears, a piece of no mint). */
export function repairsLeft(/** @type {Piece|null|undefined} */ item) {
  const units = repairWearUnits(item);
  if (!item || units <= 0 || isSpent(item)) return 0;
  return Math.ceil(((item.maxCondition ?? 0) - repairFloor(item)) / units);
}
/** The condition multiplier the mint lays by tier (rungs.js), re-said for the fixture's reading. */
export { mintCondMult };
/** The table law, held by test: every rate in (0, 1], Iron common exactly 1, the materials and rungs falling, the repair
 *  wear shares ordered found > crafted > masterwork_up, the floor and shares in (0, 1), the shop ladder never under 1 and
 *  climbing up the craftable rungs, the salvage share in (0, 1]. Answers the breaches, [] when none. */
export function durabilityTableFindings() {
  /** @type {string[]} */
  const out = [];
  for (const [f, r] of Object.entries(WEAR.family)) if (!(r > 0 && r <= 1)) out.push(`family ${f}: rate off (0, 1]`);
  if (WEAR.material.length !== 10 || WEAR.material[0] !== 1) out.push('material: ten rates, Iron at 1');
  for (let i = 1; i < WEAR.material.length; i++) if (!(WEAR.material[i] > 0 && WEAR.material[i] <= WEAR.material[i - 1])) out.push(`material ${i}: not falling`);
  for (const [t, r] of Object.entries(WEAR.found)) if (r !== 1) out.push(`found ${t}: not DFU's 1`);
  let prev = 1;
  for (const r of ['fine', 'superior', 'masterwork', 'exquisite']) { const v = WEAR.rung[r]; if (!(v > 0 && v < prev)) out.push(`rung ${r}: not under the one below`); prev = v; }
  if (!(WEAR.blocked > 0 && WEAR.blocked < 1)) out.push('blocked: off (0, 1)');
  if (!(REPAIR.wear.found > REPAIR.wear.crafted && REPAIR.wear.crafted > REPAIR.wear.masterwork_up && REPAIR.wear.masterwork_up > 0)) out.push('repair wear: not found > crafted > masterwork_up > 0');
  if (!(REPAIR.floor > 0 && REPAIR.floor < 1) || !(REPAIR.unitShare > 0 && REPAIR.unitShare <= 1) || !(REPAIR.gradeBelow >= 0)) out.push('repair: floor, unit share or grade step off');
  for (const [t, m] of Object.entries(SHOP_LADDER)) if (!(m >= 1)) out.push(`shop ${t}: under 1`);
  prev = 0;
  for (const r of ['common', 'magic', 'rare', 'legendary', 'fine', 'superior', 'masterwork', 'exquisite']) { const v = SHOP_LADDER[r]; if (!(v >= prev)) out.push(`shop ${r}: falling`); prev = v; }
  if (!(SALVAGE.share > 0 && SALVAGE.share <= 1) || !(SALVAGE.prestigeN >= 1) || !(SALVAGE.craftedGradeDrop >= 0)) out.push('salvage: share, prestige or drop off');
  for (const r of ['common', 'magic', 'rare', 'legendary', 'aetheric', 'artifact', 'gilded']) if (!Number.isInteger(SALVAGE.gradeByRarity[r])) out.push(`salvage grade ${r}: missing`);
  return out;
}
