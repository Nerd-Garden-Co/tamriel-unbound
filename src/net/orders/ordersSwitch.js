// @ts-check
// THE SWITCH of the order service. The held id `order-service` wins over every door (the
// coordinator registers it at the four ends - the exact lines are M2-12-report.md's); under it the ruleset's own
// `orders.enabled` row (a gameplay mod's on/off is a game rule, never a player setting) and the dev doors
// `?orderService=on` / `=off`. Every order law takes `on` from here through its host.
import { isFeatureHeld } from '../../systems/heldFeatures.js';
import { pageParam } from '../../systems/pageQuery.js';
import { ORDER_TUNABLES } from './ordersTunables.js';

export const ORDER_SERVICE_HELD_ID = 'order-service';

/** The pure law: held wins, then the kill door, then the open door, then the ruleset's row. @param {{ held: boolean, door: string|null, env: boolean, enabled: number }} r */
export function orderSwitch(r) {
  if (r.held) return false;
  if (r.door === 'off') return false;
  if (r.door === 'on' || r.env) return true;
  return r.enabled === 1;
}

/** @param {string} [search] @param {Record<string, number>} [tunables] */
export const orderServiceOn = (search, tunables = ORDER_TUNABLES) => orderSwitch({
  held: isFeatureHeld(ORDER_SERVICE_HELD_ID), door: pageParam('orderService', search), env: pageParam('TUO_ORDER_SERVICE', search) === '1', enabled: tunables['orders.enabled'],
});
