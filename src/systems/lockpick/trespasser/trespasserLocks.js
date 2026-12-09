// @ts-check
// M2-9: TRESPASSER - RANDOM LOCKED DOORS AND THE GUARD COUNT, pure, off the IL (vendor/trespasser/il/).
//   OnTransitionDungeonInterior (IL_2142) with RandomLockedDoors.Enabled: LockDungeonDoors (IL_286a) runs
//   LockDoorsCoroutine(11, false): every unlocked action door on Dice100(LockChance) takes a lock of Range(1, 11).
//   OnTransitionInterior (IL_2172): LockBuildingDoors (IL_289c) - not a ship (24), not your own house, the building
//   locked (BuildingIsUnlocked false) - LockDoorsCoroutine(quality, HidePeopleFlats): the static NPCs with no quest
//   behaviour hidden, every unlocked action door on the roll takes Range(1, quality).
//   SpawnCityGuards (IL_208c): inside, Range(1, (5 - the city watch loaded) + 1) guards at the lowest outer door;
//   outside the game's own SpawnCityGuards(true).
import { dice100 } from '../../../combat/formulas.js';
import { tune } from './trespasserTunables.js';

/** The ruleset's trespasser.locks.dungeonMax / guards.cap rows. */
export const dungeonMaxLock = () => tune('trespasser.locks.dungeonMax');
export const guardsCap = () => tune('trespasser.guards.cap');
export const SHIP = 24;
export const GUARD_SPAWN_DOOR_PAD = 0.1;

/** LockDoorsCoroutine over `doors` = `{ id, lock }`: `{ locks: [{ id, lock }], hideNpcs }` - Range(1, max) is 1..max-1
 *  (1 when max is 1). */
export function lockDoors(doors, maxLockLevel, { chance = 50, hideNpcs = false, rolls = Math.random } = {}) {
  const locks = [];
  const span = Math.max(1, (Number(maxLockLevel) || 1) - 1);
  for (const d of doors ?? []) {
    if ((d?.lock ?? 0) !== 0) continue;
    if (!dice100(chance, rolls())) continue;
    locks.push({ id: d.id, lock: 1 + Math.floor(rolls() * span) });
  }
  return { locks, hideNpcs };
}
export const lockDungeonDoors = (doors, settings, rolls) => (settings.locked ? lockDoors(doors, dungeonMaxLock(), { chance: settings.lockChance, rolls }) : { locks: [], hideNpcs: false });
export function lockBuildingDoors(doors, settings, { buildingType = -1, ownHouse = false, unlocked = true, quality = 1, rolls = Math.random } = {}) {
  if (!settings.locked || buildingType === SHIP || ownHouse || unlocked) return { locks: [], hideNpcs: false };
  return lockDoors(doors, quality, { chance: settings.lockChance, hideNpcs: settings.lockNPCsHide, rolls });
}
/** The guards at the door: Range(1, (5 - loaded) + 1). */
export const guardsAtDoor = (cityWatchLoaded, roll01) => 1 + Math.floor(Number(roll01) * Math.max(0, guardsCap() - (Number(cityWatchLoaded) || 0)));
