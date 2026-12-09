// @ts-check
// ER-5: a whole race over a `tuo-course v1` record, kilometre by kilometre through raceStep, the gates through
// vetGate, the clock through raceClock - the law a host drives live and the pins replay headless. The plan here is
// ER-0's four pacing profiles over the record's loops; a live rider's controls take the plan's place (rideInputsOf).
import { tune } from './raceTunables.js';
import { tune as tune0 } from './enduranceTunables.js';
import { loopsOf, courseKm } from './courseSchema.js';
import { stagedCamps, campHoldMin } from './courseLadder.js';
import { newGauges, drink } from './gauges.js';
import { modifiers } from './boons.js';
import { raceKm, raceMods } from './raceStep.js';
import { gateLoop } from './vetGate.js';
import { newClock, addRide, addGate, addHold, elapsed, rideTime, overLimit } from './raceClock.js';
import { planGait } from './hundredSim.js';
import { waterPointsOf } from './raceHazards.js';
import { isNight } from './raceHazards.js';

/** The loops a race runs: the record's gates, or a staged ride's camps as gates whose hold is the night. @param {import('./courseSchema.js').CourseRecord} c */
export function raceLoops(c) {
  const loops = loopsOf(c);
  if (loops.length > 1 || c.tier !== 'staged' && c.tier !== 'grand') return loops;
  const camps = stagedCamps(courseKm(c.points));
  const first = c.points[0];
  const out = [];
  let from = 0;
  for (const at of [...camps, courseKm(c.points)]) { out.push({ from: 0, to: c.points.length - 1, km: at - from, hold_min: at < courseKm(c.points) ? campHoldMin() : 0, finish: at >= courseKm(c.points), ground: first.ground ?? 'turf', terrain: first.terrain ?? first.ground ?? 'turf', heat_c: first.heat_c ?? 20, grade_deg: first.grade_deg ?? 0, points: c.points.length, camp: at < courseKm(c.points) }); from = at; }
  return out;
}

/** The km of each point along the course. @param {import('./courseSchema.js').CourseRecord} c */
function pointKms(c) { const out = [0]; for (let i = 1; i < c.points.length; i++) out.push(courseKm(c.points.slice(0, i + 1))); return out; }

/**
 * One pair over the course under a plan. The pair is raceStep's (ER-0 record + ER-1 reads, the profile built by the
 * caller); `drinks` whether it drinks at water; the start hour sets the dark.
 * @param {import('./courseSchema.js').CourseRecord} c @param {import('./raceStep.js').RacePair & { id: string, drinks?: boolean }} p @param {{ plan: string, startHour?: number, seed: string }} o
 */
export function runRace(c, p, o) {
  const loops = raceLoops(c);
  const water = waterPointsOf({ points: c.points, desert: c.desert }, pointKms(c));
  const base = raceMods(p, { terrain: loops[0].terrain, ground: loops[0].ground, heat_c: loops[0].heat_c }, { gait: 'walk', pushS: 0, settling: false, afoot: null, drafting: false }, { kmSinceStart: 0, kmSinceHold: 0, kmToFinish: 0 });
  let g = newGauges(modifiers({ raceMash: p.raceMash, freshLayoff: p.freshLayoff }).startEnergy);
  let clock = newClock();
  const total = courseKm(c.points);
  // The start is not a hold: ER-1's after-hold tying-up roll waits for the first real hold (the layoff roll is the host's).
  let kmDone = 0, kmSinceHold = Infinity, nextWater = 0;
  const loopReads = [], events = [];
  const pulled = (loop, why) => ({ id: p.id, plan: o.plan, finished: false, pulled: { loop, why }, rideMin: rideTime(clock), elapsedMin: elapsed(clock), holdMin: clock.holdMin, gateMin: clock.gateMin, loops: loopReads, events, energy: g.energy, hydration: g.hydration, hr: g.hr, damage: g.damage, morale: g.morale });
  for (let li = 0; li < loops.length; li++) {
    const L = loops[li];
    const km = Math.round(L.km);
    for (let k = 0; k < km; k++) {
      const gait = planGait(o.plan, li, k, km, loops.length);
      const hour = (o.startHour ?? 6) + elapsed(clock) * tune('endurance.clock.NIRN_MIN_PER_REAL_MIN') / 60;
      const pushS = o.plan === 'front-runner' && li === loops.length - 1 && km - k <= tune0('endurance.sim.PUSH_LAST_KM') ? tune('endurance.ctrl.PUSH_BURST_S') : 0;
      const r = raceKm(g, p, { terrain: L.terrain, ground: L.ground, heat_c: L.heat_c, grade_deg: L.grade_deg, night: isNight(hour) }, { gait, pushS, settling: false, afoot: null, drafting: false }, { kmSinceStart: kmDone, kmSinceHold, kmToFinish: total - kmDone, gapM: null }, o.seed);
      g = r.gauges; kmDone++; kmSinceHold++;
      clock = addRide(clock, r.minutes);
      for (const e of r.events) events.push({ km: kmDone, event: e });
      if (r.events.includes('metabolic')) return pulled(li, 'metabolic');
      if (r.events.includes('pulled-up')) return pulled(li, 'tying-up');
      while (nextWater < water.length && water[nextWater] <= kmDone) { if (water[nextWater] > 0 && kmDone < total) g = drink(g, p.drinks ?? true); nextWater++; }
      if (overLimit(clock, c.tier)) return pulled(li, 'overtime');
    }
    const gate = gateLoop(g, { recovery: p.stats.recovery }, { holdMin: L.hold_min, finish: L.finish, crewed: p.crewed, refillMult: base.refillMult * (L.camp ? tune('endurance.course.CAMP_REFILL_MULT') : 1), hydration: tune0('endurance.sim.HOLD_HYDRATION') + (p.crewed ? 5 : 0), heatC: L.heat_c, recoveryMult: base.recoveryMult });
    g = gate.gauges;
    clock = addGate(clock, gate.gateMin);
    loopReads.push({ loop: li, energy: g.energy, hydration: g.hydration, hr: g.hr, present: gate.gateMin, pulled: gate.pulled });
    if (gate.pulled) return pulled(li, gate.pulled);
    clock = addHold(clock, gate.holdMin);
    kmSinceHold = 0;
  }
  return { id: p.id, plan: o.plan, finished: true, pulled: null, rideMin: rideTime(clock), elapsedMin: elapsed(clock), holdMin: clock.holdMin, gateMin: clock.gateMin, loops: loopReads, events, energy: g.energy, hydration: g.hydration, hr: g.hr, damage: g.damage, morale: g.morale };
}

/** A field placed: finishers by ride time, then the pulled. @param {import('./courseSchema.js').CourseRecord} c @param {readonly (import('./raceStep.js').RacePair & { id: string, drinks?: boolean, plan: string })[]} field @param {{ startHour?: number, seed: string }} o */
export function runField(c, field, o) {
  const results = field.map((p) => runRace(c, p, { plan: p.plan, startHour: o.startHour, seed: `${o.seed}:${p.id}` }));
  const finished = results.filter((r) => r.finished).sort((a, b) => a.rideMin - b.rideMin || a.id.localeCompare(b.id));
  return { results, finished: finished.length, failed: results.length - finished.length, winner: finished[0]?.id ?? null, order: finished.map((r) => r.id) };
}
