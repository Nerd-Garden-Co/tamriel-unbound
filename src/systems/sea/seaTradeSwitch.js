// @ts-check
// THE ONE SWITCH of the sea trade layer. The held id wins over every door, as
// endurance's does (enduranceSwitch.js): a parked layer stays parked whatever a link or a pref says. Under it a Features
// row's pref `seaTrade` (default off) and the dev door `?seaTrade=on` / `TUO_SEA_TRADE=1`; `?seaTrade=off` kills it.
// Every sea law takes `on` as an argument and answers its land value when false, so the pins' world stays green; the
// hosts read this once a frame.
import { isFeatureHeld } from '../heldFeatures.js';
import { getPref } from '../uiPrefs.js';
import { pageParam } from '../pageQuery.js';

export const SEA_TRADE_PREF = 'seaTrade';
/** The held id: the server ruleset's lists alone carry it (heldFeatures.js reads them), never the static array. */
export const SEA_TRADE_HELD_ID = 'sea-trade';

/** @param {string} [search] */
export function seaTradeOn(search) {
  if (isFeatureHeld(SEA_TRADE_HELD_ID)) return false;
  const door = pageParam('seaTrade', search);
  if (door === 'off') return false;
  if (door === 'on' || pageParam('TUO_SEA_TRADE', search) === '1') return true;
  return getPref(SEA_TRADE_PREF) === true;
}
