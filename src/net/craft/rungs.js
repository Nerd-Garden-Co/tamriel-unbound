// @ts-check
// THE RUNG TABLE - what each of the
// four crafted-only rungs (Fine, Superior, Masterwork, Exquisite) does to every stat family a piece carries, and the
// found four's condition and weight when a hand mints them. The owner's rule this serves: "crafted items should always
// end up with better stats at higher levels than gear found or given by large events" - so every number here stands
// ABOVE the found ladder's ceiling by `margin` at Fine and climbs with k, and statLaw.js proves it per template.
//
// Stat families and where each number lands:
//   mult        a rung's LINE power - the fold multiplies a rung piece's lines by it (lootRarity.js affixFold /
//               affixWeaponDamage); the line's STORED value stays at the found ceiling so validAffix and the item law
//               hold as written
//   step        base damage: +step on the weapon's roll (RF1, the weapon-damage channel); to-hit's +step x 10 has no
//               channel yet (reported, S33)
//   armor       +armor on every body part the piece covers (RF1, the entity fold)
//   cond        maxCondition x cond (laid at the mint - applyRarity's rung arm reads it here)
//   weight      weight x weight (statLaw's mint, through unitWeightInKg)
//   points      a jewel's enchantment points x points (statLaw's mint)
//   lines_extra the lines past the signed Legendary record's - the slots' own kinds (statLaw)
//
// PURE and a LEAF: its own table and the ladder (a leaf). The ceilings a rung is reached THROUGH (material_ceiling,
// grade_ceiling, slot_cap) live in slots.js - this table never repeats them (R-C2's line).
import TABLE from './tables/craft_rungs.json' with { type: 'json' };
import { CRAFT_RUNGS, rungOf, isCraftRung, isFoundTier } from './ladder.js';

/** @typedef {{ k: number, mult: number, step: number, armor: number, cond: number, weight: number, points: number, lines_extra: number }} RungRow */
/** @typedef {{ cond: number, weight: number }} FoundRow */
/** @type {{ margin: number, line_cap: string, found: Record<string, FoundRow>, rungs: Record<string, RungRow>, found_ceiling: Record<string, number>,
 *   found_as_fill: { grade_by_rarity: Record<string, number>, metal_keys: string[], wood_keys: string[], wood_templates: number[], chain_key: string, leather_key: string, jewel_key: string, cloth_key: string },
 *   tunables: Record<string, string> }} */
const T = /** @type {any} */ (TABLE.CRAFT_RUNGS);

/** The least a rung stands above the found ceiling by, on every family it multiplies (`craft.rung.margin`). */
export const RUNG_MARGIN = T.margin;
/** The tier whose band tops a STORED line - the found ladder's widest (validAffix's cap); a rung's power past it is the fold's. */
export const LINE_CAP_TIER = T.line_cap;
/** The found four as a hand mints them: condition up, weight down, never past 1 either way (design 1). */
export const FOUND_MULTS = Object.freeze(Object.fromEntries(Object.entries(T.found).map(([k, v]) => [k, Object.freeze({ ...v })])));
/** The four rungs' rows, by id. */
export const RUNG_ROWS = Object.freeze(Object.fromEntries(Object.entries(T.rungs).map(([k, v]) => [k, Object.freeze({ ...v })])));
/** The found ladder's ceiling per affix id (AFFIX_RANGES' Legendary top, which every record is held under), the sigil's
 *  top band and the most lines a record carries - PINNED here so a server may raise one, never lower it (statLaw.js
 *  liveFoundCeiling recomputes it from the live laws and the test holds the two equal). */
export const FOUND_CEILING = Object.freeze({ ...T.found_ceiling });
/** The `craft.*` tunable each scalar answers to (the Rust twin declares the same names in tuo_tunables). */
export const RUNG_TUNABLES = Object.freeze({ ...T.tunables });
export { CRAFT_RUNGS, rungOf, isCraftRung };

/** A rung's row, or null for every found tier and every word off the ladder. */
export const rungRow = (/** @type {unknown} */ id) => (typeof id === 'string' && isCraftRung(id) ? RUNG_ROWS[id] ?? null : null);
/** A found tier's mint multipliers as a HAND mints it - null for a rung (its row carries its own) and for the three fixed tiers. */
export const foundMults = (/** @type {unknown} */ id) => (typeof id === 'string' && Object.hasOwn(FOUND_MULTS, id) ? FOUND_MULTS[id] : null);
/** The line multiplier the fold applies to a piece's lines: a rung's mult, 1 for anything else. */
export const rungLineMult = (/** @type {unknown} */ rarity) => rungRow(rarity)?.mult ?? 1;
/** A line's EFFECTIVE value on a piece - its stored value through the rung's mult, rounded up; a found piece's its own. */
export const rungLineValue = (/** @type {unknown} */ rarity, /** @type {number} */ value) => {
  const m = rungLineMult(rarity);
  return m === 1 ? value | 0 : Math.ceil((value | 0) * m);
};
/** A rung weapon's base-damage step, 0 for every other piece. */
export const rungDamageStep = (/** @type {unknown} */ rarity) => rungRow(rarity)?.step ?? 0;
/** A rung piece of armour's step on every part it covers, 0 for every other piece. */
export const rungArmorStep = (/** @type {unknown} */ rarity) => rungRow(rarity)?.armor ?? 0;
/** The condition multiplier a tier lays at the mint: a rung's, a found tier's as a hand mints it, 1 otherwise. */
export const mintCondMult = (/** @type {unknown} */ rarity) => rungRow(rarity)?.cond ?? foundMults(rarity)?.cond ?? 1;
/** The weight multiplier a tier lays at the mint. */
export const mintWeightMult = (/** @type {unknown} */ rarity) => rungRow(rarity)?.weight ?? foundMults(rarity)?.weight ?? 1;
/** A jewel's points multiplier at a rung, 1 otherwise. */
export const mintPointsMult = (/** @type {unknown} */ rarity) => rungRow(rarity)?.points ?? 1;
/** How many lines a rung carries past its signed record's. */
export const rungExtraLines = (/** @type {unknown} */ rarity) => rungRow(rarity)?.lines_extra ?? 0;
/** The ceiling the found ladder reaches on an affix id - the table's pin; 0 for a kind no found piece carries. */
export const foundCeilingOf = (/** @type {unknown} */ id) => (typeof id === 'string' && Object.hasOwn(FOUND_CEILING, id) ? FOUND_CEILING[id] : 0);
/** THE LINE A RUNG WRITES on an affix id: the found ceiling, stored as the cap tier's top (the fold lifts it by mult). */
export const rungLineTop = (/** @type {string} */ id) => foundCeilingOf(id);
/** A rung line's effective value - the ceiling through the rung's mult, what the fold reads. */
export const rungLineEffective = (/** @type {unknown} */ rarity, /** @type {string} */ id) => rungLineValue(rarity, rungLineTop(id));

// ─── FOUND GEAR AS A FILL (design 6: "found and event gear end as materials, never as the ceiling") ───

const F = T.found_as_fill;
/** The grade a found piece's rarity salvages to, as a slot fill (design 6's salvage table; a rung piece its slots' - 1). */
export const FOUND_FILL_GRADE = Object.freeze({ ...F.grade_by_rarity });
const ARMOR_CHAIN = 0x0100, ARMOR_PLATE = 0x0200;
/** The material key a found piece stands in a slot as: its DFU material's ingot (a bow's or staff's its wood's plank,
 *  chain Steel, leather Cured Leather), a jewel's the goldsmith's metal, a garment's linen. Null for a piece no slot takes. */
export function foundFillKey(/** @type {{ group?: string, templateIndex?: number, material?: number }|null} */ item) {
  if (!item || typeof item !== 'object') return null;
  const m = Number.isInteger(item.material) ? /** @type {number} */ (item.material) : 0;
  switch (item.group) {
    case 'Weapons': {
      if (F.wood_templates.includes(/** @type {number} */ (item.templateIndex))) return F.wood_keys[Math.max(0, Math.min(F.wood_keys.length - 1, m))] ?? null;
      return F.metal_keys[Math.max(0, Math.min(F.metal_keys.length - 1, m))] ?? null;
    }
    case 'Armor': {
      if (m >= ARMOR_PLATE) return F.metal_keys[Math.max(0, Math.min(F.metal_keys.length - 1, m - ARMOR_PLATE))] ?? null;
      if (m === ARMOR_CHAIN) return F.chain_key;
      return F.leather_key;
    }
    case 'Jewellery': return F.jewel_key;
    case 'MensClothing': case 'WomensClothing': return F.cloth_key;
    default: return null;
  }
}
/**
 * A FOUND PIECE AS A SLOT FILL: `{ key, grade, rarity }` - the bare material key its make stands for and the grade its
 * rarity salvages to (`ingot:daedric#4` for a Gilded piece) - or null for a piece no slot takes (a potion, a book).
 * The count is the slot's own (recipes.js lays it on): one piece fills one slot whole. This is how event gear FEEDS a
 * craft instead of out-ranking it: the Hourlock's gold is Flawless Daedric in a blade, never the blade's ceiling.
 * @param {{ group?: string, templateIndex?: number, material?: number, rarity?: string }|null} item
 */
export function foundAsFill(item) {
  const key = foundFillKey(item);
  if (!key) return null;
  const rarity = typeof item?.rarity === 'string' && (isFoundTier(item.rarity) || isCraftRung(item.rarity)) ? item.rarity : 'common';
  const grade = FOUND_FILL_GRADE[rarity] ?? 0;
  return { key, grade, rarity };
}
/** The graded Stores key a found fill is spent as (`ingot:daedric#4`; Plain is the bare key, grades.js's one spelling). */
export const foundFillKeyGraded = (/** @type {{ key: string, grade: number }} */ f) => (f.grade === 1 ? f.key : `${f.key}#${f.grade}`);
/** Every rung id in order with its row - the report's one-line-per-rung table. */
export const rungTable = () => CRAFT_RUNGS.map((id) => ({ id, ...RUNG_ROWS[id] }));
/** The one law every row must meet (held by test): mult >= 1 + margin and climbing, step/armor/lines climbing, cond >= found's top
 *  and climbing, weight <= found's least and falling, points >= 1 + margin. Answers the breaches, [] when none. */
export function rungTableFindings() {
  /** @type {string[]} */
  const out = [];
  const foundCond = Math.max(...Object.values(FOUND_MULTS).map((f) => f.cond));
  const foundWeight = Math.min(...Object.values(FOUND_MULTS).map((f) => f.weight));
  let prev = null;
  for (const id of CRAFT_RUNGS) {
    const r = RUNG_ROWS[id];
    if (!r) { out.push(`${id}: no row`); continue; }
    if (r.k !== rungOf(id)) out.push(`${id}: k is not the ladder's`);
    if (r.mult < 1 + RUNG_MARGIN) out.push(`${id}: mult under the margin`);
    if (r.points < 1 + RUNG_MARGIN) out.push(`${id}: points under the margin`);
    if (r.step < 1 || r.armor < 1 || r.lines_extra < 1) out.push(`${id}: a step of nothing`);
    if (r.cond < foundCond) out.push(`${id}: condition under the found top`);
    if (r.weight > foundWeight) out.push(`${id}: weight over the found least`);
    if (prev) {
      if (!(r.mult > prev.mult && r.step > prev.step && r.armor > prev.armor && r.cond > prev.cond && r.points > prev.points && r.lines_extra > prev.lines_extra && r.weight < prev.weight)) out.push(`${id}: not above the rung below`);
    }
    prev = r;
  }
  return out;
}
