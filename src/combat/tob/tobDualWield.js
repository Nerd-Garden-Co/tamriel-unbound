// @ts-check
// M2-3: Tome of Battle's DUAL WIELDING and POLE FIGHTING - whether both hands fight (get_isDualWielding
// rva=2ff4), the off hand's accuracy and damage (get_offHandAccuracyModFinal / DamageModFinal rva=2fa8/2fb7 over
// GetOffHandCriticalStrikeBonus rva=2fc6), its swing's direction (GetOffhandSwingDirection rva=74a4) and delay (the
// DualWieldAttack coroutine rva=e5f4), the polearm's second stroke (get_isPoleFighting rva=31a0, GetPolearmSwingDirection
// rva=7518, PolearmAttack rva=e6ac). Laid OVER the port's two-hands state (combat/twoHands/handsLaw.js): when the ruleset
// turns the mod's dual wielding on, these terms stand where the port's DUAL numbers stood.
import { T } from './tobTunables.js';
import { roundHalfEven as rnd } from '../weapon/weaponWidgetMotion.js';   // Mathf.RoundToInt rounds half to even
import { WT_BOW, WT_WERECREATURE } from './tobReach.js';

/** DFU's MouseDirections. */
export const MD = Object.freeze({ None: 0, UpLeft: 1, Up: 2, UpRight: 3, Left: 4, Right: 5, DownLeft: 6, Down: 7, DownRight: 8 });
export const SWING_SAME = 0, SWING_REVERSE = 1, SWING_RANDOM = 2;

/** isDualWielding: the switch on, not a werebeast, both hands holding something or neither (one weapon alone is DFU's
 *  one hand), no light carried (Handheld Torches' hand), no bow in either hand, no shield on the left. */
export function isDualWielding({ weaponType, right, left, lightSource = false, handheldTorches = false }, tun = null) {
  if (!(T(tun, 'tob.dualWielding.enable') > 0)) return false;
  if (weaponType === WT_WERECREATURE) return false;
  if (!!right !== !!left) return false;
  if (handheldTorches && lightSource) return false;
  if (right && right.weaponType === WT_BOW) return false;
  if (left && left.weaponType === WT_BOW) return false;
  if (left && left.shield) return false;
  return true;
}

/** isPoleFighting: the switch on, a weapon held in both hands whose sheet is the long blade's (a two-handed sword, or the
 *  Addendum's spear when enchanted - its magic sheet), never a bow. */
export function isPoleFighting({ weapon, weaponHands, weaponType }, tun = null) {
  if (!(T(tun, 'tob.dualWielding.poleFighting') > 0)) return false;
  if (!weapon) return false;
  if (weaponHands !== 2) return false;
  if (weaponType === 0) return weaponType !== WT_BOW;
  if (weaponType === 1 && weapon.templateIndex === 1308) return weaponType !== WT_BOW;
  return false;
}

/** Mathf.Lerp(critMin, critMax, CriticalStrike / 100): the off hand's bonus, -50% at no skill to 0 at a hundred. */
export function offHandCritBonus(criticalStrike, tun = null) {
  const a = T(tun, 'tob.dualWielding.offhandCriticalStrikeBonusMin'), b = T(tun, 'tob.dualWielding.offhandCriticalStrikeBonusMax');
  const t = Math.max(0, Math.min(1, criticalStrike / 100));
  return a + (b - a) * t;
}
/** The off hand's accuracy and damage multipliers: the setting's share plus the Critical Strike bonus. */
export const offHandAccuracyMod = (criticalStrike, tun = null) => T(tun, 'tob.dualWielding.offhandAccuracy') + offHandCritBonus(criticalStrike, tun);
export const offHandDamageMod = (criticalStrike, tun = null) => T(tun, 'tob.dualWielding.offhandDamage') + offHandCritBonus(criticalStrike, tun);
/** AdjustWeaponHitChanceMod / AdjustWeaponAttackDamage for the OFF hand's weapon: the chance rounded, the damage rounded and never below 0. */
export const offHandToHit = (chance, criticalStrike, tun = null) => rnd(chance * offHandAccuracyMod(criticalStrike, tun));
export const offHandDamage = (damage, criticalStrike, tun = null) => Math.max(0, rnd(damage * offHandDamageMod(criticalStrike, tun)));
/** The off hand's reach and cleave shares (DoCleave's caller lays them on the off-hand swing). */
export const offHandReachShare = (tun = null) => T(tun, 'tob.dualWielding.offhandReachEffectiveness');
export const offHandCleaveShare = (tun = null) => T(tun, 'tob.dualWielding.offhandCleaveStrength');

/** GetOffhandSwingDirection: the main's, its reverse by the mod's own table (Up <-> Down, Left <-> Right, an UpRight
 *  answers None, a DownLeft and a DownRight stay - the mod's table as it is), or Random.Range(3, 9). */
export function offhandSwingDirection(main, rand = Math.random, tun = null) {
  const mode = T(tun, 'tob.dualWielding.offhandSwingDirection');
  if (mode === SWING_SAME) return main;
  if (mode === SWING_RANDOM) return 3 + Math.floor(rand() * 6);
  if (mode === SWING_REVERSE) {
    switch (main) {
      case MD.Up: return MD.Down;
      case MD.UpRight: return MD.None;
      case MD.Left: return MD.Right;
      case MD.Right: return MD.Left;
      case MD.DownLeft: return MD.DownLeft;
      case MD.Down: return MD.Up;
      case MD.DownRight: return MD.DownRight;
      default: return MD.None;
    }
  }
  return MD.None;
}
/** GetPolearmSwingDirection: the main's, or under a recoil (the main blow landed) the same reverse table. */
export function polearmSwingDirection(main, recoil) {
  if (!recoil) return main;
  switch (main) {
    case MD.Up: return MD.Down;
    case MD.UpRight: return MD.None;
    case MD.Left: return MD.Right;
    case MD.Right: return MD.Left;
    case MD.DownLeft: return MD.DownLeft;
    case MD.Down: return MD.Up;
    case MD.DownRight: return MD.DownRight;
    default: return MD.None;
  }
}

/** DualWieldAttack: the main swings at once, the off hand `OffhandAttackDelay` ticks later in its own direction;
 *  NoUnarmedStrikeLeft turns a bare-handed Left into a Right first (LateUpdate's one line). */
export function dualWieldPlan(direction, { unarmed, tickSeconds, rand = Math.random }, tun = null) {
  let dir = direction;
  if (T(tun, 'tob.dualWielding.noUnarmedStrikeLeft') > 0 && unarmed && dir === MD.Left) dir = MD.Right;
  return { main: dir, offHand: offhandSwingDirection(dir, rand, tun), delaySeconds: tickSeconds * T(tun, 'tob.dualWielding.offhandAttackDelay') };
}
/** PolearmAttack: the main swings, three ticks later the pole's other end in the reverse direction when the first blow
 *  landed (Weapon Widget's getAttackHit) - and a landed first blow ends the combo count. */
export const polearmPlan = (direction, { tickSeconds, mainHit }) => ({ main: direction, offHand: polearmSwingDirection(direction, !!mainHit), delaySeconds: tickSeconds * 3, resetsCombo: !!mainHit });

/** OnOffHandHitFrame: the off hand's blow cleaves (off hand) and costs 11 fatigue, as the main's. */
export const offHandHitFrame = (tun = null) => ({ cleave: 'offHand', fatigue: T(tun, 'tob.attackFatigue') });
