// @ts-check
// M2-9: SKULDUGGERY - THE FIVE FORMULA OVERRIDES AND STEALTHCALC, pure, off the IL (vendor/skulduggery/il/).
//   ThiefOverhaul.Start (IL_05dc) registers FormulaHelper overrides: CalculateInteriorLockpickingChance (<Start>b__23_0,
//   the level ignored), CalculateExteriorLockpickingChance (b__23_1), CalculatePickpocketingChance (b__23_2),
//   CalculateShopliftingChance (b__23_3), CalculateStealthChance (b__23_4). StealthCalc (IL_0cd0) and StealthArmor
//   (IL_158c) are the stealth term every check shares. C# int division truncates toward zero: Math.trunc throughout.
import { SKILLS } from '../../skills.js';
import { dice100 } from '../../../combat/formulas.js';

export const CHANCE_MIN = 5;
export const CHANCE_MAX = 95;
const clamp = (x) => Math.max(CHANCE_MIN, Math.min(CHANCE_MAX, x));
const t = (x) => Math.trunc(x);
/** The luck term every formula adds: Luck / 10 - 5. */
export const luckTerm = (luck) => t((Number(luck) || 0) / 10) - 5;
/** The stat term: (a + b) / 2 - 50. */
export const pairTerm = (a, b) => t(((Number(a) || 0) + (Number(b) || 0)) / 2) - 50;
export const LOCK_PER_LEVEL = 4;
export const SEEN_PENALTY = 30;
export const LEVEL_PENALTY = 5;
export const STEALTH_UNIT = 0.025;

/** CalculateInteriorLockpickingChance(level, lockValue, lockpickingSkill): the level plays no part. */
export function interiorLockpickingChance({ agility, intelligence, luck }, lockValue, lockpickingSkill) {
  return clamp(pairTerm(agility, intelligence) + luckTerm(luck) - LOCK_PER_LEVEL * (Number(lockValue) || 0) + (Number(lockpickingSkill) || 0));
}
/** CalculateExteriorLockpickingChance(lockValue, lockpickingSkill): the same arithmetic. */
export const exteriorLockpickingChance = (stats, lockValue, lockpickingSkill) => interiorLockpickingChance(stats, lockValue, lockpickingSkill);

/** CalculatePickpocketingChance(player, target): `target` null for a townsperson; `{ level, classSeen }` for a foe -
 *  classSeen is an EnemyClass whose senses have met the player (-30), and every foe costs 5 a level. */
export function pickpocketingChance({ agility, speed, luck }, pickpocketSkill, target = null) {
  let chance = (Number(pickpocketSkill) || 0) + pairTerm(agility, speed) + luckTerm(luck);
  if (target) {
    if (target.classSeen) chance -= SEEN_PENALTY;
    chance -= LEVEL_PENALTY * (Number(target.level) || 0);
  }
  return clamp(chance);
}
/** CalculateShopliftingChance(player, shopQuality, weightAndNumItems). */
export function shopliftingChance({ agility, speed, luck }, pickpocketSkill, shopQuality, weightAndNumItems) {
  return clamp(100 - ((Number(pickpocketSkill) || 0) + pairTerm(agility, speed) + luckTerm(luck)) + ((Number(shopQuality) || 0) * 2 + (Number(weightAndNumItems) || 0)));
}

/** StealthArmor: the points the worn armour costs by slot and make (leather / chain / plate), halved for a master
 *  (Stealth 100). `worn` = material values (nativeMaterialValue) by slot, null for none. */
export const ARMOR_POINTS = Object.freeze({ chest: [1, 10, 15], legs: [2, 5, 10], leftArm: [1, 4, 6], rightArm: [1, 4, 6], head: [0, 2, 5] });
const make = (material) => { const m = (Number(material) || 0) & 0xF00; return m === 0 ? 0 : m === 0x100 ? 1 : 2; };
export function stealthArmor(worn = {}, master = false) {
  let total = 0;
  for (const [slot, pts] of Object.entries(ARMOR_POINTS)) if (worn[slot] != null) total += pts[make(worn[slot])];
  return master ? t(total / 2) : total;
}

/**
 * StealthCalc(stealth, stealthCheck, tally): `{ stealth, tally, lastCheck }` - the Luck and Agility terms, the armour
 * off, +10 crouching, +20 standing still (and done), else moving slowly or a master halves it; moving fast and no
 * master rolls Luck: a failed roll on the same tick as the last check during a check tallies Stealth -1 and answers 0,
 * otherwise halves. With `tally` a new tick tallies Stealth +1 and stamps the check.
 */
export function stealthCalc(stealth, stealthCheck, tally, { luck = 50, agility = 50, worn = {}, crouching = false, standingStill = false, movingLessThanHalf = false, lastCheck = -1, now = 0, roll01 = 0.5 } = {}) {
  let s = Number(stealth) || 0;
  const master = s >= 100;
  s += luckTerm(luck);
  s += t((Number(agility) || 0) / 5) - 10;
  s -= stealthArmor(worn, master);
  let tallied = 0;
  if (crouching) s += 10;
  if (standingStill) s += 20;
  else if (movingLessThanHalf || master) s = t(s / 2);
  else {
    const lucky = dice100(luck, roll01);
    if (lastCheck === now && stealthCheck && !lucky) { tallied = -1; s = 0; } else s = t(s / 2);
  }
  let stamped = null;
  if (tally && lastCheck !== now) { tallied += 1; stamped = now; }
  return { stealth: s, tally: tallied, lastCheck: stamped };
}

/** CalculateStealthChance(distanceToTarget, target): the target's live Stealth, through StealthCalc(stealth, true,
 *  false) when the target is the player; 2 x ((int)(distance / 0.025) x stealth >> 10), clamped. */
export function stealthChanceOverride(distance, targetStealth, isPlayer, calcCtx = {}) {
  let s = Number(targetStealth) || 0;
  if (isPlayer) s = stealthCalc(s, true, false, calcCtx).stealth;
  return clamp(2 * (((t((Number(distance) || 0) / STEALTH_UNIT) * s) | 0) >> 10));
}

export const OVERRIDES = Object.freeze({ interior: 'calculateInteriorLockpickingChance', exterior: 'calculateExteriorLockpickingChance', pickpocket: 'calculatePickpocketingChance', shoplift: 'calculateShopliftingChance', stealth: 'calculateStealthChance' });
export { SKILLS };
