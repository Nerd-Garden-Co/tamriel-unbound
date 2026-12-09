// MB-L4c phase 3 - the equipment half of the spawn hook: the law (equipment.js) scores an ITEM VIEW the mod reads off
// DaggerfallUnityItem (its skill, its material modifiers, its enchantment, its shield-ness) and answers ACTS; this file
// builds the views off the port's items and lands the acts on the entity, as EnemyEntity.ItemEquipTable did - the
// right hand cleared, a weapon minted through ItemBuilder.CreateWeapon at RandomMaterial(level), each chosen piece
// put into its slot the way equipEnemy places (the slot takes the item, no sounds, no re-derived armour values).
import { ITEM_GROUPS } from '../../equipRules.js';
import { EQUIP_SLOTS } from '../../paperdoll/paperdoll.js';
import { weaponSkillUsed, weaponMaterialModifier } from '../../weapons.js';
import { isEnchanted } from '../../../systems/inventory.js';
import { isShieldTemplate, materialArmorValue } from '../../../systems/armorMaterials.js';
import { equipTableOf, getEquipSlot, getItemHands, unequipSlot, weaponProficiencyFlag } from '../../../systems/equip.js';
import { rriNativeMaterialValue } from '../../../systems/roleplayRealismItems/rriItems.js';
import { createWeapon, randomMaterial } from '../../../combat/enemyEquipment.js';

const groupNumber = (item) => (typeof item.group === 'string' ? (ITEM_GROUPS[item.group] ?? ITEM_GROUPS.None) : (item.group ?? ITEM_GROUPS.None));

/** One port item as the law's view; `raw` keeps the item for the slot and hands reads, `index` its place in the bag. */
export function muItemView(item, index = -1) {
  if (!item) return null;
  const group = groupNumber(item);
  const material = rriNativeMaterialValue(item);
  const skill = group === ITEM_GROUPS.Weapons ? weaponSkillUsed(item.templateIndex) : null;
  return {
    index, raw: item,
    itemGroup: group,
    templateIndex: item.templateIndex,
    currentCondition: item.currentCondition ?? item.maxCondition ?? 100,
    weaponSkillId: skill ?? -1,
    weaponSkillUsed: group === ITEM_GROUPS.Weapons ? weaponProficiencyFlag(item) : 0,
    nativeMaterialValue: material,
    weaponMaterialModifier: group === ITEM_GROUPS.Weapons ? weaponMaterialModifier(item.material ?? 0) : 0,
    materialArmorValue: group === ITEM_GROUPS.Armor && !isShieldTemplate(item.templateIndex) ? materialArmorValue(material) : 0,
    isEnchanted: isEnchanted(item),
    isShield: group === ITEM_GROUPS.Armor && isShieldTemplate(item.templateIndex),
    isEquipped: item.equipSlot != null && item.equipSlot !== EQUIP_SLOTS.None,
  };
}

/** The career's four forbidden masks the law reads, off the CFG bitfields the port's careers carry (equip.js isForbiddenEquip's split). */
export function muCareerMasks(career) {
  const wasb = career?.weaponArmorShieldsBitfield ?? 0;
  return { forbiddenArmors: (wasb >>> 6) & 0x07, forbiddenShields: (wasb >>> 9) & 0x0f, forbiddenProficiencies: wasb & 0x3f, forbiddenMaterials: career?.forbiddenMaterialsFlags ?? 0 };
}

/** The spawn hook's equipment deps: the bag as views, the slots' views, and the slot and hands reads over the raw items. */
export function muEquipDeps(entity, { playerLevel }) {
  const items = (entity.items ?? []).map((it, i) => muItemView(it, i));
  const slots = equipTableOf(entity);
  const viewOf = (raw) => items.find((v) => v.raw === raw) ?? muItemView(raw);
  return {
    items,
    equipped: (slot) => (slots[slot] ? viewOf(slots[slot]) : null),
    equipSlotOf: (v) => getEquipSlot(entity, v.raw),
    handsOf: (v) => getItemHands(v.raw),
    playerLevel,
  };
}

/** The item a `give` mints: ItemBuilder.CreateWeapon(template, FormulaHelper.RandomMaterial(level)). [IL_0c48-IL_0c5a] */
export const mintGivenWeapon = (give, rolls = Math.random) => createWeapon(give.templateIndex, randomMaterial(give.materialLevel, rolls), rolls);

/**
 * Lands the law's acts on the entity, in the IL's order: EnsureHasSkilledWeapon's one act (the right hand unequipped,
 * or a weapon given - added to the bag AND equipped, as the mod's `AddItem` + `EquipItem` do), then each chosen piece
 * into its slot. Answers what was done, for the host's record.
 */
export function applyMuEquipment(entity, equipment, { rolls = Math.random } = {}) {
  const done = { unequipped: null, given: null, equipped: [] };
  if (!equipment) return done;
  const slots = equipTableOf(entity);
  const { ensured, equips } = equipment;
  if (ensured?.unequip != null && slots[ensured.unequip]) {
    unequipSlot(entity, ensured.unequip);
    done.unequipped = ensured.unequip;
  }
  if (ensured?.give) {
    const item = mintGivenWeapon(ensured.give, rolls);
    entity.items = entity.items ?? [];
    entity.items.push(item);
    const slot = getEquipSlot(entity, item);
    if (slot !== EQUIP_SLOTS.None) slots[slot] = item;
    done.given = { templateIndex: item.templateIndex, material: item.material, slot };
  }
  for (const { item, slot } of equips ?? []) {
    const raw = item?.raw ?? item;
    if (!raw || slot == null || slot === EQUIP_SLOTS.None) continue;
    slots[slot] = raw;
    done.equipped.push({ index: item?.index ?? -1, slot });
  }
  return done;
}
