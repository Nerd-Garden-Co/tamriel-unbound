// @ts-check
// M2-5 ((a): "each player always gets offered the correct set of equipment before leaving the dungeon
// and each set of items comes with each quest"): THE STARTING SET of a class - the kit AssignStartingGear hands a new
// character (startingGear.js's tables: the class weapon and its metal, the archer's axe and arrows, a custom class's
// iron longsword) read through the mod's conversion law, so every piece is one the class can wield. A kit weapon
// whose skill the class forbids has no conversion in the mod (WpnNotPossible lets it go): the set then carries the
// port's own stand-in, the first weapon of FALLBACK whose skill the class allows, at iron. tools/usableStartingSets.mjs
// writes the eighteen classic sets off ARENA2's CLASS*.CFG through this law into the pack's StartingSets.json;
// startingSets.js reads them back and computes a custom class's live.
import { STARTING_WEAPON_BY_CLASS, STARTING_MATERIAL_BY_CLASS, ARCHER_CLASS_INDEX, ARCHER_ARROWS } from '../startingGear.js';
import { weaponVerdict, ARROW_TEMPLATE } from './useLaw.js';
import { weaponOfMaterial } from '../../combat/enemyEquipment.js';
import { weaponDyeColor } from '../../characters/weapons.js';

const LONGSWORD = 120, BATTLE_AXE = 127;
/** The stand-ins, skill by skill in the order they are tried: the plainest weapon of each proficiency at iron. */
export const FALLBACK = Object.freeze([
  Object.freeze(['ShortBlade', 113]), Object.freeze(['LongBlade', 120]), Object.freeze(['BluntWeapon', 124]),
  Object.freeze(['Axe', 128]), Object.freeze(['Archery', 129]),
]);

/** @typedef {{ group: 'Weapons', templateIndex: number, material: number, stackCount?: number }} SetRow */

/** The weapon rows AssignStartingGear hands the class (ItemHelper.cs:1308-1344) - the port's own kit, in its order. */
export function kitRowsFor(classIndex, isCustom = false) {
  /** @type {SetRow[]} */
  const rows = [];
  if (isCustom) { rows.push({ group: 'Weapons', templateIndex: LONGSWORD, material: 0 }); return rows; }
  const i = Math.max(0, Math.min(STARTING_WEAPON_BY_CLASS.length - 1, classIndex | 0));
  rows.push({ group: 'Weapons', templateIndex: STARTING_WEAPON_BY_CLASS[i], material: STARTING_MATERIAL_BY_CLASS[i] });
  if (i === ARCHER_CLASS_INDEX) rows.push({ group: 'Weapons', templateIndex: BATTLE_AXE, material: 1 }, { group: 'Weapons', templateIndex: ARROW_TEMPLATE, material: 0, stackCount: ARCHER_ARROWS });
  return rows;
}

/** A row as the bag would hold it, for the law to read (CreateWeapon's mint, the metal's dye).
 *  @param {{ templateIndex: number, material: number }} row */
export function rowItem(row) {
  const it = weaponOfMaterial(row.templateIndex, row.material);
  it.dyeColor = weaponDyeColor(row.material);
  return it;
}

/** The stand-in for a kit weapon the class may not wield: the first of `fallback` whose skill the class allows,
 *  at iron; null when it forbids every one. */
export function fallbackRowFor(career, fallback = FALLBACK) {
  for (const [, t] of fallback) {
    const templateIndex = Number(t);
    if (weaponVerdict(career, rowItem({ templateIndex, material: 0 })).kind !== 'notPossible') return /** @type {SetRow} */ ({ group: 'Weapons', templateIndex, material: 0 });
  }
  return null;
}

/** The class's set: its kit rows through the law - a converted row at its new metal, a row let go replaced by the
 *  stand-in (or dropped when there is none); the arrow is never walked and rides as it is. */
export function usableSetFor(career, classIndex, isCustom = false, fallback = FALLBACK) {
  /** @type {SetRow[]} */
  const out = [];
  for (const row of kitRowsFor(classIndex, isCustom)) {
    if (row.templateIndex === ARROW_TEMPLATE) { out.push({ ...row }); continue; }
    const v = weaponVerdict(career, rowItem(row));
    if (v.kind === 'notPossible') { const fb = fallbackRowFor(career, fallback); if (fb) out.push(fb); }
    else if (v.kind === 'material' || v.kind === 'remint') out.push({ ...row, material: v.material });
    else out.push({ ...row });
  }
  return out;
}
