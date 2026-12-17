// @ts-check
// GUILD-SEA-A (GUILD-SEA-PLAN 8, S73): THE SEA CONTRACTS' DOOR to the account service - one route family `/v1/sea/*`,
// every act a POST under the device's session with its own request id (asked again, answered again, never paid twice),
// every answer `call`'s shape. The service judges by net/sea/seaContractLaw.js; this door carries the asks.
import { call, storedSession, serviceBase, ACCOUNT_ACT_WAIT_MS } from '../accountClient.js';
import { cutoverPost } from './seaCutover.js';   // a family the service answers sea-cutover is not asked again this session

export const SEA_PATHS = Object.freeze({
  list: '/v1/sea/contracts/list',
  post: '/v1/sea/contracts/post',
  accept: '/v1/sea/contracts/accept',
  withdraw: '/v1/sea/contracts/withdraw',
  go: '/v1/sea/contracts/go',
  done: '/v1/sea/contracts/done',
  abandon: '/v1/sea/contracts/abandon',
  dispute: '/v1/sea/contracts/dispute',
  collect: '/v1/sea/contracts/collect',
  reputation: '/v1/sea/reputation',
});

/** @typedef {(path: string, body: any) => Promise<any>} SeaPost */

/** The door over the device's session: `post(path, body)` under it or `no-session`; each act waited `waitMs` at most. */
export function accountSea({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const wait = () => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(waitMs) : undefined);
  /** @type {SeaPost} */
  const post = async (path, body) => {
    const s = storedSession(storage);
    return s ? call({ fetch: (url, init) => fetch(url, { ...init, signal: wait() }), base: serviceBase(storage), secret: s.secret }, path, body) : { ok: false, error: 'no-session' };
  };
  return seaDoorOver(cutoverPost(post), () => storedSession(storage)?.id ?? null);
}

/** The same door over any `post` (the harness's stub stands here): every act names the character and a request id. */
export function seaDoorOver(/** @type {SeaPost} */ post, account = () => null) {
  return {
    account,
    list: (req) => post(SEA_PATHS.list, req),
    post: (req) => post(SEA_PATHS.post, req),
    accept: (req) => post(SEA_PATHS.accept, req),
    withdraw: (req) => post(SEA_PATHS.withdraw, req),
    go: (req) => post(SEA_PATHS.go, req),
    done: (req) => post(SEA_PATHS.done, req),
    abandon: (req) => post(SEA_PATHS.abandon, req),
    dispute: (req) => post(SEA_PATHS.dispute, req),
    collect: (req) => post(SEA_PATHS.collect, req),
    reputation: (req) => post(SEA_PATHS.reputation, req),
  };
}
