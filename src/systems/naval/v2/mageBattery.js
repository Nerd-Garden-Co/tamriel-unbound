// @ts-check
// THE MAGE BATTERY'S LAW - the fifth side a ship fights from, her
// Sea-mage at the quarterdeck rail: one muzzle at the hull build's own `mage` station (navalShips.js HULL_BUILDS - every
// hull with a crew carries one, so a Small Ship or a Carrack lays him as a galley does; no model is changed), a flat
// spell flight (no gravity: navalBallistics.js shotPosition with g 0, MAGE_GUN.speed), a Fireball's fire or a Shock's men
// at the hit (engines.js MAGE_FIRE_CHANCE / MAGE_SHOCK_CREW), and the wire's code after the four sides (MAGE_SIDE_CODE:
// a volley so coded is dropped by a client that reads the four alone - the validator's bound). The LAY (G,
// owner row 116): the station has an arc of its own - the quarter on either hand - laid before any gun's, then the gun
// that bears, then the mage wherever no gun does. Pure; the host's sites that read it are navalHost.js's batteries,
// lookSide, fire and the shot field.
import { hullBuild, batteryOf } from '../navalShips.js';
import { shotPosition } from '../navalBallistics.js';
import { sideForBearing } from '../navalGunnery.js';
import { MAGE_GUN, MAGE_SIDE, MAGE_SIDE_CODE, MAGE_FIRE_CHANCE, MAGE_SHOCK_CREW } from './engines.js';

/** The mage's own arc off the quarterdeck: MAGE_QUARTER_ARC degrees either side of the quarter line, which lies
 *  MAGE_QUARTER_BEARING degrees off the bow on either hand (he turns on the quarterdeck; the guns do not). */
export const MAGE_QUARTER_BEARING = 135;
export const MAGE_QUARTER_ARC = 20;

/** The mage battery of a hull while a Sea-mage stands her quarterdeck station: `{ side, gun, muzzles: [[x, y, z]] }`, else null. */
export function mageBatteryOf(hull, { hasMage = false, on = true } = {}) {
  if (!on || !hasMage) return null;
  const b = hullBuild(hull);
  if (!b?.mage) return null;   // a rowboat and a large boat carry no quarterdeck rail to stand a mage at
  return { side: MAGE_SIDE, gun: MAGE_SIDE, muzzles: [[...b.mage.at]] };
}

/** Whether a look's bearing (navalGunnery.js bearingOf: degrees off the bow, starboard positive) lies in the mage's own arc. */
export const mageStationBears = (bearing) => Math.abs(Math.abs(bearing) - MAGE_QUARTER_BEARING) <= MAGE_QUARTER_ARC;

/**
 * The battery a look's bearing lays on a hull (the helm's lookSide): the mage's own arc first while his battery stands
 * (`mage`, mageBatteryOf's answer or null), then the gun that bears there (sideForBearing's), then the mage wherever
 * no gun bears; null with neither.
 * @param {number} hull @param {number} bearing @param {{ side: string } | null} mage
 * @returns {'starboard'|'port'|'bow'|'stern'|'mage'|null}
 */
export function mageLaySide(hull, bearing, mage) {
  if (mage && mageStationBears(bearing)) return MAGE_SIDE;
  const side = sideForBearing(bearing);
  if (batteryOf(hull, side)) return side;
  return mage ? MAGE_SIDE : null;
}

/** The spell's place `t` seconds out: flat - the ball's law with no gravity. */
export const mageFlight = (p0, v0, t, out = [0, 0, 0]) => shotPosition(p0, v0, t, 0, out);

/** The spell's seconds to a range (its speed is the bound; past MAGE_GUN.range it is spent). */
export function mageSecondsTo(range) {
  if (!(range >= 0) || range > MAGE_GUN.range) return null;
  return range / MAGE_GUN.speed;
}

/** What a spell does at the hit, off one roll: a Fireball's fire (the gun's hull/sail) or a Shock's men. */
export function mageHitOf(roll) {
  const fire = roll < MAGE_FIRE_CHANCE;
  return fire ? { kind: 'fireball', hull: MAGE_GUN.hull, sail: MAGE_GUN.sail, crew: MAGE_GUN.crew, fire: true } : { kind: 'shock', hull: 0, sail: 0, crew: MAGE_SHOCK_CREW, fire: false };
}

/** The wire's side code for a battery (navalWire.js SIDE_CODES' four, then the mage's), or -1 for none. */
export const mageWireCodeOf = (side, sideCodes) => (side === MAGE_SIDE ? MAGE_SIDE_CODE : sideCodes.indexOf(side));
/** The side a wire code names under v2 (the four, then the mage's), or null. */
export const mageSideOfCode = (code, sideCodes, { v2 = false } = {}) => (v2 && code === MAGE_SIDE_CODE ? MAGE_SIDE : sideCodes[code] ?? null);
