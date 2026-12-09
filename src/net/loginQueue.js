// @ts-check
// THE LOGIN QUEUE AS THE CLIENT READS IT. In a maintenance window
// the account service answers a ticket mint 503 `{ queue_position, eta_s, message }` and the gateway closes idle
// sessions 4002 `maintenance`; the client shows its place and waits the told ETA, stretched by a little jitter so a
// wave told one wait does not ask again in one instant, then asks again - never a tight loop, never a sign-out.
import { LEGAL_VERSION_RE } from './legalLaw.js';
/** The shortest and longest wait a queue answer may set, ms (the ADMIT-LINE bounds, accountClient.js lineHoldMs). */
export const QUEUE_HOLD_MIN_MS = 1_000;
export const QUEUE_HOLD_MAX_MS = 30_000;
export const QUEUE_HOLD_JITTER = 0.1;
/** A world door turned the account away until it agrees to the Terms and the Privacy Policy in force (403 `{error:
 *  'legal-reaccept', terms, privacy}`): the word and the versions, a version that is not a date left out. @param {number} status @param {unknown} body */
export const legalReacceptOf = (status, body) => {
  if (status !== 403 || !body || typeof body !== 'object' || /** @type {any} */ (body).error !== 'legal-reaccept') return null;
  const version = (/** @type {unknown} */ v) => (typeof v === 'string' && LEGAL_VERSION_RE.test(v) ? v : null);
  return { word: 'legal-reaccept', terms: version(/** @type {any} */ (body).terms), privacy: version(/** @type {any} */ (body).privacy) };
};
/** The refusals a door answers with a screen the player can act on (ui/doorScreens.js), each keyed by its word. */
export const DOOR_REFUSALS = Object.freeze([legalReacceptOf]);
/** The first door refusal this answer is, or null. @param {number} status @param {unknown} body */
export const doorRefusalOf = (status, body) => {
  for (const read of DOOR_REFUSALS) { const door = read(status, body); if (door) return door; }
  return null;
};
/** A ticket mint's body `{queue_position, queue_total, eta_s, message}` (or a close's word) as a queue state, or null when it is not one. @param {unknown} body */
/** I1: a held realm (PTR before it opens) answers a mint 403 `{error: 'realm_held', message}` - its word, or null. @param {number} status @param {unknown} body */
export const realmHeldOf = (status, body) => (status === 403 && body && typeof body === 'object' && /** @type {any} */ (body).error === 'realm_held' ? { message: typeof /** @type {any} */ (body).message === 'string' ? /** @type {any} */ (body).message.slice(0, 200) : '' } : null);
export const loginQueueOf = (body) => {
  if (!body || typeof body !== 'object') return null;
  const b = /** @type {any} */ (body);
  const position = Number.isSafeInteger(b.queue_position) && b.queue_position >= 0 ? b.queue_position : null;
  const total = Number.isSafeInteger(b.queue_total) && b.queue_total >= 0 ? b.queue_total : null;   // I1: how long the line is
  const etaS = typeof b.eta_s === 'number' && Number.isFinite(b.eta_s) && b.eta_s >= 0 ? b.eta_s : null;
  const message = typeof b.message === 'string' ? b.message.slice(0, 200) : '';
  if (position === null && etaS === null && message !== 'maintenance') return null;
  return { position, total, etaS, message };
};
/** The hold before the next ask, ms: the ETA within the bounds, stretched by at most QUEUE_HOLD_JITTER of itself. `rand` is Math.random's shape. */
export const queueHoldMs = (/** @type {{etaS?: number|null}|null} */ q, rand = Math.random) => {
  const eta = q?.etaS != null ? q.etaS * 1000 : QUEUE_HOLD_MIN_MS;
  const told = Math.min(QUEUE_HOLD_MAX_MS, Math.max(QUEUE_HOLD_MIN_MS, eta));
  return Math.min(QUEUE_HOLD_MAX_MS, Math.round(told * (1 + QUEUE_HOLD_JITTER * rand())));
};
