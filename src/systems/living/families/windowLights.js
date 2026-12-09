// @ts-check
// WHOSE WINDOWS GLOW, AND WHEN (Families of Daggerfall, LightsOutScript::ShouldEnableEmissiveForBuildingType
// [IL_1e9c..IL_1fd9] and HandleNewHourEvent [IL_0660..IL_06d7]). The mod lights a building's emissive windows by its
// trade: a shop glows inside its own hours, a temple, a tavern and a palace always, a house by the day's three bands
// (the mod restores its 326_3-0 emission maps for day, evening and night). Pure over the hour.
import { familiesLightsOutOn } from './familiesTunables.js';

/** DFU's BuildingTypes as the switch indexes them. */
export const BUILDING = Object.freeze({
  Alchemist: 0, HouseForSale: 1, Armorer: 2, Bank: 3, Town4: 4, Bookseller: 5, ClothingStore: 6, FurnitureStore: 7, GemStore: 8,
  GeneralStore: 9, Library: 10, GuildHall: 11, PawnShop: 12, WeaponSmith: 13, Temple: 14, Tavern: 15, Palace: 16,
  House1: 17, House2: 18, House3: 19, House4: 20, House5: 21, House6: 22, Town23: 23, AllValid: 24,
});
export const HOUSE_TYPES = Object.freeze([17, 18, 19, 20, 21, 22]);
/** The hours a trade's windows glow, `[from, to)`; `always` for the three that never darken; a type absent never glows. */
export const WINDOW_HOURS = Object.freeze({
  0: [7, 22], 2: [8, 19], 3: [8, 17], 5: [8, 21], 6: [8, 19], 7: [6, 20], 8: [8, 18], 9: [6, 23], 10: [8, 23], 11: [8, 23],
  12: [8, 20], 13: [8, 20], 14: 'always', 15: 'always', 16: 'always', 24: 'always',
});
/** The day's bands a house's emission maps follow (HandleNewHourEvent): day [8,17), evening [6,8) and [17,18), night the rest. */
export const HOUSE_BANDS = Object.freeze({ day: [[8, 17]], evening: [[6, 8], [17, 18]], night: [[18, 24], [0, 6]] });

const inBand = (/** @type {number} */ hour, /** @type {ReadonlyArray<number>} */ band) => hour >= band[0] && hour < band[1];

/** The band of the day a house's windows follow at `hour` (0..23). */
export function houseBand(hour) {
  const h = Math.floor(Number(hour)) % 24;
  if (HOUSE_BANDS.day.some((b) => inBand(h, b))) return 'day';
  if (HOUSE_BANDS.evening.some((b) => inBand(h, b))) return 'evening';
  return 'night';
}
/** Whether a trade's windows glow at `hour` - a house's glow in the evening and at night (its emission maps are the
 *  mod's night set then), as the mod's facade control reads them. */
export function windowsLit(buildingType, hour) {
  const h = Math.floor(Number(hour)) % 24;
  if (HOUSE_TYPES.includes(buildingType)) return houseBand(h) !== 'day';
  const rule = WINDOW_HOURS[buildingType];
  if (rule === 'always') return true;
  if (!Array.isArray(rule)) return false;
  return inBand(h, rule);
}
/** The host's one ask: the glow for a building at the clock's hour, off with the switch. */
export const windowGlow = (buildingType, hour) => familiesLightsOutOn() && windowsLit(buildingType, hour);
