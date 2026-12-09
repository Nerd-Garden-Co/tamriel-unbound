// @ts-check
// ER-0 (design next step 1): a simulated Hundred for twenty horse-and-rider pairs over the worked Bjoulsae course - five
// loops, four gates, two long holds - so the tuning can be checked: about half the field should fail, and walking into
// the gates should win. Seeded, so the pins replay exactly; the host never runs it (the tests and the pins do).
import { tune } from './enduranceTunables.js';
import { newHorse, gaitSpeedKmh } from './horseStats.js';
import { effectiveStats } from './horseAge.js';
import { modifiers } from './boons.js';
import { newGauges, ride, rest, hold, drink, sponge, metabolic, trotOutFails, pulseRead } from './gauges.js';
import { stream } from './seedStream.js';

export const PLANS = Object.freeze(['front-runner', 'own-ride', 'late-surger', 'negative-split']);
/** The loops' ground for Soundness (the worked course: flats, hills, moor, river crossings, flats into Wayrest). */
const GROUND = Object.freeze(['turf', 'rock', 'scree', 'turf', 'road']);
const TIME_LIMIT_MIN = 24 * 60;

/** The course as the tunables lay it. */
export function course() {
  const loops = [], holds = [], heat = [], terrain = [];
  for (let i = 0; i < 5; i++) { loops.push(tune(`endurance.sim.LOOP_KM.${i}`)); heat.push(tune(`endurance.sim.HEAT_C.${i}`)); terrain.push(tune(`endurance.sim.TERRAIN_X.${i}`)); }
  for (let i = 0; i < 4; i++) holds.push(tune(`endurance.sim.HOLD_MIN.${i}`));
  return { loops, holds, heat, terrain, ground: [...GROUND] };
}

/** The field: PAIRS pairs drawn off `seed`, a plan each in turn. @param {string} seed */
export function makeField(seed) {
  const out = [];
  for (let i = 0; i < tune('endurance.sim.PAIRS'); i++) {
    const r = stream('hundred', seed, String(i));
    const roll = (lo, span) => Math.round(lo + r() * span);
    const potential = { stamina: roll(40, 50), recovery: roll(45, 40), soundness: roll(50, 40), hardiness: roll(55, 35), heart: roll(45, 50), topSpeed: roll(40, 40), acceleration: roll(40, 30), handling: roll(45, 30), courage: roll(45, 30), wit: roll(45, 30), power: roll(40, 30) };
    const frame = ['light', 'medium', 'heavy'][Math.floor(r() * 3)];
    const horse = newHorse({ id: `h${i}`, potential, condition: { ...potential }, frame, sex: 'gelding', ageYears: 6 + Math.floor(r() * 8), mileage: { hardKm: 0, slowKm: r() < 0.25 ? 200 : 1000 } });
    out.push({
      id: `pair${i}`, plan: PLANS[i % PLANS.length], horse,
      riderKg: roll(55, 55) + 9, lightSeat: r() < 0.5, lazy: r() < 0.25, steady: r() < 0.25, bond: 1 + Math.floor(r() * 5),
      crewed: r() < 0.6, raceMash: r() < 0.5, drinks: r() < 0.7,
    });
  }
  return out;
}

/** The plan's gait for a kilometre: which loop, how far along it, how many loops there are. */
export function planGait(plan, loop, kmIn, loopKm, loops) {
  const last = loopKm - kmIn <= 1;
  const walksIn = plan !== 'front-runner';
  if (walksIn && last) return 'walk';
  switch (plan) {
    case 'front-runner': return loopKm - kmIn <= 2 && loop < 2 ? 'gallop' : loop === 0 ? 'canter' : 'trot';
    case 'late-surger': return loop === loops - 1 ? 'canter' : 'trot';
    case 'negative-split': return loop >= Math.floor(loops / 2) && loopKm - kmIn <= loopKm / 3 ? 'canter' : 'trot';
    default: return 'trot';
  }
}

/** One pair over the course. @param {ReturnType<typeof makeField>[number]} p @param {ReturnType<typeof course>} c */
export function ridePair(p, c) {
  const stats = effectiveStats(p.horse);
  const base = { riderKg: p.riderKg, horseKg: p.horse.weightKg, bond: p.bond, lazy: p.lazy, steady: p.steady, lightSeat: p.lightSeat, raceMash: p.raceMash, crewed: p.crewed };
  let g = newGauges(modifiers(base).startEnergy);
  let rideMin = 0, gateMin = 0, holdMin = 0;
  const loops = [];
  const pulled = (loop, why) => ({ id: p.id, plan: p.plan, finished: false, pulled: { loop, why }, rideMin, gateMin, holdMin, elapsedMin: rideMin + gateMin + holdMin, loops, energy: g.energy, hydration: g.hydration, hr: g.hr, damage: g.damage });
  for (let loop = 0; loop < c.loops.length; loop++) {
    const km = c.loops[loop];
    for (let k = 0; k < km; k++) {
      const gait = planGait(p.plan, loop, k, km, c.loops.length);
      const mods = modifiers({ ...base, gait, terrainMult: c.terrain[loop], heatC: c.heat[loop] });
      const pushS = p.plan === 'front-runner' && loop === c.loops.length - 1 && km - k <= tune('endurance.sim.PUSH_LAST_KM') ? 30 : 0;
      g = ride(g, { gait, km: 1, stats, mods, ground: c.ground[loop], heatC: c.heat[loop], baseDone: p.horse.mileage.slowKm >= tune('endurance.age.LEGS_UP_KM'), pushS });
      rideMin += 60 / gaitSpeedKmh(g.spent ? 'walk' : gait, stats.topSpeed);
      if (metabolic(g, pushS > 0)) return pulled(loop, 'metabolic');
      if ((k + 1) % tune('endurance.sim.WATER_EVERY_KM') === 0 && k + 1 < km) g = drink(g, p.drinks);
      if (rideMin + gateMin + holdMin > TIME_LIMIT_MIN) return pulled(loop, 'overtime');
    }
    g = sponge(g);
    let present = 0;
    while (pulseRead(g.hr) !== 'under' && present < tune('endurance.gauge.PRESENT_MIN')) { g = rest(g, 1, stats.recovery, { cooled: p.crewed, heatC: c.heat[loop], recoveryMult: modifiers(base).recoveryMult }); present++; }
    gateMin += present;
    if (pulseRead(g.hr) !== 'under') return pulled(loop, 'pulse');
    if (trotOutFails(g.damage)) return pulled(loop, 'lame');
    if (g.hydration < tune('endurance.gauge.METABOLIC_HYDRATION')) return pulled(loop, 'metabolic');
    if (g.spent || g.energy <= 0) return pulled(loop, 'exhausted');
    loops.push({ energy: g.energy, hydration: g.hydration, hr: g.hr, present });
    if (loop < c.holds.length) {
      const h = hold(g, { crewed: p.crewed, refillMult: modifiers(base).refillMult, hydration: tune('endurance.sim.HOLD_HYDRATION') + (p.crewed ? 5 : 0) });
      g = rest(h.gauges, c.holds[loop], stats.recovery, { moving: false, heatC: c.heat[loop] });
      holdMin += c.holds[loop];
    }
  }
  return { id: p.id, plan: p.plan, finished: true, pulled: null, rideMin, gateMin, holdMin, elapsedMin: rideMin + gateMin + holdMin, loops, energy: g.energy, hydration: g.hydration, hr: g.hr, damage: g.damage };
}

/** The whole field, placed. @param {string} seed */
export function simulateHundred(seed) {
  const c = course();
  const results = makeField(seed).map((p) => ridePair(p, c));
  const finished = results.filter((r) => r.finished).sort((a, b) => a.elapsedMin - b.elapsedMin);
  return { results, finished: finished.length, failed: results.length - finished.length, winner: finished[0] ?? null, order: finished.map((r) => r.id) };
}
