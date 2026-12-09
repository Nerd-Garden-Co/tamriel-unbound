// @ts-check
// M2-9: TRESPASSER - DISPEL AND DISARM, pure, off the IL (vendor/trespasser/il/).
//   Update's Steal-mode activation (IL_1419): a locked action door of lock 20 or more under Dispel.Enable ->
//   AttemptDispelMagicalLock (IL_1760): Lockpicking under the requirement does nothing; tools required and none
//   says "No Thieves' Tools equipped"; GetDispelChance (IL_1f08): base + round((Agi-50)/10) + round((Int-50)/10) +
//   round((Luck-50)/10) + 15 x (Lockpicking - requirement) - (lock - 20), under 0 reads 0 and tallies nothing, else
//   Lockpicking tallied 2; Dice100 -> "The warding spell dissipates", the lock 0; else the door is remembered and the
//   tools wear 50 - chance (at least 1).
//   A trap in Steal mode (IsTrap, not disarmed) -> AttemptDisarmTrap (IL_182c): tools as above; GetDisarmChance
//   (IL_1fc8): base + Lockpicking / 2 + round((Int-50)/2.5) + round((Agi-50)/2.5) + round((Luck-50)/5), 5..95,
//   Lockpicking tallied 1; Dice100 -> "The trap has been disarmed", the trap's flag and sound cleared, its highlight
//   off; else highlighted, and - AlwaysTriggerOnFail or a failed Luck roll - the trap fires at you; the tools wear
//   50 - chance (at least 1).
import { roundToInt } from './trespasserSettings.js';
import { dice100 } from '../../../combat/formulas.js';
import { tune } from './trespasserTunables.js';

export const MAGIC_LOCK = 20;
/** The ruleset's trespasser.dispel.perPoint / tools.wearBase rows. */
export const dispelPerPoint = () => tune('trespasser.dispel.perPoint');
export const toolsWearBase = () => tune('trespasser.tools.wearBase');
export const DISPEL_TEXT = 'The warding spell dissipates';
export const DISARM_TEXT = 'The trap has been disarmed';
export const NO_TOOLS_TEXT = "No Thieves' Tools equipped";
const wear = (chance) => Math.max(1, toolsWearBase() - chance);

/** GetDispelChance: `{ chance, tally }` (tally 2 on Lockpicking unless the chance fell under 0). */
export function dispelChance(base, lock, { agility = 50, intelligence = 50, luck = 50, lockpicking = 0 } = {}, requirement = 95) {
  let c = (Number(base) || 0) + roundToInt((agility - 50) / 10) + roundToInt((intelligence - 50) / 10) + roundToInt((luck - 50) / 10);
  c += dispelPerPoint() * (lockpicking - requirement);
  c -= (lock - MAGIC_LOCK);
  return c < 0 ? { chance: 0, tally: 0 } : { chance: c, tally: 2 };
}
/** AttemptDispelMagicalLock: `{ tried, say, dispelled, remembered, toolsWear, tally }`.
 * @param {*} lock
 * @param {Record<string, any>} [o]
 */
export function attemptDispel(lock, { settings, tools = null, stats = {}, roll01 = 0.5 } = {}) {
  const out = { tried: false, say: null, dispelled: false, remembered: false, toolsWear: 0, tally: 0 };
  if ((stats.lockpicking ?? 0) < settings.dispelLevel) return out;
  if (settings.dispelRequireTools && !tools) { out.say = NO_TOOLS_TEXT; return out; }
  out.tried = true;
  const { chance, tally } = dispelChance(settings.dispelChance, lock, stats, settings.dispelLevel);
  out.tally = tally;
  if (dice100(chance, roll01)) { out.say = DISPEL_TEXT; out.dispelled = true; return out; }
  out.remembered = true;
  if (tools) out.toolsWear = wear(chance);
  return out;
}

/** GetDisarmChance: 5..95, Lockpicking tallied 1. */
export function disarmChance(base, { lockpicking = 0, intelligence = 50, agility = 50, luck = 50 } = {}) {
  let c = (Number(base) || 0) + Math.trunc(lockpicking / 2);
  c += roundToInt((intelligence - 50) / 2.5) + roundToInt((agility - 50) / 2.5) + roundToInt((luck - 50) / 5);
  return Math.max(5, Math.min(95, c));
}
/** AttemptDisarmTrap: `{ tried, say, disarmed, highlight, triggered, toolsWear, tally }`.
 * @param {Record<string, any>} [o]
 */
export function attemptDisarm({ settings, tools = null, stats = {}, roll01 = 0.5, luckRoll01 = 0.5 } = {}) {
  const out = { tried: false, say: null, disarmed: false, highlight: null, triggered: false, toolsWear: 0, tally: 0 };
  if (settings.disarmRequireTools && !tools) { out.say = NO_TOOLS_TEXT; return out; }
  out.tried = true; out.tally = 1;
  const chance = disarmChance(settings.disarmChance, stats);
  if (dice100(chance, roll01)) { out.say = DISARM_TEXT; out.disarmed = true; out.highlight = false; } else {
    out.highlight = true;
    if (settings.disarmAlwaysTrigger || !dice100(stats.luck ?? 50, luckRoll01)) out.triggered = true;
  }
  if (tools) out.toolsWear = wear(chance);
  return out;
}
