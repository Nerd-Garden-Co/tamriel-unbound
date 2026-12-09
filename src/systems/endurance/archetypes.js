// @ts-check
// ER-3 (design "Base archetypes"): five public types the registry declares when a horse's Potential profile crosses
// the thresholds. Nothing secret here - they emerge from ordinary selection; a horse that fits none is simply a horse,
// and one that fits several is declared the first in the table's order (Courser before Destrier before Palfrey ...).
import { tune } from './specTunables.js';

export const ARCHETYPES = Object.freeze(['courser', 'destrier', 'palfrey', 'rouncey', 'sumpter']);

/**
 * Every archetype the profile fits, in the table's order. `h.potential` is the stat block's record; `h.frame`
 * light/medium/heavy; `h.amble` natural/teachable/never; `h.core` the temperament (ER-1's ids).
 * @param {{ potential?: Record<string, number>, frame?: string, amble?: string, core?: string|null }} h
 */
export function archetypesOf(h) {
  const p = (k) => { const v = h.potential?.[k]; return Number.isFinite(v) ? /** @type {number} */ (v) : 0; };
  const out = [];
  if (p('topSpeed') >= tune('endurance.arch.COURSER_SPEED') && p('acceleration') >= tune('endurance.arch.COURSER_SPEED') && h.frame !== 'heavy') out.push('courser');
  if (p('power') >= tune('endurance.arch.DESTRIER_POWER') && p('courage') >= tune('endurance.arch.DESTRIER_POWER') && h.frame === 'heavy') out.push('destrier');
  if (h.amble === 'natural' && (h.core === 'steady' || h.core === 'happy') && p('recovery') >= tune('endurance.arch.PALFREY_RECOVERY')) out.push('palfrey');
  const vals = ['topSpeed', 'acceleration', 'stamina', 'recovery', 'soundness', 'hardiness', 'power', 'courage', 'handling', 'heart', 'wit'].map(p);
  if (vals.every((v) => v >= tune('endurance.arch.ROUNCEY_FLOOR') && v <= tune('endurance.arch.ROUNCEY_CEILING'))) out.push('rouncey');
  if (p('power') >= tune('endurance.arch.SUMPTER_POWER') && p('stamina') >= tune('endurance.arch.SUMPTER_STAMINA') && h.frame === 'heavy') out.push('sumpter');
  return out;
}

/** The one the registry writes on the certificate: the first fit, or null. @param {Parameters<typeof archetypesOf>[0]} h */
export const declaredArchetype = (h) => archetypesOf(h)[0] ?? null;
