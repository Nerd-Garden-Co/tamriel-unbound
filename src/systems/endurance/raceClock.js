// @ts-check
// ER-5 (ENDURANCE-PLAN default 1, the design's own: limits and holds in REAL minutes, the Nirn calendar underneath
// for riding hours and the season): the race clock. Ride time runs from the start to an accepted pulse; the hold is
// the only clock that stops; out-time is in-time plus the hold; a staged ride closes at the riding hours' end.
import { tune } from './raceTunables.js';
import { withinRidingHours } from './courseLadder.js';

/** @typedef {{ rideMin: number, gateMin: number, holdMin: number, penaltyMin: number }} RaceClock */

/** @returns {RaceClock} */
export const newClock = () => ({ rideMin: 0, gateMin: 0, holdMin: 0, penaltyMin: 0 });

/** @param {RaceClock} c */
export const addRide = (c, min) => ({ ...c, rideMin: c.rideMin + Math.max(0, min) });
/** The minutes from arrival to an accepted pulse are ride time too (design: "everything from arrival to an accepted pulse is ride time"). @param {RaceClock} c */
export const addGate = (c, min) => ({ ...c, gateMin: c.gateMin + Math.max(0, min) });
/** @param {RaceClock} c */
export const addHold = (c, min) => ({ ...c, holdMin: c.holdMin + Math.max(0, min) });
/** @param {RaceClock} c */
export const addPenalty = (c, min) => ({ ...c, penaltyMin: c.penaltyMin + Math.max(0, min) });

/** What the scoreboard reads: ride time (the ride and the gates) and the elapsed day. @param {RaceClock} c */
export const rideTime = (c) => c.rideMin + c.gateMin + c.penaltyMin;
/** @param {RaceClock} c */
export const elapsed = (c) => c.rideMin + c.gateMin + c.holdMin + c.penaltyMin;

/** The gate's out-time: the in-time plus the hold. */
export const outTime = (inMin, holdMin) => inMin + Math.max(0, holdMin);

/** The tier's limit in real minutes (0 = none: a staged ride is bounded by its hours). */
export const limitMin = (tier) => tune(`endurance.clock.LIMIT_MIN.${tier}`);

/** Over the limit? @param {RaceClock} c */
export function overLimit(c, tier) {
  const lim = limitMin(tier);
  return lim > 0 && elapsed(c) > lim;
}

/** Nirn minutes a real minute spans, and the Nirn hour after `realMin` from a start hour. */
export const nirnHourAfter = (startHour, realMin) => ((startHour + realMin * tune('endurance.clock.NIRN_MIN_PER_REAL_MIN') / 60) % 24 + 24) % 24;

/** Riding outside the hours on a staged race costs double the overtime. */
export function overtimeMinutes(startHour, fromRealMin, toRealMin) {
  let over = 0;
  for (let m = Math.floor(fromRealMin); m < toRealMin; m++) if (!withinRidingHours(nirnHourAfter(startHour, m))) over++;
  return { overtimeMin: over, penaltyMin: over * tune('endurance.clock.OVERTIME_MULT') };
}

/** Real minutes until the riding hours close from `startHour` + `realMin`. */
export function minutesToHoursClose(startHour, realMin) {
  const h = nirnHourAfter(startHour, realMin);
  if (!withinRidingHours(h)) return 0;
  return (tune('endurance.course.RIDING_TO_H') - h) * 60 / tune('endurance.clock.NIRN_MIN_PER_REAL_MIN');
}
