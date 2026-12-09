// @ts-check
// Every player runs at one reflexes value, the server ruleset's (DFU's PlayerReflexes: 0 Very High .. 4 Very Low, 2
// Average): the pace foes swing at is tuned for everyone on the backend, so no character carries a choice of its own.
// A save and a classic import keep the field; their value is never read back.
import { playerEntity } from '../characters/playerEntity.js';
import { tunableOf } from '../net/rulesetTunables.js';
import { rulesetRows, onServerTunables } from './rulesetRows.js';

export const PLAYER_REFLEXES_KEY = 'combat.player_reflexes';
export const PLAYER_REFLEXES_TUNABLES = Object.freeze({ [PLAYER_REFLEXES_KEY]: 2 });
const VERY_LOW = 4;

/** The reflexes in force: the ruleset's row on an online page, rounded and held to DFU's scale, else Average.
 *  @param {Readonly<Record<string, number>>|null} [tunables] */
export function rulesetReflexes(tunables = rulesetRows()) {
  const v = Math.round(tunableOf(tunables, PLAYER_REFLEXES_KEY, PLAYER_REFLEXES_TUNABLES[PLAYER_REFLEXES_KEY]));
  return Math.max(0, Math.min(VERY_LOW, v));
}

/** @param {{ reflexes?: number }} entity @param {Readonly<Record<string, number>>|null} [tunables] */
export function applyRulesetReflexes(entity, tunables = rulesetRows()) {
  entity.reflexes = rulesetReflexes(tunables);
  return entity.reflexes;
}

// The account read can land after the character is made or loaded, and a staff change arrives the same way.
onServerTunables(() => applyRulesetReflexes(playerEntity));
