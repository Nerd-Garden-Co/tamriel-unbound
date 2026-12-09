// @ts-check
// ER-1 (design "Legendary traits"): one per secret spec, never random, never inherited - a trait only arrives through a
// formula met (ER-3). Each is one rule the hosts read: a floor, a multiplier or a refusal the world's dangers respect.
import { tune } from './husbandryTunables.js';

export const LEGENDARY = Object.freeze(['tireless', 'lion-heart', 'bearer', 'leaper', 'sun-coat', 'frost-step', 'ghost']);

/** The only way a trait lands: the secret spec's own grant. @param {readonly string[]} traits */
export function grantLegendary(traits, trait, source) {
  if (source !== 'spec' || !LEGENDARY.includes(trait) || traits.includes(trait)) return [...traits];
  return [...traits, trait];
}

/** Every rule the traits add; the Bearer's doubling only under a bonded rider. @param {readonly string[]} traits @param {{ bonded?: boolean }} r */
export function legendaryEffects(traits, r = {}) {
  const has = (t) => traits.includes(t);
  return {
    energyFloor: has('tireless') ? tune('endurance.legend.TIRELESS_FLOOR') : 0,
    carryMult: has('bearer') && r.bonded ? tune('endurance.legend.BEARER_CARRY') : 1,
    heatImmune: has('sun-coat'),
    coldImmune: has('frost-step'),
    aggroRangeM: has('ghost') ? tune('endurance.legend.GHOST_AGGRO_RANGE_M') : null,
    fightsBeside: has('lion-heart'),
    clearsGaps: has('leaper'),
  };
}
