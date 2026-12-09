// @ts-check
// MB-L3b: the Penwick Papers' switches as the port reads them - the pack's Enabled row and the 21 modsettings keys
// restated in modSettings.js (vendor/penwick-papers/modsettings.json; : every feature is a G key, the
// ruleset's; Mouse3/Mouse4/MinionSoundVolume the player's). A host that mounts the mod latches it for the game.
import { modSetting, modLatchedOn } from '../modSettings.js';

export const PENWICK_VENDOR = 'penwick-papers';

/** [Settings] fields -> the modsettings keys, Section.Name as the table declares them. */
export const PENWICK_KEYS = Object.freeze({
  EnableEnhancedInfo: 'Features.EnhancedInfo',
  EnableHerbalism: 'Features.Herbalism',
  EnableTrapping: 'Features.Trapping',
  EnableLockpickGame: 'Features.LockpickMiniGame',
  EnableBlinding: 'Features.DirtyTricks-Blinding',
  EnableChock: 'Features.DirtyTricks-Chock',
  EnableDiversion: 'Features.DirtyTricks-Diversion',
  EnableTheBoot: 'Features.DirtyTricks-TheBoot',
  EnablePeep: 'Features.DirtyTricks-Peep',
  Mouse3Mode: 'Features.Mouse3',
  Mouse4Mode: 'Features.Mouse4',
  AddItems: 'Features.AddItems',
  AddSpells: 'Features.AddSpells',
  AutoTeleportMinions: 'Options.TeleportMinions',
  MinionsRegenerate: 'Options.MinionsRegenerate',
  MinionVolume: 'Options.MinionSoundVolume',
  StartGameWithPotionOfSeeking: 'Options.StartGameWithPotionOfSeeking',
  EnableLootAdjustment: 'Options.LootAdjustment',
  RelaxFreeHandRestriction: 'Options.RelaxFreeHandRestriction',
  EnableGoverningAttributes: 'Advancement.GoverningAttributes',
  SkillPerLevel: 'Advancement.SkillPerLevel',
});

export const penwickOn = () => (modLatchedOn(PENWICK_VENDOR) ?? modSetting(PENWICK_VENDOR, 'Enabled')) === true;

/** A feature's switch, false while the pack is off. */
export function penwickFeature(field) {
  const key = PENWICK_KEYS[field];
  if (!key) throw new Error(`penwickFeature: ${field} is not a Penwick setting`);
  return penwickOn() && modSetting(PENWICK_VENDOR, key) === true;
}

/** A Penwick number or choice (0 / the mod's default while the pack is off). */
export function penwickSetting(field) {
  const key = PENWICK_KEYS[field];
  if (!key) throw new Error(`penwickSetting: ${field} is not a Penwick setting`);
  return modSetting(PENWICK_VENDOR, key);
}
