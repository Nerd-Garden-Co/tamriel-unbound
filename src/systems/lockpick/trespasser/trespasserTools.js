// @ts-check
// M2-9: TRESPASSER - THE THIEVES' TOOLS, off the IL (vendor/trespasser/il/). ItemThievesTools 1340 (UselessItems2 9,
// Start IL_0318) on a ring slot (GetFirstSlot(Ring0, Ring1), equip sound 419). GetTools (IL_1df0): the ring slots'
// item when it is the tools - or Skulduggery's Lockpicks (546) under the Compatibility setting - else an amulet
// slot's artifact of subtype 21 (the Skeleton's Key); null for none. GetToolsDamage (IL_1eac): ceil(lock x mod x
// (1 - Lockpicking / 100)).
import { registerCustomTemplates, setItemFields, mintCondition } from '../../item/itemTemplates.js';
import { EQUIP_SLOTS } from '../../equip.js';

/** vendor/trespasser/ItemTemplates.json's one row, restated: the shipped file ends its list with a trailing comma
 *  (DFU's reader forgives it; a strict JSON import cannot), and the vendored file stays byte for byte. */
export const THIEVES_TOOLS_TEMPLATES = Object.freeze([Object.freeze({
  index: 1340, name: "Thieves' Tools", baseWeight: 5, hitPoints: 100, capacityOrTarget: 0, basePrice: 200, enchantmentPoints: 0, rarity: 1, variants: 0, drawOrderOrEffect: 0,
  isBluntWeapon: false, isLiquid: false, isOneHanded: false, isIngredient: false, worldTextureArchive: 112399, worldTextureRecord: 0, playerTextureArchive: 112399, playerTextureRecord: 0,
})]);
registerCustomTemplates(THIEVES_TOOLS_TEMPLATES);
export const THIEVES_TOOLS_TEMPLATE = 1340;
export const THIEVES_TOOLS_GROUP = 'UselessItems2';
export const THIEVES_TOOLS_ARCHIVE = 112399;
export const THIEVES_TOOLS_SLOTS = Object.freeze([EQUIP_SLOTS.Ring0, EQUIP_SLOTS.Ring1]);
export const THIEVES_TOOLS_SOUND = 419;
export const SKULDUGGERY_LOCKPICKS = 546;
export const SKELETONS_KEY_SUBTYPE = 21;
export const NO_TOOLS_TEXT = "No Thieves' Tools equipped";
export const thievesToolsTextureUrl = () => new URL('../../../../vendor/trespasser/Textures/112399_0-0.png', import.meta.url).href;

export const isThievesTools = (item) => item?.templateIndex === THIEVES_TOOLS_TEMPLATE && item?.group === THIEVES_TOOLS_GROUP;
export const createThievesTools = () => mintCondition(setItemFields({ group: THIEVES_TOOLS_GROUP, templateIndex: THIEVES_TOOLS_TEMPLATE, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));

/** GetTools over the equip table: the ring slots first, then the amulets' Skeleton's Key. */
export function equippedTools(equip = [], { lockpickIsTool = false, artifactSubType = (/** @type {any} */ _item) => null } = {}) {
  for (const s of THIEVES_TOOLS_SLOTS) {
    const it = equip?.[s];
    if (!it) continue;
    if (it.templateIndex === THIEVES_TOOLS_TEMPLATE || (it.templateIndex === SKULDUGGERY_LOCKPICKS && lockpickIsTool)) return it;
  }
  for (const s of [EQUIP_SLOTS.Amulet0, EQUIP_SLOTS.Amulet1]) {
    const it = equip?.[s];
    if (it?.artifact && artifactSubType(it) === SKELETONS_KEY_SUBTYPE) return it;
  }
  return null;
}
/** GetToolsDamage. */
export const toolsDamage = (mod, lock, lockpicking) => Math.ceil((Number(lock) || 0) * (Number(mod) || 0) * (1 - (Number(lockpicking) || 0) / 100));
/** The tools worn down by `n`, never under 0; `{ broken }` when they reach it. */
export function wearTools(tools, n) {
  if (!tools) return { broken: false };
  tools.currentCondition = Math.max(0, (tools.currentCondition ?? tools.maxCondition ?? 0) - Math.max(0, n));
  return { broken: tools.currentCondition <= 0 };
}
