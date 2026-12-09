// @ts-check
// ER-2 (design "Hybrids"): a horse mare by a donkey jack gives a mule, a donkey jenny by a horse stallion a hinny.
// Both are sterile, hardier and sounder, heat-tolerant, Stubborn and slower flat out - a legitimate endurance entry,
// as the 1976 Great American Horse Race showed. The other equines of the sandbox cross too, and whether such a cross
// breeds at all is itself part of the discovery game, so an unknown pair answers `fertility: 'unknown'` rather than no.
import { tune } from './geneticsTunables.js';
import { STATS } from './horseStats.js';

export const EQUINES = Object.freeze(['horse', 'donkey', 'onager']);

/** What the pair makes. The dam comes first, as the stud book writes it. @param {string} damSpecies @param {string} sireSpecies */
export function hybridKind(damSpecies, sireSpecies) {
  const d = EQUINES.includes(damSpecies) ? damSpecies : 'horse';
  const s = EQUINES.includes(sireSpecies) ? sireSpecies : 'horse';
  if (d === 'horse' && s === 'horse') return 'horse';
  if (d === 'horse' && s === 'donkey') return 'mule';
  if (d === 'donkey' && s === 'horse') return 'hinny';
  return 'other';
}

/** Whether the foal can breed on: a hybrid never, an unknown cross unknown until someone tries. @param {string} kind */
export const hybridFertility = (kind) => (kind === 'horse' ? 'fertile' : kind === 'other' ? 'unknown' : 'sterile');

/** What the cross is worth: the mule's gifts, a hinny's the same at HINNY_SCALE. @param {string} kind */
export function hybridTraits(kind) {
  if (kind === 'horse') return Object.freeze({ kind, sterile: false, hardiness: 0, soundness: 0, topSpeed: 0, heat: 0, core: null });
  const scale = kind === 'hinny' ? tune('endurance.hybrid.HINNY_SCALE') : 1;
  return Object.freeze({
    kind,
    sterile: kind !== 'other',
    hardiness: tune('endurance.hybrid.HARDINESS') * scale,
    soundness: tune('endurance.hybrid.SOUNDNESS') * scale,
    topSpeed: tune('endurance.hybrid.TOP_SPEED') * scale,
    heat: tune('endurance.hybrid.HEAT') * scale,
    core: 'stubborn',
  });
}

/** The cross laid over a rolled Potential and the adaptation it was born with. @param {Record<string, number>} potential */
export function applyHybrid(potential, adaptation, kind) {
  const t = hybridTraits(kind);
  const out = {};
  for (const k of STATS) out[k] = potential[k] ?? 0;
  out.hardiness += t.hardiness;
  out.soundness += t.soundness;
  out.topSpeed += t.topSpeed;
  const ad = { ...(adaptation ?? { heat: 0, cold: 0, altitude: 0 }) };
  ad.heat += t.heat;
  return { potential: out, adaptation: ad, traits: t };
}
