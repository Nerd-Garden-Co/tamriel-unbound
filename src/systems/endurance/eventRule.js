// @ts-check
// ER-8 (ENDURANCE-PLAN row ER-8, default 2): ONE death rule for an event where three laws stood. ER-7's
// permadeath(id, tier) is the FLAG - per tier with the format's override, OR the course record's own flag as ER-5's
// deathRule read it, because only the per-tier law knows a ride-and-sail pulls at LD and is permanent at grand; ER-6's
// eventDeathRule gives the card its WORDS (the cover, what a collapse does, the sea legs) through ER-7's bridge word.
// The three laws stand untouched and pinned; a host reads this one.
import { TIERS, deathRuleWord, permadeath, runsAt, FORMAT_IDS } from './formats.js';
import { eventDeathRule } from './horseDeath.js';

/** ER-5's course record names its format by courseSchema.js's kinds; the ER-7 id of each. */
export const FORMAT_ID_OF_KIND = Object.freeze({
  endurance: 'endurance', staged: 'staged', 'ride-and-sail': 'sail', 'derby-relay': 'relay', 'ride-and-tie': 'tie',
  match: 'match', 'war-games': 'war', 'great-race': 'great', courier: 'courier',
});
export const formatIdOfKind = (kind) => FORMAT_ID_OF_KIND[kind] ?? null;

/**
 * @typedef {{ format: string, tier: string, word: string, permadeath: boolean, cover: string, onCollapse: string, seaLegs: string|null, sandbox: boolean, runs: boolean, onEntryCard: true }} EntryDeathRule
 * The event's rule on the entry card. Null for a format or tier no law knows.
 * @param {{ format: string, tier: string, course?: { permadeath?: boolean }|null }} e @param {{ sandboxAllowsLoss?: boolean }} o
 * @returns {EntryDeathRule|null}
 */
export function entryDeathRule(e, o = {}) {
  if (!TIERS.includes(e.tier)) return null;
  const word = deathRuleWord(e.format, e.tier);
  const flag = permadeath(e.format, e.tier);
  if (word == null || flag == null) return null;
  const words = eventDeathRule(word, { sandboxAllowsLoss: !!o.sandboxAllowsLoss });
  return Object.freeze({
    format: e.format, tier: e.tier, word,
    permadeath: flag || e.course?.permadeath === true,
    cover: words.cover, onCollapse: words.onCollapse, seaLegs: words.seaLegs,
    sandbox: word === 'match-race' || word === 'courier',
    runs: runsAt(e.format, e.tier), onEntryCard: true,
  });
}

/** The rule a course record carries. @param {{ format_kind: string, tier: string, permadeath?: boolean }} c @param {{ sandboxAllowsLoss?: boolean }} o */
export function courseDeathRule(c, o = {}) {
  const id = formatIdOfKind(c.format_kind);
  return id ? entryDeathRule({ format: id, tier: c.tier, course: c }, o) : null;
}

/**
 * Where ER-6's flag and ER-7's differ, cell by cell: a sail race past LD (ER-7 permanent, ER-6 a pull) and the sandbox
 * formats when the sandbox allows a loss (ER-6 folds the sandbox in, ER-7 leaves it the open world's). The one law
 * takes ER-7's at every cell.
 * @param {{ sandboxAllowsLoss?: boolean }} o
 */
export function deathRuleAgreement(o = {}) {
  const out = [];
  for (const format of FORMAT_IDS) for (const tier of TIERS) {
    const one = entryDeathRule({ format, tier }, o);
    if (!one || !one.runs) continue;
    const er6 = eventDeathRule(one.word, { sandboxAllowsLoss: !!o.sandboxAllowsLoss }).permadeath;
    out.push(Object.freeze({ format, tier, word: one.word, er6, er7: one.permadeath, agree: er6 === one.permadeath }));
  }
  return Object.freeze(out);
}
