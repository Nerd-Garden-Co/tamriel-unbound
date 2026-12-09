// @ts-check
// THE ORDERS' DOOR to the account service - `/v1/orders/*`, every act a POST under the
// device's session with its own request id (marchesClient.js's shape). The service judges by orderLaw.js; this door
// carries the asks.
import { call, storedSession, serviceBase, ACCOUNT_ACT_WAIT_MS } from '../accountClient.js';

export const ORDER_PATHS = Object.freeze({
  list: '/v1/orders/list',
  post: '/v1/orders/post',
  claim: '/v1/orders/claim',
  unclaim: '/v1/orders/unclaim',
  deliver: '/v1/orders/deliver',
  collect: '/v1/orders/collect',
  cancel: '/v1/orders/cancel',
  dispute: '/v1/orders/dispute',
});

/** @typedef {(path: string, body: any) => Promise<any>} OrderPost */

/** The door over the device's session: `post(path, body)` under it or `no-session`; each act waited `waitMs` at most. */
export function accountOrders({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const wait = () => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(waitMs) : undefined);
  /** @type {OrderPost} */
  const post = async (path, body) => {
    const s = storedSession(storage);
    return s ? call({ fetch: (url, init) => fetch(url, { ...init, signal: wait() }), base: serviceBase(storage), secret: s.secret }, path, body) : { ok: false, error: 'no-session' };
  };
  return orderDoorOver(post, () => storedSession(storage)?.id ?? null);
}

/** The same door over any `post` (a harness's stub stands here): every act names the character and a request id. */
export function orderDoorOver(/** @type {OrderPost} */ post, account = () => null) {
  return { account, ...Object.fromEntries(Object.entries(ORDER_PATHS).map(([k, path]) => [k, (req) => post(path, req)])) };
}
