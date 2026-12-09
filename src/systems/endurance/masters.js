// @ts-check
// ER-3 (design "Masters of the Line and the Line Profile"): a Master once ten descendants have completed a Hundred (or
// ten have won sanctioned war games), tagged Sprint / Mile / Classic / Stayer / Iron by where its descendants did best;
// a horse's Line Profile is five numbers built as a Dosage Profile is - 16 for a Master parent, 8 a grandparent, 4 and
// 2 behind - and the Range Index divides the speed wing by the stamina wing. An estimate from the pedigree, not the
// genome, which is why breeders argue about it.
import { tune } from './specTunables.js';

export const APTITUDES = Object.freeze(['sprint', 'mile', 'classic', 'stayer', 'iron']);
/** Where a descendant did best maps to an aptitude: the race ladder's tiers and the war ladder. */
export const APTITUDE_OF_KIND = Object.freeze({ street: 'sprint', ld: 'mile', classic: 'classic', hundred: 'stayer', war: 'iron' });

/** @typedef {{ completedHundred?: boolean, warWin?: boolean, bestKind?: string|null }} Descendant */

/** Whether the horse is a Master, and by which ladder. @param {readonly Descendant[]} d */
export function masterOf(d) {
  const n = Math.floor(tune('endurance.master.DESCENDANTS'));
  const hundreds = d.filter((x) => x.completedHundred).length;
  const wars = d.filter((x) => x.warWin).length;
  if (hundreds >= n) return 'race';
  if (wars >= n) return 'war';
  return null;
}

/** The tag: the aptitude most descendants did best at; a war Master is Iron; ties to the first in APTITUDES. @param {readonly Descendant[]} d */
export function aptitudeTag(d) {
  const by = masterOf(d);
  if (!by) return null;
  if (by === 'war') return 'iron';
  const counts = Object.fromEntries(APTITUDES.map((a) => [a, 0]));
  for (const x of d) { const a = APTITUDE_OF_KIND[x.bestKind ?? '']; if (a) counts[a]++; }
  let best = 'stayer';
  for (const a of APTITUDES) if (counts[a] > counts[best]) best = a;
  return best;
}

/**
 * The Line Profile: for each ancestor up to PROFILE_GENERATIONS back that is a Master, its aptitude gains the
 * generation's points. `masters` maps a horse id to its tag; `ped` is the registry's pedigree map.
 * @param {Readonly<Record<string, { sire?: string|null, dam?: string|null }>>} ped @param {Readonly<Record<string, string>>} masters
 */
export function lineProfile(ped, id, masters) {
  const profile = Object.fromEntries(APTITUDES.map((a) => [a, 0]));
  const gens = Math.floor(tune('endurance.master.PROFILE_GENERATIONS'));
  let layer = [id];
  const seen = new Set();
  for (let g = 1; g <= gens; g++) {
    const next = [];
    for (const h of layer) {
      for (const side of ['sire', 'dam']) {
        const a = ped[h]?.[side];
        if (a == null || seen.has(`${g}:${a}`)) continue;
        seen.add(`${g}:${a}`);
        const tag = masters[a];
        if (tag && tag in profile) profile[tag] += tune(`endurance.master.POINTS.${g}`);
        next.push(a);
      }
    }
    layer = next;
  }
  return Object.freeze(profile);
}

/** The Range Index: (sprint + mile + classic/2) / (classic/2 + stayer + iron); an empty profile reads null. @param {Readonly<Record<string, number>>} p */
export function rangeIndex(p) {
  const speed = p.sprint + p.mile + p.classic / 2;
  const stamina = p.classic / 2 + p.stayer + p.iron;
  if (speed + stamina === 0) return null;
  return stamina === 0 ? Infinity : speed / stamina;
}
