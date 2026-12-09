// @ts-check
// DECOR-B: THE DISPLAY'S DOOR to the account service - one route family, `/v1/decor/display/*`, every
// act a POST under the device's session with its own request id (marchesClient.js's shape). The service judges by
// net/decorDisplayLaw.js (server-account/src/decorDisplay.js); this door carries the asks.
import { call, storedSession, serviceBase, ACCOUNT_ACT_WAIT_MS } from '../../net/accountClient.js';

export const DISPLAY_PATHS = Object.freeze({
  list: '/v1/decor/display/list',
  hang: '/v1/decor/display/hang',
  take: '/v1/decor/display/take',
  put: '/v1/decor/display/put',
  rules: '/v1/decor/display/rules',
  log: '/v1/decor/display/log',
  collect: '/v1/decor/display/collect',
});

/** @typedef {(path: string, body: any) => Promise<any>} DisplayPost */

/** The door over the device's session: `post(path, body)` under it or `no-session`; each act waited `waitMs` at most. */
export function accountDisplay({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const wait = () => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(waitMs) : undefined);
  /** @type {DisplayPost} */
  const post = async (path, body) => {
    const s = storedSession(storage);
    return s ? call({ fetch: (url, init) => fetch(url, { ...init, signal: wait() }), base: serviceBase(storage), secret: s.secret }, path, body) : { ok: false, error: 'no-session' };
  };
  return displayDoorOver(post, () => storedSession(storage)?.id ?? null);
}

/** The same door over any `post` (a harness's stub stands here): every act names the home, the character and a request id. */
export function displayDoorOver(/** @type {DisplayPost} */ post, account = () => null) {
  return { account, ...Object.fromEntries(Object.entries(DISPLAY_PATHS).map(([k, path]) => [k, (req) => post(path, req)])) };
}
