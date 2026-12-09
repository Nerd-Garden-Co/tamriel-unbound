// @ts-check
// ER-8 (ENDURANCE-PLAN row ER-8): what ER-4's wild laws read of ER-2 and ER-6, composed once. A wild horse's genome is
// FITTED to the Potential the player met (ER-4's stat draw stands; the six alleles of each stat sum to it, the frame and
// the gait gene read off the record, the wild and legend markers homozygous - a herd horse breeds the horse it is);
// one buck read for ER-4's fall rule and ER-6's Agility odds; the pen's kick and bite onto ER-6's injury record; the
// Strength roll that loads a caught horse.
import { stream } from './seedStream.js';
import { STATS } from './horseStats.js';
import { tune as tune0 } from './enduranceTunables.js';
import { tune as tuneGene } from './geneticsTunables.js';
import { tune as tuneWild } from './wildTunables.js';
import { tune as tuneRider } from './riderTunables.js';
import { newGenome, RECESSIVES } from './genome.js';
import { rollFounderCoat } from './coatGenes.js';
import { buckIntensity } from './joinUp.js';
import { stayOnChance, loadingChance } from './riderAttributes.js';
import { riderInjury } from './riderInjury.js';

const FRAME_ALLELE_OF = Object.freeze({ light: 'L', medium: 'M', heavy: 'H' });
const GAIT_OF = Object.freeze({ natural: Object.freeze([1, 1]), teachable: Object.freeze([1, 0]), never: Object.freeze([0, 0]) });
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Six alleles whose sum reads the stat back through ER-2's statPotential; the rounding's remainder lands one per allele in a seeded order. */
function fitLoci(potential, draw) {
  const per = tuneGene('endurance.gene.STAT_LOCI_PER_STAT'), max = tuneGene('endurance.gene.ALLELE_MAX'), top = tune0('endurance.stats.POTENTIAL_MAX');
  const n = 2 * per;
  const total = Math.round(clamp(Number.isFinite(potential) ? potential : 0, 0, top) / top * n * max);
  const base = Math.floor(total / n);
  const alleles = Array.from({ length: n }, () => base);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(draw() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (let i = 0; i < total - base * n; i++) alleles[order[i]] += 1;
  return Array.from({ length: per }, (_, i) => [alleles[2 * i], alleles[2 * i + 1]]);
}

/** The genome of a horse met before it had one: fitted to its record off its own id. @param {{ id: string, potential: Record<string, number>, frame: string, amble: string, markers: readonly string[] }} h */
export function fittedGenome(h) {
  const draw = stream(h.id, 'fitted-genome');
  /** @type {Record<string, number[][]>} */
  const stats = {};
  for (const k of STATS) stats[k] = fitLoci(h.potential?.[k], draw);
  const fa = FRAME_ALLELE_OF[h.frame] ?? 'M';
  const coat = rollFounderCoat(draw);
  const carrier = tuneGene('endurance.gene.FOUNDER_RECESSIVE_CARRIER');
  /** @type {Record<string, number[]>} */
  const recessive = {};
  for (const r of RECESSIVES) recessive[r] = [draw() < carrier ? 1 : 0, 0];
  /** @type {Record<string, number[]>} */
  const markers = {};
  for (const m of h.markers ?? []) markers[m] = [1, 1];
  return newGenome({ stats, frame: [fa, fa], gait: [...(GAIT_OF[h.amble] ?? GAIT_OF.never)], coat, recessive, markers });
}

/** The largest gap a fitted genome's stat can read from the record: half an allele unit. */
export const fittedGenomeTolerance = () => tune0('endurance.stats.POTENTIAL_MAX') / (2 * 2 * tuneGene('endurance.gene.STAT_LOCI_PER_STAT') * tuneGene('endurance.gene.ALLELE_MAX'));

/** One buck, two readings: ER-4's rule (past FALL_AT the rider falls) decides; ER-6's Agility odds are the rider's read of the same buck. @param {{ core?: string|null, streak?: string|null, trust?: number }} s @param {{ horsemanship?: number, agility?: number }} r */
export function firstRideRead(s, r = {}) {
  const buck = buckIntensity({ core: s.core, streak: s.streak, horsemanship: r.horsemanship, trust: s.trust });
  return Object.freeze({ buck, falls: buck > tuneWild('endurance.joinup.FALL_AT'), stayOn: stayOnChance(r.agility, buck) });
}

/** The pen's risk onto the rider's record: a kick is ER-6's kick, a bite keeps ER-4's days at ER-6's stamina (no ER-6 row - reported). @param {{ kicked: boolean, bitten: boolean }} risk @param {() => number} draw */
export function penInjury(risk, draw) {
  if (risk.kicked) return riderInjury('kick', draw);
  if (risk.bitten) return { ok: true, reason: null, fatal: false, days: tuneWild('endurance.catch.BITE_INJURY_DAYS'), staminaMult: tuneRider('endurance.injury.STAMINA_MULT') };
  return null;
}

/** Whether a caught horse loads on this try: the caller's draw against ER-6's Strength chance. */
export const caughtLoads = (strength, draw) => draw() < loadingChance(strength);
