// @ts-check
// ER-5 (design "Navigation", the Wayfinding line): the marking a tier carries and how far a rider sees it, the routes
// a rider remembers, and what the Wayfinding techniques change on the day (Ribbon Sight, Route Memory, Terrain Reading,
// Weather Sense, Map Making; Herd Tracking is ER-4's). Laws only; the drawing of a ribbon is a host's.
import { tune } from './raceTunables.js';
import { courseKm, pointAlong, legKms } from './courseSchema.js';
import { MARKING } from './courseLadder.js';

export const WAYFINDING_TECHNIQUES = Object.freeze(['Ribbon Sight', 'Route Memory', 'Terrain Reading', 'Weather Sense', 'Herd Tracking', 'Map Making']);

/** The ribbons along a marked course, every RIBBON_M of its tier; none on an unmarked tier. @param {import('./courseSchema.js').CourseRecord} c */
export function ribbonsOf(c) {
  const m = tune(`endurance.mark.RIBBON_M.${c.tier}`);
  if (!(m > 0) || !MARKING[c.tier]?.ribbons) return [];
  const out = [];
  const total = courseKm(c.points);
  for (let at = m / 1000; at < total; at += m / 1000) { const p = pointAlong(c.points, at); out.push({ x: p.x, y: p.y, km: at, leg: p.leg }); }
  return out;
}

/** Chalk at the junctions (the points between the ends) on the tiers that carry it. @param {import('./courseSchema.js').CourseRecord} c */
export function chalkOf(c) {
  if (!MARKING[c.tier]?.chalk) return [];
  const legs = legKms(c.points);
  const out = [];
  let km = 0;
  for (let i = 1; i < c.points.length - 1; i++) { km += legs[i - 1]; out.push({ x: c.points[i].x, y: c.points[i].y, km, leg: i }); }
  return out;
}

/** Kilometres a mark is seen at: the base, scaled by Wayfinding, Ribbon Sight, halved by night. @param {{ wayfinding?: number, ribbonSight?: boolean, night?: boolean }} r */
export function markSightKm(r = {}) {
  let km = tune('endurance.mark.SIGHT_KM') * (1 + Math.min(100, Math.max(0, r.wayfinding ?? 0)) / 100 * tune('endurance.mark.SIGHT_WAYFINDING_MULT'));
  if (r.ribbonSight) km *= tune('endurance.mark.RIBBON_SIGHT_MULT');
  if (r.night) km *= tune('endurance.mark.NIGHT_SIGHT_MULT');
  return km;
}

/** Whether a mark `distKm` off is seen. */
export const marksSeen = (distKm, r = {}) => distKm <= markSightKm(r);

/** A rider's memory of routes: legs ridden by course, known once ridden REMEMBER_RIDES times (once with Route Memory). @param {Record<string, Record<string, number>>} mem */
export function rememberLeg(mem, courseId, leg) {
  const rides = { ...(mem[courseId] ?? {}) };
  rides[String(leg)] = (rides[String(leg)] ?? 0) + 1;
  return { ...mem, [courseId]: rides };
}

/** @param {Record<string, Record<string, number>>} mem */
export function legKnown(mem, courseId, leg, routeMemory = false) {
  const n = mem[courseId]?.[String(leg)] ?? 0;
  return n >= (routeMemory ? tune('endurance.mark.REMEMBER_RIDES_MEMORY') : tune('endurance.mark.REMEMBER_RIDES'));
}

/** @param {Record<string, Record<string, number>>} mem */
export const knownLegs = (mem, courseId, legCount, routeMemory = false) => Array.from({ length: legCount }, (_, i) => i).filter((i) => legKnown(mem, courseId, i, routeMemory));

/** What the techniques change: the quickest line on open ground, the weather's warning, the right to write a book. @param {readonly string[]} techniques @param {{ wayfinding?: number, openGround?: boolean }} [r] */
export function wayfindingEffects(techniques, r = {}) {
  const has = (k) => techniques.includes(k);
  return {
    ribbonSight: has('Ribbon Sight'),
    routeMemory: has('Route Memory'),
    terrainBoon: has('Terrain Reading') && r.openGround ? tune('endurance.mark.TERRAIN_READ_BOON') : 0,
    weatherLeadMin: has('Weather Sense') ? tune('endurance.mark.WEATHER_SENSE_LEAD_MIN') : 0,
    herdTracking: has('Herd Tracking'),
    mayWriteBooks: has('Map Making') && (r.wayfinding ?? 0) >= tune('endurance.book.AUTHOR_WAYFINDING'),
  };
}
