// @ts-check
// MARCH-1: THE TWO SWITCHES of the march systems. The held ids `land-plots` and
// `event-grounds` win over every door (the coordinator registers them at the four ends - the exact lines are
// MARCH-1-report.md's); under each a Features row's pref (default off, the rows proposed there) and the dev doors
// `?landPlots=on` / `?eventGrounds=on`; `=off` kills either. Every march law takes `on` from here through its host.
import { isFeatureHeld } from '../heldFeatures.js';
import { getPref } from '../uiPrefs.js';
import { pageParam } from '../pageQuery.js';
import { isModHeld } from '../modSettings.js';

export const LAND_PLOTS_HELD_ID = 'land-plots';
export const EVENT_GROUNDS_HELD_ID = 'event-grounds';
export const LAND_PLOTS_PREF = 'landPlots';
export const EVENT_GROUNDS_PREF = 'eventGrounds';

/** The pure law: held wins, then the kill door, then the open doors, then the pref. @param {{ held: boolean, door: string|null, env: boolean, pref: boolean }} r */
export function marchSwitch(r) {
  if (r.held) return false;
  if (r.door === 'off') return false;
  if (r.door === 'on' || r.env) return true;
  return r.pref === true;
}

/** @param {string} [search] */
export const landPlotsOn = (search) => marchSwitch({ held: isFeatureHeld(LAND_PLOTS_HELD_ID), door: pageParam('landPlots', search), env: pageParam('TUO_LAND_PLOTS', search) === '1', pref: getPref(LAND_PLOTS_PREF) === true });
/** @param {string} [search] */
export const eventGroundsOn = (search) => marchSwitch({ held: isFeatureHeld(EVENT_GROUNDS_HELD_ID) || isModHeld(EVENT_GROUNDS_HELD_ID), door: pageParam('eventGrounds', search), env: pageParam('TUO_EVENT_GROUNDS', search) === '1', pref: getPref(EVENT_GROUNDS_PREF) === true });
