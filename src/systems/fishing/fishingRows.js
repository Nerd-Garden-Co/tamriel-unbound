// @ts-check
// M2-6 (MODS2-PLAN row M2-6): Fishing Framework 1.0's three rows (RosyTheRascal, Nexus 1224) - the Old
// Rod, the Good Rod the IL calls premium, and the stackable Fish Bait - out of the vendored ItemTemplates.json, registered
// at import on ItemGroups.UselessItems2 as RegisterCustomItem(9420-9422, 9) does [IL_0434]. The mod's two keys are
// keybinds (P: the player's controls, inputActions.js rows reported); its on/off is a ruleset row (G). The file's two other rows
// re-price Climates & Calories' Raw Fish and Cooked Fish; the port's survival rows are an overhaul of that mod with its
// author's leave (survival/items.js), so those two are carried here as data and never applied.
import ROWS from '../../../vendor/fishing-framework/ItemTemplates.json' with { type: 'json' };
import { registerCustomTemplates, setItemFields, mintCondition } from '../item/itemTemplates.js';
import { tune } from './fishingTunables.js';

export const FISHING_VENDOR = 'fishing-framework';
export const FISHING_GROUP = 'UselessItems2';
export const ROD = Object.freeze({ Old: 9420, Good: 9421, Bait: 9422 });
export const FISHING_TEMPLATE_INDICES = Object.freeze([ROD.Old, ROD.Good, ROD.Bait]);
/** The rows as the bundle wrote them; the bait stacks (FishBait.IsStackable [IL_1f5c]), the rods never. */
export const FISHING_TEMPLATES = Object.freeze(ROWS.filter((r) => r.index >= ROD.Old).map((r) => Object.freeze({ ...r, stackable: r.index === ROD.Bait })));
/** The mod's patches to 535 and 536 - carried, not applied (the header). */
export const FISHING_FOOD_PATCHES = Object.freeze(ROWS.filter((r) => r.index < ROD.Old).map((r) => Object.freeze({ ...r })));
registerCustomTemplates(FISHING_TEMPLATES);

let _forced = null;
/** The switch: the ruleset's fishing.enabled row, a test's override first. */
export const fishingOn = () => _forced ?? (tune('fishing.enabled') === 1);
export function _setFishingForTests(on) { _forced = on == null ? null : !!on; }

/** The shelf: the three on UselessItems2 while the mod is on (CSA-H's one table). */
export const fishingCustomItemsForGroup = (group) => (fishingOn() && group === FISHING_GROUP ? [...FISHING_TEMPLATE_INDICES] : []);

export const isOldRod = (item) => !!item && item.templateIndex === ROD.Old;
export const isPremiumRod = (item) => !!item && item.templateIndex === ROD.Good;
export const isFishingRod = (item) => isOldRod(item) || isPremiumRod(item);
export const isFishBait = (item) => !!item && item.templateIndex === ROD.Bait;

/** Mint one of the three: the row's condition, a stack for the bait. */
export const createFishingItem = (templateIndex, stackCount = 1) =>
  mintCondition(setItemFields({ group: FISHING_GROUP, templateIndex, material: 0, flags: 0, variant: 0, message: 0, stackCount: templateIndex === ROD.Bait ? Math.max(1, stackCount) : 1 }));

/** What a collection holds of the mod's, as Update reads it every frame [IL_0f94]: the two rods by presence, the bait by count. */
export function fishingKit(items) {
  const list = items ?? [];
  return {
    oldRod: list.some(isOldRod),
    premiumRod: list.some(isPremiumRod),
    baitCount: list.filter(isFishBait).reduce((n, i) => n + Math.max(1, i.stackCount ?? 1), 0),
  };
}
