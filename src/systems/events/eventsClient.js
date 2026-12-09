// @ts-check
// THE EVENT GROUNDS' DOOR to the account service - the town's grounds read (`/v1/events/grounds`, seeding
// them on their first read) beside MARCH-1's booking family (`/v1/marches/events/*`, marchesClient.js), every act a
// POST under the device's session with its own request id.
import { call, storedSession, serviceBase, ACCOUNT_ACT_WAIT_MS } from '../../net/accountClient.js';
import { MARCH_PATHS } from '../marches/marchesClient.js';

export const EVENT_PATHS = Object.freeze({
  grounds: '/v1/events/grounds',
  list: MARCH_PATHS.eventsList,
  book: MARCH_PATHS.eventBook,
  open: MARCH_PATHS.eventOpen,
  cancel: MARCH_PATHS.eventCancel,
  clear: MARCH_PATHS.eventClear,
  dispute: MARCH_PATHS.eventDispute,
  collect: MARCH_PATHS.eventCollect,
});

/** @typedef {(path: string, body: any) => Promise<any>} EventPost */

/** The door over the device's session: `post(path, body)` under it or `no-session`; each act waited `waitMs` at most. */
export function accountEvents({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const wait = () => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(waitMs) : undefined);
  /** @type {EventPost} */
  const post = async (path, body) => {
    const s = storedSession(storage);
    return s ? call({ fetch: (url, init) => fetch(url, { ...init, signal: wait() }), base: serviceBase(storage), secret: s.secret }, path, body) : { ok: false, error: 'no-session' };
  };
  return eventDoorOver(post, () => storedSession(storage)?.id ?? null);
}

/** The same door over any `post` (a harness's stub stands here): every act names the character and a request id. */
export function eventDoorOver(/** @type {EventPost} */ post, account = () => null) {
  return { account, ...Object.fromEntries(Object.entries(EVENT_PATHS).map(([k, path]) => [k, (req) => post(path, req)])) };
}
