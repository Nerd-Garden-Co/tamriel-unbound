// @ts-check
// CRAFT-C2 (CRAFTING-DESIGN.md 3, 4): THE ASSEMBLY - the one pure law a craft's rung comes out of.
//
//   e_s  = (slot.grade_only ? SLOT_CAP : tier_s) + GRADE_STEP[g_s]        recipeLaw slotEffectiveTier (C1's door)
//   A    = sum(w_s x e_s) / sum(w_s)                                       over the filled slots
//   rung = min( materialCeiling(A), stationCeiling, specCeiling, gradeCeiling(G) )
//
// A is re-derived by the SERVICE from the fill it is sent (never the client's A); the work grade G is the service's
// roll read through heat.js; the spec ceiling is C3's depth tally (handed in, null until it lands = no cap). The
// client runs the same law for the offline game and the preview. PURE: the tables, the recipe law's door and the
// material registry (a key's tier).
import { slotEffectiveTier } from '../recipeLaw.js';
import { material } from '../nodeLaw.js';
import { parseGradedKey, DEFAULT_GRADE } from './grades.js';
import { CRAFTABLE_TIERS } from './ladder.js';
import { SLOT_CAP, slotsOf, materialCeiling, gradeCeiling } from './slots.js';
import { stationCeiling } from './stations.js';

/** @typedef {import('./slots.js').Fill} Fill */
/** @typedef {{ id: string, w: number, key: string|null, tier: number|null, grade: number|null, e: number|null, grade_only: boolean, stat: string }} SlotTier */

/** A key's tier and grade as the assembly reads them: the material registry's tier (a key the registry has no row for
 *  - a potion's water, a salve's tallow - is tier 1), the grade off the key. Null for a key no grade law spells. */
export function slotUnitOf(/** @type {unknown} */ key) {
  const p = parseGradedKey(key);
  if (!p) return null;
  const m = material(p.key);
  return { key: /** @type {string} */ (key), tier: m?.tier ?? 1, grade: p.grade ?? DEFAULT_GRADE };
}
/** Every slot of a family with what fills it and its effective tier; an empty slot carries null. */
export function effectiveTiers(/** @type {string|null} */ family, /** @type {Fill|null} */ fill) {
  /** @type {SlotTier[]} */
  const out = [];
  for (const s of slotsOf(family) ?? []) {
    const unit = fill?.[s.id] ? slotUnitOf(fill[s.id].key) : null;
    out.push({ id: s.id, w: s.w, key: unit?.key ?? null, tier: unit?.tier ?? null, grade: unit?.grade ?? null, grade_only: s.grade_only, stat: s.stat,
      e: unit ? slotEffectiveTier(s.grade_only ? SLOT_CAP : unit.tier, unit.grade) : null });
  }
  return out;
}
/** THE WEIGHTED TIER A of a fill: the mean of the filled slots' effective tiers by weight; 0 for nothing filled. */
export function assemblyTier(/** @type {string|null} */ family, /** @type {Fill|null} */ fill) {
  let sum = 0, wt = 0;
  for (const s of effectiveTiers(family, fill)) if (s.e != null) { sum += s.w * s.e; wt += s.w; }
  return wt > 0 ? sum / wt : 0;
}
/** The heaviest FILLED slot - what a burn below Fine costs. */
export const heaviestSlot = (/** @type {string|null} */ family, /** @type {Fill|null} */ fill) =>
  effectiveTiers(family, fill).filter((s) => s.e != null).reduce((/** @type {SlotTier|null} */ best, s) => (!best || s.w > best.w ? s : best), null)?.id ?? null;
/** The lower of two rungs on the craftable ladder (null = no cap). */
export function lowerRung(/** @type {string|null} */ a, /** @type {string|null} */ b) {
  if (a == null) return b;
  if (b == null) return a;
  return CRAFTABLE_TIERS.indexOf(a) <= CRAFTABLE_TIERS.indexOf(b) ? a : b;
}
/**
 * THE ASSEMBLE LAW. `family` the pattern's, `fill` the units in its slots, `station` the station id the craft stands
 * at, `G` the work grade the service rolled (0..4), `spec` C3's specialisation ceiling (a rung id, or null). Answers
 * every ceiling and the rung they meet at.
 * @param {{ family: string|null, fill: Fill|null, station?: string|null, G?: number, spec?: string|null }} craft
 */
export function assemble({ family, fill, station = 'hand', G = 1, spec = null }) {
  const slots = effectiveTiers(family, fill);
  const A = assemblyTier(family, fill);
  const ceilings = {
    material: materialCeiling(A),
    station: stationCeiling(station) ?? CRAFTABLE_TIERS[0],
    grade: gradeCeiling(G),
    spec: CRAFTABLE_TIERS.includes(/** @type {string} */ (spec)) ? spec : null,
  };
  const rung = /** @type {string} */ (lowerRung(lowerRung(lowerRung(ceilings.material, ceilings.station), ceilings.grade), ceilings.spec));
  return { A: Math.round(A * 1e6) / 1e6, slots, ceilings, rung };
}
