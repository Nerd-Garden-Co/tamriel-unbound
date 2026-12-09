// @ts-check
// Online, what a counter asks and what a home, a deed or an inn's week costs rise by one ruleset row, a service by a
// second, and the most a counter pays a seller is a third's share of the least it asks. The defaults move no price, so
// the shipped offline ruleset prices as Daggerfall does; a law lays a row only on a price its caller hands the rows
// for, which is how an essential, a repair, an identify, an upkeep and every sale keep the price they had.
import { tunableOf } from '../net/rulesetTunables.js';

export const PRICE_BUMP_KEY = 'economy.gold.PRICE_BUMP_PCT';
export const SERVICE_BUMP_KEY = 'economy.gold.SERVICE_BUMP_PCT';
export const SALE_SHARE_KEY = 'trade.shop_stock.ONLINE_SALE_SHARE';

export const ONLINE_PRICE_TUNABLES = Object.freeze({
  [PRICE_BUMP_KEY]: 100,     // percent on a counter's ask, a home's ground, a deed, an expansion, an inn's week
  [SERVICE_BUMP_KEY]: 100,   // percent on training, a spell bought or made, enchanting, the paid teleport
  [SALE_SHARE_KEY]: 0.5,     // the most of its least ask a counter pays a seller
});

/** One row in force: the ruleset's where it says the key, else the default above - the default too for a value no price
 *  could stand on (a percent at or under nothing, a share past the whole ask), which only an env typo writes.
 *  @param {Readonly<Record<string, number>>|null|undefined} tunables @param {keyof typeof ONLINE_PRICE_TUNABLES} key */
export function onlinePriceTun(tunables, key) {
  const v = tunableOf(tunables, key, ONLINE_PRICE_TUNABLES[key]);
  return v > 0 && (key !== SALE_SHARE_KEY || v <= 1) ? v : ONLINE_PRICE_TUNABLES[key];
}

/** A price at a percent row, floored; at the default row, and for a price of nothing, the price itself - so no default
 *  ever moves a price's own arithmetic. @param {number} price @param {Readonly<Record<string, number>>|null|undefined} tunables
 *  @param {typeof PRICE_BUMP_KEY | typeof SERVICE_BUMP_KEY} key */
export function bumpedPrice(price, tunables, key) {
  const pct = onlinePriceTun(tunables, key);
  return pct === ONLINE_PRICE_TUNABLES[key] || !(price > 0) ? price : Math.floor((price * pct) / 100);
}
