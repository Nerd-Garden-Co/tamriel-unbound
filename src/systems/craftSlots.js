// @ts-check
// CRAFT-SLOTS — THE COMPONENT-ASSEMBLY ENGINE (Phase 1, Mortal Online layer).
//
// Every craftable item IS an assembly of components, not a single recipe click. A sword
// has five slots (blade, guard, hilt, wrap, pommel); a cuirass has three (plate, liner,
// fitting). The crafter fills each slot from their stores, and the weighted sum of
// component tiers determines the finished piece's rarity through the ladder already
// built (systems/loot/lootRarity.js RARITIES and systems/rarityTable.js harvestTierToRarity).
//
// THIS MODULE IS PURE. No DOM, no renderer, no host. It answers "what slots does this
// product need" and "what would those components roll" — a host draws the forge window
// and the smith clicks the button. The station-quality and specialization bonuses ride
// the roll call, so a guild-hall forge and a known smith both lift the ceiling.
//
// The anvil shows a recipe's components and assembly tier (ui/professions/profPages.js assemblyOf); the roll is not yet the service's quality.

import { RARITIES } from './loot/lootRarity.js';
import { harvestTierToRarity } from './rarityTable.js';
/** @typedef {import('./craftSlotDefs.js').SlotDef} SlotDef */
export { BLADE_SLOTS, AXE_SLOTS, HAMMER_SLOTS, POLE_SLOTS, BOW_SLOTS, PLATE_SLOTS, CHAIN_SLOTS, LEATHER_SLOTS, SHIELD_SLOTS, TOOL_SLOTS, ARMOR_SLOTS, KIND_SLOTS, CRAFT_TIERS_ASC } from './craftSlotDefs.js';
export function assemblyTier(slots, filled) {
  if (!slots || !filled) return 0;
  let sum = 0, totalWeight = 0;
  for (const s of slots) {
    const c = filled.get(s.id);
    if (!c || !Number.isFinite(c.tier)) continue;
    sum += s.weight * Math.max(1, Math.round(c.tier));
    totalWeight += s.weight;
  }
  return totalWeight > 0 ? sum / totalWeight : 0;
}

/**
 * The weighted tier floor of a fully assembled piece: the weighted sum of the
 * component tiers. This is what the rarity roll reads BEFORE skill and station bonuses.
 */
export function assemblyTierFloor(slots, filled) {
  return Math.round(assemblyTier(slots, filled));
}

// ─── the roll ─────────────────────────────────────────────────────────

/** The chance (0.0-1.0) a component tier pushes the piece one rung higher per point. */
export const ASSEMBLY_PUSH_PER_TIER = 0.12;
/** The base chance a craft rolls Fine or better even with Common components (skill's floor). */
export const ASSEMBLY_BASE_QUALITY = 0.05;
/** Station quality points: a masterwork forge adds this per point of its own tier. */
export const STATION_QUALITY_PER_TIER = 0.03;
/** Specialisation bonus: after N crafts of this product, add this share. */
export const SPEC_BONUS_10 = 0.05;
export const SPEC_BONUS_50 = 0.10;
export const SPEC_BONUS_100 = 0.15;

/**
 * The tier share added by specialisation. `count` is how many of THIS product the
 * crafter has made (persisted elsewhere).
 * @param {number} count
 * @returns {number} 0..0.15
 */
export function specBonus(count) {
  if (!Number.isFinite(count) || count < 10) return 0;
  if (count >= 100) return SPEC_BONUS_100;
  if (count >= 50) return SPEC_BONUS_50;
  return SPEC_BONUS_10;
}

/**
 * THE CRAFT'S RARITY. Weighted component tiers x push-per-tier + base quality + skill
 * bonus + station quality + specialisation — rolled once.
 *
 * `stationTier` is the crafting station's own tier (1-6). `skillLevel` is the crafter's
 * profession rank (1-10). `craftCount` is the per-product craft counter.
 *
 * Answers one of the 11 rarity keys, always at least 'common'.
 * @param {SlotDef[]} slots
 * @param {Map<string, { tier: number }>} filled
 * @param {{ stationTier?: number, skillLevel?: number, craftCount?: number, roll?: () => number }} [opts]
 * @returns {keyof typeof import('./rarityTable.js').TIER_LABELS}
 */
export function rollAssemblyRarity(slots, filled, {
  stationTier = 1, skillLevel = 1, craftCount = 0, roll = Math.random,
} = {}) {
  const wt = assemblyTier(slots, filled);
  if (wt <= 0) return 'common';

  const skill = Math.max(0, Math.min(10, Number.isFinite(skillLevel) ? Math.round(skillLevel) : 1));
  const station = Math.max(0, Math.round(Number.isFinite(stationTier) ? stationTier : 1));
  const spec = specBonus(craftCount);

  // The push is: each component tier point adds ASSEMBLY_PUSH_PER_TIER chance of
  // jumping a rung, base quality is the floor, skill + station + spec are flat adds.
  const p = Math.min(0.95,
    ASSEMBLY_BASE_QUALITY
    + wt * ASSEMBLY_PUSH_PER_TIER
    + skill * 0.01
    + station * STATION_QUALITY_PER_TIER
    + spec
  );

  const r = roll();

  // The crafted tiers in order: common → fine → superior → masterwork → exquisite
  if (r < p * 0.08) return 'exquisite';       // top 8% of the push band
  if (r < p * 0.20) return 'masterwork';       // next 12%
  if (r < p * 0.45) return 'superior';          // next 25%
  if (r < p) return 'fine';                      // the rest of the push
  return 'common';                                // missed the band
}

/**
 * What the assembly is expected to produce: the tier floor plus the modifiers, in
 * human-readable form. For the UI to show a preview before the smith commits.
 */
export function assemblyPreview(slots, filled, opts = {}) {
  const wt = assemblyTier(slots, filled);
  const floor = assemblyTierFloor(slots, filled);
  const skill = Math.round(Number.isFinite(opts.skillLevel) ? opts.skillLevel : 1);
  const station = Math.round(Number.isFinite(opts.stationTier) ? opts.stationTier : 1);
  const spec = specBonus(opts.craftCount ?? 0);
  return {
    weightedTier: Math.round(wt * 10) / 10,
    tierFloor: floor,
    skillBonus: Math.round(skill * 1),
    stationBonus: Math.round(station * STATION_QUALITY_PER_TIER * 100),
    specBonus: Math.round(spec * 100),
    totalChance: Math.round(Math.min(0.95,
      ASSEMBLY_BASE_QUALITY + wt * ASSEMBLY_PUSH_PER_TIER
      + skill * 0.01 + station * STATION_QUALITY_PER_TIER + spec
    ) * 100),
  };
}


/**
 *  Given a slot→material map, answer the assembled product's component-weighted rarity.
 *  Used by smithItems.js when minting a piece from a filled-slot assembly.
 *  @param {SlotDef[]} slots
 *  @param {Map<string, {tier:number}>} filled
 *  @param {{ skillLevel?:number, stationTier?:number, craftCount?:number }} [opts]
 */
export function assemblyRarity(slots, filled, opts = {}) {
  return rollAssemblyRarity(slots, filled, opts);
}

