// @ts-check
// MARCH-1: THE MARCHES' DOOR to the account service - two route families, `/v1/marches/plots/*` and
// `/v1/marches/events/*`, every act a POST under the device's session with its own request id (seaClient.js's shape).
// The service judges by plotLaw.js / plotTransfer.js / eventLaw.js / eventClear.js; this door carries the asks.
import { call, storedSession, serviceBase, ACCOUNT_ACT_WAIT_MS } from '../../net/accountClient.js';

export const MARCH_PATHS = Object.freeze({
  plotsList: '/v1/marches/plots/list',
  plotClaim: '/v1/marches/plots/claim',
  plotPay: '/v1/marches/plots/pay',
  plotRelease: '/v1/marches/plots/release',
  plotTransfer: '/v1/marches/plots/transfer',
  plotTake: '/v1/marches/plots/take',
  plotDispute: '/v1/marches/plots/dispute',
  plotCollect: '/v1/marches/plots/collect',
  eventsList: '/v1/marches/events/list',
  eventBook: '/v1/marches/events/book',
  eventOpen: '/v1/marches/events/open',
  eventCancel: '/v1/marches/events/cancel',
  eventClear: '/v1/marches/events/clear',
  eventDispute: '/v1/marches/events/dispute',
  eventCollect: '/v1/marches/events/collect',
});

/** @typedef {(path: string, body: any) => Promise<any>} MarchPost */

/** The door over the device's session: `post(path, body)` under it or `no-session`; each act waited `waitMs` at most. */
export function accountMarches({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const wait = () => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(waitMs) : undefined);
  /** @type {MarchPost} */
  const post = async (path, body) => {
    const s = storedSession(storage);
    return s ? call({ fetch: (url, init) => fetch(url, { ...init, signal: wait() }), base: serviceBase(storage), secret: s.secret }, path, body) : { ok: false, error: 'no-session' };
  };
  return marchDoorOver(post, () => storedSession(storage)?.id ?? null);
}

/** The same door over any `post` (a harness's stub stands here): every act names the character and a request id. */
export function marchDoorOver(/** @type {MarchPost} */ post, account = () => null) {
  return { account, ...Object.fromEntries(Object.entries(MARCH_PATHS).map(([k, path]) => [k, (req) => post(path, req)])) };
}
