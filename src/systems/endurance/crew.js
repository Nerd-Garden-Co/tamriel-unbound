// @ts-check
// ER-5 (design "Crew"): up to four crew per horse, each role a mini-game as a law - the Cooler's rhythm (sponge,
// scrape, repeat; too fast and the water insulates), the Water-bearer's buckets between crew points at least
// CREW_POINT_MIN_KM apart, the Farrier's thrown shoe and the bad nail, the Feeder's mash ready before the arrival,
// the Timekeeper's out-time. Crew earn a share and a reputation.
import { tune } from './raceTunables.js';
import { tune as tune0 } from './enduranceTunables.js';
import { stream } from './seedStream.js';

export const CREW_ROLES = Object.freeze(['cooler', 'water-bearer', 'farrier', 'feeder', 'timekeeper']);

/** A crew list is at most ROLES_MAX, each role once. @param {readonly string[]} roles */
export function crewOf(roles) {
  const out = [];
  for (const r of roles) if (CREW_ROLES.includes(r) && !out.includes(r) && out.length < tune('endurance.crew.ROLES_MAX')) out.push(r);
  return out;
}

/** The Cooler's rhythm: the beats between sponge and scrape; a beat inside the window counts, under it insulates (counts nothing), over it is a slow beat (half). Returns the share of a full sponge's drop earned. @param {readonly number[]} beatsS */
export function coolerRhythm(beatsS) {
  if (!beatsS.length) return { share: 0, good: 0, fast: 0, slow: 0, bpm: 0 };
  const lo = tune('endurance.crew.COOL_BEAT_MIN_S'), hi = tune('endurance.crew.COOL_BEAT_MAX_S');
  let good = 0, fast = 0, slow = 0;
  for (const b of beatsS) { if (b < lo) fast++; else if (b > hi) slow++; else good++; }
  const share = (good + slow * 0.5) / beatsS.length;
  return { share, good, fast, slow, bpm: tune0('endurance.gauge.SPONGE_BPM') * share };
}

/** The Water-bearer's logistics: crew points along the course, each at least the minimum apart, the buckets each carries and the litres. @param {readonly number[]} pointKms */
export function waterBearer(pointKms) {
  const minKm = tune('endurance.crew.CREW_POINT_MIN_KM');
  const kept = [];
  for (const k of [...pointKms].sort((a, b) => a - b)) if (!kept.length || k - kept[kept.length - 1] >= minKm) kept.push(k);
  const litres = kept.length * tune('endurance.crew.BUCKETS_PER_POINT') * tune('endurance.crew.BUCKET_L');
  return { points: kept, refused: pointKms.length - kept.length, litres, drinks: Math.floor(litres / tune('endurance.hazard.WATER_L_PER_DRINK')) };
}

/** The Farrier: a shoe thrown on rocky kilometres (seeded), the replacement's minutes, and the bad nail that lames. @param {number} rockKm @param {string} seedKey @param {{ farrier?: boolean }} [o] */
export function farrier(rockKm, seedKey, o = {}) {
  const s = stream('farrier', seedKey);
  const thrown = s() < 1 - Math.pow(1 - tune('endurance.crew.THROWN_SHOE_PER_ROCK_KM'), Math.max(0, rockKm));
  if (!thrown) return { thrown: false, replaced: false, minutes: 0, badNail: false, damage: 0 };
  if (!o.farrier) return { thrown: true, replaced: false, minutes: 0, badNail: false, damage: 0 };
  const bad = s() < tune('endurance.crew.BAD_NAIL_CHANCE');
  return { thrown: true, replaced: true, minutes: tune('endurance.crew.SHOE_REPLACE_MIN'), badNail: bad, damage: bad ? tune('endurance.crew.BAD_NAIL_DAMAGE') : 0 };
}

/** The Feeder: the mash is ready when the prep began MASH_PREP_MIN before the arrival. */
export const feeder = (prepStartedMinBeforeArrival) => ({ mashReady: prepStartedMinBeforeArrival >= tune('endurance.crew.MASH_PREP_MIN'), minutesShort: Math.max(0, tune('endurance.crew.MASH_PREP_MIN') - prepStartedMinBeforeArrival) });

/** The Timekeeper: the out-time called, and the minutes lost when the pair leaves after it (lost ride time, nothing more). */
export const timekeeper = (inMin, holdMin, leftAtMin) => ({ outTime: inMin + holdMin, lateMin: Math.max(0, leftAtMin - (inMin + holdMin)), early: leftAtMin < inMin + holdMin });

/** What the crew earn: the share of the winnings split evenly, and the reputation a gate moves. @param {readonly string[]} crew */
export function crewShare(winnings, crew) {
  const n = crewOf(crew).length;
  const pot = Math.max(0, winnings) * tune('endurance.crew.SHARE');
  return { pot: n ? pot : 0, each: n ? pot / n : 0 };
}

export const crewRep = (rep, passed) => rep + (passed ? tune('endurance.crew.REP_PER_PASS') : tune('endurance.crew.REP_PER_PULL'));
