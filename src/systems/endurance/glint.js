// @ts-check
// ER-3 (design "Feedback so discovery is not blind"): a newborn foal shows a glint - an odd eye, a sheen, a whorl -
// when at least THRESHOLD of any secret spec's conditions were met. The glint never names the spec; Husbandry reads it
// as "close to something" and nothing more. The kind is seeded off the foal so both trees and every viewer see the
// same mark.
import { tune } from './specTunables.js';
import { stream } from './seedStream.js';

export const GLINT_KINDS = Object.freeze(['odd-eye', 'sheen', 'whorl']);

/**
 * The glint off the server's best reading (`share` = met / of over every formula): none under the threshold, else a
 * kind drawn off the foal's id. A foal with no reading at all shows nothing.
 * @param {{ share: number }|null|undefined} best @param {string} foalId
 */
export function glintOf(best, foalId) {
  if (!best || !(best.share >= tune('endurance.glint.THRESHOLD'))) return null;
  const draw = stream(foalId, 'glint');
  const n = Math.max(1, Math.min(GLINT_KINDS.length, Math.floor(tune('endurance.glint.KINDS'))));
  return Object.freeze({ kind: GLINT_KINDS[Math.min(n - 1, Math.floor(draw() * n))], share: best.share });
}

/** What a viewer makes of it: a trained eye reads "close to something", anyone else an odd foal; no glint, nothing. @param {{ kind: string }|null} glint */
export function glintRead(glint, husbandry) {
  if (!glint) return 'nothing';
  return (husbandry ?? 0) >= tune('endurance.glint.READ_SKILL') ? 'close-to-something' : 'odd';
}
