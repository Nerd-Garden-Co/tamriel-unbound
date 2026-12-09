// @ts-check
// ER-2 (design "Inheritance and mutation"): each parent passes one random allele per locus and nothing a player does
// changes which one, except the covering items. Mutation is 1 % an allele - a stat allele shifts by 1 to 3 either way,
// any other locus flips - doubled by a wild-marker parent and quadrupled by Wild Salt; a very rare SPORT mutation makes
// a coat or a marker allele that was not in either parent, which is how new lineage markers enter the world.
// The quirk flip the design pairs with the stat shift is ER-1's law: it leaves here as an event for the host to apply.
import { tune } from './geneticsTunables.js';
import { STATS } from './horseStats.js';
import { stream, fnv1a32 } from './seedStream.js';
import { COAT_LOCI } from './coatGenes.js';
import { FRAME_ALLELES, newGenome } from './genome.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** The mutation rate in force: the base, doubled by a wild-marker parent, quadrupled by Wild Salt. */
export function mutationRate({ wild = false, salt = false } = {}) {
  let r = tune('endurance.gene.MUTATION_PER_ALLELE');
  if (wild) r *= tune('endurance.gene.MUTATION_WILD_MULT');
  if (salt) r *= tune('endurance.gene.MUTATION_SALT_MULT');
  return r;
}

/**
 * One parent's gamete: one allele per locus, drawn in a fixed order - the stat loci in STATS order, the frame, the gait,
 * the coats in COAT_LOCI order, the recessives, then the markers by name. A ribbon on a stat takes that parent's HIGHER
 * allele at all three of its loci and draws no coin there, which is the certainty the item buys.
 * @param {import('./genome.js').Genome} g @param {{ draw: () => number, ribbonStat?: string|null }} o
 */
export function meiosis(g, { draw, ribbonStat = null }) {
  const per = tune('endurance.gene.STAT_LOCI_PER_STAT');
  const stats = {};
  for (const k of STATS) {
    const loci = g.stats?.[k] ?? [];
    stats[k] = Array.from({ length: per }, (_, i) => {
      const [a, b] = loci[i] ?? [0, 0];
      if (ribbonStat === k) return Math.max(a, b);
      return draw() < 0.5 ? a : b;
    });
  }
  const frame = draw() < 0.5 ? g.frame?.[0] : g.frame?.[1];
  const gait = draw() < 0.5 ? g.gait?.[0] ?? 0 : g.gait?.[1] ?? 0;
  const coat = {};
  for (const l of COAT_LOCI) { const c = g.coat?.[l] ?? [0, 0]; coat[l] = draw() < 0.5 ? c[0] : c[1]; }
  const recessive = {};
  for (const r of Object.keys(g.recessive ?? {})) { const c = g.recessive[r]; recessive[r] = draw() < 0.5 ? c[0] : c[1]; }
  const markers = {};
  for (const m of Object.keys(g.markers ?? {}).sort()) { const c = g.markers[m]; markers[m] = draw() < 0.5 ? c[0] : c[1]; }
  return { stats, frame: FRAME_ALLELES.includes(frame) ? frame : 'M', gait, coat, recessive, markers };
}

/** The mutation pass over a gamete, the same order as the draw: a stat allele shifts, any other locus flips. */
export function mutate(gamete, { draw, rate }) {
  const max = tune('endurance.gene.ALLELE_MAX');
  const lo = tune('endurance.gene.MUTATION_SHIFT_MIN');
  const hi = tune('endurance.gene.MUTATION_SHIFT_MAX');
  const events = [];
  for (const k of STATS) {
    gamete.stats[k] = gamete.stats[k].map((v, i) => {
      if (draw() >= rate) return v;
      const step = lo + Math.floor(draw() * (hi - lo + 1));
      const sign = draw() < 0.5 ? -1 : 1;
      const out = clamp(v + sign * step, 0, max);
      events.push({ kind: 'stat', stat: k, locus: i, from: v, to: out });
      return out;
    });
  }
  if (draw() < rate) {
    const i = Math.min(FRAME_ALLELES.length - 1, Math.floor(draw() * FRAME_ALLELES.length));
    events.push({ kind: 'frame', from: gamete.frame, to: FRAME_ALLELES[i] });
    gamete.frame = FRAME_ALLELES[i];
  }
  if (draw() < rate) { events.push({ kind: 'gait', from: gamete.gait, to: gamete.gait ? 0 : 1 }); gamete.gait = gamete.gait ? 0 : 1; }
  for (const l of COAT_LOCI) {
    if (draw() >= rate) continue;
    const to = gamete.coat[l] ? 0 : 1;
    events.push({ kind: 'coat', locus: l, from: gamete.coat[l], to });
    gamete.coat[l] = to;
  }
  for (const r of Object.keys(gamete.recessive)) {
    if (draw() >= rate) continue;
    const to = gamete.recessive[r] ? 0 : 1;
    events.push({ kind: 'recessive', locus: r, from: gamete.recessive[r], to });
    gamete.recessive[r] = to;
  }
  for (const m of Object.keys(gamete.markers)) {
    if (draw() >= rate) continue;
    const to = gamete.markers[m] ? 0 : 1;
    events.push({ kind: 'marker', locus: m, from: gamete.markers[m], to });
    gamete.markers[m] = to;
  }
  if (draw() < rate) events.push({ kind: 'quirkFlip' });
  return events;
}

/** The sport: once a covering, a coat or a marker allele neither parent held. The marker's name is the seed's, so the
 *  same covering mints the same line in both trees. @param {string} seedKey */
export function sportMutation(seedKey, draw) {
  if (draw() >= tune('endurance.gene.SPORT_CHANCE')) return null;
  if (draw() < 0.5) return { kind: 'coat', locus: 'tobiano', allele: 2 };
  return { kind: 'marker', locus: `sport-${fnv1a32(`${seedKey}|sport`).toString(36)}`, allele: 1 };
}

/** The two gametes joined, each locus's pair in a fixed order: the dam's allele first, the sire's second. */
export function joinGametes(ovum, sperm, sport = null) {
  const stats = {};
  for (const k of STATS) stats[k] = ovum.stats[k].map((v, i) => [v, sperm.stats[k][i]]);
  const coat = {};
  for (const l of COAT_LOCI) coat[l] = [ovum.coat[l] ?? 0, sperm.coat[l] ?? 0];
  const recessive = {};
  for (const r of new Set([...Object.keys(ovum.recessive), ...Object.keys(sperm.recessive)])) {
    recessive[r] = [ovum.recessive[r] ?? 0, sperm.recessive[r] ?? 0];
  }
  const markers = {};
  for (const m of [...new Set([...Object.keys(ovum.markers), ...Object.keys(sperm.markers)])].sort()) {
    markers[m] = [ovum.markers[m] ?? 0, sperm.markers[m] ?? 0];
  }
  if (sport?.kind === 'coat') coat[sport.locus] = [sport.allele, coat[sport.locus]?.[1] ?? 0];
  if (sport?.kind === 'marker') markers[sport.locus] = [sport.allele, 0];
  return newGenome({ stats, frame: [ovum.frame, sperm.frame], gait: [ovum.gait, sperm.gait], coat, recessive, markers });
}

/** A whole covering's genome half: both gametes, their mutations, the sport. @param {string} seedKey */
export function breedGenomes(dam, sire, seedKey, o = {}) {
  const draw = stream(seedKey, 'meiosis');
  const rate = mutationRate({ wild: o.wild === true, salt: o.wildSalt === true });
  const ovum = meiosis(dam, { draw, ribbonStat: o.damRibbon ?? null });
  const sperm = meiosis(sire, { draw, ribbonStat: o.sireRibbon ?? null });
  const damEvents = mutate(ovum, { draw, rate }).map((e) => ({ ...e, from_: 'dam' }));
  const sireEvents = mutate(sperm, { draw, rate }).map((e) => ({ ...e, from_: 'sire' }));
  const sport = sportMutation(seedKey, draw);
  return { genome: joinGametes(ovum, sperm, sport), mutations: [...damEvents, ...sireEvents], sport, rate };
}
