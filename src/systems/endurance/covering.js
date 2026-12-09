// @ts-check
// ER-2 (design "Genetics and the breeding mini-game"): the covering, whole - the two gametes and their mutations, the
// sport, the inbreeding coefficient off the pedigree and what it costs, the outcross's vigour, the hybrid cross, the
// coat the foal wears, the recessives that pair up, the foaling night and where Condition starts. The player's skill
// buys information and tools, never a better dice roll: the covering items steer WHICH allele passes, never which
// alleles the parents hold.
//
// Temperament and quirks are ER-1's law and arrive through the `temperament` hook, so this lane's pins stand whatever
// ER-1 settles on; a hybrid hands its forced core out beside it for the same hook to take.
import { tune } from './geneticsTunables.js';
import { tune as tuneBlock } from './enduranceTunables.js';
import { stream } from './seedStream.js';
import { STATS, newHorse, adaptationSeed, clampCondition, startingCondition } from './horseStats.js';
import { potentialOf, frameOf, ambleOf, markerCopies, markerIds, recessiveReading, capsFromRecessives, newGenome } from './genome.js';
import { coatPhenotype, coatArt } from './coatGenes.js';
import { breedGenomes } from './mendel.js';
import { coefficient, inbreedingEffects, hybridVigour } from './pedigreeF.js';
import { hybridKind, hybridFertility, applyHybrid } from './hybrids.js';
import { foaling, foalConditionStart, foalingCircumstance } from './gestation.js';

/** The marker that says a horse came out of a wild herd: it doubles mutation and it is what an outcross is for. */
export const WILD_MARKER = 'wild';
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const markerCarries = (g, r) => ((g?.recessive?.[r]?.[0] ?? 0) + (g?.recessive?.[r]?.[1] ?? 0)) > 0;
const carriesWild = (g) => markerCopies(g ?? { markers: {} }, WILD_MARKER) > 0;

/** A recessive the foal carries one copy of pairs up more often the closer the pedigree: the design's second line. */
export function pairUpRecessives(genome, dam, sire, chance, draw) {
  if (!(chance > 0)) return { genome, paired: [] };
  const rec = { ...genome.recessive };
  const paired = [];
  for (const r of Object.keys(rec)) {
    const copies = (rec[r][0] ?? 0) + (rec[r][1] ?? 0);
    const parentCarries = markerCarries(dam, r) || markerCarries(sire, r);
    if (copies !== 1 || !parentCarries) continue;
    if (draw() >= chance) continue;
    rec[r] = [1, 1];
    paired.push(r);
  }
  return { genome: paired.length ? newGenome({ ...genome, recessive: rec }) : genome, paired };
}


/**
 * The covering.
 * @param {{ id: string, genome: object, sex?: string, ageYears?: number, species?: string }} dam
 * @param {{ id: string, genome: object, sex?: string, ageYears?: number, species?: string }} sire
 * @param {string} seedKey
 * @param {{ items?: { damRibbon?: string|null, sireRibbon?: string|null, calmingStone?: string|null, wildSalt?: boolean, mash?: boolean },
 *   pedigree?: Record<string, { sire?: string|null, dam?: string|null }>, circumstance?: { season?: string|null, altitude?: boolean, biome?: string, fedWell?: boolean, veterinary?: number },
 *   temperament?: ((dam: object, sire: object, seedKey: string) => object)|null }} [o]
 */
export function covering(dam, sire, seedKey, o = {}) {
  const items = o.items ?? {};
  const circ = o.circumstance ?? {};
  const pedigree = o.pedigree ?? {};
  const F = coefficient(sire.id ?? null, dam.id ?? null, pedigree);
  const effects = inbreedingEffects(F);
  const wild = carriesWild(dam.genome) || carriesWild(sire.genome);

  const bred = breedGenomes(dam.genome, sire.genome, seedKey, {
    damRibbon: items.damRibbon ?? null,
    sireRibbon: items.sireRibbon ?? null,
    wild,
    wildSalt: items.wildSalt === true,
  });
  const pairDraw = stream(seedKey, 'pairup');
  const { genome, paired } = pairUpRecessives(bred.genome, dam.genome, sire.genome, effects.recessivePairChance, pairDraw);

  const coat = coatPhenotype(genome);
  const kind = hybridKind(dam.species ?? 'horse', sire.species ?? 'horse');
  const vigour = hybridVigour(F, carriesWild(dam.genome), carriesWild(sire.genome));
  const frame = frameOf(genome);

  // The alleles' sum is scaled, then ER-0's frame trade-off and shared budget run; the covering's own adjustments -
  // vigour, the inbreeding loss, the cross's gifts and the recessive caps - land on that finished Potential.
  const base = newHorse({ potential: potentialOf(genome), frame }).potential;
  const max = tuneBlock('endurance.stats.POTENTIAL_MAX');
  let potential = /** @type {Record<string, number>} */ ({});
  for (const k of STATS) potential[k] = base[k] ?? 0;
  potential.hardiness = clamp(potential.hardiness + vigour.hardiness - effects.hardinessLoss, 0, max);
  potential.recovery = clamp(potential.recovery + vigour.recovery, 0, max);
  const biome = circ.biome ?? 'other';
  let adaptation = { ...adaptationSeed(biome) };
  if (kind !== 'horse') {
    const h = applyHybrid(potential, adaptation, kind);
    potential = h.potential;
    adaptation = h.adaptation;
  }
  const circAdapt = foalingCircumstance({ season: circ.season ?? null, altitude: circ.altitude === true });
  for (const t of ['heat', 'cold', 'altitude']) adaptation[t] = clamp((adaptation[t] ?? 0) + circAdapt[t], 0, max);
  const reading = recessiveReading(genome);
  potential = capsFromRecessives(potential, reading);
  for (const k of STATS) potential[k] = clamp(potential[k] ?? 0, 0, max);

  const sexDraw = stream(seedKey, 'sex');
  const sex = sexDraw() < 0.5 ? 'mare' : 'stallion';
  const night = foaling(seedKey, { veterinary: circ.veterinary ?? 0, F });
  const start = foalConditionStart(seedKey, { mash: items.mash === true, fedWell: circ.fedWell === true });
  const sicklyDraw = stream(seedKey, 'sickly');
  const sickly = sicklyDraw() < effects.sicklyChance;

  const temperament = typeof o.temperament === 'function'
    ? o.temperament(
      { ...dam, stone: items.calmingStone === 'dam' },
      { ...sire, stone: items.calmingStone === 'sire' },
      seedKey,
    )
    : null;

  return Object.freeze({
    seedKey,
    genome,
    F,
    effects,
    wild,
    vigour,
    hybrid: Object.freeze({ kind, fertility: hybridFertility(kind), forcedCore: kind === 'horse' ? null : 'stubborn' }),
    frame,
    amble: ambleOf(genome),
    sex,
    coat,
    art: coatArt(genome, 0, stream(seedKey, 'legs')()),
    markers: Object.freeze(markerIds(genome)),
    recessives: Object.freeze(reading),
    pairedUp: Object.freeze(paired),
    lethalWhite: coat.lethalWhite,
    stillborn: coat.lethalWhite || night.foalLost,
    sickly,
    night,
    potential: Object.freeze(potential),
    adaptation: Object.freeze(adaptation),
    conditionStart: start,
    mutations: Object.freeze(bred.mutations),
    sport: bred.sport,
    mutationRate: bred.rate,
    temperament,
  });
}

/** The foal as an ER-0 horse record: the covering's Potential kept as it stands, Condition at its start. */
export function foalHorse(result, f = {}) {
  const shell = newHorse({
    id: f.id ?? '',
    potential: result.potential,
    frame: result.frame,
    sex: f.sex ?? result.sex,
    amble: result.amble,
    biome: f.biome ?? 'other',
    adaptation: result.adaptation,
    markers: [...result.markers],
    skills: f.skills ?? [],
    ageYears: f.ageYears ?? 0,
    bloomer: f.bloomer ?? null,
  });
  const cond = startingCondition(result.potential, result.conditionStart.share);
  for (const k of STATS) cond[k] = (cond[k] ?? 0) + result.conditionStart.bonusPoints;
  return Object.freeze({
    ...shell,
    potential: Object.freeze({ ...result.potential }),
    condition: Object.freeze(clampCondition(cond, result.potential)),
    adaptation: Object.freeze({ ...result.adaptation }),
  });
}
