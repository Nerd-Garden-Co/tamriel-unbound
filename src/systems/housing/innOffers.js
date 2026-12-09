// @ts-check
// The held backup service still seeds a town's two inn rooms through these names and shapes (server-account's housing),
// while a tavern now lets its beds one tenant each (innBeds.js): the rooms ask a bed's week at its list price until
// that service seeds beds of its own. Pure over the map id.
import { HOUSING_TUNABLES as T } from './housingTunables.js';
import { innBedWeekListPrice } from './innBeds.js';

const INN_SIZES = Object.freeze(['small', 'large']);
export const INN_HOUSE_RE = /^inn:\d{1,10}$/;
export const innHouseOf = (mapId) => `inn:${Number(mapId) >>> 0}`;
export const isInnHouse = (house) => typeof house === 'string' && INN_HOUSE_RE.test(house);
export const innMapIdOf = (house) => (isInnHouse(house) ? Number(house.slice(4)) >>> 0 : 0);
/** The room number of each size: 1 small, 2 large. */
export const innRoomOf = (size) => (size === 'large' ? 2 : 1);
export const innSizeOf = (room) => (room === 2 ? 'large' : 'small');

/** The two offer rows of a town's inn, as `house_offers` carries them. */
export function innOfferRows(mapId) {
  const house = innHouseOf(mapId);
  const price = innBedWeekListPrice();
  return INN_SIZES.map((size) => ({ house, room: innRoomOf(size), kind: 'inn', term_days: T['housing.lease.termMinDays'], price, cls: 'small', lessor: null, size, counts: { secures: T[`housing.inn.secures.${size}`], lockdowns: T[`housing.inn.lockdowns.${size}`] } }));
}
/** The inn's board: each room with whether a lease of mine holds it (`leases` the tenant's running rows). */
export function innBoardOf(mapId, leases = []) {
  const house = innHouseOf(mapId);
  const mine = leases.filter((l) => l.house === house && ['running', 'notice'].includes(l.state));
  return innOfferRows(mapId).map((o) => ({ ...o, mine: mine.find((l) => (l.room ?? innRoomOf(l.size ?? 'small')) === o.room) ?? null }));
}
