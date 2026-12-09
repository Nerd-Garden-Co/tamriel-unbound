// @ts-check
// THE HOUSING DOOR to the account service - `/v1/housing/*`, every act a POST under the device's
// session with its own request id (marchesClient.js's shape). The service judges by the housing laws; this door carries the
// asks. A Bay plot's claim / pay / release go through here (the rows are MARCH-1's, read under the `bay-plots` id).
import { call, storedSession, serviceBase, ACCOUNT_ACT_WAIT_MS } from '../../net/accountClient.js';

export const HOUSING_PATHS = Object.freeze({
  steads: '/v1/housing/steads',
  plotClaim: '/v1/housing/plots/claim',
  plotPay: '/v1/housing/plots/pay',
  plotRelease: '/v1/housing/plots/release',
  list: '/v1/housing/list',
  place: '/v1/housing/place',
  nudge: '/v1/housing/nudge',
  demolish: '/v1/housing/demolish',
  salvage: '/v1/housing/salvage',
  coffer: '/v1/housing/coffer',
  refresh: '/v1/housing/refresh',
  expand: '/v1/housing/expand',
  access: '/v1/housing/access',
  log: '/v1/housing/log',
  leaseOffer: '/v1/housing/leases/offer',
  leaseTake: '/v1/housing/leases/take',
  leaseRenew: '/v1/housing/leases/renew', // the service's 19th route; the door shipped with 18
  leaseNotice: '/v1/housing/leases/notice',
  collect: '/v1/housing/collect',
  build: '/v1/housing/build',       // HOUSE-SRV-1 (B, S77): the piece built by the service over the record, the rank and the carried materials it holds
  remove: '/v1/housing/remove',     // S77: taken down; the materials' half back to the carried count, a bought piece's refund to the purse
  servant: '/v1/housing/servant',   // S78: hire / fetch / dismiss - the licence and the wage off the record, the Stores into the carried count
});

/** The inn-bed rest touch, apart from HOUSING_PATHS: the held backup account Worker serves none of the inn-bed routes, and
 *  every HOUSING_PATHS route is one it must know (test/server/housing.test.js). The Go service serves it. */
export const INN_BED_PATHS = Object.freeze({
  innSlept: '/v1/housing/inn/slept',
  innNight: '/v1/housing/inn/night',
  innNightSlept: '/v1/housing/inn/night/slept',
});

/** @typedef {(path: string, body: any) => Promise<any>} HousingPost */

/** The door over the device's session: `post(path, body)` under it or `no-session`; each act waited `waitMs` at most. */
export function accountHousing({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const wait = () => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(waitMs) : undefined);
  /** @type {HousingPost} */
  const post = async (path, body) => {
    const s = storedSession(storage);
    return s ? call({ fetch: (url, init) => fetch(url, { ...init, signal: wait() }), base: serviceBase(storage), secret: s.secret }, path, body) : { ok: false, error: 'no-session' };
  };
  return housingDoorOver(post, () => storedSession(storage)?.id ?? null);
}

/** The same door over any `post` (a harness's stub stands here): every act names the character and a request id. */
export function housingDoorOver(/** @type {HousingPost} */ post, account = () => null) {
  return { account, ...Object.fromEntries(Object.entries({ ...HOUSING_PATHS, ...INN_BED_PATHS }).map(([k, path]) => [k, (req) => post(path, req)])) };
}

/** A tavern as the service names it: the client's word on its interior (the RMB block, its sub-record, the building's
 *  quality) and its town's layout stamp; the service pins them to the first taker's and derives everything else. */
const innPlaceBody = ({ buildingKey, block, quality, layout }) => ({ block, sub: (buildingKey >>> 0) & 0xff, quality, layout });

/** A tavern's beds board: the list with its inn arm. */
export const innBoardAsk = (door, { character, mapId, buildingKey, block, quality, layout }) =>
  door.list({ character, mapId: mapId >>> 0, buildingKey: buildingKey >>> 0, ...innPlaceBody({ buildingKey, block, quality, layout }) });

/** A bed leased: a take of the bed's room in the tavern's house, on the character's realm record. */
export const innTakeAsk = (door, { character, realm, rid, house, bed, buildingKey, block, quality, layout }) =>
  door.leaseTake({ character, realm, rid, house, room: bed, ...innPlaceBody({ buildingKey, block, quality, layout }) });

/** A night slept in a leased bed: the touch that keeps it (idempotent, so no request id). */
export const innSleptAsk = (door, { character, house, bed, layout }) => door.innSlept({ character, house, room: bed, layout });

// `max` is the most the player agreed to: a price the house reads otherwise is asked again, never taken
export const innNightAsk = (door, { character, realm, rid, house, days, home, max, buildingKey, block, quality, layout }) =>
  door.innNight({ character, realm, rid, house, days, home, ...(max == null ? {} : { max }), ...innPlaceBody({ buildingKey, block, quality, layout }) });

// a rest whose answer was lost and is asked again must not spend a second night
export const innNightSleptAsk = (door, { character, rid, house }) => door.innNightSlept({ character, rid, house });
