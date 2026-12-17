// @ts-check
// GUILD-SEA-D (GUILD-SEA-PLAN 4.5, 8 S78): THE SEA WAR's DOOR to the account service - `/v1/sea/war/*`, `/v1/sea/capture`,
// `/v1/sea/ransom`; every one a POST under the device's session with its own request id, every one in the Workers'
// PVP_ROUTES (403 `withheld` while the ruleset holds `pvp`) and behind the sea family's `sea-trade` door; phase A's
// door shape over the same `call`. The held `wanted` board (naval-extras) keeps its own paths - none here.
import { call, storedSession, serviceBase, ACCOUNT_ACT_WAIT_MS } from '../accountClient.js';
import { cutoverPost } from './seaCutover.js';   // a family the service answers sea-cutover is not asked again this session

export const SEA_WAR_PATHS = Object.freeze({
  list: '/v1/sea/war/list',
  banner: '/v1/sea/war/banner',
  declare: '/v1/sea/war/declare',
  mutual: '/v1/sea/war/mutual',
  renew: '/v1/sea/war/renew',
  ally: '/v1/sea/war/ally',
  surrender: '/v1/sea/war/surrender',
  peace: '/v1/sea/war/peace',
  retract: '/v1/sea/war/retract',
  capture: '/v1/sea/capture',
  ransom: '/v1/sea/ransom',
});
/** The paths the Workers' PVP_ROUTES carries (every act but the banner and the list, which run everywhere and answer nothing hostile). */
export const SEA_WAR_PVP_PATHS = Object.freeze(Object.entries(SEA_WAR_PATHS).filter(([k]) => k !== 'list' && k !== 'banner').map(([, p]) => p));

/** @typedef {(path: string, body: any) => Promise<any>} SeaPost */

/** The door over any `post` (the harness's stub stands here): one method a route, the name the path's. */
export function seaWarDoorOver(/** @type {SeaPost} */ post, account = () => null) {
  /** @type {any} */ const door = { account };
  for (const [name, path] of Object.entries(SEA_WAR_PATHS)) door[name] = (req) => post(path, req);
  return door;
}

/** The door over the device's session: `post(path, body)` under it or `no-session`; each act waited `waitMs` at most. */
export function accountSeaWar({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const wait = () => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(waitMs) : undefined);
  /** @type {SeaPost} */
  const post = async (path, body) => {
    const s = storedSession(storage);
    return s ? call({ fetch: (url, init) => fetch(url, { ...init, signal: wait() }), base: serviceBase(storage), secret: s.secret }, path, body) : { ok: false, error: 'no-session' };
  };
  return seaWarDoorOver(cutoverPost(post), () => storedSession(storage)?.id ?? null);
}
