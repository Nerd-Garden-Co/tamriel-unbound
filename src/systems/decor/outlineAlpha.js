// @ts-check
// `housing.display.outline_alpha` is the player's to DIM - the
// emptied display slot's outline is an accessibility matter - and never to brighten past the ruleset's row, which stays
// the G tunable DECOR-B declared and is the ceiling here. The player's pref (uiPrefs `decorOutlineAlpha`) is null to
// follow the ruleset's row. tuo-settings modsettings/ceiling.rs `outline_alpha` is the twin.
import { DECOR_DISPLAY_TUNABLES } from './decorDisplayRules.js';

export const OUTLINE_ALPHA_KEY = 'housing.display.outline_alpha';
export const OUTLINE_ALPHA_PREF = 'decorOutlineAlpha';
export const OUTLINE_ALPHA_STEP = 0.05;

/** The ruleset's row (the JS reads the shipped map; the account door carries `mods.*` rows alone today). */
export const outlineCeiling = () => DECOR_DISPLAY_TUNABLES[OUTLINE_ALPHA_KEY];

/** The outline's alpha: the pref under the ceiling and never below 0, to a thousandth; null or anything unreadable follows the ceiling. */
export function outlineAlpha(pref, ceiling = outlineCeiling()) {
  const n = Number(pref);
  if (pref === null || pref === undefined || !Number.isFinite(n)) return ceiling;
  return Math.round(Math.max(0, Math.min(ceiling, n)) * 1000) / 1000;
}
