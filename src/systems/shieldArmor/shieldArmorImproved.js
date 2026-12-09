// SHIELD ARMOR IMPROVED 1.0 (Harbinger451, vendor/shield-armor-improved). The mod swaps every vanilla shield
// for a copy whose GetShieldArmorValue adds a material modifier to the size's base (ShieldArmorImproved.cs
// ShieldArmorImprovedArmorValue); the port reads the same table on the one shield arm of GetMaterialArmorValue
// (armorMaterials.js itemArmorValue) while the pack's switch is on, so no item is replaced and a save with the
// switch off keeps DFU's material-blind 1..4.
import { ARMOR_MATERIAL, registerShieldArmorValue, SHIELD_VALUES } from '../armorMaterials.js';
import { modSettingIfDeclared } from '../modSettings.js';

export const SHIELD_ARMOR_IMPROVED_VENDOR = 'shield-armor-improved';
// The switch is the pack's (pack.json -> modSettings.js packModRows); a reader that never read the packs (node, the
// account service) has no row and so never turns the table on.
let _forced = null;
export const shieldArmorImprovedOn = () => _forced ?? (modSettingIfDeclared(SHIELD_ARMOR_IMPROVED_VENDOR, 'Enabled') === true);
/** Tests: the switch, where no pack.json was read. */
export function _setShieldArmorImprovedForTests(on) { _forced = on == null ? null : !!on; }

/** ShieldArmorImprovedArmorValue's first switch over nativeMaterialValue: steel and silver share 3, mithril and
 *  adamantium 6; leather, Chain2 (0x0103) and anything else take the default 0. */
export const SHIELD_MATERIAL_MODIFIER = Object.freeze(new Map([
  [ARMOR_MATERIAL.Chain, 1], [ARMOR_MATERIAL.Iron, 2], [ARMOR_MATERIAL.Steel, 3], [ARMOR_MATERIAL.Silver, 3],
  [ARMOR_MATERIAL.Elven, 4], [ARMOR_MATERIAL.Dwarven, 5], [ARMOR_MATERIAL.Mithril, 6], [ARMOR_MATERIAL.Adamantium, 6],
  [ARMOR_MATERIAL.Ebony, 7], [ARMOR_MATERIAL.Orcish, 8], [ARMOR_MATERIAL.Daedric, 9],
]));

/** The second switch: Buckler 1 + m, Round 2 + m, Kite 3 + m, Tower 4 + m; another template 0. */
export function shieldArmorImprovedValue(templateIndex, material) {
  const base = SHIELD_VALUES.get(templateIndex);
  if (base == null) return 0;
  return base + (SHIELD_MATERIAL_MODIFIER.get(material) ?? 0);
}

registerShieldArmorValue((item) => (shieldArmorImprovedOn() ? shieldArmorImprovedValue(item.templateIndex, item.material ?? ARMOR_MATERIAL.Leather) : null));
