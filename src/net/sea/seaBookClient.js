// @ts-check
// GUILD-SEA-B3 (GUILD-SEA-PLAN 8, S77 + S76): THE TRADE BOOK's and THE OFFERS' DOORS to the account service - two route
// families, `/v1/sea/guild/*` and `/v1/sea/offers/*`, every act a POST under the device's session with its own request
// id (asked again, answered again, never paid twice), phase A's door shape (net/sea/seaClient.js) over the same `call`.
import { call, storedSession, serviceBase, ACCOUNT_ACT_WAIT_MS } from '../accountClient.js';
import { cutoverPost } from './seaCutover.js';   // a family the service answers sea-cutover is not asked again this session
import { SEA_OFFER_PATHS } from '../../systems/sea/seaOffers.js';

export const SEA_BOOK_PATHS = Object.freeze({
  book: '/v1/sea/guild/book',
  put: '/v1/sea/guild/warehouse/put',
  take: '/v1/sea/guild/warehouse/take',
  run: '/v1/sea/guild/run/post',
  acceptRun: '/v1/sea/guild/run/accept',
  deliverRun: '/v1/sea/guild/run/deliver',
  charter: '/v1/sea/guild/charter',
  acceptCharter: '/v1/sea/guild/charter/accept',
  dues: '/v1/sea/guild/dues',
  policy: '/v1/sea/guild/policy',
  claim: '/v1/sea/guild/claim',
});

/** @typedef {(path: string, body: any) => Promise<any>} SeaPost */

/** The book's door over any `post` (the harness's stub stands here): every act names the character and a request id. */
export function seaBookDoorOver(/** @type {SeaPost} */ post, account = () => null) {
  return {
    account,
    book: (req) => post(SEA_BOOK_PATHS.book, req),
    put: (req) => post(SEA_BOOK_PATHS.put, req),
    take: (req) => post(SEA_BOOK_PATHS.take, req),
    run: (req) => post(SEA_BOOK_PATHS.run, req),
    acceptRun: (req) => post(SEA_BOOK_PATHS.acceptRun, req),
    deliverRun: (req) => post(SEA_BOOK_PATHS.deliverRun, req),
    charter: (req) => post(SEA_BOOK_PATHS.charter, req),
    acceptCharter: (req) => post(SEA_BOOK_PATHS.acceptCharter, req),
    dues: (req) => post(SEA_BOOK_PATHS.dues, req),
    policy: (req) => post(SEA_BOOK_PATHS.policy, req),
    claim: (req) => post(SEA_BOOK_PATHS.claim, req),
    offers: {
      list: (req) => post(SEA_OFFER_PATHS.list, req),
      post: (req) => post(SEA_OFFER_PATHS.post, req),
      take: (req) => post(SEA_OFFER_PATHS.take, req),
      cancel: (req) => post(SEA_OFFER_PATHS.cancel, req),
      deliver: (req) => post(SEA_OFFER_PATHS.deliver, req),
    },
  };
}

/** The door over the device's session: `post(path, body)` under it or `no-session`; each act waited `waitMs` at most (A's shape). */
export function accountSeaBook({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const wait = () => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(waitMs) : undefined);
  /** @type {SeaPost} */
  const post = async (path, body) => {
    const s = storedSession(storage);
    return s ? call({ fetch: (url, init) => fetch(url, { ...init, signal: wait() }), base: serviceBase(storage), secret: s.secret }, path, body) : { ok: false, error: 'no-session' };
  };
  return seaBookDoorOver(cutoverPost(post), () => storedSession(storage)?.id ?? null);
}
