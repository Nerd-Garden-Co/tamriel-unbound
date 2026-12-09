// POTIONS OF ILLIAC BAY 1.13 (azimovhaas8, vendor/potions-iliac-bay; the law off the DLL's IL, il/). Twelve
// effect classes, each a vanilla effect under a "-Potion" key with ONE PotionRecipe (SetPotionProperties: the
// display key, the price, DefaultEffectSettings and the ingredient array off <PrivateImplementationDetails>), plus
// two effects of the mod's own: HealSpellPointsLogic (IncreaseMagicka(magnitude), the Renewal's) and
// RegenerateSpellPoints (an incumbent that IncreaseMagicka(magnitude)s every round, the Regeneration's). The
// recipes join the broker's dictionary (potions.js addPotionRecipes) while the pack's switch is on, so the mixers,
// the sellers' shelves and the loot piles (CreateRandomPotion over GetPotionRecipeKeys) all see them.
import { addPotionRecipes, potionRecipeKey } from './potions.js';
import { REGENERATE_SPELL_POINTS_KEY, HEAL_SPELL_POINTS_KEY } from './effects.js';
import { modSettingIfDeclared } from './modSettings.js';
import { localizedText } from './textManager.js';

export const POTIONS_ILIAC_BAY_VENDOR = 'potions-iliac-bay';
let _forced = null;
export const potionsIliacBayOn = () => _forced ?? (modSettingIfDeclared(POTIONS_ILIAC_BAY_VENDOR, 'Enabled') === true);
export function _setPotionsIliacBayForTests(on) { _forced = on == null ? null : !!on; }

/** PotionRecipe.DisplayName is GetLocalizedText(DisplayNameKey): the mod names each potion by a DFU text key it found
 *  - the spell group's for most, `Banishment`, `Arkay`, `magicka`, `regenerateHealth`, and the automap's building
 *  type for the Forge ("Weapon Smith") - so the port reads the same keys, with DFU's English under each. */
const row = (name, en, price, effect, ingredients, textureRecord, settings = undefined) => Object.freeze({
  name, price, effect, ingredients: Object.freeze([...ingredients].sort((a, b) => a - b)), textureRecord,
  ...(settings ? { settings } : {}),
  get displayName() { return localizedText(name, en); },
  vendor: POTIONS_ILIAC_BAY_VENDOR,
});

/** The twelve, in InitMod's registration order is not kept - the broker keys them by ingredients. Eleven of the
 *  twelve build settings with SetEffectMagnitude and DROP the result (the C# pops it, IL_0433 and its twins), so the
 *  recipe carries DefaultEffectSettings and the drink is a one-round, magnitude-one cast of the vanilla effect; the
 *  Magicka Regeneration keeps its 12-12 + 7-7 per level (IL_0a45 stloc), and the Renewal's `initobj` zeroes every
 *  other field before its 38-38 + 20-20 (IL_0b10). Pinned as the mod ships. */
export const ILIAC_BAY_RECIPES = Object.freeze([
  row('climbing', 'Climbing', 45, '28,255', [15, 44, 18], 14),                       // PotionOfAcrobat: Red Berries, Snake Venom, Red Rose; Climbing
  row('spellResistance', 'Spell Resistance', 60, '22,255', [45, 52, 13, 7], 2),      // PotionOfArcaneProtection
  row('comprehendLanguages', 'Comprehend Languages', 50, '44,255', [65, 19, 40], 34),  // PotionOfEmissary
  row('Banishment', 'Banishment', 75, '6,2', [36, 25, 53], 13),                     // PotionOfExorcism: Dispel Daedra
  row('exteriorAutomapBuildingTypeWeaponSmith', 'Weapon Smith', 45, '2,255', [50, 32, 70], 13),   // PotionOfForge: Create Item
  row('Arkay', 'Arkay', 65, '6,1', [29, 37, 26, 43], 33),                           // PotionOfHolyAura: Dispel Undead
  row('jumping', 'Jumping', 45, '27,255', [67, 68, 8], 14),                          // PotionOfJumping
  row('regenerate', 'Regenerate', 100, REGENERATE_SPELL_POINTS_KEY, [20, 11, 41, 66, 48], 2,
    { magnitudeBaseLow: 12, magnitudeBaseHigh: 12, magnitudeLevelBase: 7, magnitudeLevelHigh: 7 }),   // PotionOfMagickaRegeneration
  row('magicka', 'Magicka', 80, HEAL_SPELL_POINTS_KEY, [38, 35, 47, 73], 14,
    { durationBase: 0, durationMod: 0, durationPerLevel: 0, chanceBase: 0, chanceMod: 0, chancePerLevel: 0, magnitudeBaseLow: 38, magnitudeBaseHigh: 38, magnitudeLevelBase: 20, magnitudeLevelHigh: 20, magnitudePerLevel: 1 }),   // PotionOfMagickaRenewal: HealSpellPointsLogic
  row('regenerateHealth', 'Regenerate Health', 85, '18,255', [10, 42, 48], 16),      // PotionOfRegeneration
  row('shield', 'Shield', 70, '35,255', [58, 46, 21, 75], 16),                       // PotionOfShielding
  row('spellAbsorption', 'Spell Absorption', 60, '20,255', [76, 33, 67, 22], 2),     // PotionOfMagicAbsorption
]);

/** The keys the broker answers for the twelve (potionRecipeKey over the sorted ingredients). */
export const ILIAC_BAY_RECIPE_KEYS = Object.freeze(ILIAC_BAY_RECIPES.map((r) => potionRecipeKey(r.ingredients)));

/** The effect keys the mod registers, under its own "-Potion" names, each a vanilla effect's subclass. */
export const ILIAC_BAY_EFFECT_KEYS = Object.freeze([
  'Climbing-Potion', 'SpellResistance-Potion', 'ComprehendLanguages-Potion', 'DispelDaedra-Potion', 'CreateItem-Potion',
  'DispelUndead-Potion', 'Jumping-Potion', 'RegenerateSpellPoints-Potion', 'HealSpellPointsLogic-Potion', 'Regenerate-Potion',
  'Shield-Potion', 'SpellAbsorption-Potion',
]);

/** InitMod's twelve RegisterEffectTemplate(..., true): the recipes join the dictionary while the switch is on. */
export function installPotionsIliacBay() {
  addPotionRecipes(POTIONS_ILIAC_BAY_VENDOR, potionsIliacBayOn() ? ILIAC_BAY_RECIPES : []);
  return potionsIliacBayOn() ? ILIAC_BAY_RECIPES.length : 0;
}
