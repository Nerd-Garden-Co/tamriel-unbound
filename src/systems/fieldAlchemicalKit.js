// FIELD ALCHEMICAL KIT 1.12 (azimovhaas8, vendor/field-alchemical-kit; the law off the DLL's IL, il/). One
// item, template 901 in ItemHelper.RegisterCustomItem's group 21 (MetalIngredients - so an alchemist's shelf stocks
// it by DFU's own custom-item loop, rarity 4), whose registered use handler (LabItemLogic.UseFieldAlchemyKit,
// IL_032c) pushes a DaggerfallPotionMakerWindow while the kit holds together, and whose every mix
// (FieldPotionMixing.MixCauldron, IL_038c) wears it by ten until RSC 29's broken-item box closes the window.
import KIT_TEMPLATES_JSON from '../../vendor/field-alchemical-kit/ItemTemplates.json' with { type: 'json' };
import { registerCustomTemplates, registerItemUseHandler, registerCustomItemsForGroup, setItemFields, mintCondition } from './item/itemTemplates.js';
import { modSettingIfDeclared } from './modSettings.js';
import { addVendorTextures } from './textureReplacement.js';

export const FIELD_KIT_VENDOR = 'field-alchemical-kit';
export const FIELD_KIT_TEMPLATE = 901;
/// RegisterCustomItem(901, 21, ...): ItemGroups 21 is MetalIngredients, whatever the kit is.
export const FIELD_KIT_GROUP = 'MetalIngredients';
export const FIELD_KIT_TEXTURE_ARCHIVE = 901;
/// MixCauldron's `currentCondition - 10` (IL_039e); DurabilityLoss (10) is the same number by another road.
export const FIELD_KIT_MIX_WEAR = 10;
/// The RSC record the broken kit shows, with the item's macros, click anywhere to close (IL_03bf).
export const FIELD_KIT_BROKEN_TEXT_ID = 29;
/// LabItemLogic.UseItem's refusal (IL_02d3) - the DaggerfallUnityItem override, which DFU's ladder asks only after
/// the registered handler has answered, so it is the hotkey's word and never the pack's.
export const FIELD_KIT_ENEMY_TEXT = "Can't mix potions with enemies around.";

/** The one row, verbatim (ItemTemplates.json). */
export const FIELD_KIT_TEMPLATES = Object.freeze(KIT_TEMPLATES_JSON.map((t) => Object.freeze({ ...t })));
registerCustomTemplates(FIELD_KIT_TEMPLATES);

let _forced = null;
export const fieldAlchemicalKitOn = () => _forced ?? (modSettingIfDeclared(FIELD_KIT_VENDOR, 'Enabled') === true);
export function _setFieldAlchemicalKitForTests(on) { _forced = on == null ? null : !!on; }

/** GetCustomItemsForGroup's share: the kit on the MetalIngredients shelf while the switch is on. */
export const fieldKitCustomItemsForGroup = (group) => (group === FIELD_KIT_GROUP && fieldAlchemicalKitOn() ? [FIELD_KIT_TEMPLATE] : []);
registerCustomItemsForGroup(fieldKitCustomItemsForGroup);

export const isFieldKit = (item) => item?.templateIndex === FIELD_KIT_TEMPLATE;

/** ItemBuilder.CreateItem(MetalIngredients, 901) - a FieldAlchemyKit, never stackable (IsStackable false). */
export const createFieldAlchemyKit = () => mintCondition(setItemFields({ group: FIELD_KIT_GROUP, templateIndex: FIELD_KIT_TEMPLATE, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));

/** UseFieldAlchemyKit: a kit with condition left opens the maker; a broken one is handled and does nothing. */
export function useFieldAlchemyKit(item) {
  if (!fieldAlchemicalKitOn() || !isFieldKit(item)) return null;
  if ((item.currentCondition ?? 0) > 0) return { kind: 'potionMaker', item };
  return { kind: 'fieldKitBroken', item };
}

/** MixCauldron's tail: ten off the kit; under one it is broken, and the window shows RSC 29 and closes on the next
 *  mouse move. Answers whether it broke; the host shows the box and closes the maker. */
export function fieldKitMixWear(item) {
  item.currentCondition = (item.currentCondition ?? 0) - FIELD_KIT_MIX_WEAR;
  const broken = item.currentCondition < 1;
  return { broken, textId: broken ? FIELD_KIT_BROKEN_TEXT_ID : null };
}

/** The use the hotkey reaches by DaggerfallUnityItem.UseItem: refused with enemies near, else handled with nothing. */
export const fieldKitHotkeyUse = (enemiesNearby) => ({ kind: 'fieldKit', refused: !!enemiesNearby, text: enemiesNearby ? FIELD_KIT_ENEMY_TEXT : null });

export const fieldKitTextureUrl = () => new URL(`../../vendor/field-alchemical-kit/Textures/${FIELD_KIT_TEXTURE_ARCHIVE}_0-0.png`, import.meta.url).href;

let _installed = false;
/** Once, at the scene boot: the use handler and the author's picture on the texture door. */
export function installFieldAlchemicalKit({ fetchBytes = null } = {}) {
  if (_installed) return 0;
  _installed = true;
  const use = (item) => useFieldAlchemyKit(item);
  use.usable = () => fieldAlchemicalKitOn();
  registerItemUseHandler(FIELD_KIT_TEMPLATE, use);
  const load = fetchBytes ?? (async () => {
    const r = await fetch(fieldKitTextureUrl());
    if (!r.ok) throw new Error(`field-alchemical-kit ${FIELD_KIT_TEXTURE_ARCHIVE}: ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  });
  return addVendorTextures([{ archive: FIELD_KIT_TEXTURE_ARCHIVE, record: 0, frame: 0, standIn: true, lazy: true, fileName: `${FIELD_KIT_TEXTURE_ARCHIVE}_0-0`, load }]);
}
export function _resetFieldAlchemicalKitInstall() { _installed = false; }
