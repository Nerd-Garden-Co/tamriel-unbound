// @ts-check
// THE STAT LAW - the owner's rule
// "crafted items should always end up with better stats at higher levels than gear found or given by large events",
// as one mint and one proof.
//
// THE MINT (`mintCrafted`): a crafted piece at rarity R over the template's base at its material:
//   found tiers (common..legendary, a hand may still mint them): every line at the TOP of its band (the roll picks
//     WHICH lines, never how good), the count at the band's top, a Legendary's record SIGNED (every line at the
//     Legendary top, `exalted` never set - the maker's mark is the sign), condition x FOUND_MULTS, weight x FOUND_MULTS
//   the four rungs (fine..exquisite): minted OVER a signed Legendary record of the piece's pool, padded to the found
//     ladder's most lines, then k more lines - the slots' own kinds (CRAFT_SLOTS `stat`) - every line at the found
//     ceiling; the rung's `mult` lifts them at the fold (lootRarity.js), its `step` and `armor` ride the RF1 channels,
//     its `cond`/`weight`/`points` are laid here and in applyRarity's rung arm. All of it deterministic from made.seed.
// THE PROOF (`sweepLaw`): every gear pattern x every level 1..60 x the eleven tiers - the found seven's best at the
//   level's material (RandomMaterial's reach; a fixed record at its own make) against the four rungs' mint: every stat
//   family >= the found ceiling, the per-line law on every line the piece carries. 0 violations is the pin (craft_c3.json).
import { seededRng } from '../../systems/wind/wind.js';
import { applyRarity, rarityEligible, rarityName, AFFIX_RANGES, AFFIX_COUNTS, AFFIX_KINDS, AFFIX_IDS, kindParams, affixesWorth, rareEnchantWorth, legendariesFor, validAffix, allLegendaries, isTechniqueAffix, lootRarityOn } from '../../systems/loot/lootRarity.js';
import { itemBaseValue, templateByIndex, setItemFields, mintCondition } from '../../systems/item/itemTemplates.js';
import { unitWeightInKg } from '../../systems/inventory.js';
import { weaponMaxDamage } from '../../characters/weapons.js';
import { WEAPON_MATERIAL_MODIFIER } from '../../combat/formulas.js';
import { MATERIALS_BY_MODIFIER, weaponOfMaterial, armorOfMaterial } from '../../combat/enemyEquipment.js';
import { itemArmorValue, ARMOR_MATERIAL } from '../../systems/armorMaterials.js';
import { AETHERIC_RECORDS, aethericMaterial } from '../../systems/aetheric.js';
import { GILDED_RECORDS } from '../../systems/gilded.js';
import { SIGIL_BANDS } from '../../systems/sigil/sigil.js';
import { garmentGroup, ARMOR_PLATE, ARMOR_CHAIN, ARMOR_LEATHER } from '../recipeLaw.js';
import { craftRecipeOf, CRAFT_RECIPES } from './recipes.js';
import { slotsOf } from './slots.js';
import { FOUND_TIERS, CRAFT_RUNGS, CRAFTABLE_TIERS, isCraftRung, isFoundTier } from './ladder.js';
import * as R from './rungs.js';

/** @typedef {{ pattern?: string|null, recipe?: string|null, fill?: Record<string, { key: string, n: number }>|null, rung: string|null, seed: number, maker?: string|null, marked?: boolean }} Made */
/** @typedef {{ damage: number, toHit: number, armor: number, cond: number, weight: number, points: number, lines: number, power: number, top: Record<string, number> }} Stats
 *  `lines` the number lines (a technique's and a gem's never counted), `power` their sum as shares of each kind's found
 *  ceiling, `top` the best effective value per kind */

const MATERIALS = 10;
/** The line kinds a group's lines may be, the technique's door-pass kind never among them. */
const groupKinds = (/** @type {any} */ item) => AFFIX_IDS.filter((id) => AFFIX_KINDS[id].groups.includes(item.group));
const lineKey = (/** @type {any} */ a) => (AFFIX_KINDS[a?.id]?.params ? `${a.id}:${a.param}` : a?.id);
/** A line's band top at a found tier (the Legendary top for the rungs' lines). */
const bandTop = (/** @type {string} */ id, /** @type {string} */ tier) => AFFIX_RANGES[id]?.[tier]?.[1] ?? AFFIX_RANGES[id]?.legendary?.[1] ?? 0;
/** A line's POWER as a share of its kind's found ceiling (+35% damage of 40 is 0.875): kinds of different scales summed
 *  honestly - a rung line is its mult, a found line never past 1. */
const share = (/** @type {string} */ id, /** @type {number} */ v) => { const c = R.foundCeilingOf(id); return c > 0 ? v / c : 0; };
const round3 = (/** @type {number} */ x) => Math.round(x * 1000) / 1000;

/** The kinds a fill's slots carry into the piece (design 3's `stat`), in slot order, those the group may carry alone. */
export function slotLineKinds(/** @type {string|null} */ family, /** @type {any} */ item) {
  const kinds = groupKinds(item);
  /** @type {string[]} */
  const out = [];
  for (const s of slotsOf(family) ?? []) if (kinds.includes(s.stat) && !out.includes(s.stat)) out.push(s.stat);
  return out;
}
/**
 * PICK `count` MORE LINES for a piece, deterministically: `prefer` first (the slots' kinds), then the group's numbers,
 * then its procs; no kind repeated, no param repeated for a kind with params (the param drawn on `rng`); every line at
 * `top(id)`. Answers the lines added (the piece's list is not touched).
 * @param {any} item @param {readonly any[]} carried @param {number} count @param {() => number} rng @param {(id: string) => number} top @param {readonly string[]} [prefer]
 */
export function pickLines(item, carried, count, rng, top, prefer = []) {
  const taken = new Set(carried.map(lineKey));
  const kinds = groupKinds(item);
  const order = [...prefer.filter((k) => kinds.includes(k)), ...kinds.filter((k) => !AFFIX_KINDS[k].proc && !prefer.includes(k)), ...kinds.filter((k) => AFFIX_KINDS[k].proc && !prefer.includes(k))];
  /** @type {any[]} */
  const out = [];
  for (const id of order) {
    if (out.length >= count) break;
    const k = AFFIX_KINDS[id];
    if (!k.params) {
      if (taken.has(id)) continue;
      taken.add(id);
      out.push({ id, value: top(id) });
      continue;
    }
    const free = (kindParams(id, item) ?? []).filter((p) => !taken.has(`${id}:${p}`));
    if (!free.length) continue;
    const param = free[Math.floor(rng() * free.length)];
    taken.add(`${id}:${param}`);
    out.push({ id, param, value: top(id) });
  }
  return out;
}
/** Every line of a list raised to its tier's band top - the roll picked WHICH, the law says how good. */
const atTop = (/** @type {any[]} */ lines, /** @type {string} */ tier) => lines.map((a) => ({ ...a, value: bandTop(a.id, tier) }));
/** A piece's worth as the ladder prices it: the base, its lines, a Rare's flavour. */
const priceOf = (/** @type {any} */ item) => itemBaseValue(item) + affixesWorth(item.affixes ?? [], item) + (item.rarity === 'rare' ? rareEnchantWorth(item) : 0);
/** Condition, weight and a jewel's points laid for a tier (the rung's or the found tier's mint multipliers). */
function layMults(/** @type {any} */ item, /** @type {string} */ tier, /** @type {{ cond?: boolean }} */ { cond = true } = {}) {
  const c = R.mintCondMult(tier), w = R.mintWeightMult(tier), p = R.mintPointsMult(tier);
  if (cond && c !== 1 && Number.isFinite(item.maxCondition)) { item.maxCondition = Math.max(1, Math.round(item.maxCondition * c)); item.currentCondition = item.maxCondition; }
  if (w !== 1) item.weightInKg = Math.round(unitWeightInKg({ ...item, weightInKg: undefined }) * w * 100) / 100;
  if (p !== 1 && item.group === 'Jewellery' && Number.isFinite(item.enchantmentPoints)) item.enchantmentPoints = Math.floor(item.enchantmentPoints * p);
}
/** SIGN a Legendary record onto the piece: the pool's pick on `rng`, every line at the Legendary top, never Exalted.
 *  A pool with no record answers a Rare (applyRarity's own fall), its lines at the Rare top, its count padded. */
function signRecord(/** @type {any} */ item, /** @type {() => number} */ rng, /** @type {readonly string[]} */ prefer) {
  applyRarity(item, 'legendary', rng, null);
  if (item.rarity === 'legendary') { item.affixes = atTop(item.affixes ?? [], 'legendary'); return 'legendary'; }
  if (item.rarity === 'rare') {
    const lines = atTop(item.affixes ?? [], 'rare');
    item.affixes = [...lines, ...pickLines(item, lines, AFFIX_COUNTS.rare[1] - lines.length, rng, (id) => bandTop(id, 'rare'), prefer)];
    item.name = rarityName(item, 'rare', item.affixes);
  }
  return item.rarity ?? null;
}
/**
 * THE MINT. `made` the craft act's answer (acts.js craftAct: pattern, rung, seed, maker, marked), `template` the base
 * piece as the template's own mint makes it at the fill's material (smithItems.js: weaponOfMaterial / armorOfMaterial /
 * jewelItem / garmentItem), mutated in place and answered. A piece the ladder takes no tier on (a tool, arrows, a
 * piece already enchanted) takes only its maker. The dice are drawn in one order the twin replays: the record pick
 * (or the found tier's roll), then each extra line's param.
 * @param {Made} made @param {any} template
 */
export function mintCrafted(made, template) {
  const item = template;
  if (!item || typeof item !== 'object') return item;
  const rung = typeof made?.rung === 'string' && CRAFTABLE_TIERS.includes(made.rung) ? made.rung : null;
  if (made?.maker) item.maker = made.maker;
  if (made?.marked === true) item.marked = true;
  if (!rung || !rarityEligible(item)) return item;
  const rng = seededRng((made.seed ?? 0) >>> 0);
  const family = craftRecipeOf(made.pattern)?.family ?? null;
  const prefer = slotLineKinds(family, item);
  if (rung === 'common') return item;
  if (rung === 'magic' || rung === 'rare') {
    applyRarity(item, rung, rng, null);
    const lines = atTop(item.affixes ?? [], rung);
    item.affixes = [...lines, ...pickLines(item, lines, AFFIX_COUNTS[rung][1] - lines.length, rng, (id) => bandTop(id, rung), prefer)];
    item.name = rarityName(item, rung, item.affixes);
    item.value = priceOf(item);
    layMults(item, rung);
    item.isIdentified = true;
    return item;
  }
  signRecord(item, rng, prefer);   // no item-law field for the sign: it IS a maker's mark on a record piece (pieceSigned)
  if (rung === 'legendary') {
    item.value = priceOf(item);
    layMults(item, rung);
    item.isIdentified = true;
    return item;
  }
  // a rung: the signed record padded to the found ladder's most lines, then k more - EVERY line at the found ceiling
  // (a pool with no record for the piece signed a Rare: its lines rise to the ceiling all the same - the rung's law)
  const lines = (item.affixes ?? []).map((a) => ({ ...a, value: R.rungLineTop(a.id) }));
  const want = R.foundCeilingOf('lines') + R.rungExtraLines(rung) - lines.length;
  item.affixes = [...lines, ...pickLines(item, lines, Math.max(0, want), rng, R.rungLineTop, prefer)];
  applyRarity(item, rung);   // the stamp, and the rung's condition from the table (lootRarity.js's rung arm)
  layMults(item, rung, { cond: false });
  item.value = priceOf(item);
  item.isIdentified = true;
  return item;
}
/** Whether a piece is a SIGNED record - a hand's Legendary (or a rung over one): a record, a maker, never Exalted. */
export const pieceSigned = (/** @type {any} */ item) => typeof item?.legendary === 'string' && typeof item.maker === 'string' && item.exalted !== true && (item.rarity === 'legendary' || isCraftRung(item.rarity));

// ─── THE READING: a piece's stat families, as combat will feel them ───

const numberLine = (/** @type {any} */ a) => validAffix(a) && !isTechniqueAffix(a) && a.gem == null;
/** A piece's stats by family - the rung's channels folded in (step on the roll, armor on the parts, mult on the lines). */
export function pieceStats(/** @type {any} */ item) {
  const m = Number.isInteger(item?.material) ? item.material : 0;
  const weapon = item?.group === 'Weapons';
  const wmm = weapon ? (WEAPON_MATERIAL_MODIFIER[m] ?? 0) : 0;
  const lines = (Array.isArray(item?.affixes) ? item.affixes : []).filter(numberLine);
  /** @type {Record<string, number>} */
  const top = {};
  let power = 0;
  for (const a of lines) { const v = R.rungLineValue(item.rarity, a.value); power += share(a.id, v); top[a.id] = Math.max(top[a.id] ?? 0, v); }
  return {
    damage: weapon ? weaponMaxDamage(item.templateIndex) + wmm + R.rungDamageStep(item.rarity) : 0,
    toHit: weapon ? (wmm + R.rungDamageStep(item.rarity)) * 10 : 0,
    armor: item?.group === 'Armor' ? itemArmorValue(item) + R.rungArmorStep(item.rarity) : 0,
    cond: item?.maxCondition ?? 0,
    weight: Math.round(unitWeightInKg(item) * 100) / 100,
    points: item?.group === 'Jewellery' ? (item.enchantmentPoints ?? 0) : 0,
    lines: lines.length, power: round3(power), top,
  };
}

// ─── THE FOUND CEILING, LIVE ──────────────────────────────────────────

/** The found ladder's ceiling per affix id as the LIVE laws make it: the Legendary band's top, every Aetheric and Gilded
 *  record's line of the id, the sigil's top band, the most lines any record carries. rungs.js FOUND_CEILING pins this
 *  (a server may raise a pin, never lower it - the test holds pin >= live and, in this tree, equal). */
export function liveFoundCeiling() {
  /** @type {Record<string, number>} */
  const out = {};
  for (const id of Object.keys(AFFIX_RANGES)) out[id] = AFFIX_RANGES[id].legendary[1];
  let lines = 0;
  for (const r of [...AETHERIC_RECORDS, ...GILDED_RECORDS, ...allLegendaries()]) {
    lines = Math.max(lines, r.affixes.length);
    for (const a of r.affixes) if (validAffix(a)) out[a.id] = Math.max(out[a.id] ?? 0, a.value);
  }
  out.sigil = SIGIL_BANDS.legendary[1];
  out.lines = lines;
  return out;
}
/** THE MATERIAL A FIND REACHES AT A LEVEL - RandomMaterial's best roll (enemyEquipment.js: Range(0, 256)'s top), DFU-verbatim. */
export function bestFoundMaterial(/** @type {number} */ level) {
  let lm = level - 10;
  lm *= lm >= 0 ? 2 : 4;
  let combined = Math.max(0, Math.min(256, lm + 255));
  let material = 0;
  while (material < MATERIALS - 1 && MATERIALS_BY_MODIFIER[material] < combined) combined -= MATERIALS_BY_MODIFIER[material++];
  return material;
}
/** The gear families the stat law covers - a piece the ladder takes a tier on. */
export const LAW_FAMILIES = Object.freeze(['blade', 'axe', 'hammer', 'pole', 'bow', 'plate', 'chain', 'leather', 'cloth', 'shield', 'jewel']);
/** The patterns the sweep walks: every recipe row of a law family. */
export const lawPatterns = () => CRAFT_RECIPES.filter((r) => r.family != null && LAW_FAMILIES.includes(r.family));
/** A pattern's base piece at a DFU material index (a plate's 0x0200 + m, chain and leather their own, a jewel's and a
 *  garment's none) - what the template's own mint makes before any tier. */
export function baseOf(/** @type {{ kind: string, templateIndex: number, family: string|null }} */ row, /** @type {number} */ m) {
  const ti = row.templateIndex;
  switch (row.kind) {
    case 'weapon': case 'staff': case 'bow': return weaponOfMaterial(ti, m);
    case 'plate': case 'shield': return armorOfMaterial(ti, ARMOR_PLATE + m);
    case 'chain': return armorOfMaterial(ti, ARMOR_CHAIN);
    case 'leather': return armorOfMaterial(ti, ARMOR_LEATHER);
    case 'jewel': return mintCondition(setItemFields({ group: 'Jewellery', templateIndex: ti, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1, enchantmentPoints: templateByIndex(ti)?.enchantmentPoints ?? 0 }));
    case 'garment': return mintCondition(setItemFields({ group: garmentGroup(ti), templateIndex: ti, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
    default: return null;
  }
}
/** The material a fixed record is minted at, for a template: the Aetheric's make, the Gilded's material; -1 for none. */
function recordMaterial(/** @type {any} */ r) {
  if (r.make != null) { const m = aethericMaterial(r); return r.group === 'Weapons' ? m : (m >= ARMOR_PLATE ? m - ARMOR_PLATE : 0); }
  return Number.isInteger(r.material) ? r.material : 0;
}
/** The best a FOUND piece of the pattern reaches, tier by tier, at the level's material (a fixed record at its own) -
 *  `{ tiers: { tier: Stats|null }, best: Stats, materials: number[] }`; `best` the max of every family (weight the least). */
export function foundBest(/** @type {{ kind: string, templateIndex: number, family: string|null }} */ row, /** @type {number} */ m) {
  const base = baseOf(row, m);
  if (!base) return null;
  const b = pieceStats(base);
  const group = base.group;
  const kinds = groupKinds(base);
  const topSum = (/** @type {string} */ tier, /** @type {number} */ count) => {
    const tops = kinds.filter((id) => !AFFIX_KINDS[id].proc).map((id) => share(id, bandTop(id, tier))).sort((x, y) => y - x);
    let n = 0;
    for (let i = 0; i < count; i++) n += tops[i] ?? tops[tops.length - 1] ?? 0;   // a kind with params repeats
    return n;
  };
  const procTop = (/** @type {string} */ tier) => Math.max(0, ...kinds.filter((id) => AFFIX_KINDS[id].proc).map((id) => share(id, bandTop(id, tier))));
  const topOf = (/** @type {string} */ tier) => Object.fromEntries(kinds.map((id) => [id, bandTop(id, tier)]));
  /** @type {Record<string, Stats|null>} */
  const tiers = {};
  tiers.common = { ...b, lines: 0, power: 0, top: {} };
  for (const t of ['magic', 'rare']) {
    const n = AFFIX_COUNTS[t][1];
    tiers[t] = { ...b, lines: n + 1, power: round3(topSum(t, n) + procTop(t)), top: topOf(t) };
  }
  const pool = legendariesFor(base);
  if (pool.length) {
    const richest = Math.max(...pool.map((r) => r.affixes.filter(numberLine).length));
    const sum = Math.max(...pool.map((r) => r.affixes.filter(numberLine).reduce((n, a) => n + share(a.id, a.value), 0)));
    const exalted = Math.max(0, ...kinds.map((id) => share(id, bandTop(id, 'legendary'))));
    tiers.legendary = { ...b, lines: richest + 1, power: round3(sum + exalted), top: topOf('legendary') };
  } else tiers.legendary = null;
  const materials = [m];
  /** @type {['aetheric'|'gilded', ReadonlyArray<unknown>][]} */
  const laddered = [['aetheric', AETHERIC_RECORDS], ['gilded', GILDED_RECORDS]];
  for (const [tier, records] of laddered) {
    const own = /** @type {any[]} */ (records).filter((r) => r.templateIndex === row.templateIndex && r.group === group);
    if (!own.length) { tiers[tier] = null; continue; }
    /** @type {Stats|null} */
    let best = null;
    for (const r of own) {
      const rm = recordMaterial(r);
      materials.push(rm);
      const rb = pieceStats(baseOf(row, rm) ?? base);
      const lines = r.affixes.filter(numberLine);
      /** @type {Record<string, number>} */
      const top = {};
      for (const a of lines) top[a.id] = Math.max(top[a.id] ?? 0, a.value);
      const s = { ...rb, lines: lines.length, power: round3(lines.reduce((n, a) => n + share(a.id, a.value), 0)), top };
      best = best ? maxStats(best, s) : s;
    }
    tiers[tier] = best;
  }
  tiers.artifact = null;   // DFU's own records - enchantments, no lines; their make is the piece's
  /** @type {Stats|null} */
  let best = null;
  for (const s of Object.values(tiers)) if (s) best = best ? maxStats(best, s) : s;
  return { tiers, best: /** @type {Stats} */ (best), materials };
}
/** The family-wise max of two stat readings (weight the least). */
export function maxStats(/** @type {Stats} */ a, /** @type {Stats} */ b) {
  /** @type {Record<string, number>} */
  const top = { ...a.top };
  for (const [id, v] of Object.entries(b.top)) top[id] = Math.max(top[id] ?? 0, v);
  return { damage: Math.max(a.damage, b.damage), toHit: Math.max(a.toHit, b.toHit), armor: Math.max(a.armor, b.armor), cond: Math.max(a.cond, b.cond), weight: Math.min(a.weight, b.weight),
    points: Math.max(a.points, b.points), lines: Math.max(a.lines, b.lines), power: Math.max(a.power, b.power), top };
}
/** THE LAW, ONE CASE: every family of `crafted` >= the found `ceiling` (weight <=), and every line the piece carries at
 *  or past the found ceiling of its kind. Answers the breaches as `family:crafted<found`, [] when the law holds. */
export function lawFindings(/** @type {Stats} */ crafted, /** @type {Stats} */ ceiling) {
  /** @type {string[]} */
  const out = [];
  for (const f of /** @type {const} */ (['damage', 'toHit', 'armor', 'cond', 'points', 'lines', 'power'])) if (crafted[f] < ceiling[f]) out.push(`${f}:${crafted[f]}<${ceiling[f]}`);
  if (crafted.weight > ceiling.weight) out.push(`weight:${crafted.weight}>${ceiling.weight}`);
  for (const [id, v] of Object.entries(crafted.top)) if (v < R.foundCeilingOf(id)) out.push(`line.${id}:${v}<${R.foundCeilingOf(id)}`);
  return out;
}
/** A rung's mint of a pattern at a material, on a fixed seed - the sweep's crafted side. */
export function craftedAt(/** @type {{ id: string, kind: string, templateIndex: number, family: string|null }} */ row, /** @type {number} */ m, /** @type {string} */ rung, /** @type {number} */ seed = 7) {
  const base = baseOf(row, m);
  return base ? mintCrafted({ pattern: row.id, rung, seed, maker: 'Sweep' }, base) : null;
}
/**
 * THE SWEEP - every law pattern x levels `from..to` x the eleven tiers: at each level the found seven's best (the
 * rolled tiers at RandomMaterial's reach, a fixed record at its own make), and each rung minted at the best material
 * among them. Answers `{ patterns, skipped, levels, cases, violations: [{ pattern, level, rung, findings }], ceilings:
 * { pattern: { material: Stats } } }` (a level's ceiling is its material's - bestFoundMaterial) - `skipped` the patterns
 * the ladder takes no tier on. 0 violations is the law.
 * @param {{ from?: number, to?: number, seed?: number, patterns?: readonly any[] }} [opts]
 */
export function sweepLaw({ from = 1, to = 60, seed = 7, patterns = lawPatterns() } = {}) {
  /** @type {{ pattern: string, level: number, rung: string, findings: string[] }[]} */
  const violations = [];
  /** @type {Record<string, Record<number, Stats>>} */
  const ceilings = {};   // pattern -> found material -> the ceiling at it
  let cases = 0;
  const rows = patterns.filter((r) => { const b = baseOf(r, 0); return b && rarityEligible(b); });
  const skipped = patterns.filter((r) => !rows.includes(r)).map((r) => r.id);
  for (const row of rows) {
    /** @type {Map<string, Stats>} */
    const craftedCache = new Map();
    /** @type {Map<number, ReturnType<typeof foundBest>>} */
    const foundCache = new Map();
    ceilings[row.id] = {};
    for (let level = from; level <= to; level++) {
      const m = bestFoundMaterial(level);
      let found = foundCache.get(m);
      if (!found) { found = foundBest(row, m); foundCache.set(m, found); }
      if (!found) continue;
      const M = Math.max(...found.materials);
      // weight is a per-material law (design 1: C.weight = F.weight x RUNG_WEIGHT at the same m): the found side is the
      // piece at the crafted's own make - a Gilded Ebony saber is lighter than a Daedric one by DFU's table, not by its tier
      const ceiling = { ...found.best, weight: pieceStats(/** @type {any} */ (baseOf(row, M))).weight };
      ceilings[row.id][m] = ceiling;   // keyed by the level's material - the pin's per-level row is materials[level] -> this
      for (const rung of CRAFT_RUNGS) {
        const key = `${M}:${rung}`;
        let stats = craftedCache.get(key);
        if (!stats) { const piece = craftedAt(row, M, rung, seed); stats = piece ? pieceStats(piece) : null; if (stats) craftedCache.set(key, stats); }
        if (!stats) continue;
        cases++;
        const findings = lawFindings(stats, ceiling);
        if (findings.length) violations.push({ pattern: row.id, level, rung, findings });
      }
    }
  }
  return { patterns: rows.length, skipped, levels: to - from + 1, cases, violations, ceilings };
}
/** The found-tier law (design 1's equality): a hand's mint at magic/rare/legendary beats the same found tier at the same
 *  material - lines at the top, condition up, weight down. Answers the breaches over every law pattern at `m`. */
export function handMintFindings(/** @type {number} */ m = 9, /** @type {number} */ seed = 7) {
  /** @type {{ pattern: string, tier: string, findings: string[] }[]} */
  const out = [];
  for (const row of lawPatterns()) {
    const found = foundBest(row, m);
    const base = baseOf(row, 0);
    if (!found || !base || !rarityEligible(base)) continue;
    for (const tier of ['magic', 'rare', 'legendary']) {
      const f = found.tiers[tier];
      const piece = craftedAt(row, m, tier, seed);
      if (!f || !piece || piece.rarity !== tier) continue;   // a pool with no record falls to Rare, as the drop does
      const s = pieceStats(piece);
      const findings = [];
      if (s.cond < f.cond) findings.push(`cond:${s.cond}<${f.cond}`);
      if (s.weight > f.weight) findings.push(`weight:${s.weight}>${f.weight}`);
      if (s.damage < f.damage) findings.push(`damage:${s.damage}<${f.damage}`);
      if (s.armor < f.armor) findings.push(`armor:${s.armor}<${f.armor}`);
      for (const a of piece.affixes ?? []) if (numberLine(a) && a.value < bandTop(a.id, tier)) findings.push(`line.${a.id}:${a.value}<${bandTop(a.id, tier)}`);
      if (findings.length) out.push({ pattern: row.id, tier, findings });
    }
  }
  return out;
}
export { FOUND_TIERS, CRAFT_RUNGS, isFoundTier, lootRarityOn };
