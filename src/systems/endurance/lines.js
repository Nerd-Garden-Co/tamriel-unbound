// @ts-check
// ER-3 (design "Lines"): a founder is any registered horse with no known parents, named at registration; every horse
// carries a sire line (tail-male) and a dam line (tail-female); a line dies when its last breeding descendant dies,
// and one rediscovered in an isolated herd is a server event. The pedigree is a map of id -> { sire, dam, line? } the
// registry keeps; a walk that leaves the map reads an unknown founder.
import { tune } from './specTunables.js';

/** @typedef {{ sire?: string|null, dam?: string|null, line?: string|null }} PedigreeRow */
/** @typedef {Readonly<Record<string, PedigreeRow>>} Pedigree */

/** A horse with no known parent is a founder. @param {PedigreeRow|undefined} r */
export const isFounder = (r) => !r || (r.sire == null && r.dam == null);

/** A founder's line name as the owner gives it: trimmed, cut at NAME_MAX, never empty. */
export function lineName(name) {
  const s = String(name ?? '').trim().replace(/\s+/g, ' ').slice(0, tune('endurance.line.NAME_MAX'));
  return s.length ? s : null;
}

/** The tail-male or tail-female walk from `id`: the founder's line name at the end of it, or null; cycles and unknown ids stop the walk. @param {Pedigree} ped @param {'sire'|'dam'} side */
export function lineOf(ped, id, side) {
  const seen = new Set();
  let cur = id;
  let gens = 0;
  while (cur != null && !seen.has(cur) && gens <= tune('endurance.spec.LINE_GENS_MAX')) {
    seen.add(cur);
    const r = ped[cur];
    if (!r) return null;
    if (isFounder(r)) return r.line ?? null;
    cur = r[side] ?? null;
    gens++;
  }
  return null;
}

/** "Of the Greywind sire line out of the Saltmarsh strain". @param {Pedigree} ped */
export const linesOf = (ped, id) => Object.freeze({ sire: lineOf(ped, id, 'sire'), dam: lineOf(ped, id, 'dam') });

/** How many generations of `id`'s ancestors on `side` stood in `line` (the formula grammar's `line` condition): the walk counts while the founder line matches. @param {Pedigree} ped @param {'sire'|'dam'} side */
export function generationsInLine(ped, id, side, line) {
  let n = 0;
  let cur = ped[id]?.[side] ?? null;
  const seen = new Set([id]);
  while (cur != null && !seen.has(cur) && n < tune('endurance.spec.LINE_GENS_MAX')) {
    seen.add(cur);
    if (lineOf(ped, cur, side) !== line) break;
    n++;
    cur = ped[cur]?.[side] ?? null;
  }
  return n;
}

/** A line's standing from the registry's count of living breeding descendants. */
export function lineStatus(livingBreeding, { rediscovered = false } = {}) {
  if (rediscovered && livingBreeding > 0) return 'rediscovered';
  return livingBreeding > 0 ? 'living' : 'died-out';
}
