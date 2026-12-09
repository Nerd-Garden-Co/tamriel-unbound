// @ts-check
// ER-2 (design next step 3: "Build the genome and inheritance as a standalone simulator; breed ten generations and
// confirm that line-breeding fixes a marker and that inbreeding bites at F = 0.125"): a founder herd and two breeders
// run side by side off the same founders - one line-breeds back to the marked sire, one brings a fresh outcross sire in
// every generation. Pure and seeded: tests and pins only, never a host's to run.
import { tune } from './geneticsTunables.js';
import { STATS } from './horseStats.js';
import { rollFounder, markerCopies, recessiveReading } from './genome.js';
import { covering } from './covering.js';

export const STRATEGIES = Object.freeze(['line', 'outcross']);
/** The marker the line-breeder is trying to fix. */
export const TARGET_MARKER = 'greywind';

const sum = (p) => STATS.reduce((s, k) => s + (p[k] ?? 0), 0);

/** The founder herd: the mares, the sires, and the marked founder sire the line-breeder builds on. */
export function foundHerd(seedKey) {
  const mares = [];
  const sires = [];
  for (let i = 0; i < tune('endurance.bsim.MARES'); i++) {
    mares.push({ id: `${seedKey}-m${i}`, genome: rollFounder(`${seedKey}-m${i}`, { markers: [TARGET_MARKER, 'wild'] }), sex: 'mare', ageYears: 6, species: 'horse' });
  }
  for (let i = 0; i < tune('endurance.bsim.SIRES'); i++) {
    const g = rollFounder(`${seedKey}-s${i}`, { markers: [TARGET_MARKER, 'wild'] });
    sires.push({ id: `${seedKey}-s${i}`, genome: g, sex: 'stallion', ageYears: 8, species: 'horse' });
  }
  // The founder the line is named for carries the marker in both copies; without one in the herd there is nothing to fix.
  const marked = rollFounder(`${seedKey}-s0`, { markers: [TARGET_MARKER, 'wild'] });
  sires[0] = {
    ...sires[0],
    genome: { ...marked, markers: Object.freeze({ ...marked.markers, [TARGET_MARKER]: Object.freeze([1, 1]) }) },
  };
  return { mares, sires };
}

/** One generation under one breeder. */
function generation(strategy, gen, mares, sire, pedigree, seedKey) {
  const foals = [];
  for (let i = 0; i < mares.length; i++) {
    const dam = mares[i];
    const key = `${seedKey}|${strategy}|${gen}|${i}`;
    const r = covering(dam, sire, key, { pedigree, circumstance: { biome: 'steppe' } });
    const id = `${strategy}-g${gen}-f${i}`;
    pedigree[id] = { sire: sire.id, dam: dam.id };
    foals.push({ id, genome: r.genome, sex: r.sex, ageYears: 0, species: 'horse', r });
  }
  return foals;
}

/** What a generation came to. */
function tally(foals) {
  const live = foals.filter((f) => !f.r.stillborn);
  const fixed = foals.filter((f) => markerCopies(f.genome, TARGET_MARKER) === 2).length;
  const carried = foals.filter((f) => markerCopies(f.genome, TARGET_MARKER) > 0).length;
  const shows = foals.filter((f) => Object.values(recessiveReading(f.genome)).some((x) => x.shows)).length;
  const n = foals.length || 1;
  return {
    foals: foals.length,
    live: live.length,
    stillborn: foals.length - live.length,
    sickly: foals.filter((f) => f.r.sickly).length,
    meanF: foals.reduce((s, f) => s + f.r.F, 0) / n,
    meanHardiness: foals.reduce((s, f) => s + (f.r.potential.hardiness ?? 0), 0) / n,
    meanPotential: foals.reduce((s, f) => s + sum(f.r.potential), 0) / n,
    markerFixed: fixed / n,
    markerCarried: carried / n,
    recessiveShown: shows / n,
  };
}

/** Both breeders select the same way - the marker first, then the whole horse, then the name, so a run is repeatable:
 *  what separates them is only where the next sire comes from. */
const rank = (a, b) => markerCopies(b.genome, TARGET_MARKER) - markerCopies(a.genome, TARGET_MARKER)
  || sum(b.potential ?? {}) - sum(a.potential ?? {})
  || (a.id < b.id ? -1 : 1);

/** The next sire: the line breeds back to its own best marked son, the outcross brings a stranger in. */
function nextSire(strategy, gen, foals, current, seedKey) {
  if (strategy === 'outcross') {
    const id = `${seedKey}-out${gen}`;
    return { id, genome: rollFounder(id, { markers: [TARGET_MARKER, 'wild'] }), sex: 'stallion', ageYears: 8, species: 'horse' };
  }
  const sons = foals
    .filter((f) => f.sex === 'stallion' && !f.r.stillborn)
    .map((f) => ({ id: f.id, genome: f.genome, potential: f.r.potential }))
    .sort(rank);
  const keep = sons.slice(0, Math.max(1, tune('endurance.bsim.LINE_KEEP')));
  // No son of his own lived: the line breeds back to the old horse rather than opening to a stranger.
  return keep[0] ? { id: keep[0].id, genome: keep[0].genome, sex: 'stallion', ageYears: 4, species: 'horse' } : current;
}

/** Ten generations under one breeder, generation by generation. @param {string} strategy @param {string} seedKey */
export function runStrategy(strategy, seedKey) {
  const { mares, sires } = foundHerd(seedKey);
  /** @type {Record<string, { sire?: string|null, dam?: string|null }>} */
  const pedigree = {};
  for (const h of [...mares, ...sires]) pedigree[h.id] = { sire: null, dam: null };
  let herd = mares;
  let sire = sires[0];
  const rows = [];
  for (let gen = 1; gen <= tune('endurance.bsim.GENERATIONS'); gen++) {
    const foals = generation(strategy, gen, herd, sire, pedigree, seedKey);
    rows.push({ gen, sire: sire.id, ...tally(foals) });
    const daughters = foals.filter((f) => f.sex === 'mare' && !f.r.stillborn)
      .map((f) => ({ id: f.id, genome: f.genome, sex: 'mare', ageYears: 4, species: 'horse', potential: f.r.potential }));
    sire = nextSire(strategy, gen, foals, sire, seedKey);
    // The band stays MARES strong, the fillies in at the top: half of every foal crop is colts, so a band of daughters
    // alone would die out in four generations and the run would say nothing about the tenth.
    herd = [...daughters, ...herd].sort(rank).slice(0, tune('endurance.bsim.MARES'));
  }
  return { strategy, seedKey, rows };
}

/** Both breeders over the same founders, and what the run proves. @param {string} seedKey */
export function runBreedingSim(seedKey) {
  const line = runStrategy('line', seedKey);
  const outcross = runStrategy('outcross', seedKey);
  const last = (r) => r.rows[r.rows.length - 1];
  return {
    seedKey,
    line,
    outcross,
    verdict: {
      lineFixesTheMarker: last(line).markerFixed > last(outcross).markerFixed,
      inbreedingBites: last(line).meanF >= tune('endurance.inbreed.F_WARN') && last(line).meanHardiness < last(outcross).meanHardiness,
      lineF: last(line).meanF,
      outcrossF: last(outcross).meanF,
      lineMarkerFixed: last(line).markerFixed,
      outcrossMarkerFixed: last(outcross).markerFixed,
    },
  };
}
