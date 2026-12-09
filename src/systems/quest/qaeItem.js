// QAE-2: the two update-quest-item verbs Jay_H's packs say (48 lines across quest-pack-1, random-little-quests and
// the-tale-continues), over the port's item law. UpdateQuestItemMaterial.cs (`update-quest-item _x_ set-material
// <Material>`): a weapon takes a WeaponMaterialTypes NAME through ItemBuilder.ApplyWeaponMaterial, a piece of armor an
// ArmorMaterialTypes NAME through ApplyArmorSettings, `Leveled` rolls FormulaHelper.RandomMaterial / RandomArmorMaterial
// at the player's level; any other item, or a material of the wrong family, just completes. The ItemBuilder passes are
// restated over the item as it stands (SetItemPropertiesByMaterial multiplies the CURRENT value and condition, so a
// reward re-materialed after its mint compounds - DFU's own arithmetic, pinned); the paperdoll archive writes (the
// female weapon archive, the race's armor morphology) are the port's draw-time derivation (itemTemplates.js
// playerArchiveFor, armorMaterials.js armorArchive) and are not stored here. UpdateQuestItemAddEnchantment.cs
// (`update-quest-item _x_ add-enchantment type <T> [spell N]`): Helpers.AddEnchantmentToItem - up to ten powers
// (an eleventh THROWS, as the file does), the type's enum value 15 or lower, condition 1500, the value raised by the
// one power's worth (ItemBuilder's GetValueOfOneEnchantment switch - the port's legacyEnchantmentValue over the one
// entry; a cast-when's spell priced from the SPELLS.STD registry the mint reads, 0 where none stands).
import { ActionTemplate } from './actions.js';
import { Symbol as QuestSymbol } from './symbol.js';
import { parseInt as questParseInt } from './parseUtils.js';
import { WEAPON_MATERIALS, valueMultipliersByMaterial, conditionMultipliersByMaterial, weightForMaterial, weaponDyeColor } from '../../characters/weapons.js';
import { ARMOR_MATERIAL, clampArmorVariant } from '../armorMaterials.js';
import { armorDyeColor } from '../item/itemDye.js';
import { randomMaterial, randomArmorMaterial } from '../../combat/enemyEquipment.js';
import { templateByIndex, itemValueOf } from '../item/itemTemplates.js';
import { ENCHANTMENT_TYPES, MAGIC_ITEM_TYPES } from '../../formats/magicDef.js';
import { legacyEnchantmentValue } from '../enchantments.js';
import { spellRecordOfIndex, getMagicItemTemplates } from '../loot/loot.js';
import { firstMatch, playerOf } from './qaeCommon.js';

const SET_MATERIAL = /update-quest-item (?<anItem>[a-zA-Z0-9_.]+) set-material (?<material>\w+)/;
const ADD_ENCHANTMENT = Object.freeze([
  /update-quest-item (?<anItem>[a-zA-Z0-9_.]+) add-enchantment type (?<enchantmentType>\w+) spell (?<spellId>[+-]?\d+)/,
  /update-quest-item (?<anItem>[a-zA-Z0-9_.]+) add-enchantment type (?<enchantmentType>\w+)/,
]);
export const ENCHANTMENT_CONDITION = 1500;
export const MAX_ENCHANTMENTS = 10;
const LAST_SUPPORTED_ENCHANTMENT = 15;

const materialIndex = (table, m) => {
  const mult = table[m];
  if (mult === undefined) throw new Error(`Index was outside the bounds of the array. (material ${m})`);
  return mult;
};

/** SetItemPropertiesByMaterial (ItemBuilder.cs:647-655) over the item as it stands. */
export function setItemPropertiesByMaterial(it, material) {
  it.value = itemValueOf(it) * 3 * materialIndex(valueMultipliersByMaterial, material);
  it.weightInKg = weightForMaterial(templateByIndex(it.templateIndex)?.baseWeight ?? 0, material);
  it.maxCondition = Math.trunc(((it.maxCondition ?? 0) * materialIndex(conditionMultipliersByMaterial, material)) / 4);
  it.currentCondition = it.maxCondition;
}

/** ApplyWeaponMaterial (:408-418): the material, its properties, its dye. */
export function applyWeaponMaterial(it, material) {
  it.material = material;
  setItemPropertiesByMaterial(it, material);
  it.dyeColor = weaponDyeColor(material);
}

/** ApplyArmorMaterial (:488-511): leather halves the weight (integer quarter-kgs), chain doubles the value, plate takes
 *  the metal's properties; Chain2 and None take only the material and the dye. */
export function applyArmorMaterial(it, material) {
  it.material = material;
  if (material === ARMOR_MATERIAL.Leather) {
    const weight = it.weightInKg ?? templateByIndex(it.templateIndex)?.baseWeight ?? 0;   // SetItem's own stored weight where the port derives it
    it.weightInKg = Math.trunc(Math.trunc(weight * 4) / 2) / 4;
  } else if (material === ARMOR_MATERIAL.Chain) {
    it.value = itemValueOf(it) * 2;
  } else if (material >= ARMOR_MATERIAL.Iron) {
    setItemPropertiesByMaterial(it, material - ARMOR_MATERIAL.Iron);
  }
  it.dyeColor = armorDyeColor(material);
}

/** ApplyArmorSettings (:466-485) less its archive writes: the material, then SetVariant(0) under the material's clamps. */
export function applyArmorSettings(it, material, variant = 0) {
  applyArmorMaterial(it, material);
  const total = templateByIndex(it.templateIndex)?.variants ?? 0;
  if (variant >= 0 && variant < total) it.variant = clampArmorVariant(it.templateIndex, material, variant);
}

export class UpdateQuestItemMaterial extends ActionTemplate {
  static typeName = 'UpdateQuestItemMaterial';
  get saveShape() { return [['itemSymbol', 'sym'], ['material'], ['isWeaponMat'], ['isArmorMat'], ['isLeveled']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.itemSymbol = null; this.material = ''; this.isWeaponMat = false; this.isArmorMat = false; this.isLeveled = false;
  }
  get pattern() { return SET_MATERIAL; }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const anItem = m.groups.anItem ?? '';
    const material = m.groups.material ?? '';
    if (!anItem || !material) return null;
    const weaponMat = Object.hasOwn(WEAPON_MATERIALS, material);
    const armorMat = Object.hasOwn(ARMOR_MATERIAL, material);
    const leveled = material === 'Leveled';
    if (!(weaponMat || armorMat || leveled)) return null;
    const a = new UpdateQuestItemMaterial(parentQuest);
    a.itemSymbol = new QuestSymbol(anItem);
    a.material = material;
    a.isWeaponMat = weaponMat;
    a.isArmorMat = armorMat;
    a.isLeveled = leveled;
    return a;
  }
  update(_caller) {
    const item = this.parentQuest?.getItem?.(this.itemSymbol) ?? null;
    const it = item?.daggerfallUnityItem ?? null;
    if (!it) { this.setComplete(); return; }
    const hooks = this.parentQuest?.hooks;
    const level = playerOf(hooks)?.level ?? 1;
    const rolls = this.parentQuest?.rolls ?? Math.random;
    if (it.group === 'Weapons' && (this.isWeaponMat || this.isLeveled)) {
      applyWeaponMaterial(it, this.isLeveled ? randomMaterial(level, rolls) : WEAPON_MATERIALS[this.material]);
    } else if (it.group === 'Armor' && (this.isArmorMat || this.isLeveled)) {
      applyArmorSettings(it, this.isLeveled ? randomArmorMaterial(level, rolls) : ARMOR_MATERIAL[this.material]);
    }
    this.setComplete();
  }
}

/** Helpers.GetValueOfOneEnchantment: ItemBuilder's switch over one power (a None entry falls off its array). */
export function valueOfOneEnchantment(enchantment, spellOfIndex = spellRecordOfIndex) {
  if (enchantment.type === ENCHANTMENT_TYPES.None) throw new Error('Index was outside the bounds of the array. (enchantment None)');
  return legacyEnchantmentValue([enchantment], { spellOfIndex });
}

/** Helpers.AddEnchantmentToItem over the port's `enchantments` list. */
export function addEnchantmentToItem(it, enchantmentType, enchantmentParam, spellOfIndex = spellRecordOfIndex) {
  let overrideValue = false;
  if (!Array.isArray(it.enchantments)) { it.enchantments = []; overrideValue = true; }
  if (it.enchantments.length >= MAX_ENCHANTMENTS) throw new Error(`Can't apply more than ${MAX_ENCHANTMENTS} enchantments`);
  if (!Object.hasOwn(ENCHANTMENT_TYPES, enchantmentType)) throw new Error(`Enchantment type ${enchantmentType} doesn't exist`);
  const enchantment = { type: ENCHANTMENT_TYPES[enchantmentType], param: enchantmentParam };
  it.enchantments = [...it.enchantments.filter((e) => e && e.type !== ENCHANTMENT_TYPES.None), enchantment];
  it.maxCondition = ENCHANTMENT_CONDITION;
  it.currentCondition = ENCHANTMENT_CONDITION;
  const enchValue = valueOfOneEnchantment(enchantment, spellOfIndex);
  it.value = overrideValue ? enchValue : itemValueOf(it) + enchValue;
}

export class UpdateQuestItemAddEnchantment extends ActionTemplate {
  static typeName = 'UpdateQuestItemAddEnchantment';
  get saveShape() { return [['itemSymbol', 'sym'], ['enchantmentType'], ['spellId']]; }
  constructor(parentQuest) { super(parentQuest); this.itemSymbol = null; this.enchantmentType = ''; this.spellId = -1; }
  get pattern() { return ADD_ENCHANTMENT[1]; }
  test(source) { return firstMatch(ADD_ENCHANTMENT, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const anItem = m.groups.anItem ?? '';
    const enchantmentType = m.groups.enchantmentType ?? '';
    if (!anItem || !enchantmentType) return null;
    // (short)Parser.ParseInt: the C# narrows to 16 bits
    const spellId = m.groups.spellId != null && m.groups.spellId !== '' ? ((questParseInt(m.groups.spellId) << 16) >> 16) : -1;
    if (!Object.hasOwn(ENCHANTMENT_TYPES, enchantmentType)) return null;
    if (ENCHANTMENT_TYPES[enchantmentType] > LAST_SUPPORTED_ENCHANTMENT) return null;
    const a = new UpdateQuestItemAddEnchantment(parentQuest);
    a.itemSymbol = new QuestSymbol(anItem);
    a.enchantmentType = enchantmentType;
    a.spellId = spellId;
    return a;
  }
  update(_caller) {
    const item = this.parentQuest?.getItem?.(this.itemSymbol) ?? null;
    const it = item?.daggerfallUnityItem ?? null;
    if (!it) { this.setComplete(); return; }
    addEnchantmentToItem(it, this.enchantmentType, this.spellId);
    this.setComplete();
  }
}

export const qaeItemTemplates = () => [new UpdateQuestItemMaterial(null), new UpdateQuestItemAddEnchantment(null)];

// QUEST-3: UpdateQuestItemApplyMagicTemplate.cs - `update-quest-item _x_ apply-magic-template N` over
// Helpers.ApplyMagicTemplate: MAGIC.DEF's row of that index (none throws, as a row that is no RegularMagicItem does),
// its name replacing the item's, its enchantments but the None rows, the condition set to its uses - the value is
// NOT touched (the C# leaves it; the port's own mint overwrites it, this verb does not).
const APPLY_MAGIC = /update-quest-item (?<anItem>[a-zA-Z0-9_.]+) apply-magic-template (?<templateId>\d+)/;

export function applyMagicTemplate(it, templateIndex, templates = getMagicItemTemplates()) {
  const magicItem = (templates ?? []).find((t) => t.index === templateIndex) ?? null;
  if (!magicItem) throw new Error(`Item index ${templateIndex} does not exist!`);
  if (magicItem.type !== MAGIC_ITEM_TYPES.RegularMagicItem) throw new Error(`Item index ${templateIndex} is not a RegularMagicItem!`);
  it.name = magicItem.name;
  it.enchantments = magicItem.enchantments.filter((e) => e.type !== ENCHANTMENT_TYPES.None).map((e) => ({ type: e.type, param: e.param }));
  it.maxCondition = magicItem.uses;
  it.currentCondition = magicItem.uses;
  return it;
}

export class UpdateQuestItemApplyMagicTemplate extends ActionTemplate {
  static typeName = 'UpdateQuestItemApplyMagicTemplate';
  get saveShape() { return [['itemSymbol', 'sym'], ['templateId']]; }
  constructor(parentQuest) { super(parentQuest); this.itemSymbol = null; this.templateId = 0; }
  get pattern() { return APPLY_MAGIC; }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    if (!m.groups.anItem || m.groups.templateId == null || m.groups.templateId === '') { this.setComplete(); return null; }
    const a = new UpdateQuestItemApplyMagicTemplate(parentQuest);
    a.itemSymbol = new QuestSymbol(m.groups.anItem);
    a.templateId = questParseInt(m.groups.templateId);
    return a;
  }
  update(_caller) {
    const item = this.parentQuest?.getItem?.(this.itemSymbol) ?? null;
    const it = item?.daggerfallUnityItem ?? null;
    if (!it) { this.setComplete(); return; }
    applyMagicTemplate(it, this.templateId);
    this.setComplete();
  }
}

export const qaeMagicTemplateTemplates = () => [new UpdateQuestItemApplyMagicTemplate(null)];
