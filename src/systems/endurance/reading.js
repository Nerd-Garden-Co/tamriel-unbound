// @ts-check
// ER-3 (design "a registry reading says how many conditions were met, never which"): the one number the registry
// sells. The server answers `{ met, of }` for the best-matched formula and nothing else; this law turns it into what
// the player sees - the count, whether it was a near miss, the fee - and what a Vet reads at the foal's side.
import { tune } from './specTunables.js';

/**
 * The registry's reading of the server's count. A foal that met nothing reads "nothing"; everything met is the spec's
 * own announcement (the server says so separately); between is a near miss worth a journal line.
 * @param {{ met: number, of: number }|null|undefined} count
 */
export function registryReading(count) {
  if (!count || !(count.of > 0)) return Object.freeze({ kind: 'nothing', met: 0, of: 0, fee: tune('endurance.reading.FEE_GOLD') });
  const met = Math.max(0, Math.min(count.of, Math.floor(count.met)));
  const kind = met === 0 ? 'nothing' : met === count.of ? 'all' : 'near-miss';
  return Object.freeze({ kind, met, of: count.of, fee: tune('endurance.reading.FEE_GOLD') });
}

/** A Vet at the foal's side reads the same count free; under the skill they read only the glint. @param {{ met: number, of: number }|null} count */
export const vetReads = (count, veterinary) => ((veterinary ?? 0) >= tune('endurance.reading.VET_SKILL') ? registryReading(count) : null);

/** The journal line a reading leaves: the count as words, never the conditions. @param {ReturnType<typeof registryReading>} r */
export function readingLine(r) {
  if (r.kind === 'nothing') return 'The registry found nothing in the foal.';
  if (r.kind === 'all') return `The registry found every one of ${r.of} conditions in the foal.`;
  return `The registry found ${r.met} of ${r.of} conditions in the foal.`;
}
