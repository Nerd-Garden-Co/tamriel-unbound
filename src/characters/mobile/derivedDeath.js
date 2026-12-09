// @ts-check
// THE DERIVED DEATH. No death animation exists and none is made, so a slain
// foe's last moment is built from the frames it has: the killing blow's Hurt plays and stands on its last frame
// (MobileUnit.holdHurt) while the blow's shove runs out - Dramatic Deaths' hold, knockback spent and the feet down -
// then the living picture crosses to the corpse flat. Off (the default) a slain foe is its corpse at once, DFU's own.
import { feelTune } from './feelAnimTunables.js';

/** Whether a death plays the derived sequence: off until the owner's word on its preview strip. */
export const derivedDeathOn = () => feelTune('feel.foe.DERIVED_DEATH') !== 0;

/** The two pictures' alphas `since` seconds after the shove ran out (negative or NaN while it runs): the living sprite's
 *  and the corpse flat's, a linear cross over `crossS`. @param {number} since @param {number} [crossS] */
export function deathCross(since, crossS = feelTune('feel.foe.DEATH_CROSS_S')) {
  if (!(since >= 0)) return { living: 1, corpse: 0 };
  const k = crossS > 0 ? Math.min(1, since / crossS) : 1;
  return { living: 1 - k, corpse: k };
}
