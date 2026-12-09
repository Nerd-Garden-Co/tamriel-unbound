// @ts-check
// THE ONE SWITCH of Bay
// housing is a default-on G tunable the staff turn off on the ruleset (`housing.enabled`, - never a player
// setting, never a held-list id); the dev kill door `?housing=off` shuts it on one page.
import { HOUSING_TUNABLES as T } from './housingTunables.js';
import { pageParam } from '../pageQuery.js';

export const HOUSING_ENABLED_KEY = 'housing.enabled';

/** The pure law: the ruleset's row wins, then the kill door; else live. @param {{ enabled: boolean, door: string|null }} r */
export const housingSwitch = (r) => r.enabled && r.door !== 'off';

/** @param {string} [search] */
export const housingOn = (search) => housingSwitch({ enabled: T[HOUSING_ENABLED_KEY] === 1, door: pageParam('housing', search) });
