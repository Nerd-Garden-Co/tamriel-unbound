// @ts-check
// GUILD-SEA-C (GUILD-SEA-PLAN 8; server rows proposed "sea protection" / "guild underwriting"): THE PROTECTION LAYER's
// DOOR to the account service - the `/v1/sea/protect/*` route family, every act a POST under the device's session with
// its own request id (asked again, answered again, never paid twice), phase A's door shape over the same `call`.
import { call, storedSession, serviceBase, ACCOUNT_ACT_WAIT_MS } from '../accountClient.js';
import { cutoverPost } from './seaCutover.js';   // a family the service answers sea-cutover is not asked again this session

export const SEA_PROTECT_PATHS = Object.freeze({
  list: '/v1/sea/protect/list',
  reservePut: '/v1/sea/protect/reserve/put',
  reserveTake: '/v1/sea/protect/reserve/take',
  underwrite: '/v1/sea/protect/underwrite',
  underwriters: '/v1/sea/protect/underwriters',
  policy: '/v1/sea/protect/policy',
  claim: '/v1/sea/protect/claim',
  bountyPost: '/v1/sea/protect/bounty/post',
  bountyClaim: '/v1/sea/protect/bounty/claim',
  bountyWithdraw: '/v1/sea/protect/bounty/withdraw',
  patrolPost: '/v1/sea/protect/patrol/post',
  patrolAccept: '/v1/sea/protect/patrol/accept',
  patrolClaim: '/v1/sea/protect/patrol/claim',
  protectionPost: '/v1/sea/protect/protection/post',
  protectionAccept: '/v1/sea/protect/protection/accept',
  protectionDone: '/v1/sea/protect/protection/done',
  escortBonus: '/v1/sea/protect/escort/bonus',
  cut: '/v1/sea/protect/cut',
  dispute: '/v1/sea/protect/dispute',
});

/** @typedef {(path: string, body: any) => Promise<any>} SeaPost */

/** The door over any `post` (the harness's stub stands here): one method a route, the name the path's. */
export function seaProtectDoorOver(/** @type {SeaPost} */ post, account = () => null) {
  /** @type {any} */ const door = { account };
  for (const [name, path] of Object.entries(SEA_PROTECT_PATHS)) door[name] = (req) => post(path, req);
  return door;
}

/** The door over the device's session: `post(path, body)` under it or `no-session`; each act waited `waitMs` at most. */
export function accountSeaProtect({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const wait = () => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(waitMs) : undefined);
  /** @type {SeaPost} */
  const post = async (path, body) => {
    const s = storedSession(storage);
    return s ? call({ fetch: (url, init) => fetch(url, { ...init, signal: wait() }), base: serviceBase(storage), secret: s.secret }, path, body) : { ok: false, error: 'no-session' };
  };
  return seaProtectDoorOver(cutoverPost(post), () => storedSession(storage)?.id ?? null);
}
