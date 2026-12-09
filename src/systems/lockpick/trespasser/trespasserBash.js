// @ts-check
// M2-9: TRESPASSER - THE BASH, pure, off the IL (vendor/trespasser/il/). Update (IL_0882): on the weapon's hit frame
// (no bow) a sphere of 0.25 cast 2.5 ahead; inside, an action door (LockedOnly: locked under 20); outside, a building
// door. The chance: (20 - lock) + round((Str - 50) / 5) + round((Luck - 50) / 10); a weapon adds round((skill - 50) /
// 5), an axe (31) +10, a short blade (28) -10, silver (3) -10, adamantium (7) +10; bare hands add round((Hand-to-Hand
// - 50) / 5). Damage (Bash.Damage): a weapon's condition pays lock x DamageMultiplier less its material value, halved
// for an axe and again for adamantium, at least 1; bare hands pay it on the boots (weapon states 1, 3, 6 - the kicks)
// or the gloves, or your own health with none worn; then + BaseOpenChance, and Bash.Open rolls Dice100 to open (the
// lock 0, the door swung; a building door through the port's front-door bash arm). The alert (Bash.Alert): 10 plus
// the dungeon type's row (+10 / +5 / +0) or the building's quality, + BaseAlertChance; Dice100 in a dungeon: "Drawn by
// the noise, something approaches..." and a wandering foe; in a building (no ship, not your home): "You hear guards
// rapidly approaching...", Assault in an open shop else Breaking and Entering, the guards.
import { roundToInt } from './trespasserSettings.js';
import { dice100 } from '../../../combat/formulas.js';
import { CRIMES } from '../../crimes.js';
import { tune } from './trespasserTunables.js';

export const BASH_REACH = 2.5;
export const BASH_RADIUS = 0.25;
export const LOCK_CEILING = 20;
export const SKILL_AXE = 31;
export const SKILL_SHORT_BLADE = 28;
export const METAL_SILVER = 3;
export const METAL_ADAMANTIUM = 7;
export const KICK_STATES = Object.freeze([1, 3, 6]);
export const NOISE_TEXT = 'Drawn by the noise, something approaches...';
export const GUARDS_TEXT = 'You hear guards rapidly approaching...';
/** The nineteen dungeon types' alert rows (IL_0cf1's switch): +5, +10, +0 by type. */
export const DUNGEON_ALERT = Object.freeze([5, 10, 10, 10, 10, 0, 0, 10, 10, 10, 5, 0, 5, 10, 5, 10, 0, 5, 0]);
/** The ruleset's trespasser.bash.alertBase row. */
export const alertBase = () => tune('trespasser.bash.alertBase');
export const FOE_SPAWN = Object.freeze({ count: 1, minDistance: 4.0, maxDistance: 20.0 });

/** The bash chance before the base: `weapon` = `{ skillId, skill, metal }` or null for bare hands. */
export function bashChance({ lock = 0, strength = 50, luck = 50, weapon = null, handToHand = 0 } = {}) {
  let c = (LOCK_CEILING - lock) + roundToInt((strength - 50) / 5) + roundToInt((luck - 50) / 10);
  if (weapon) {
    c += roundToInt(((weapon.skill ?? 0) - 50) / 5);
    if (weapon.skillId === SKILL_AXE) c += 10; else if (weapon.skillId === SKILL_SHORT_BLADE) c -= 10;
    if (weapon.metal === METAL_ADAMANTIUM) c += 10; else if (weapon.metal === METAL_SILVER) c -= 10;
  } else c += roundToInt((handToHand - 50) / 5);
  return c;
}
/** The condition a weapon pays: -material + lock x mod, halved for an axe, halved for adamantium, at least 1. */
export function weaponBashDamage({ material = 0, lock = 0, mod = 5, skillId = -1, metal = -1 } = {}) {
  let d = -(Number(material) || 0) + lock * mod;
  if (skillId === SKILL_AXE) d = roundToInt(d * 0.5);
  if (metal === METAL_ADAMANTIUM) d = roundToInt(d * 0.5);
  return Math.max(1, d);
}
/** Bare hands: the boots (a kick state) or the gloves pay -material + lock x mod; none worn, your health pays lock x mod. */
export function unarmedBashDamage({ lock = 0, mod = 5, weaponState = 0, boots = null, gloves = null } = {}) {
  const piece = KICK_STATES.includes(weaponState) ? boots : gloves;
  if (piece) return { on: KICK_STATES.includes(weaponState) ? 'boots' : 'gloves', damage: Math.max(1, -(Number(piece.material) || 0) + lock * mod) };
  return { on: 'health', damage: Math.max(1, lock * mod) };
}
/** The alert chance: 10 + the dungeon row or the building's quality + the base. */
export function bashAlertChance({ dungeonType = null, buildingQuality = null, mod = 0 } = {}) {
  let c = alertBase();
  if (dungeonType != null) c += DUNGEON_ALERT[dungeonType] ?? 0;
  else if (buildingQuality != null) c += buildingQuality;
  return c + (Number(mod) || 0);
}
/** The alert's answer: `{ say, foe }` in a dungeon, `{ say, crime, guards }` in a building, null elsewhere or at home or on a ship. */
export function bashAlert({ inDungeon = false, insideBuilding = false, buildingType = -1, ownHouse = false, openShop = false, sayIt = true } = {}) {
  if (inDungeon) return { say: sayIt ? NOISE_TEXT : null, foe: FOE_SPAWN };
  if (!insideBuilding || buildingType === 24 || ownHouse) return null;
  return { say: sayIt ? GUARDS_TEXT : null, crime: openShop ? CRIMES.Assault : CRIMES.Breaking_And_Entering, guards: true };
}

/**
 * One bash on an action door: `{ skipped, chance, damage, opened, resetAttempt, alert }`.
 * @param {*} door
 * @param {Record<string, any>} [o]
 */
export function bashActionDoor(door, { settings, strength = 50, luck = 50, weapon = null, handToHand = 0, weaponState = 0, boots = null, gloves = null, place = {}, rolls = Math.random } = {}) {
  const out = { skipped: false, chance: 0, damage: null, opened: false, resetAttempt: false, alert: null };
  if (settings.bashLockedOnly && !(door.lock > 0 && door.lock < LOCK_CEILING)) { out.skipped = true; return out; }
  if (settings.bashReset && door.lock > 0 && door.failed) out.resetAttempt = true;
  let c = bashChance({ lock: door.lock, strength, luck, weapon, handToHand });
  if (settings.bashDamage) {
    out.damage = weapon ? { on: 'weapon', damage: weaponBashDamage({ material: weapon.material, lock: door.lock, mod: settings.bashDamageMod, skillId: weapon.skillId, metal: weapon.metal }) }
      : unarmedBashDamage({ lock: door.lock, mod: settings.bashDamageMod, weaponState, boots, gloves });
  }
  c += settings.bashChanceMod;
  out.chance = c;
  if (settings.bashOpen && c > 0 && dice100(c, rolls())) out.opened = true;
  if (settings.bashAlert) {
    const a = bashAlertChance({ dungeonType: place.dungeonType ?? null, buildingQuality: place.insideBuilding ? (place.buildingQuality ?? 0) : null, mod: settings.bashAlertChanceMod });
    if (a > 0 && dice100(a, rolls())) out.alert = bashAlert({ ...place, sayIt: settings.bashAlertMessage });
  }
  return out;
}
