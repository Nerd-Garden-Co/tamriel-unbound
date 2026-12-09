// @ts-check
// ER-2 (design "The genome"): about 45 loci with two alleles each, one from each parent. 33 stat loci (3 per stat, each
// allele a hidden 0-10, additive with no dominance), the frame locus (L/M/H), the gait locus (the amble allele), the
// eight coat loci (coatGenes.js), and the hidden recessives a carrier never shows. Lineage markers are silent alleles
// beside them and change no stat, so they are not of the 45. A stat's Potential is the sum of its six alleles scaled to
// 0-100; the frame trade-off and the shared budget are ER-0's horseStats.js, applied after.
import { tune } from './geneticsTunables.js';
import { tune as tuneBlock } from './enduranceTunables.js';
import { STATS } from './horseStats.js';
import { stream } from './seedStream.js';
import { COAT_LOCI, rollFounderCoat } from './coatGenes.js';

/** A genome: 33 stat loci (three per stat, each a pair of 0-10 alleles), the frame pair (L/M/H), the gait pair,
 *  the eight coat loci, the hidden recessives and the silent lineage markers.
 *  @typedef {{ stats: any, frame: any, gait: any, coat: any, recessive: any, markers: any }} Genome */

/** The hidden recessives at launch: two of the design's "2-4", each two copies a cap the carrier never shows. */
export const RECESSIVES = Object.freeze(['glassLegs', 'weakWind']);
/** The frame locus's three alleles and their weight, so a pair reads light, medium or heavy additively. */
export const FRAME_ALLELES = Object.freeze(['L', 'M', 'H']);
const FRAME_WEIGHT = Object.freeze({ L: 0, M: 1, H: 2 });

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const pair = (v) => (Array.isArray(v) && v.length === 2 ? [v[0], v[1]] : [0, 0]);

/** How many of the 45 a genome holds: the stat loci, the frame, the gait and the coats, plus the recessives. @param {Genome} g */
export function locusCount(g) {
  return STATS.length * tune('endurance.gene.STAT_LOCI_PER_STAT') + 2 + COAT_LOCI.length + Object.keys(g.recessive ?? {}).length;
}

/** Every field normalised: unknown stat loci read 0, the frame medium, the gait absent, each recessive clear. @param {any} [f] @returns {Genome} */
export function newGenome(f = {}) {
  const per = tune('endurance.gene.STAT_LOCI_PER_STAT');
  const max = tune('endurance.gene.ALLELE_MAX');
  const stats = {};
  for (const k of STATS) {
    const loci = Array.isArray(f.stats?.[k]) ? f.stats[k] : [];
    stats[k] = Object.freeze(Array.from({ length: per }, (_, i) => {
      const [a, b] = pair(loci[i]);
      return Object.freeze([clamp(Math.round(Number.isFinite(a) ? a : 0), 0, max), clamp(Math.round(Number.isFinite(b) ? b : 0), 0, max)]);
    }));
  }
  const frame = pair(f.frame).map((a) => (FRAME_ALLELES.includes(a) ? a : 'M'));
  const coat = {};
  for (const l of COAT_LOCI) coat[l] = Object.freeze(pair(f.coat?.[l]).map((a) => clamp(Math.round(Number.isFinite(a) ? a : 0), 0, 2)));
  const recessive = {};
  for (const r of Object.keys(f.recessive ?? {}).length ? Object.keys(f.recessive) : RECESSIVES) {
    recessive[r] = Object.freeze(pair(f.recessive?.[r]).map((a) => (a ? 1 : 0)));
  }
  const markers = {};
  for (const m of Object.keys(f.markers ?? {}).sort()) markers[m] = Object.freeze(pair(f.markers[m]).map((a) => (a ? 1 : 0)));
  return Object.freeze({
    stats: Object.freeze(stats),
    frame: Object.freeze(frame),
    gait: Object.freeze(pair(f.gait).map((a) => (a ? 1 : 0))),
    coat: Object.freeze(coat),
    recessive: Object.freeze(recessive),
    markers: Object.freeze(markers),
  });
}

/** A stat's Potential: the sum of its six alleles over their maximum, scaled to POTENTIAL_MAX. Additive, no dominance. @param {Genome} g @param {string} stat */
export function statPotential(g, stat) {
  const loci = g.stats?.[stat] ?? [];
  const per = tune('endurance.gene.STAT_LOCI_PER_STAT');
  const max = tune('endurance.gene.ALLELE_MAX');
  let sum = 0;
  for (const l of loci) sum += (l?.[0] ?? 0) + (l?.[1] ?? 0);
  return sum / (2 * per * max) * tuneBlock('endurance.stats.POTENTIAL_MAX');
}

/** The raw Potential of all eleven, before ER-0's frame trade-off and budget. @param {Genome} g */
export function potentialOf(g) {
  const out = {};
  for (const k of STATS) out[k] = statPotential(g, k);
  return out;
}

/** The frame the locus reads: LL and LM light, MH and HH heavy, the rest medium. @param {Genome} g */
export function frameOf(g) {
  const sum = (FRAME_WEIGHT[g.frame?.[0]] ?? 1) + (FRAME_WEIGHT[g.frame?.[1]] ?? 1);
  if (sum <= tune('endurance.gene.FRAME_CUT_LIGHT')) return 'light';
  if (sum >= tune('endurance.gene.FRAME_CUT_HEAVY')) return 'heavy';
  return 'medium';
}

/** The gait gene: two copies ambles naturally, one can be taught, none never. @param {Genome} g */
export function ambleOf(g) {
  const n = (g.gait?.[0] ?? 0) + (g.gait?.[1] ?? 0);
  return n >= 2 ? 'natural' : n === 1 ? 'teachable' : 'never';
}

/** How many copies of a lineage marker the horse carries. @param {string} id */
export const markerCopies = (g, id) => (g.markers?.[id]?.[0] ?? 0) + (g.markers?.[id]?.[1] ?? 0);
/** The markers the horse carries at all, in order - what a blood test reads. */
export const markerIds = (g) => Object.keys(g.markers ?? {}).filter((m) => markerCopies(g, m) > 0).sort();
/** The markers it carries in both copies: several secret formulas ask for homozygous. */
export const homozygousMarkers = (g) => Object.keys(g.markers ?? {}).filter((m) => markerCopies(g, m) === 2).sort();

/** What the hidden recessives read: copies each, and whether the pair is shown (two copies). @param {Genome} g */
export function recessiveReading(g) {
  const out = {};
  for (const r of Object.keys(g.recessive ?? {})) {
    const n = (g.recessive[r][0] ?? 0) + (g.recessive[r][1] ?? 0);
    out[r] = { copies: n, shows: n === 2 };
  }
  return out;
}

/** The caps two copies put on a Potential set; the ceiling is applied last, after the trade-off and the budget. */
export function capsFromRecessives(potential, reading) {
  const out = { ...potential };
  if (reading.glassLegs?.shows) out.soundness = Math.min(out.soundness ?? 0, tune('endurance.gene.GLASS_LEGS_SOUNDNESS_CAP'));
  if (reading.weakWind?.shows) out.stamina = Math.min(out.stamina ?? 0, tune('endurance.gene.WEAK_WIND_STAMINA_CAP'));
  return out;
}

/** One stat allele of a founder: three draws around the middle, so the herd's alleles are not flat. */
function founderAllele(draw) {
  const mean = tune('endurance.gene.FOUNDER_ALLELE_MEAN');
  const spread = tune('endurance.gene.FOUNDER_ALLELE_SPREAD');
  const max = tune('endurance.gene.ALLELE_MAX');
  const v = mean + (draw() + draw() + draw() - 1.5) * spread;
  return clamp(Math.round(v), 0, max);
}

/**
 * A founder's genome off the seeded stream, in one fixed draw order so both trees roll the same horse: the stat loci in
 * STATS order, the frame, the gait, the coats (coatGenes.js), the recessives, then any marker asked for.
 * @param {string} seedKey @param {{ markers?: readonly string[], frameBias?: string, recessives?: readonly string[] }} [opts]
 */
export function rollFounder(seedKey, opts = {}) {
  const draw = stream(seedKey, 'genome');
  const per = tune('endurance.gene.STAT_LOCI_PER_STAT');
  const stats = {};
  for (const k of STATS) stats[k] = Array.from({ length: per }, () => [founderAllele(draw), founderAllele(draw)]);
  const frame = opts.frameBias && FRAME_ALLELES.includes(opts.frameBias)
    ? [opts.frameBias, opts.frameBias]
    : [FRAME_ALLELES[Math.min(2, Math.floor(draw() * 3))], FRAME_ALLELES[Math.min(2, Math.floor(draw() * 3))]];
  const ambleFreq = tune('endurance.gene.FOUNDER_AMBLE_FREQ');
  const gait = [draw() < ambleFreq ? 1 : 0, draw() < ambleFreq ? 1 : 0];
  const coat = rollFounderCoat(draw);
  const carrier = tune('endurance.gene.FOUNDER_RECESSIVE_CARRIER');
  const recessive = {};
  for (const r of opts.recessives ?? RECESSIVES) recessive[r] = [draw() < carrier ? 1 : 0, 0];
  const markers = {};
  const chance = tune('endurance.gene.FOUNDER_MARKER_CHANCE');
  for (const m of opts.markers ?? []) markers[m] = [draw() < chance ? 1 : 0, draw() < chance ? 1 : 0];
  return newGenome({ stats, frame, gait, coat, recessive, markers });
}
