// @ts-check
// NAVAL-V2 3.1 - THE CAPTAINS' RIGS: a square rig (the galleon, the carrack) is best 135-150 off the eye and nearly
// dead in it; a lateen (the dhow, the galley under sail) best 45-90 off and keeps a quarter of her way head to wind.
// `offRun` as navalAI.js windFactor reads it: 0 running, 180 head to wind. The player keeps SAIL-FREE (helmWay.js);
// off, every captain sails windFactor as pinned (the hosts read `rigOf(cls, on)` null = v1).
import { HULL } from '../navalShips.js';

export const RIGS = Object.freeze({ square: 'square', lateen: 'lateen' });
/** Each rig's share by offRun (degrees), lerped between the knots. */
export const RIG_FACTOR = Object.freeze({
  square: Object.freeze([[0, 0.85], [30, 1], [45, 1], [100, 0.9], [135, 0.6], [150, 0.3], [180, 0.08]]),
  lateen: Object.freeze([[0, 0.7], [45, 0.85], [90, 1], [135, 1], [150, 0.6], [165, 0.4], [180, 0.25]]),
});
/** The Large Boat's lateen rigs (world/ships/largeBoatRig.js plans 0 and 3). */
export const LATEEN_VARIANTS = Object.freeze([0, 3]);
/** A class's rig: its own row, else by hull - the Large Boat's by her variant, the galley a lateen, the rest square. */
export function rigOf(cls, on = true, variant = 0) {
  if (!on || !cls) return null;
  if (cls.rig) return cls.rig;
  if (cls.hull === HULL.LargeGalley) return RIGS.lateen;
  if (cls.hull === HULL.LargeBoat) return LATEEN_VARIANTS.includes(variant | 0) ? RIGS.lateen : RIGS.square;
  return RIGS.square;
}
/** The point of sail's share for a rig, `offRun` in degrees. */
export function windFactorOf(rig, offRun) {
  const knots = RIG_FACTOR[rig] ?? RIG_FACTOR.square;
  const d = Math.min(180, Math.abs(Number(offRun) || 0));
  for (let i = 1; i < knots.length; i++) {
    const [a, fa] = knots[i - 1], [b, fb] = knots[i];
    if (d <= b) return Math.round((fa + ((fb - fa) * (d - a)) / (b - a)) * 10000) / 10000;
  }
  return knots[knots.length - 1][1];
}
/** The same with radians, as navalAI.js hands them. */
export const windFactorRad = (rig, offRun) => windFactorOf(rig, (Math.abs(offRun) * 180) / Math.PI);
