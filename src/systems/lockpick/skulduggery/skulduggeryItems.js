// @ts-check
// M2-9: SKULDUGGERY - THE FIVE TOOLS, off the IL (vendor/skulduggery/il/). ThiefOverhaul.Init registers each as a
// custom item of no group (RegisterCustomItem(546, -1, ...)), created as (MiscItems 27, template): ItemLockpicks 546
// on a ring slot (GetFirstSlot(Ring0, Ring1), equip sound 418), ItemMark 547 on a mark slot (8, 9; 381),
// ItemBracelet 543 on a bracelet slot (2, 3; 383), ItemRope 544 on a bracer slot (6, 7; 381), ItemPebbles 545 on
// Crystal0 (10, 10; 381). ThiefEffects' tail (IL_10c5): +20 Lockpicking with the Lockpicks on either ring slot,
// +20 Streetwise with the Mark on a mark slot, +20 Pickpocket with the Bracelet on a bracelet slot, +20 Climbing with
// the Rope on a bracer slot, +20 Stealth with the Pebbles on a crystal slot - MergeDirectSkillMods each round. The
// fence (FenceWindow.GetThiefItems) stocks one of each.
import THIEF_ITEMS_JSON from '../../../../vendor/skulduggery/ItemTemplates.json' with { type: 'json' };
import { registerCustomTemplates, setItemFields, mintCondition } from '../../item/itemTemplates.js';
import { SKILLS } from '../../skills.js';
import { EQUIP_SLOTS } from '../../equip.js';
import { tune } from './skulduggeryTunables.js';

export const THIEF_ITEM_TEMPLATES = Object.freeze(THIEF_ITEMS_JSON.map((t) => Object.freeze({ ...t })));
registerCustomTemplates(THIEF_ITEM_TEMPLATES);
export const THIEF_ITEMS_GROUP = 'MiscItems';
export const TI = Object.freeze({ Bracelet: 543, Rope: 544, Pebbles: 545, Lockpicks: 546, Mark: 547 });
export const THIEF_ITEM_INDICES = Object.freeze([546, 547, 543, 544, 545]);
/** The ruleset's skulduggery.tools.bonus row. */
export const thiefBonus = () => tune('skulduggery.tools.bonus');
/** Each tool: its two slots (GetFirstSlot's pair), its equip sound, the skill it serves. */
export const THIEF_TOOLS = Object.freeze({
  [TI.Lockpicks]: Object.freeze({ slots: [EQUIP_SLOTS.Ring0, EQUIP_SLOTS.Ring1], sound: 418, skill: SKILLS.Lockpicking }),
  [TI.Mark]: Object.freeze({ slots: [EQUIP_SLOTS.Mark0, EQUIP_SLOTS.Mark1], sound: 381, skill: SKILLS.Streetwise }),
  [TI.Bracelet]: Object.freeze({ slots: [EQUIP_SLOTS.Bracelet0, EQUIP_SLOTS.Bracelet1], sound: 383, skill: SKILLS.Pickpocket }),
  [TI.Rope]: Object.freeze({ slots: [EQUIP_SLOTS.Bracer0, EQUIP_SLOTS.Bracer1], sound: 381, skill: SKILLS.Climbing }),
  [TI.Pebbles]: Object.freeze({ slots: [EQUIP_SLOTS.Crystal0, EQUIP_SLOTS.Crystal0], sound: 381, skill: SKILLS.Stealth }),
});
export const isThiefItem = (item) => item?.group === THIEF_ITEMS_GROUP && THIEF_ITEM_INDICES.includes(item?.templateIndex);
export const thiefItemSlots = (item) => (isThiefItem(item) ? [...THIEF_TOOLS[item.templateIndex].slots] : null);
export const thiefItemSound = (item) => (isThiefItem(item) ? THIEF_TOOLS[item.templateIndex].sound : null);

export const createThiefItem = (templateIndex) => mintCondition(setItemFields({ group: THIEF_ITEMS_GROUP, templateIndex, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
/** GetThiefItems: the fence's five, in the IL's order. */
export const fenceThiefItems = () => THIEF_ITEM_INDICES.map(createThiefItem);

/** The skill mods the worn tools give: `equip` = the equip table (items by slot). */
export function thiefToolBonuses(equip = []) {
  const out = {};
  for (const [template, tool] of Object.entries(THIEF_TOOLS)) {
    const worn = tool.slots.some((s) => equip?.[s]?.templateIndex === Number(template));
    out[tool.skill] = worn ? thiefBonus() : 0;
  }
  return out;
}
