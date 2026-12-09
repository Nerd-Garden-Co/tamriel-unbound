// @ts-check
// the race rules' switch - two G rows on the ruleset (`races.rules.ENABLED`,
// `races.rules.RULESET`; the mod's `Features.Rules` choice plus the port's fifth option, Tamriel Unbound, the default),
// never a player setting. Read ONCE, when a character is made; after that the character's own record is the
// authority (raceRules.js).
import { tune } from './raceTunables.js';

export const RACES_REDONE_VENDOR = 'races-redone';
/** The `Rules` option index -> the ruleset word, in the mod's setting's order plus the port's fifth. */
export const RULES_OPTIONS = Object.freeze(['classic', 'modern', 'modern-half', 'modern-none', 'tuo']);

/** The ruleset a character made now is made under: `dfu` while the row is off. */
export function raceRuleset(read = tune) {
  if (!read('races.rules.ENABLED')) return 'dfu';
  const i = Math.trunc(Number(read('races.rules.RULESET')));
  return RULES_OPTIONS[Number.isInteger(i) && i >= 0 && i < RULES_OPTIONS.length ? i : RULES_OPTIONS.length - 1];
}
