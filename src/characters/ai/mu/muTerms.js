// MB-L4c phase 3 - two terms the senses hook reads off the port: PlayerEnterExit.IsPlayerInDarkness (the Shadow
// escape's gate) and the target's worn view for the hearing law (its armour, its gait, its Stealth, the Acute Hearing
// career bit and the Improved Acute Hearing enchantment the port already folds for enemy sounds).
import { playerInSunlight } from '../../../systems/passiveSpecials.js';
import { SPECIAL_ABILITY_BITS } from '../../../systems/specialAdvantages.js';
import { entityImprovedAcuteHearing } from '../../../systems/enchantments.js';
import { skillValue, SKILLS } from '../../../systems/skills.js';
import { equipTableOf } from '../../../systems/equip.js';
import { muItemView } from './muEquipActs.js';

/** PlayerEnterExit.IsPlayerInDarkness = !IsPlayerInSunlight (PlayerEnterExit.cs:371 is the port's playerInSunlight). */
export const isPlayerInDarkness = (nowMinutes = null) => !playerInSunlight(nowMinutes);

/** The career's Acute Hearing bit and the ImprovedAcuteHearing enchantment state (enemySounds.js acuteHearingMultiplier's two reads). */
export function acuteHearingOf(entity) {
  const bits = entity?.career?.abilityFlagsAndSpellPointsBitfield ?? 0;
  return { acuteHearing: (bits & SPECIAL_ABILITY_BITS.acuteHearing) !== 0, improvedAcuteHearing: entityImprovedAcuteHearing(entity) };
}

/** CanHearTarget's view of the target: `equipped(slot)` as the law's item view, grounded, speed, live Stealth, the two hearing words. */
export function targetWornView(target, { grounded = true, speed = 0 } = {}) {
  const slots = equipTableOf(target);
  return { equipped: (slot) => muItemView(slots[slot] ?? null), grounded, speed, stealth: skillValue(target, SKILLS.Stealth), ...acuteHearingOf(target) };
}
