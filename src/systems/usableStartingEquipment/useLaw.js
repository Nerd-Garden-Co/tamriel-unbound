// @ts-check
// USABLE STARTING EQUIPMENT 1.0.5 (Ralzar, Nexus 232), the conversion
// law read off the compiled assembly (vendor/usable-starting-equipment/il/Usable_Starting_Equipment.il.txt; the bundle
// carries no C#). ConvertEquipment walks the bag once - every piece of armour, every weapon but the arrow - and each
// piece the career cannot use is made over into one it can, or let go: ConvertArmor / ConvertShield / ConvertWeapon
// decide, this file is those decisions as pure functions over a career and an item, and useConvert.js applies them.
// The mod's own slips are kept as read (a shield that changes at all is rebuilt as a LEATHER shield of its own type;
// a weapon of an allowed material is re-minted at its dye's metal) - the IL is the oracle.
import { weaponProficiencyFlag } from '../equip.js';
import { itemDyeColor } from '../item/itemDye.js';
import { isShieldTemplate } from '../armorMaterials.js';

/** DFCareer.MaterialFlags. */
export const MATERIAL_FLAGS = Object.freeze({ Iron: 1, Steel: 2, Silver: 4, Elven: 8, Dwarven: 16, Mithril: 32, Adamantium: 64, Ebony: 128, Orcish: 256, Daedric: 512 });
/** DFCareer.ArmorFlags. */
export const ARMOR_FLAGS = Object.freeze({ Leather: 1, Chain: 2, Plate: 4 });
/** DFCareer.ShieldFlags. */
export const SHIELD_FLAGS = Object.freeze({ Buckler: 1, Round: 2, Kite: 4, Tower: 8 });
export const ARROW_TEMPLATE = 131;
const ARMOR_CHAIN = 256, ARMOR_CHAIN2 = 259, ARMOR_PLATE = 512;
const BUCKLER = 109, ROUND_SHIELD = 110, KITE_SHIELD = 111;

export const isMaterialForbidden = (career, flag) => ((career?.forbiddenMaterialsFlags ?? 0) & flag) !== 0;
export const isArmorForbidden = (career, flag) => ((((career?.weaponArmorShieldsBitfield ?? 0) >>> 6) & 0x07) & flag) !== 0;
export const isShieldForbidden = (career, flag) => ((((career?.weaponArmorShieldsBitfield ?? 0) >>> 9) & 0x0f) & flag) !== 0;
export const forbiddenProficiencies = (career) => (career?.weaponArmorShieldsBitfield ?? 0) & 0x3f;

/** The MaterialFlags bit of an armour value: a plate metal's own, iron for leather, chain and anything else (IL_069e). */
export function armorMaterialFlag(native) {
  if (native > ARMOR_CHAIN && native !== ARMOR_CHAIN2) {
    const rank = native - ARMOR_PLATE;
    return rank >= 0 && rank <= 9 ? 1 << rank : 1;
  }
  return 1;
}
/** The ArmorFlags bit an armour value wears (IL_0671): leather at 0, chain at 256 / 259, plate for the rest. */
export const armorTypeFlag = (native) => (native === 0 ? ARMOR_FLAGS.Leather : native === ARMOR_CHAIN || native === ARMOR_CHAIN2 ? ARMOR_FLAGS.Chain : ARMOR_FLAGS.Plate);
/** The ShieldFlags bit of a shield template (IL_0ce6): buckler, round, kite, and tower for the rest. */
export const shieldTypeFlag = (templateIndex) => (templateIndex === BUCKLER ? SHIELD_FLAGS.Buckler : templateIndex === ROUND_SHIELD ? SHIELD_FLAGS.Round : templateIndex === KITE_SHIELD ? SHIELD_FLAGS.Kite : SHIELD_FLAGS.Tower);
/** The MaterialFlags bit of a weapon material 0..9; iron for anything else (IL_13e9). */
export const weaponMaterialFlag = (native) => (Number.isInteger(native) && native >= 0 && native <= 9 ? 1 << native : 1);

/** The plate metals below `flag`, dearest first, then chain and leather: the first the career allows, else null. The
 *  armour walk asks with its own chain/leather words (the piece's, IL_0623 / IL_0646), the shield walk with the
 *  career's (IL_0f6a). */
function fallArmorMaterial(career, flag, chainAllowed, leatherAllowed) {
  for (let rank = Math.log2(flag) - 1; rank >= 0; rank--) {
    if (!isMaterialForbidden(career, 1 << rank)) return ARMOR_PLATE + rank;
  }
  if (chainAllowed) return ARMOR_CHAIN;
  if (leatherAllowed) return 0;
  return null;
}

/** @typedef {{ kind: 'unchanged' } | { kind: 'notPossible' } | { kind: 'material', material: number } | { kind: 'leather' } | { kind: 'remint', material: number } | { kind: 'dye' }} Verdict */

/** ConvertArmor (IL_05b4-IL_0cc6) as a verdict over a piece that is not a shield. */
export function armorVerdict(career, item) {
  const native = item.material ?? 0;
  let newMat = native;
  const plateHit = isArmorForbidden(career, ARMOR_FLAGS.Plate) && native > ARMOR_CHAIN2;
  const chainHit = isArmorForbidden(career, ARMOR_FLAGS.Chain) && native > 0 && !plateHit;
  const leatherHit = isArmorForbidden(career, ARMOR_FLAGS.Leather) && native === 0 && !plateHit && !chainHit;
  const matFlag = armorMaterialFlag(native);
  const typeFlag = armorTypeFlag(native);
  if (isArmorForbidden(career, typeFlag)) {
    if (typeFlag === ARMOR_FLAGS.Chain) {
      if (!isArmorForbidden(career, ARMOR_FLAGS.Leather)) newMat = 0;
    } else if (typeFlag === ARMOR_FLAGS.Plate) {
      if (!isArmorForbidden(career, ARMOR_FLAGS.Chain)) newMat = ARMOR_CHAIN;
      else if (!isArmorForbidden(career, ARMOR_FLAGS.Leather)) newMat = 0;
    }
  } else if (isMaterialForbidden(career, matFlag)) {
    newMat = fallArmorMaterial(career, matFlag, !chainHit, !leatherHit) ?? newMat;
  }
  if (chainHit && (newMat === ARMOR_CHAIN || newMat === ARMOR_CHAIN2)) newMat = 0;
  if (leatherHit && newMat === 0) return { kind: 'notPossible' };
  if (newMat === native) return { kind: 'unchanged' };
  return { kind: 'material', material: newMat };
}

/** ConvertShield (IL_0cd4-IL_13af): the type and the material are each walked down, and ANY change rebuilds the
 *  shield as leather of its own template (the walk's answers are never read back - the mod's own slip, kept);
 *  no change and a type or material still forbidden is the shield let go. */
export function shieldVerdict(career, item) {
  const native = item.material ?? 0;
  const template = item.templateIndex;
  const typeFlag = shieldTypeFlag(template);
  const matFlag = armorMaterialFlag(native);
  let newTemplate = template;
  if (isShieldForbidden(career, typeFlag)) {
    if (typeFlag === SHIELD_FLAGS.Round) {
      if (!isShieldForbidden(career, SHIELD_FLAGS.Buckler)) newTemplate = BUCKLER;
    } else if (typeFlag === SHIELD_FLAGS.Kite) {
      if (!isShieldForbidden(career, SHIELD_FLAGS.Round)) newTemplate = ROUND_SHIELD;
      else if (!isShieldForbidden(career, SHIELD_FLAGS.Buckler)) newTemplate = BUCKLER;
    } else if (typeFlag === SHIELD_FLAGS.Tower) {
      if (!isShieldForbidden(career, SHIELD_FLAGS.Kite)) newTemplate = KITE_SHIELD;
      else if (!isShieldForbidden(career, SHIELD_FLAGS.Round)) newTemplate = ROUND_SHIELD;
      else if (!isShieldForbidden(career, SHIELD_FLAGS.Buckler)) newTemplate = BUCKLER;
    }
  }
  let newMat = native;
  if (isMaterialForbidden(career, matFlag)) {
    newMat = fallArmorMaterial(career, matFlag, !isArmorForbidden(career, ARMOR_FLAGS.Chain), !isArmorForbidden(career, ARMOR_FLAGS.Leather)) ?? newMat;
  }
  if (newMat !== native || newTemplate !== template) return { kind: 'leather' };
  if (isShieldForbidden(career, typeFlag) || isMaterialForbidden(career, matFlag)) return { kind: 'notPossible' };
  return { kind: 'unchanged' };
}

/** WrongWpnDyeCheck (IL_18f8-IL_1a52): the metal the weapon's dye names, re-minted at that metal when the career may
 *  hold it and at the weapon's own when it may not; a dye that names no metal re-mints the weapon at its own. */
export function weaponDyeMaterial(career, item) {
  const native = item.material ?? 0;
  const dye = itemDyeColor(item);
  let mat = native, flag = 1;
  if (dye === 15) mat = 0;
  else if (dye === 16) { mat = 1; flag = 2; }
  else if (dye >= 18 && dye <= 25) { mat = dye - 16; flag = 1 << mat; }
  return isMaterialForbidden(career, flag) ? native : mat;
}

/** ConvertWeapon (IL_13bc-IL_1792). */
export function weaponVerdict(career, item) {
  const native = item.material ?? 0;
  const matFlag = weaponMaterialFlag(native);
  const profHit = (weaponProficiencyFlag(item) & forbiddenProficiencies(career)) !== 0;
  let newMat = native;
  if (isMaterialForbidden(career, matFlag)) {
    for (let rank = Math.log2(matFlag) - 1; rank >= 0; rank--) {
      if (!isMaterialForbidden(career, 1 << rank)) { newMat = rank; break; }
    }
  }
  if (profHit) return { kind: 'notPossible' };
  if (isMaterialForbidden(career, matFlag)) {
    if (native === 0) return { kind: 'notPossible' };
    return { kind: 'material', material: newMat };
  }
  return { kind: 'remint', material: weaponDyeMaterial(career, item) };
}

/** Is the piece one ConvertEquipment walks (IL_038e-IL_03ab)? */
export const isWalked = (item) => !!item && (item.group === 'Armor' || (item.group === 'Weapons' && item.templateIndex !== ARROW_TEMPLATE));

/** ConvertEquipment's verdict for one walked piece: an enchanted piece only takes its material's dye back. */
export function verdictFor(career, item, { enchanted = false } = {}) {
  if (enchanted) return { kind: 'dye' };
  if (item.group === 'Armor') return isShieldTemplate(item.templateIndex) ? shieldVerdict(career, item) : armorVerdict(career, item);
  if (item.group === 'Weapons') return weaponVerdict(career, item);
  return { kind: 'unchanged' };
}
