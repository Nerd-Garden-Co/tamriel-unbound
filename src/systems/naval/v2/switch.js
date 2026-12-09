// @ts-check
// THE ONE SWITCH. A Features row's pref
// `naval-v2` (default off, forced off online until the server rows land) and the dev door `?naval=v2` for the showcase;
// `?naval=v1` kills it. Every v2 law takes `on` as an argument and answers its v1 value when false, so the pins' world
// stays green; the hosts read this once a frame. The held id wins over every door and the pref: v2 stays parked until
// its hold lifts.
import { isFeatureHeld } from '../../heldFeatures.js';
import { getPref } from '../../uiPrefs.js';
import { pageParam } from '../../pageQuery.js';

export const NAVAL_V2_PREF = 'naval-v2';
/** The held id (heldFeatures.js), read before any door or the pref, so neither opens v2 while it stands. */
export const NAVAL_V2_HELD_ID = 'naval-v2';

/** @param {string} [search] */
export function navalV2On(search) {
  if (isFeatureHeld(NAVAL_V2_HELD_ID)) return false;
  const door = pageParam('naval', search);
  if (door === 'v1') return false;
  if (door === 'v2' || pageParam('TUO_NAVAL_V2', search) === '1') return true;
  return getPref(NAVAL_V2_PREF) === true;
}
