// @ts-check
// the character page's client over the Go account service - one GET the server filters by the
// viewer's relation (server.csv S54), three owner-only PUTs. The client never applies its own visibility to another
// character's answer: it draws what came.
import { goSession } from './goAccount.js';
import { goAccountBase } from './goReports.js';
import { accountRefusalText } from './accountClient.js';
import { t } from '../systems/textManager.js';
import { BIO_MAX, SHARED_QUESTS_MAX, visibilityOk, sharedQuestsOk } from './profileLaw.js';

/** One answer per target kept this long; the own row is re-read after every PUT. */
export const PROFILE_CACHE_MS = 60_000;
/** The owner's facts pushed at most this often (and only when they changed). */
export const SNAPSHOT_EVERY_MS = 60_000;
/** The server's limits, restated for the words that explain a refusal. */
export const PROFILE_GETS_PER_MIN = 30;
export const BIO_PUTS_PER_MIN = 6;
export const SNAPSHOT_BODY_MAX = 16 * 1024;

export const profilePath = (characterId) => `/v1/character/${encodeURIComponent(String(characterId))}/profile`;
export const PROFILE_BIO_PATH = '/v1/character/profile/bio';
export const PROFILE_VISIBILITY_PATH = '/v1/character/profile/visibility';
export const PROFILE_SNAPSHOT_PATH = '/v1/character/profile/snapshot';

/** The refusals this client meets, in the player's words (read when said - L10N4). */
export const PROFILE_REFUSALS = Object.freeze({
  'profile-rate': () => t('profile.refusal.rate', 'You have opened several pages in the last minute. Wait a moment, then try again.'),
  'bio-rate': () => t('profile.refusal.bioRate', 'You have saved your bio several times in the last minute. Wait a moment, then save again.'),
  'bio-long': () => t('profile.refusal.bioLong', 'Your bio is too long: at most {max} characters on 12 lines.', { max: BIO_MAX }),
  'bio-locked': () => t('profile.refusal.bioLocked', 'A moderator has locked your bio. It cannot be changed until it is unlocked.'),
  'visibility-bad': () => t('profile.refusal.visibilityBad', 'That visibility setting is not one the page knows.'),
  'no-character': () => t('profile.refusal.noCharacter', 'There is no page for that character.'),
  'not-in-realm': () => t('profile.refusal.notInRealm', 'They are not in this realm, so their page cannot be read.'),
  'profile-gone': () => t('profile.refusal.gone', 'The account service no longer takes that. The game may need updating.'),
});
export const profileRefusalText = (error) => (Object.hasOwn(PROFILE_REFUSALS, error) ? PROFILE_REFUSALS[/** @type {keyof typeof PROFILE_REFUSALS} */ (error)]() : accountRefusalText(error));

/** The service's words to the client's: the Go session's refusals under the account client's names. */
const ALIASES = Object.freeze({ unauthorized: 'auth', 'not-found': 'profile-gone', gone: 'profile-gone' });
/** The relations a viewer may claim on a GET (profileLaw RELATIONS less self and stranger - those are the service's to say). */
export const RELATION_CLAIMS = Object.freeze(['party', 'guild']);

/** @typedef {{ fetch: (url: string, init?: any) => Promise<any>, base: string, secret: string }} ProfileIo */

/** The io over the Go bearer, or null without a Go session or a Go base (then every call answers `offline`). @param {any} storage @param {(u:string,i:any)=>Promise<any>} [fetchImpl] @returns {ProfileIo|null} */
export function goProfileIo(storage, fetchImpl = (u, i) => globalThis.fetch(u, i)) {
  const base = goAccountBase(storage);
  const secret = goSession(storage)?.token ?? '';
  if (!base || !secret) return null;
  return { fetch: (url, init = {}) => fetchImpl(url, { ...init, credentials: 'omit', headers: { ...init.headers, authorization: 'Bearer ' + secret } }), base, secret };
}

/**
 * One call: GET or POST, JSON both ways, every arm the same shape - `{ ok, status, data }` or `{ ok: false, error, status }`
 * (a network failure is `offline`, never a throw). `me` (the viewer's own character) and `rel` (the relation the viewer
 * claims - `party`, `guild`, both - which the service only ever DOWNGRADES) ride the GET's query: the account service's
 * browser door allows POST and the Authorization header alone (backend-go browser.go), so no X-Character and no PUT.
 * @param {ProfileIo|null} io @param {'GET'|'POST'} method @param {string} path @param {any} [body] @param {string} [me] @param {string[]} [rel]
 */
export async function profileCall(io, method, path, body = null, me = '', rel = []) {
  if (!io) return { ok: false, error: 'offline', status: 0 };
  /** @type {Record<string, string>} */
  const headers = { accept: 'application/json' };
  if (body) headers['content-type'] = 'application/json';
  const q = new URLSearchParams();
  if (method === 'GET' && me) q.set('me', me);   // a write names its character in the body
  const claim = method === 'GET' ? (Array.isArray(rel) ? rel : []).filter((r) => RELATION_CLAIMS.includes(r)) : [];
  if (claim.length) q.set('rel', claim.join(','));
  const query = q.toString();
  let res;
  try {
    res = await io.fetch(`${io.base}${path}${query ? `?${query}` : ''}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch { return { ok: false, error: 'offline', status: 0 }; }
  let data = null;
  try { data = res.status === 204 ? {} : await res.json(); } catch { data = null; }
  if (!res.ok) {
    const raw = typeof data?.error === 'string' ? data.error : (res.status === 404 ? 'not-found' : res.status === 401 ? 'unauthorized' : 'server');
    return { ok: false, error: ALIASES[/** @type {keyof typeof ALIASES} */ (raw)] ?? raw, status: res.status };
  }
  return { ok: true, status: res.status, data: data ?? {} };
}

/** A snapshot body's facts in one stable string, so an unchanged push is not made. */
const factsKey = (facts) => JSON.stringify({ guilds: facts?.guilds ?? [], professions: facts?.professions ?? [], quests: facts?.quests ?? [] });

/**
 * THE CLIENT. `io` the Go io (null offline), `me()` the own character id (goAccount.js goCharacterId), `now` the clock.
 * @param {{ io: ProfileIo|null, me?: () => string, now?: () => number }} o
 */
export function createProfileClient({ io, me = () => '', now = () => Date.now() }) {
  /** @type {Map<string, { at: number, answer: any }>} */
  const cache = new Map();
  let lastSnapshot = { at: -Infinity, key: '' };
  let snapshotGone = false;

  const forget = (id) => { if (id) cache.delete(String(id)); };

  /** The page for `characterId` as the service filters it for me - the cached answer inside PROFILE_CACHE_MS unless `force`;
   *  `rel` the relation I claim to the target (party, guild), which the service checks and only ever downgrades. */
  const get = async (characterId, { force = false, rel = [] } = {}) => {
    const id = String(characterId ?? '');
    if (!id) return { ok: false, error: 'no-character', status: 0 };
    const kept = cache.get(id);
    if (!force && kept && now() - kept.at < PROFILE_CACHE_MS) return { ok: true, status: 200, data: kept.answer, cached: true };
    const r = await profileCall(io, 'GET', profilePath(id), null, me(), rel);
    if (r.ok) cache.set(id, { at: now(), answer: r.data });
    return r;
  };

  /** Save the bio: the service's censor runs there; the answer carries what was SAVED and how many words went. */
  const putBio = async (bio) => {
    const r = await profileCall(io, 'POST', PROFILE_BIO_PATH, { character: me(), bio: String(bio ?? '') }, me());
    if (r.ok) forget(me());
    return r;
  };

  /** Save the visibility map and the shared quest lines - refused here before the wire when they are not whole. */
  const putVisibility = async (visibility, sharedQuests = []) => {
    if (!visibilityOk(visibility)) return { ok: false, error: 'visibility-bad', status: 0 };
    if (!sharedQuestsOk(sharedQuests)) return { ok: false, error: 'visibility-bad', status: 0 };
    const r = await profileCall(io, 'POST', PROFILE_VISIBILITY_PATH, { character: me(), visibility, sharedQuests }, me());
    if (r.ok) forget(me());
    return r;
  };

  /** Push the owner's own word on guilds / professions / quests - once a minute at most, only when changed, never again
   *  once the service says the route is gone (the facts have migrated to its own tables). */
  const snapshot = async (facts, { force = false } = {}) => {
    if (snapshotGone) return { ok: true, status: 0, skipped: 'gone' };
    const key = factsKey(facts);
    if (!force && key === lastSnapshot.key) return { ok: true, status: 0, skipped: 'same' };
    if (!force && now() - lastSnapshot.at < SNAPSHOT_EVERY_MS) return { ok: true, status: 0, skipped: 'soon' };
    if (key.length > SNAPSHOT_BODY_MAX) return { ok: false, error: 'snapshot-long', status: 0 };
    const r = await profileCall(io, 'POST', PROFILE_SNAPSHOT_PATH, { character: me(), ...JSON.parse(key) }, me());
    if (r.ok) { lastSnapshot = { at: now(), key }; forget(me()); }
    else if (r.error === 'profile-gone') snapshotGone = true;
    return r;
  };

  return { get, putBio, putVisibility, snapshot, forget, online: () => !!io, me, SHARED_QUESTS_MAX };
}
