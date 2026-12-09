// @ts-check
// ER-0 (design "Endurance model"): six gauges that feed each other, read through the one number the vet gate checks.
// Every function is pure over a gauge record; the host ticks it. Times are real seconds and minutes (the clock default).
import { tune } from './enduranceTunables.js';
import { gaitSpeedKmh } from './horseStats.js';

export const GAUGES = Object.freeze(['energy', 'hr', 'hydration', 'gut', 'damage', 'morale']);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const E_MAX = () => tune('endurance.gauge.ENERGY_MAX');

/** A fresh record: a full horse at rest. `startEnergy` is the mash and the layoff's gift (boons.modifiers). */
export function newGauges(startEnergy = 0) {
  return { energy: E_MAX() + Math.max(0, startEnergy), hr: tune('endurance.gauge.HR_REST'), hydration: 100, gut: 100, damage: 0, morale: 100, dryHotMin: 0, hardinessLost: 0, spent: false };
}

/** The Stamina term: a 50 pays the base, a 100 two-thirds of it. */
export const staminaFactor = (stamina) => 1 - ((Number.isFinite(stamina) ? stamina : 50) - tune('endurance.gauge.STAMINA_PIVOT')) / tune('endurance.gauge.STAMINA_SPAN');

/** E_km = B_gait x T x L x H x stamina x (1 + banes - boons). @param {string} gait @param {{ costMult: number, boons: number, banes: number }} m */
export function energyPerKm(gait, stamina, m) {
  return tune(`endurance.gauge.BASE_COST.${gait}`) * m.costMult * staminaFactor(stamina) * (1 + m.banes - m.boons);
}

/** Sweat per km: the gait's base, up SWEAT_HEAT_PER_C per degree over HEAT_FROM_C, x the electrolytes' halving. */
export function sweatPerKm(gait, heatC, sweatMult = 1) {
  return tune(`endurance.gauge.SWEAT_PER_KM.${gait}`) * (1 + Math.max(0, (heatC ?? 20) - tune('endurance.boon.HEAT_FROM_C')) * tune('endurance.gauge.SWEAT_HEAT_PER_C')) * sweatMult;
}

/** Soundness damage per km: the ground's factor x the gait's, doubled on speed work before the base, x the boots and the load. @param {{ baseDone?: boolean, downhill?: boolean, soundMult?: number }} o */
export function soundDamagePerKm(gait, ground, o = {}) {
  const g = tune(`endurance.gauge.SOUND_GROUND.${ground}`) * tune(`endurance.gauge.SOUND_GAIT.${gait}`);
  const speed = gait === 'canter' || gait === 'gallop';
  const base = (g + (o.downhill && speed ? tune('endurance.gauge.SOUND_DOWNHILL_PER_KM') : 0)) * (speed && o.baseDone === false ? tune('endurance.gauge.SOUND_SPEED_BEFORE_BASE_MULT') : 1);
  return base * (o.soundMult ?? 1);
}

/** The lameness grade 0-5 a damage reads as; TROT_OUT_FAILS and above fails the trot-out. */
export function lamenessGrade(damage) {
  let g = 0;
  for (let i = 0; i < 5; i++) if (damage >= tune(`endurance.gauge.LAME_GRADE.${i}`)) g = i + 1;
  return g;
}
export const trotOutFails = (damage) => lamenessGrade(damage) >= tune('endurance.gauge.TROT_OUT_FAILS');

/** The pulse's target: the gait's, plus heat, fear and dryness. @param {{ heatC?: number, fear?: boolean, hydration?: number }} o */
export function heartRateTarget(gait, o = {}) {
  let t = tune(`endurance.gauge.HR_TARGET.${gait}`) + Math.max(0, (o.heatC ?? 20) - tune('endurance.boon.HEAT_FROM_C')) * tune('endurance.gauge.HR_HEAT_PER_C');
  if (o.fear) t += tune('endurance.gauge.HR_FEAR');
  t += Math.max(0, tune('endurance.gauge.HR_DRY_FROM') - (o.hydration ?? 100)) * tune('endurance.gauge.HR_DRY_PER_PT');
  return clamp(t, tune('endurance.gauge.HR_MIN'), tune('endurance.gauge.HR_MAX'));
}

/** Minutes from HR_DROP_FROM to HR_DROP_TO: HR_DROP_MINUTES_AT_0 halving every HR_DROP_HALVES_PER of Recovery (16, 8, 4). */
export const hrDropMinutes = (recovery) => tune('endurance.gauge.HR_DROP_MINUTES_AT_0') * Math.pow(0.5, clamp(Number.isFinite(recovery) ? recovery : 0, 0, 100) / tune('endurance.gauge.HR_DROP_HALVES_PER'));

/** The pulse after `dtS` seconds toward `target`: falling at Recovery's rate (x recoveryMult; halved standing still hot), rising over HR_RISE_S. @param {{ recoveryMult?: number, moving?: boolean }} o */
export function heartRateStep(hr, target, dtS, recovery, o = {}) {
  const rest = tune('endurance.gauge.HR_REST');
  let k;
  if (target < hr) {
    k = Math.log((tune('endurance.gauge.HR_DROP_FROM') - rest) / (tune('endurance.gauge.HR_DROP_TO') - rest)) / (hrDropMinutes(recovery) * 60) * (o.recoveryMult ?? 1);
    if (o.moving === false) k *= tune('endurance.gauge.STILL_HOT_MULT');
  } else k = 1 / tune('endurance.gauge.HR_RISE_S');
  return clamp(target + (hr - target) * Math.exp(-k * Math.max(0, dtS)), tune('endurance.gauge.HR_MIN'), tune('endurance.gauge.HR_MAX'));
}

/** The Metabolic: dry and hot for METABOLIC_MINUTES, or Energy at zero and a Push. @param {{ hydration: number, dryHotMin: number, energy: number }} g */
export const metabolic = (g, pushing = false) => (g.hydration < tune('endurance.gauge.METABOLIC_HYDRATION') && g.dryHotMin >= tune('endurance.gauge.METABOLIC_MINUTES')) || (g.energy <= 0 && pushing);

/**
 * Ride `km` at `gait`: Energy by E_km, sweat, the ground's damage, the gut's clock, the pulse toward its target over the
 * time the gait takes, the dry-and-hot timer, and the red reserve Heart buys at the floor (costing Hardiness).
 * @param {ReturnType<typeof newGauges>} g
 * @param {{ gait: string, km: number, stats: Record<string, number>, mods: { costMult: number, boons: number, banes: number, recoveryMult: number, sweatMult: number, soundMult: number }, ground?: string, heatC?: number, fear?: boolean, baseDone?: boolean, downhill?: boolean, pushS?: number, floor?: number }} r
 */
export function ride(g, r) {
  const gait = g.spent && r.gait !== 'walk' && !(g.energy > 0) ? 'walk' : r.gait;
  const km = Math.max(0, r.km);
  const hours = km / gaitSpeedKmh(gait, r.stats.topSpeed);
  const out = { ...g };
  let cost = energyPerKm(gait, r.stats.stamina, r.mods) * km + Math.max(0, r.pushS ?? 0) / 10 * tune('endurance.gauge.PUSH_COST_PER_10S');
  const floor = Math.max(0, r.floor ?? 0);
  if (out.energy - cost < floor) {
    const red = floor - (out.energy - cost);
    const reserve = tune('endurance.gauge.RED_RESERVE_PER_HEART') * (r.stats.heart ?? 0) - out.hardinessLost / tune('endurance.gauge.RED_HARDINESS_PER_PT');
    const drawn = Math.min(red, Math.max(0, reserve));
    out.hardinessLost += drawn * tune('endurance.gauge.RED_HARDINESS_PER_PT');
    cost -= drawn;
    out.spent = drawn < red;
  }
  out.energy = Math.max(floor, out.energy - cost);
  out.hydration = clamp(out.hydration - sweatPerKm(gait, r.heatC, r.mods.sweatMult) * km, 0, 100);
  out.damage = clamp(out.damage + soundDamagePerKm(gait, r.ground ?? 'turf', { baseDone: r.baseDone, downhill: r.downhill, soundMult: r.mods.soundMult }) * km, 0, 100);
  out.gut = clamp(out.gut - tune('endurance.gauge.GUT_PER_HOUR') * hours, 0, 100);
  if ((r.pushS ?? 0) > 0 && g.energy <= 0) out.morale = clamp(out.morale - r.pushS / 10 * tune('endurance.gauge.RED_PUSH_MORALE_PER_10S'), 0, 100);
  out.hr = heartRateStep(out.hr, heartRateTarget(gait, { heatC: r.heatC, fear: r.fear, hydration: out.hydration }), hours * 3600, r.stats.recovery, { recoveryMult: r.mods.recoveryMult, moving: true });
  out.dryHotMin = out.hydration < tune('endurance.gauge.METABOLIC_HYDRATION') && out.hr > tune('endurance.gauge.METABOLIC_HR') ? out.dryHotMin + hours * 60 : 0;
  return out;
}

/** Standing, walked or cooled for `minutes` with no distance: the pulse falls toward the walk's target when walked, else
 *  the rest's - at the full rate under a crew's water and scraper, at STILL_HOT_MULT standing hot and untended. @param {{ moving?: boolean, cooled?: boolean, heatC?: number, recoveryMult?: number }} o */
export function rest(g, minutes, recovery, o = {}) {
  const out = { ...g };
  const target = o.moving ? heartRateTarget('walk', { heatC: o.heatC, hydration: g.hydration }) : tune('endurance.gauge.HR_REST');
  out.hr = heartRateStep(g.hr, target, Math.max(0, minutes) * 60, recovery, { recoveryMult: o.recoveryMult, moving: (o.moving ?? false) || (o.cooled ?? false) });
  out.gut = clamp(g.gut - tune('endurance.gauge.GUT_PER_HOUR') * Math.max(0, minutes) / 60, 0, 100);
  out.dryHotMin = out.hydration < tune('endurance.gauge.METABOLIC_HYDRATION') && out.hr > tune('endurance.gauge.METABOLIC_HR') ? out.dryHotMin + Math.max(0, minutes) : 0;
  return out;
}

/** The hold: Energy refilled (HOLD_REFILL, HOLD_REFILL_CREW; halved with the gut at its floor), water, electrolytes and feed (blocked dry). @param {{ crewed?: boolean, refillMult?: number, hydration?: number }} o */
export function hold(g, o = {}) {
  const out = { ...g };
  let refill = (o.crewed ? tune('endurance.gauge.HOLD_REFILL_CREW') : tune('endurance.gauge.HOLD_REFILL')) * (o.refillMult ?? 1);
  if (g.gut < tune('endurance.gauge.GUT_FLOOR')) refill /= 2;
  out.energy = Math.min(E_MAX(), g.energy + refill);
  out.hydration = clamp(g.hydration + (o.hydration ?? 0), 0, 100);
  const colic = out.hydration < tune('endurance.gauge.GUT_BLOCK_HYDRATION');
  if (!colic) out.gut = clamp(g.gut + tune('endurance.gauge.HOLD_GUT'), 0, 100);
  out.spent = false;
  return { gauges: out, fedDry: colic };
}

/** A grazing stop. */
export function graze(g) {
  const blocked = g.hydration < tune('endurance.gauge.GUT_BLOCK_HYDRATION');
  return { ...g, energy: Math.min(E_MAX(), g.energy + tune('endurance.gauge.GRAZE_REFILL')), gut: blocked ? g.gut : clamp(g.gut + tune('endurance.gauge.GRAZE_GUT'), 0, 100) };
}

/** Drinking at water (if the horse will), sponging (-SPONGE_BPM), loosening the girth (-GIRTH_BPM). */
export const drink = (g, will = true) => (will ? { ...g, hydration: clamp(g.hydration + tune('endurance.gauge.DRINK_HYDRATION'), 0, 100) } : { ...g });
export const sponge = (g) => ({ ...g, hr: clamp(g.hr - tune('endurance.gauge.SPONGE_BPM'), tune('endurance.gauge.HR_MIN'), tune('endurance.gauge.HR_MAX')) });
export const loosenGirth = (g) => ({ ...g, hr: clamp(g.hr - tune('endurance.gauge.GIRTH_BPM'), tune('endurance.gauge.HR_MIN'), tune('endurance.gauge.HR_MAX')) });
export const whip = (g) => ({ ...g, morale: clamp(g.morale - tune('endurance.gauge.WHIP_MORALE'), 0, 100) });
/** The sour state: Morale at its floor. */
export const isSour = (g) => g.morale < tune('endurance.gauge.SOUR_MORALE');
/** The gate's read: under the line, or re-inspected, or over. */
export function pulseRead(hr) {
  if (hr <= tune('endurance.gauge.PULSE_LINE')) return 'under';
  return hr > tune('endurance.gauge.REINSPECT_BPM') ? 'over' : 'reinspect';
}
