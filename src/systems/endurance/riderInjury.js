// @ts-check
// ER-6 (design "Rider death and injury"): a kick in the pen, a fall, a Tier-3 shortcut, a swim, a Frost Run's exposure,
// bandits on the road. An injury halves riding stamina for its days; the worst kinds roll a death. If the sandbox has
// permadeath for characters a race inherits it; if not, death drops the rider at the last gate, out of the race, and
// the horse wanders until caught.
import { tune } from './riderTunables.js';

export const INJURY_KINDS = Object.freeze(['kick', 'fall', 'shortcut-fall', 'drowning', 'exposure', 'bandits']);

const num = (v, d = 0) => (Number.isFinite(v) ? /** @type {number} */ (v) : d);

/** The death chance an injury kind carries before its days are counted. */
export function fatalChance(kind) {
  if (kind === 'shortcut-fall') return tune('endurance.injury.SHORTCUT_FALL_DEATH');
  if (kind === 'drowning') return tune('endurance.injury.DROWN_DEATH');
  if (kind === 'exposure') return tune('endurance.injury.EXPOSURE_DEATH');
  return 0;
}

/** An injury: its days and the stamina it halves, or a death on the kind's roll (the draw the caller's). @param {() => number} draw */
export function riderInjury(kind, draw) {
  if (!INJURY_KINDS.includes(kind)) return { ok: false, reason: 'unknown-injury', fatal: false, days: 0, staminaMult: 1 };
  const fatal = fatalChance(kind) > 0 && draw() < fatalChance(kind);
  return { ok: true, reason: null, fatal, days: fatal ? 0 : tune(`endurance.injury.DAYS.${kind}`), staminaMult: fatal ? 1 : tune('endurance.injury.STAMINA_MULT') };
}

/** The rider's stamina ceiling while injured days remain. */
export const injuredStaminaMax = (max, daysLeft) => (num(daysLeft) > 0 ? num(max) * tune('endurance.injury.STAMINA_MULT') : num(max));

/** A rider's death in a race. */
export function riderDeathInRace(sandboxPermadeath) {
  if (sandboxPermadeath) return { permadeath: true, rider: 'dead', outOfRace: true, horse: 'wanders-until-caught' };
  return { permadeath: false, rider: 'dropped-at-last-gate', outOfRace: true, horse: 'wanders-until-caught' };
}
