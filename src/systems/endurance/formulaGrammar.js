// @ts-check
// ER-3 (design "Anatomy of a secret formula"): the GRAMMAR every formula is written in, so players can reason about the
// space before they know one answer. Five families - lineage, stats, temperament, circumstance, items and hybrids -
// nineteen condition kinds, three to five conditions a formula, a per-spec probability and an optional twist. The
// client carries the grammar, the validator and the evaluator ONLY: the twelve launch formulas are server rows
// (ENDURANCE-PLAN default 6) and the same evaluator runs there over a foaling's context. A condition that cannot be read
// from the context (a missing field) is simply not held, never an error - a half-known foaling is a half-met formula.
import { tune } from './specTunables.js';

/** @typedef {'sire'|'dam'|'both'|'either'|'foal'} Who */
/** The kinds by family; the family names are the design's. */
export const FAMILIES = Object.freeze({
  lineage: Object.freeze(['marker', 'line', 'nick', 'frame', 'gait', 'spec']),
  stats: Object.freeze(['stat']),
  temperament: Object.freeze(['temper', 'quirk']),
  circumstance: Object.freeze(['season', 'biome', 'altitude', 'weather', 'moon', 'diet', 'work', 'covered']),
  items: Object.freeze(['item', 'cross']),
});
export const KINDS = Object.freeze(Object.values(FAMILIES).flat());
export const WHO = Object.freeze(['sire', 'dam', 'both', 'either', 'foal']);
export const SEASONS = Object.freeze(['spring', 'summer', 'autumn', 'winter']);
export const WEATHERS = Object.freeze(['clear', 'rain', 'storm', 'snow', 'blizzard']);
export const MOONS = Object.freeze(['new', 'waxing', 'full', 'waning']);
export const FRAME_GENOTYPES = Object.freeze(['LL', 'LM', 'MM', 'LH', 'MH', 'HH']);
/** A parameter's shape per kind: the keys a condition must carry, in the validator's order. */
export const SHAPES = Object.freeze({
  marker: ['id', 'who', 'copies'], line: ['line', 'gens', 'side'], nick: ['sire', 'dam'], frame: ['genotype', 'who'], gait: ['copies', 'who'], spec: ['spec', 'who'],
  stat: ['stat', 'who', 'min'], temper: ['core', 'who'], quirk: ['quirk', 'who'],
  season: ['season'], biome: ['biome'], altitude: ['minM'], weather: ['weather'], moon: ['phase'], diet: ['diet'], work: ['work'], covered: ['at'],
  item: ['item'], cross: ['species', 'who'],
});

export const familyOf = (kind) => Object.keys(FAMILIES).find((f) => FAMILIES[f].includes(kind)) ?? null;

const isStr = (v) => typeof v === 'string' && v.length > 0;
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/**
 * A formula is sound when it has CONDITIONS_MIN..MAX conditions each of a known kind with its shape's keys, a
 * probability inside the bounds, and a twist (if any) naming the allele that kills doubled and the marker that saves.
 * Returns the problems, empty when sound.
 * @param {{ conditions?: readonly any[], probability?: number, twist?: { allele: string, saves?: string|null, at?: string }|null }} f
 */
export function validateFormula(f) {
  const problems = [];
  const c = Array.isArray(f?.conditions) ? f.conditions : [];
  if (c.length < tune('endurance.spec.CONDITIONS_MIN') || c.length > tune('endurance.spec.CONDITIONS_MAX')) problems.push(`conditions: ${c.length}`);
  c.forEach((x, i) => {
    const shape = SHAPES[x?.k];
    if (!shape) { problems.push(`${i}: kind ${x?.k}`); return; }
    for (const key of shape) if (x[key] === undefined || x[key] === null) problems.push(`${i}: ${x.k} lacks ${key}`);
    if ('who' in x && !WHO.includes(x.who)) problems.push(`${i}: who ${x.who}`);
    if ((x.k === 'marker' || x.k === 'gait') && !isInt(x.copies, 1, 2)) problems.push(`${i}: copies ${x.copies}`);
    if (x.k === 'frame' && !FRAME_GENOTYPES.includes(x.genotype)) problems.push(`${i}: genotype ${x.genotype}`);
    if (x.k === 'line' && (!isInt(x.gens, 1, tune('endurance.spec.LINE_GENS_MAX')) || !['sire', 'dam', 'either'].includes(x.side))) problems.push(`${i}: line`);
    if (x.k === 'stat' && !(Number.isFinite(x.min) && x.min >= 0 && x.min <= 100)) problems.push(`${i}: min ${x.min}`);
    if (x.k === 'season' && !SEASONS.includes(x.season)) problems.push(`${i}: season ${x.season}`);
    if (x.k === 'weather' && !WEATHERS.includes(x.weather)) problems.push(`${i}: weather ${x.weather}`);
    if (x.k === 'moon' && !MOONS.includes(x.phase)) problems.push(`${i}: moon ${x.phase}`);
    if (x.k === 'altitude' && !(Number.isFinite(x.minM) && x.minM >= 0)) problems.push(`${i}: altitude`);
  });
  const p = f?.probability;
  if (!(Number.isFinite(p) && p >= tune('endurance.spec.PROBABILITY_MIN') && p <= tune('endurance.spec.PROBABILITY_MAX'))) problems.push(`probability ${p}`);
  if (f?.twist != null) {
    if (!isStr(f.twist.allele)) problems.push('twist lacks its allele');
    if (f.twist.at !== undefined && !['birth', 'first-gallop'].includes(f.twist.at)) problems.push(`twist at ${f.twist.at}`);
  }
  return problems;
}

/**
 * The context a foaling is read in. Parents and the foal are summaries (never the genome): markers as copy counts
 * (ER-2's markerCopies), the line names and the generations each side has stood in a named line, the core, the
 * Potential, the species and the frame genotype. The circumstance is what the world recorded at the covering and the
 * foaling; the items what was used at the covering.
 * @typedef {{ markers?: Record<string, number>, lines?: { sire?: string|null, dam?: string|null }, lineGens?: Record<string, number>,
 *   core?: string|null, quirks?: readonly string[], potential?: Record<string, number>, species?: string, frame?: string, amble?: number, spec?: string|null }} Side
 * @typedef {{ sire?: Side, dam?: Side, foal?: Side,
 *   circumstance?: { season?: string, biome?: string, altitudeM?: number, weather?: string, moon?: string, diet?: string, work?: string, coveredAt?: string, coveredAltitudeM?: number },
 *   items?: readonly string[] }} Context
 */

/** @param {Context} ctx @param {Who} who @param {(s: Side) => boolean} test */
function sides(ctx, who, test) {
  const s = ctx.sire ?? {}, d = ctx.dam ?? {}, f = ctx.foal ?? {};
  switch (who) {
    case 'sire': return test(s);
    case 'dam': return test(d);
    case 'both': return test(s) && test(d);
    case 'either': return test(s) || test(d);
    case 'foal': return test(f);
    default: return false;
  }
}
const copies = (s, id) => { const v = s.markers?.[id]; return Number.isFinite(v) ? /** @type {number} */ (v) : 0; };
const gensIn = (s, line) => { const v = s.lineGens?.[line]; return Number.isFinite(v) ? /** @type {number} */ (v) : 0; };

/** Whether one condition holds in the context. @param {any} c @param {Context} ctx */
export function conditionHolds(c, ctx) {
  const circ = ctx.circumstance ?? {};
  switch (c?.k) {
    case 'marker': return sides(ctx, c.who, (s) => copies(s, c.id) >= c.copies);
    case 'line': return c.side === 'either'
      ? gensIn(ctx.sire ?? {}, c.line) >= c.gens || gensIn(ctx.dam ?? {}, c.line) >= c.gens
      : gensIn((c.side === 'sire' ? ctx.sire : ctx.dam) ?? {}, c.line) >= c.gens;
    case 'nick': return (ctx.sire?.lines?.sire ?? null) === c.sire && (ctx.dam?.lines?.dam ?? null) === c.dam;
    case 'frame': return sides(ctx, c.who, (s) => (s.frame ?? null) === c.genotype);
    case 'gait': return sides(ctx, c.who, (s) => (Number.isFinite(s.amble) ? /** @type {number} */ (s.amble) : 0) >= c.copies);
    case 'spec': return sides(ctx, c.who, (s) => (s.spec ?? null) === c.spec);
    case 'quirk': return sides(ctx, c.who, (s) => (s.quirks ?? []).includes(c.quirk));
    case 'stat': return sides(ctx, c.who, (s) => { const v = s.potential?.[c.stat]; return Number.isFinite(v) && /** @type {number} */ (v) >= c.min; });
    case 'temper': return sides(ctx, c.who, (s) => (s.core ?? null) === c.core);
    case 'season': return circ.season === c.season;
    case 'biome': return circ.biome === c.biome;
    case 'altitude': return Number.isFinite(circ.altitudeM) && /** @type {number} */ (circ.altitudeM) >= c.minM;
    case 'weather': return circ.weather === c.weather;
    case 'moon': return circ.moon === c.phase;
    case 'diet': return circ.diet === c.diet;
    case 'work': return circ.work === c.work;
    case 'covered': return c.at === 'treeline'
      ? Number.isFinite(circ.coveredAltitudeM) && /** @type {number} */ (circ.coveredAltitudeM) >= tune('endurance.spec.TREELINE_M')
      : circ.coveredAt === c.at;
    case 'item': return (ctx.items ?? []).includes(c.item);
    case 'cross': return sides(ctx, c.who, (s) => (s.species ?? 'horse') === c.species);
    default: return false;
  }
}

/**
 * The formula read against a foaling: which conditions held, how many of how many, and the share - the number the
 * glint and the registry reading are built on. Never the conditions themselves to a player.
 * @param {{ conditions: readonly any[] }} f @param {Context} ctx
 */
export function formulaMet(f, ctx) {
  const holds = f.conditions.map((c) => conditionHolds(c, ctx));
  const met = holds.filter(Boolean).length;
  const of = holds.length;
  return { holds, met, of, share: of > 0 ? met / of : 0 };
}

/**
 * The spec's appearance: every condition held AND the per-spec roll under its probability. The twist: a foal carrying
 * the allele doubled with no copy of the saving marker is a dead foal (at birth, or at its first gallop) whether or
 * not the spec appeared - "a half-understood formula can breed dead foals".
 * @param {{ conditions: readonly any[], probability: number, twist?: { allele: string, saves?: string|null, at?: string }|null }} f
 * @param {Context} ctx @param {() => number} draw
 */
export function specOutcome(f, ctx, draw) {
  const read = formulaMet(f, ctx);
  const appears = read.met === read.of && read.of > 0 && draw() < f.probability;
  let lethal = null;
  if (f.twist) {
    const foal = ctx.foal ?? {};
    if (copies(foal, f.twist.allele) >= 2 && (!f.twist.saves || copies(foal, f.twist.saves) === 0)) lethal = f.twist.at ?? 'birth';
  }
  return { ...read, appears, lethal };
}

/** The best reading over every formula a server holds: the highest share, ties to the first. @param {readonly { id: string, conditions: readonly any[] }[]} formulas @param {Context} ctx */
export function bestReading(formulas, ctx) {
  let best = null;
  for (const f of formulas) {
    const r = formulaMet(f, ctx);
    if (!best || r.share > best.share) best = { id: f.id, met: r.met, of: r.of, share: r.share };
  }
  return best;
}
