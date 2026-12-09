// @ts-check
// M2-9: SKULDUGGERY - THE BURGLARY COUNTER AND THE HOURS, pure, off the IL (vendor/skulduggery/il/).
//   ThiefEffects_OnNewMagicRound (IL_0dd4): inside a building that is not a quest building: a shop open with the
//   closing hour one past this one and the hour at 58 or more (never) escorts you out; a closed shop - or an open
//   one with Breaking and Entering on your record - hears you: Stealth less twice the quality against Range(0, 101)
//   through StealthCalc(., false, true); running or at 100 the counter rises Clamp(Range(100, 200) - Luck, 10, 100)
//   and at 100 with a crime under B&E "'Guards! Guards! We're being robbed!'", a magical concealment broken on a
//   failed Luck roll, the crime B&E, the guards; a counter at 0 says a BurglaryString1, under 50 a burglaryString2,
//   either way rising. Then the five tools' bonuses (skulduggeryItems.js).
//   ShopShelfBurglar (IL_1414): a shelf grabbed in a closed shop - Range(1, 100) over Stealth - 2 x quality rises the
//   counter by Clamp(Range(100, 300) - Luck, 10, 100); else a Luck roll under 100 tallies Stealth and passes 5 s.
//   SneakIntoHouse (IL_1760): entering a closed, non-quest building - Range(0, 101) over StealthCalc(Stealth - 2 x
//   quality - 10, false, false) says a line, raises the counter and tallies Stealth. SneakCounter_OnTransitionExterior
//   (IL_186d): leaving at 100 or more spawns the guards and zeroes it.
//   BuildingOpenCheck (IL_1714): a guild hall (11) is open; under House2 (18) PlayerActivate.IsBuildingOpen; House2..
//   House6 (18..22) open 6:00-18:00; past that open. IsBuildingOpen (IL_1b6a): a residence (House1-4) by daylight,
//   else PlayerActivate's - over the Fixer's 32-row tables (vendor/skulduggery-fixer/tables.json).
//   RestingInOpenShop / RestingInClosedShop (IL_1304 / IL_138c): no rest in a shop, by its hours.
import FIXER_TABLES from '../../../../vendor/skulduggery-fixer/tables.json' with { type: 'json' };
import { stealthCalc } from './skulduggeryFormulas.js';
import { dice100 } from '../../../combat/formulas.js';
import { isResidence } from '../../../world/buildingNames.js';
import { tune } from './skulduggeryTunables.js';

export const FIXER_OPEN_HOURS = Object.freeze([...FIXER_TABLES.openHours]);
export const FIXER_CLOSE_HOURS = Object.freeze([...FIXER_TABLES.closeHours]);
/** The ruleset's skulduggery.counter.* rows. */
export const counterAlarm = () => tune('skulduggery.counter.alarm');
export const counterVoicesUnder = () => tune('skulduggery.counter.voicesUnder');
export const CRIME_BREAKING_AND_ENTERING = 3;
export const GUARDS_TEXT = "'Guards! Guards! We're being robbed!'";
export const CONCEALMENT_BROKEN_TEXT = 'Your magical concealment is broken';
export const ESCORT_TEXT = 'The shopkeeper escorts you out the door.';
export const CLOSING_TEXT = "'We are closing the shop in a few minutes.'";
export const REST_OPEN_SHOP = "'Are you going to buy something?' asks the merchant.";
export const REST_CLOSED_SHOP = 'You can not rest or loiter now.';
export const BURGLARY_STRINGS_1 = Object.freeze(['You bump a flower pot, making it rock back and forth.', 'A startled cat knocks an item to the floor as it scampers away.', 'You stub your toe on a protruding floorboard.', 'You hear footsteps. Is someone awake in the house?', 'A floorboard creaks loudly as you step on it.']);
export const BURGLARY_STRINGS_2 = Object.freeze(["'Hello? Is someone there?'", "'I think there's someone in the house!'", "'Call the guards dear, I think there's someone here.'", "'Did you hear that?'", 'You hear voices from somewhere else in the house.']);
export const SHELF_RAISE_SECONDS = 5;
export const GUILD_HALL = 11;
export const HOUSE2 = 18;
export const HOUSE6 = 22;

/** Range(0, 6) then `switch (k - 1)`: 1..4 the first four lines, 0 and 5 the fifth. */
export const burglaryString = (table, roll01) => { const k = Math.floor(Number(roll01) * 6); return table[k >= 1 && k <= 4 ? k - 1 : 4]; };
/** Clamp(Range(100, hi) - Luck, 10, 100). */
export const counterGain = (luck, roll01, hi = tune('skulduggery.counter.gainHi')) => Math.max(10, Math.min(100, 100 + Math.floor(Number(roll01) * (hi - 100)) - (Number(luck) || 0)));

/** The Fixer's PlayerActivate.IsBuildingOpen: open <= hour < close over the 32-row tables (a type past them: closed). */
export function fixerBuildingOpen(buildingType, hour) {
  const open = FIXER_OPEN_HOURS[buildingType], close = FIXER_CLOSE_HOURS[buildingType];
  if (open == null || close == null) return false;
  return open <= hour && close > hour;
}
/** ThiefOverhaul.IsBuildingOpen: a residence by daylight, else the Fixer's hours. */
export const modBuildingOpen = (buildingType, hour, isDay) => (isResidence(buildingType) ? !!isDay : fixerBuildingOpen(buildingType, hour));
/** ThiefOverhaul.BuildingOpenCheck. */
export function buildingOpenCheck(buildingType, hour) {
  if (buildingType === GUILD_HALL) return true;
  if (buildingType < HOUSE2) return fixerBuildingOpen(buildingType, hour);
  if (buildingType <= HOUSE6) return hour >= 6 && hour <= 18;
  return true;
}

export const newBurglaryState = () => ({ counter: 0 });

/**
 * ThiefEffects' building half as a plan: `{ escort, say, box, crime, guards, concealmentBroken, counter }`. `calc` is
 * StealthCalc's context (skulduggeryFormulas.js); `rolls` the round's.
 */
export function thiefRound(state, { insideBuilding = false, questBuilding = false, buildingType = -1, hour = 12, minute = 0, isDay = true, quality = 0, isShop = false, crime = 0, stealth = 0, luck = 50, running = false, concealed = false, calc = {}, rolls = Math.random } = {}) {
  const plan = { escort: false, say: null, box: null, crime: null, guards: false, concealmentBroken: false, counter: state.counter };
  if (!insideBuilding || questBuilding) return plan;
  const open = modBuildingOpen(buildingType, hour, isDay);
  if (open && isShop && FIXER_CLOSE_HOURS[buildingType] === hour + 1 && hour >= 58) {
    if (minute >= 59) { plan.box = ESCORT_TEXT; plan.escort = true; } else plan.box = CLOSING_TEXT;
    return plan;
  }
  if (!isShop) return plan;
  if (open && crime !== CRIME_BREAKING_AND_ENTERING) return plan;
  const s = stealth - quality * 2;
  const roll = Math.floor(rolls() * 101);
  if (roll <= stealthCalc(s, false, true, { ...calc, luck, roll01: rolls() }).stealth) return plan;
  const gain = () => { state.counter += counterGain(luck, rolls()); plan.counter = state.counter; };
  if (running) {
    gain();
    if (state.counter >= counterAlarm() && crime < CRIME_BREAKING_AND_ENTERING) {
      plan.box = GUARDS_TEXT;
      if (concealed && !dice100(luck, rolls())) plan.concealmentBroken = true;
      plan.crime = CRIME_BREAKING_AND_ENTERING; plan.guards = true;
    }
    return plan;
  }
  if (state.counter === 0) { plan.box = burglaryString(BURGLARY_STRINGS_1, rolls()); gain(); } else if (state.counter < counterVoicesUnder()) { plan.box = burglaryString(BURGLARY_STRINGS_2, rolls()); gain(); } else gain();
  return plan;
}

/** ShopShelfBurglar: `{ counter, tally, raiseSeconds }`.
 * @param {*} state
 * @param {Record<string, any>} [o]
 */
export function shelfGrab(state, { buildingType, hour, isShop = false, quality = 0, stealth = 0, luck = 50, rolls = Math.random } = {}) {
  const out = { counter: state.counter, tally: 0, raiseSeconds: 0 };
  if (!isShop || buildingOpenCheck(buildingType, hour)) return out;
  const s = stealth - quality * 2;
  if (1 + Math.floor(rolls() * 99) > s) { state.counter += counterGain(luck, rolls(), tune('skulduggery.counter.shelfGainHi')); out.counter = state.counter; return out; }
  if (Math.floor(rolls() * 100) < luck && state.counter < counterAlarm()) { out.tally = 1; out.raiseSeconds = SHELF_RAISE_SECONDS; }
  return out;
}

/** SneakIntoHouse: `{ say, counter, tally }` (null say when nothing happened).
 * @param {*} state
 * @param {Record<string, any>} [o]
 */
export function sneakIntoHouse(state, { insideBuilding = true, questBuilding = false, buildingType, hour, quality = 0, stealth = 0, luck = 50, calc = {}, rolls = Math.random } = {}) {
  const out = { say: null, counter: state.counter, tally: 0 };
  if (!insideBuilding || buildingOpenCheck(buildingType, hour) || questBuilding) return out;
  const s = stealth - quality * 2;
  const roll = Math.floor(rolls() * 101);
  if (roll <= stealthCalc(s - 10, false, false, { ...calc, luck, roll01: rolls() }).stealth) return out;
  out.say = burglaryString(BURGLARY_STRINGS_1, rolls());
  state.counter += counterGain(luck, rolls()); out.counter = state.counter; out.tally = 1;
  return out;
}

/** SneakCounter_OnTransitionExterior: the guards at the door at 100, the counter zeroed. */
export function leaveBuilding(state) {
  if (state.counter < counterAlarm()) return { guards: false };
  state.counter = 0;
  return { guards: true };
}

/** The two prevent-rest conditions: the line, or null.
 * @param {Record<string, any>} [o]
 */
export function restRefusal({ insideBuilding = false, questBuilding = false, isShop = false, buildingType, hour } = {}) {
  if (!insideBuilding || questBuilding || !isShop) return null;
  return buildingOpenCheck(buildingType, hour) ? REST_OPEN_SHOP : REST_CLOSED_SHOP;
}
