// @ts-check
// ER-3 (design "Nicks"): the registry tracks every sire line x dam line cross; after ten foals a cross that outperforms
// its parents' average is published as a nick. A careful breeder's journal finds it years earlier; the formulas that
// want a nick read the published one.
import { tune } from './specTunables.js';

/**
 * One cross's standing: the foals' mean index against the parents' average, published once FOALS have been foaled
 * and the mean beats the parents' average by MARGIN.
 * @param {{ sire: string, dam: string, foals: readonly number[], sireIndex: number, damIndex: number }} cross
 */
export function nickOf(cross) {
  const n = cross.foals.length;
  const mean = n ? cross.foals.reduce((s, x) => s + x, 0) / n : 0;
  const parents = (cross.sireIndex + cross.damIndex) / 2;
  const published = n >= tune('endurance.nick.FOALS') && mean > parents * tune('endurance.nick.MARGIN') && mean > 0;
  return Object.freeze({ sire: cross.sire, dam: cross.dam, foals: n, mean, parents, published });
}

/** The published nicks of a registry, best first. @param {readonly Parameters<typeof nickOf>[0][]} crosses */
export const publishedNicks = (crosses) => crosses.map(nickOf).filter((n) => n.published).sort((a, b) => b.mean - a.mean || (a.sire < b.sire ? -1 : 1));
