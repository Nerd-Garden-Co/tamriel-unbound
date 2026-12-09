// @ts-check
// ER-0 (design "Boons and banes"): the modifiers on the cost and recovery formulas, one place, extensible - every source
// is a field of the context, so ER-1's temperaments, ER-6's rider skills and ER-5's crew add fields, never formulas. The
// cost multiplier is the formula's T x L x H; the boons and banes sum into its last term (the worked Hundred: Stamina
// 0.787 x (1 - 0.05 - 0.10 - 0.08) = 0.61 of base).
import { tune } from './enduranceTunables.js';
import { riderLoadFactor } from './horseStats.js';

export const TERRAINS = Object.freeze(['turf', 'road', 'rock', 'sand', 'mud', 'scree', 'snow']);

/**
 * @typedef {object} BoonContext
 * @property {string} [gait]
 * @property {string} [terrain]            turf | road | rock | sand | mud | scree | snow
 * @property {number} [gradeDeg]           uphill degrees (downhill reads 0 here; its cost is Soundness)
 * @property {number} [terrainMult]        a course leg's own blended multiplier, in place of terrain x grade
 * @property {number} [heatC]
 * @property {boolean} [altitude]          above the treeline
 * @property {boolean} [overcast]          cool overcast
 * @property {boolean} [acclimatised]      a week stabled in the race biome
 * @property {number} [riderKg]            rider plus tack
 * @property {number} [horseKg]
 * @property {number} [bond]               1-5
 * @property {boolean} [lazy]
 * @property {boolean} [steady]
 * @property {boolean} [soured]
 * @property {boolean} [sour]              the Morale floor state (gauges)
 * @property {boolean} [lightSeat]
 * @property {boolean} [drafting]
 * @property {boolean} [barding]
 * @property {boolean} [lightSaddle]
 * @property {boolean} [hoofBoots]
 * @property {boolean} [electrolytes]      within ELECTROLYTE_MIN of a dose
 * @property {boolean} [raceMash]
 * @property {boolean} [freshLayoff]       rested 2-3 days
 * @property {boolean} [shrine]            the Wayfarer blessing
 * @property {boolean} [crewed]            a staffed hold
 */

/** The heat multiplier on cost: HEAT_COST_PER_C per degree over HEAT_FROM_C, halved acclimatised, x ALTITUDE above the treeline, x COOL_OVERCAST. @param {BoonContext} c */
export function heatFactor(c) {
  const over = Math.max(0, (c.heatC ?? tune('endurance.boon.HEAT_FROM_C')) - tune('endurance.boon.HEAT_FROM_C'));
  let h = 1 + over * tune('endurance.boon.HEAT_COST_PER_C') * (c.acclimatised ? tune('endurance.boon.ACCLIMATISED_HALVES') : 1);
  if (c.altitude) h *= tune('endurance.boon.ALTITUDE');
  if (c.overcast) h *= tune('endurance.boon.COOL_OVERCAST');
  return h;
}

/** The terrain multiplier with the grade: the ground's factor x (1 + UPHILL_PER_DEGREE per degree up). @param {BoonContext} c */
export function terrainFactor(c) {
  const t = TERRAINS.includes(c.terrain ?? '') ? c.terrain : 'turf';
  return tune(`endurance.boon.TERRAIN.${t}`) * (1 + Math.max(0, c.gradeDeg ?? 0) * tune('endurance.boon.UPHILL_PER_DEGREE'));
}

/** The rider's weight in the load rule, the light saddle taken off. @param {BoonContext} c */
export const loadFactor = (c) => riderLoadFactor(Math.max(0, (c.riderKg ?? 0) - (c.lightSaddle ? tune('endurance.boon.LIGHT_SADDLE_KG') : 0)), c.horseKg ?? 0);

/** Every modifier in force. @param {BoonContext} c */
export function modifiers(c) {
  const bond = Math.min(5, Math.max(0, Math.floor(c.bond ?? 0)));
  let boons = bond * tune('endurance.boon.BOND_COST_PER_LEVEL');
  let banes = 0;
  if (c.lazy) boons += tune('endurance.boon.LAZY_COST');
  if (c.lightSeat && c.gait === 'trot') boons += tune('endurance.boon.LIGHT_SEAT_TROT');
  if (c.drafting && (c.gait === 'canter' || c.gait === 'gallop')) boons += tune('endurance.boon.DRAFTING_CANTER');
  if (c.soured) banes += tune('endurance.boon.SOURED_COST');
  if (c.sour) banes += tune('endurance.gauge.SOUR_COST');
  if (c.barding) banes += tune('endurance.boon.BARDING_COST');
  let recovery = 1 + bond * tune('endurance.boon.BOND_RECOVERY_PER_LEVEL');
  if (c.steady) recovery *= 1 + tune('endurance.boon.STEADY_RECOVERY');
  if (c.shrine) recovery *= 1 + tune('endurance.boon.SHRINE_RECOVERY');
  const rock = c.terrain === 'rock' || c.terrain === 'scree';
  return {
    costMult: (Number.isFinite(c.terrainMult) ? /** @type {number} */ (c.terrainMult) : terrainFactor(c)) * loadFactor(c) * heatFactor(c),
    boons,
    banes,
    recoveryMult: recovery,
    sweatMult: c.electrolytes ? tune('endurance.boon.ELECTROLYTES_SWEAT') : 1,
    soundMult: (c.hoofBoots && rock ? tune('endurance.boon.HOOF_BOOTS_ROCK') : 1) * loadFactor(c),
    refillMult: c.crewed ? tune('endurance.boon.STAFFED_HOLD_REFILL') : 1,
    startEnergy: (c.raceMash ? tune('endurance.boon.RACE_MASH') : 0) + (c.freshLayoff ? tune('endurance.boon.FRESH_LAYOFF') : 0),
  };
}
