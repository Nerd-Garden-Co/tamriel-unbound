// Monster University 1.0.0 - EnemySensesEnhancement.cs off the IL, the hearing and wariness halves. Each enemy gets
// its own eyes and ears out of the mod's table instead of DFU's one radius for all, armour makes its wearer loud,
// and an enemy that knows something is there but cannot see it widens its cone while it searches.
import { SENSE_VALUES, ARMOR_SLOTS, SLOT, GROUP, SKILL } from './tables.js';

/** SetSenseValues' fallbacks when the table has no row for the enemy. sightRadius keeps whatever DFU set. [IL_3ca4] */
export const DEFAULT_SIGHT_ACUITY = 1.0;
export const DEFAULT_HEARING_RADIUS = 16.0;
export const DEFAULT_FOV_STANDARD = 190.0;
export const DEFAULT_FOV_WARY = 220.0;
/** The player's light is re-checked on one frame in eighty-seven. [IL_3c16] */
export const LIGHT_CHECK_EVERY_FRAMES = 87;
/** CanHearTarget's bar: a noise louder than this, carried this far, is heard. [IL_41d8] */
export const HEARING_BAR = 7.0;
export const ACUTE_HEARING_GAIN = 1.3;
export const IMPROVED_ACUTE_HEARING_GAIN = 1.5;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** EnemySensesEnhancement::SetSenseValues - the enemy's row, or DFU's defaults where it has none. [IL_3ca4] */
export function senseValues(mobileId, dfuSightRadius) {
  const row = SENSE_VALUES.get(mobileId);
  if (!row) {
    return {
      sightAcuity: DEFAULT_SIGHT_ACUITY,
      fieldOfViewStandard: DEFAULT_FOV_STANDARD,
      fieldOfViewWary: DEFAULT_FOV_WARY,
      hearingRadius: DEFAULT_HEARING_RADIUS,
      sightRadius: dfuSightRadius,
    };
  }
  return { sightAcuity: row[0], fieldOfViewStandard: row[1], fieldOfViewWary: row[2], hearingRadius: row[3], sightRadius: row[4] };
}

/** EnemySensesEnhancement::GetNoise - armour, gait and the Stealth skill into one loudness, 1..20. [IL_3a00] */
export function noiseOf({ equipped, grounded, speed, stealth }) {
  let noise = 1.0;
  for (const slot of ARMOR_SLOTS) {
    const item = equipped(slot);
    if (!item) continue;
    if (item.itemGroup !== GROUP.Armor) continue;
    let amount = item.nativeMaterialValue !== 0 ? 0.9 : 0.3;
    if (slot === SLOT.Feet) amount *= grounded ? 4 : 1;
    else if (slot === SLOT.LegsArmor) amount *= grounded ? 2 : 1;
    else if (slot === SLOT.Head) amount *= 0.5;
    noise += amount;
  }
  let n = (noise * (1.0 + speed)) / 2;
  n *= (120 - stealth) / 100;
  if (stealth === 100) n /= 2;
  return clamp(n, 1, 20);
}

/** EnemySensesEnhancement::CanHearTarget - static geometry deafens; otherwise distance against loudness. [IL_412c] */
export function canHearTarget({ distanceToTarget, hearingRadius, blockedByStaticGeometry, noise, acuteHearing, improvedAcuteHearing }) {
  if (distanceToTarget > hearingRadius) return false;
  if (blockedByStaticGeometry) return false;
  let n = noise;
  if (acuteHearing) n *= improvedAcuteHearing ? IMPROVED_ACUTE_HEARING_GAIN : ACUTE_HEARING_GAIN;
  return Math.sqrt(hearingRadius - distanceToTarget + 1) * n > HEARING_BAR;
}

/** EnemySensesEnhancement::Update - wary = something is detected but not in sight; the cone follows. [IL_3bcc] */
export function waryState({ detectedTarget, targetInSight, values }) {
  const isWary = Boolean(detectedTarget) && !targetInSight;
  return { isWary, fieldOfView: isWary ? values.fieldOfViewWary : values.fieldOfViewStandard };
}

/** The frame on which Update re-tests the player's own light. [IL_3c11] */
export const lightCheckDue = (frameCount) => frameCount % LIGHT_CHECK_EVERY_FRAMES === 0;

export { SKILL };
