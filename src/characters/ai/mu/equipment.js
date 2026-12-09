// Monster University 1.0.0 - Equipment.cs off the IL. A class enemy no longer swings whatever happened to be first in
// its pack: it scores every weapon and every piece of armour it is allowed to wear and equips the best, and if it
// carries nothing close to its best melee skill it is given a weapon of that skill's family before the fight starts.
import { SKILL, SLOT, GROUP } from './tables.js';

/** Equipment::meleeWeaponSkills, in the mod's own insertion order; HandToHand doubles as "no weapon skill". [IL_0eea] */
export const MELEE_WEAPON_SKILLS = Object.freeze([SKILL.Axe, SKILL.BluntWeapon, SKILL.HandToHand, SKILL.LongBlade, SKILL.ShortBlade]);
/** The weapon each best-melee-skill is handed when it has nothing of its own. [IL_0bee switch] */
export const SKILL_WEAPON_TEMPLATE = Object.freeze(new Map([
  [SKILL.LongBlade, 118], [SKILL.HandToHand, 113], [SKILL.Axe, 127], [SKILL.BluntWeapon, 124],
]));
export const DEFAULT_WEAPON_TEMPLATE = 113;
/** The City Watch draws its material at level 1 rather than the player's. [IL_0be0] */
export const CITY_WATCH_ID = 146;
export const ARROW_TEMPLATE = 131;
/** The enchanted bonus and the worn-out penalty both weapon scores carry. [IL_0dc0, IL_0dd0] */
export const ENCHANTED_BONUS = 15;
export const WORN_CONDITION = 10;
export const WORN_PENALTY = -10;

const bit = (n) => 1 << (n & 31);

/** Equipment::CanEquip - condition, then the career's forbidden proficiencies, materials, shields and armours. [IL_0e10] */
export function canEquip(item, career) {
  if (!item) return false;
  if (item.currentCondition < 1) return false;
  if (item.itemGroup === GROUP.Weapons) {
    if ((item.weaponSkillUsed & (career.forbiddenProficiencies ?? 0)) !== 0) return false;
    if (item.templateIndex === ARROW_TEMPLATE) return false;
    if ((bit(item.nativeMaterialValue) & (career.forbiddenMaterials ?? 0)) !== 0) return false;
    return true;
  }
  if (item.itemGroup === GROUP.Armor) {
    if (item.isShield) {
      if ((bit(item.templateIndex - 109) & (career.forbiddenShields ?? 0)) !== 0) return false;
    } else if ((bit(item.nativeMaterialValue >> 8) & (career.forbiddenArmors ?? 0)) !== 0) return false;
    if ((item.nativeMaterialValue >> 8) === 2 && (bit(item.nativeMaterialValue & 255) & (career.forbiddenMaterials ?? 0)) !== 0) return false;
  }
  return true;
}

/** Equipment::GetWeaponValue - the skill behind it, five per material step, enchanted up, worn down. [IL_0d74] */
export function weaponValue(item, { skills, career }) {
  if (!item) return skills[SKILL.HandToHand] ?? 0;
  if (item.itemGroup !== GROUP.Weapons) return 0;
  if (!canEquip(item, career)) return 0;
  let v = (skills[item.weaponSkillId] ?? 0) + item.weaponMaterialModifier * 5;
  if (item.isEnchanted) v += ENCHANTED_BONUS;
  if (item.currentCondition < WORN_CONDITION) v += WORN_PENALTY;
  return v;
}

/** Equipment::GetArmorValue - the material's own armour value, enchanted up. [IL_0dd5] */
export function armorValue(item, { career }) {
  if (!item) return 0;
  if (!canEquip(item, career)) return 0;
  if (item.itemGroup !== GROUP.Armor) return 0;
  return item.materialArmorValue + (item.isEnchanted ? ENCHANTED_BONUS : 0);
}

/** Equipment::GetSlot - a bow is a left-hand thing, any other weapon a right-hand one. [IL_0d47] */
export function slotFor(item, equipSlotOf) {
  if (item.weaponSkillId === SKILL.Archery) return SLOT.LeftHand;
  if (item.itemGroup === GROUP.Weapons) return SLOT.RightHand;
  return equipSlotOf(item);
}

/** Equipment::ShouldEquip - true when the item beats what is in the slot it would take. [IL_0c5c] */
export function shouldEquip(item, view) {
  if (item.isEquipped) return false;
  if (!canEquip(item, view.career)) return false;
  const right = view.equipped(SLOT.RightHand) ?? null;
  const left = view.equipped(SLOT.LeftHand) ?? null;
  const twoHanded = right ? view.handsOf(right) === 2 : false;
  if (item.itemGroup === GROUP.Weapons) {
    if (item.weaponSkillId === SKILL.Archery) {
      if (twoHanded) return false;
      if (!left) return true;
      return weaponValue(item, view) > weaponValue(left, view);
    }
    return weaponValue(item, view) > weaponValue(right, view);
  }
  if (item.isShield) {
    if (twoHanded) return false;
    if (left && left.weaponSkillId === SKILL.Archery) return false;
    return armorValue(item, view) > armorValue(left, view);
  }
  if (item.itemGroup === GROUP.Armor) {
    const slot = slotFor(item, view.equipSlotOf);
    return armorValue(item, view) > armorValue(view.equipped(slot) ?? null, view);
  }
  return item.isEnchanted === true;
}

/** Equipment::EnsureHasSkilledWeapon - the best melee skill, and a weapon of its family if nothing is close. [IL_0afc] */
export function ensureHasSkilledWeapon({ skills, items, mobileId, playerLevel }) {
  let bestSkill = SKILL.HandToHand, bestValue = 0;
  for (const skill of MELEE_WEAPON_SKILLS) {
    const v = skills[skill] ?? 0;
    if (v > bestValue) { bestValue = v; bestSkill = skill; }
  }
  if (bestSkill === SKILL.HandToHand) return { unequip: SLOT.RightHand, give: null, bestSkill, bestValue };
  const threshold = bestValue - 10;
  const hasOne = items.some((it) => MELEE_WEAPON_SKILLS.includes(it.weaponSkillId) && (skills[it.weaponSkillId] ?? 0) >= threshold);
  if (hasOne) return { unequip: null, give: null, bestSkill, bestValue };
  return {
    unequip: null,
    give: {
      templateIndex: SKILL_WEAPON_TEMPLATE.get(bestSkill) ?? DEFAULT_WEAPON_TEMPLATE,
      materialLevel: mobileId === CITY_WATCH_ID ? 1 : playerLevel,
    },
    bestSkill,
    bestValue,
  };
}

/** Equipment::Adjust - the skilled-weapon pass, then every carried thing offered to its slot in pack order. [IL_0a64] */
export function adjustEquipment(view) {
  const ensured = ensureHasSkilledWeapon(view);
  const equips = [];
  for (const item of view.items) {
    if (!shouldEquip(item, view)) continue;
    const slot = slotFor(item, view.equipSlotOf);
    if (slot === -1 || slot === null || slot === undefined) continue;
    equips.push({ item, slot });
  }
  return { ensured, equips };
}
