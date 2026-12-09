// @ts-check
// THE ONE
// SWITCH of the Bay event grounds is a default-on G tunable the staff turn off on the ruleset (`events.grounds.enabled`,
// never a player setting, never a held-list id); the dev kill door `?eventGrounds=off` shuts it on one page.
// MARCH-1's marchesSwitch.js `eventGroundsOn` (held id + pref) predates the ruling; the hosts read this door.
import { EVENTS_TUNABLES as T } from './eventsTunables.js';
import { pageParam } from '../pageQuery.js';

export const EVENT_GROUNDS_ENABLED_KEY = 'events.grounds.enabled';

/** The pure law: the ruleset's row wins, then the kill door; else live. @param {{ enabled: boolean, door: string|null }} r */
export const eventGroundsSwitch = (r) => r.enabled && r.door !== 'off';

/** @param {string} [search] */
export const eventGroundsLive = (search) => eventGroundsSwitch({ enabled: T[EVENT_GROUNDS_ENABLED_KEY] === 1, door: pageParam('eventGrounds', search) });
