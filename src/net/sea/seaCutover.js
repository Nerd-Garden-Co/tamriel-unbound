// @ts-check
// THE SEA ROUTES THE GO ACCOUNT SERVICE DOES NOT SERVE YET. The trade book, the protection layer and the war's open
// routes answer 501 `sea-cutover` on the Go account service (backend internal/sea: the bounds landed, the law has not),
// while the contracts are served. A door that has heard the word for a family stops asking that family for the session:
// the book is said as closed in the player's words, and no further round trip is spent on a route known to answer the
// same. The memo is the page's; a reload asks once again, since the service may have landed the law since.
import { t } from '../../systems/textManager.js';

export const SEA_CUTOVER = 'sea-cutover';
/** The route families the service answers the cutover word by, keyed by the path's head. */
export const SEA_FAMILIES = Object.freeze([
  Object.freeze({ family: 'book', heads: ['/v1/sea/guild/', '/v1/sea/offers/'] }),
  Object.freeze({ family: 'protect', heads: ['/v1/sea/protect/'] }),
  Object.freeze({ family: 'war', heads: ['/v1/sea/war/', '/v1/sea/capture', '/v1/sea/ransom'] }),
]);
/** @param {string} path */
export const seaFamilyOf = (path) => SEA_FAMILIES.find((f) => f.heads.some((h) => String(path ?? '').startsWith(h)))?.family ?? null;

/** @type {Set<string>} */
const _cutover = new Set();
export const seaFamilyCutover = (family) => _cutover.has(family);
export function resetSeaCutoverForTests() { _cutover.clear(); }

/** A `post` that remembers the cutover word per family and answers it itself from then on, without a request. */
export function cutoverPost(/** @type {(path: string, body: any) => Promise<any>} */ post) {
  return async (path, body) => {
    const family = seaFamilyOf(path);
    if (family && _cutover.has(family)) return { ok: false, error: SEA_CUTOVER, unasked: true };
    const r = await post(path, body);
    if (family && r && r.ok === false && r.error === SEA_CUTOVER) _cutover.add(family);
    return r;
  };
}

/** The player's line for the cutover word, one for every sea book. */
export const seaCutoverText = () => t('sea.refuse.cutover', 'The realm does not keep these books yet.');
