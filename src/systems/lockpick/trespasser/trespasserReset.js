// @ts-check
// M2-9: TRESPASSER - THE RESET AND ITS ALERT, pure, off the IL (vendor/trespasser/il/).
//   Update (IL_0810): with a remembered door the timer counts real seconds to Reset.Interval, then ResetLockedDoors
//   (IL_1928): with RequireTools and no tools nothing resets; each remembered action door whose FailedSkillLevel is
//   over 0 wears the tools by GetToolsDamage(mod, lock), forgets the failure, and with Alert rolls: the vanilla formula
//   Dice100(round(33 x (100 - Stealth) / 100)) with Stealth tallied, or Dice100(25 + lock + base - round((Stealth -
//   50) / 2) - round((Lockpicking - 50) / 2)) with both tallied; heard inside a building that is no ship (24) and not
//   your own house: "You hear guards rapidly approaching...", the crime Assault (4) in an open shop, Breaking and
//   Entering (3) otherwise, the guards. A remembered building door with a last-attempt record: the tools wear by the
//   building's lock, the record clears, the same alert with the crime Attempted Breaking and Entering (1).
import { roundToInt } from './trespasserSettings.js';
import { toolsDamage } from './trespasserTools.js';
import { dice100 } from '../../../combat/formulas.js';
import { CRIMES } from '../../crimes.js';
import { tune } from './trespasserTunables.js';

export const GUARDS_APPROACH_TEXT = 'You hear guards rapidly approaching...';
export const SHIP = 24;
export const VANILLA_ALERT_SCALE = 33;
/** The ruleset's trespasser.reset.alertBase row. */
export const alertBase = () => tune('trespasser.reset.alertBase');

/** The alert chance and the skills it tallies: `{ chance, tally: [skillId...] }` (13 Lockpicking, 16 Stealth). */
export function resetAlertChance({ vanilla = false, lock = 0, mod = 0, stealth = 0, lockpicking = 0 } = {}) {
  if (vanilla) return { chance: roundToInt((VANILLA_ALERT_SCALE * (100 - stealth)) / 100), tally: [16] };
  return { chance: alertBase() + lock + mod - roundToInt((stealth - 50) / 2) - roundToInt((lockpicking - 50) / 2), tally: [16, 13] };
}
/** Heard: the crime and the guards, or null outside a building, on a ship or at home. */
export function alertCrime({ insideBuilding = false, buildingType = -1, ownHouse = false, openShop = false, frontDoor = false } = {}) {
  if (!insideBuilding && !frontDoor) return null;
  if (insideBuilding && (buildingType === SHIP || ownHouse)) return null;
  if (frontDoor) return { crime: CRIMES.Attempted_Breaking_And_Entering, guards: true };
  return { crime: openShop ? CRIMES.Assault : CRIMES.Breaking_And_Entering, guards: true };
}

/**
 * One remembered door reset: `door` = `{ lock, failed }` (an action door's FailedSkillLevel > 0, or a building door's
 * last-attempt record > 0); answers `{ reset, toolsWear, alerted, chance, tally, say, crime, guards }`.
 * @param {*} door
 * @param {Record<string, any>} [o]
 */
export function resetDoor(door, { settings, tools = null, stealth = 0, lockpicking = 0, place = {}, roll01 = 0.5 } = {}) {
  const out = { reset: false, toolsWear: 0, alerted: false, chance: null, tally: [], say: null, crime: null, guards: false };
  if (!door?.failed) return out;
  if (settings.resetRequireTools && !tools) return out;
  out.reset = true;
  if (tools) out.toolsWear = toolsDamage(settings.toolDamageMod, door.lock, lockpicking);
  if (!settings.resetAlert) return out;
  const a = resetAlertChance({ vanilla: settings.resetAlertVanillaFormula, lock: door.lock, mod: settings.resetAlertChanceMod, stealth, lockpicking });
  out.chance = a.chance; out.tally = a.tally;
  if (!dice100(a.chance, roll01)) return out;
  const heard = alertCrime(place);
  if (!heard) return out;
  out.alerted = true;
  if (settings.resetAlertMessage) out.say = GUARDS_APPROACH_TEXT;
  out.crime = heard.crime; out.guards = heard.guards;
  return out;
}
