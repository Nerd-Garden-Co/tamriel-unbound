// @ts-check
// ER-3 (design "Treatise", "First breeder", "Living formulas"): when a player breeds a spec for the first time on the
// server, the server writes the full verified formula into a Treatise item with the rider technique that unlocks the
// spec's trait; reading one gives that character the codex entry "Known formula"; copying it is a Scribing job. The
// first breeder is announced, titled and written on the spec's registry entry for good. Once a spec has LIVING_PER_TIER
// living horses the next season adds one condition to a new tier, so the client's only knowledge of a formula is what
// a treatise carries. The formula arrives in the item (the server's grant); this law renders and reads it.
import { tune } from './specTunables.js';
import { specById } from './secretSpecs.js';

const WHO_WORDS = Object.freeze({ sire: 'the sire', dam: 'the dam', both: 'both parents', either: 'one parent', foal: 'the foal' });

/** One condition in a treatise's plain words (the riddle is the breadcrumb's; the treatise says it straight). @param {any} c */
export function conditionWords(c) {
  const who = WHO_WORDS[c?.who] ?? 'the foal';
  switch (c?.k) {
    case 'marker': return `${who} ${c.who === 'both' ? 'carry' : c.who === 'either' ? 'carries' : 'carries'} ${c.copies === 2 ? 'two copies' : 'a copy'} of the ${c.id} marker`;
    case 'line': return `${c.gens} generation${c.gens === 1 ? '' : 's'} of the ${c.line} line on the ${c.side === 'either' ? 'sire or dam' : c.side}'s side`;
    case 'nick': return `a ${c.sire} sire line crossed with a ${c.dam} dam line`;
    case 'frame': return `${who} ${c.who === 'both' ? 'are' : 'is'} ${c.genotype} in frame`;
    case 'gait': return `${who} ${c.copies === 2 ? 'ambles bred true' : 'carries the amble'}`;
    case 'spec': return `${who} ${c.who === 'both' ? 'are' : 'is'} ${specById(c.spec)?.name ?? c.spec}`;
    case 'stat': return `${who} at ${c.stat} ${c.min} or better`;
    case 'temper': return `${who} ${c.who === 'both' ? 'are' : 'is'} ${c.core}`;
    case 'quirk': return `${who} ${c.who === 'both' ? 'carry' : 'carries'} the ${c.quirk} quirk`;
    case 'season': return `foaled in ${c.season}`;
    case 'biome': return `foaled in the ${c.biome}`;
    case 'altitude': return `foaled ${c.minM} m above the sea or higher`;
    case 'weather': return `foaled in ${c.weather === 'clear' ? 'clear weather' : `a ${c.weather}`}`;
    case 'moon': return `foaled under the ${c.phase} moon`;
    case 'diet': return `the dam fed ${c.diet} through her gestation`;
    case 'work': return `the dam ${c.work} through her gestation`;
    case 'covered': return c.at === 'treeline' ? 'covered above the treeline' : `covered at ${c.at}`;
    case 'item': return `${c.item} at the covering`;
    case 'cross': return `${who} a ${c.species}`;
    default: return 'a condition the treatise cannot read';
  }
}

/**
 * The item the server grants the first breeder: the spec, the verified formula, the technique page and the breeder.
 * @param {{ spec: string, formula: { conditions: readonly any[], probability: number, twist?: any }, technique: string, breeder: string, at: number, tier?: number }} grant
 */
export function treatiseItem(grant) {
  const spec = specById(grant.spec);
  return Object.freeze({
    kind: 'treatise', spec: grant.spec, title: `A Treatise on the ${spec?.name ?? grant.spec}`, breeder: grant.breeder, at: grant.at, tier: grant.tier ?? 0,
    formula: grant.formula, technique: grant.technique, copy: 0,
  });
}

/** The treatise's pages in the port book shape (title page, the formula, the twist, the technique). @param {ReturnType<typeof treatiseItem>} t */
export function treatisePages(t) {
  const spec = specById(t.spec);
  const title = [{ text: t.title, center: true }, '', { text: `set down by ${t.breeder}, first breeder`, center: true }, ''];
  const formula = [{ text: 'The formula', center: true }, '', ...t.formula.conditions.map((c, i) => `${i + 1}. ${conditionWords(c)}`), '',
    `When every condition holds the foal is ${spec?.name ?? t.spec} ${Math.round(t.formula.probability * 100)} times in a hundred.`];
  const twist = t.formula.twist ? [{ text: 'The warning', center: true }, '', `Two copies of ${t.formula.twist.allele} ${t.formula.twist.saves ? `with no ${t.formula.twist.saves}` : ''} kill the foal ${t.formula.twist.at === 'first-gallop' ? 'at its first gallop' : 'within hours of birth'}.`.replace('  ', ' ')] : [];
  const technique = [{ text: spec?.trait ? `The rider's technique: ${spec.trait}` : 'The rider\'s technique', center: true }, '', t.technique];
  return Object.freeze([Object.freeze(title), Object.freeze(formula), ...(twist.length ? [Object.freeze(twist)] : []), Object.freeze(technique)]);
}

/** Reading a treatise: the codex gains `known-formula:<spec>` (once) and the technique page `technique:<trait>` when the spec grants one. @param {readonly string[]} codex @param {ReturnType<typeof treatiseItem>} t */
export function readTreatise(codex, t) {
  const spec = specById(t.spec);
  const add = [`known-formula:${t.spec}`, ...(spec?.trait ? [`technique:${spec.trait}`] : [])].filter((e) => !codex.includes(e));
  return Object.freeze([...codex, ...add]);
}

/** Copying is a Scribing job: under the skill it is refused; over it a copy numbered after the original takes SCRIBE_DAYS. @param {ReturnType<typeof treatiseItem>} t */
export function scribeTreatise(t, scribing) {
  if ((scribing ?? 0) < tune('endurance.treatise.SCRIBE_SKILL')) return { ok: false, why: 'scribing', days: 0, copy: null };
  return { ok: true, why: null, days: tune('endurance.treatise.SCRIBE_DAYS'), copy: Object.freeze({ ...t, copy: t.copy + 1 }) };
}

/**
 * The first breeder's moment: the server's announcement, the title and the registry entry the spec keeps forever.
 * @param {{ spec: string, breeder: string, horse: string, at: number }} e
 */
export function firstBreeder(e) {
  const spec = specById(e.spec);
  const name = spec?.name ?? e.spec;
  return Object.freeze({
    announcement: `${e.breeder} has bred the first ${name}: ${e.horse}.`,
    title: `First Breeder of the ${name}`,
    registry: Object.freeze({ spec: e.spec, firstBreeder: e.breeder, firstHorse: e.horse, at: e.at }),
  });
}

/** The tier a spec stands at for `living` horses: one per LIVING_PER_TIER, capped; a new tier adds one condition next season. */
export function livingTier(living) {
  const per = tune('endurance.treatise.LIVING_PER_TIER');
  const n = Number.isFinite(living) && living > 0 && per > 0 ? Math.floor(living / per) : 0;
  return Math.min(n, Math.floor(tune('endurance.treatise.TIER_MAX')));
}
/** The conditions a tier's formula carries: the base plus one per tier, never past the grammar's most. */
export const tierConditionCount = (base, tier) => Math.min(tune('endurance.spec.CONDITIONS_MAX'), base + tier);
