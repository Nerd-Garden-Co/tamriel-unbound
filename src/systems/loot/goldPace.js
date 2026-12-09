// @ts-check
// The online ruleset's pace on the gold faucets, read as percent rows so the offline default (100) is a no-op that never
// touches a roll's own arithmetic.
import { tunableOf } from '../../net/rulesetTunables.js';

export const GOLD_PACE_TUNABLES = Object.freeze({
  'economy.gold.LOOT_GOLD_PCT': 100,    // a foe's, a pile's and a gate spoils' gold, over GOLD_DROP_SCALE
  'economy.gold.QUEST_GOLD_PCT': 100,   // a quest's gold, after the guild's adjustment
});

/** One row in force: the ruleset's where it says the key, else the default above. @param {Readonly<Record<string, number>>|null|undefined} tun @param {keyof typeof GOLD_PACE_TUNABLES} key */
export const goldPaceTun = (tun, key) => tunableOf(tun, key, GOLD_PACE_TUNABLES[key]);

/** A rolled sum at the row's pace, floored; the default row hands the sum back untouched. @param {number} gold @param {Readonly<Record<string, number>>|null|undefined} tun @param {keyof typeof GOLD_PACE_TUNABLES} key */
export function paced(gold, tun, key) {
  const pct = goldPaceTun(tun, key);
  return pct === GOLD_PACE_TUNABLES[key] ? gold : Math.floor((gold * pct) / 100);
}
