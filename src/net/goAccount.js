// @ts-check
// GO-ACCOUNT: the client half of the Go account service's onboarding (cmd/tuo-account/onboard.go).
// fetch and storage are arguments so a node test can drive every function.
// The Go box is the account service, so its base and its session are accountClient.js's (accountBase, SESSION_KEY):
// the `bearer_token` the Go routes read is that session's secret, the same row /v1/auth/* mints.
import { accountBase, storedSession, keepSession, forgetSession, SERVICE_KEY, GO_LEGACY_ACCOUNT_URL_KEY, GO_LEGACY_SESSION_KEY, REFUSALS, LOOPBACK_HOST_RE } from './accountClient.js';
import { PASSWORD_MIN_LEN } from './handleShape.js';
import { BUILT_CHANNEL, serverOverrideAllowed } from './builtServices.js';
import { viaShell } from './shellDoors.js';
import { t } from '../systems/textManager.js';

export const GO_ACCOUNT_URL_KEY = GO_LEGACY_ACCOUNT_URL_KEY;   // goReports.js still reads the base here
export const GO_SESSION_KEY = GO_LEGACY_SESSION_KEY;
export const GO_CHARACTER_KEY = 'tuo.go.character';       // the character this device plays on the Go backend

/** The refusal codes the service speaks, in the player's words. Unknown codes fall back to a neutral line. */
export const GO_ACCOUNT_TEXT = Object.freeze({
  get 'username-invalid'() { return t('go.account.usernameInvalid', 'A username is 3 to 24 letters, digits, underscores, dots or hyphens.'); },
  get 'password-weak'() { return t('go.account.passwordWeak', 'A password is at least {min} characters and not a common one.', { min: PASSWORD_MIN_LEN }); },   // the service's own floor (shape.go PasswordMinPoints)
  get 'password-breached'() { return REFUSALS['password-breached']; },   // onboarding answers a breached word before a weak one: the account door's sentence, in the player's language
  get 'username-taken'() { return t('go.account.usernameTaken', 'That username is already taken.'); },
  get 'name-invalid'() { return t('go.account.nameInvalid', 'A character name is 2 to 24 letters; single spaces, apostrophes and hyphens may sit inside it.'); },
  get 'name-reserved'() { return t('go.account.nameReserved', 'That name is reserved.'); },
  get 'name-refused'() { return REFUSALS['name-refused']; },
  get 'name-taken'() { return t('go.account.nameTaken', 'That name is already taken.'); },
  get 'bad-choice'() { return t('go.account.badChoice', 'That race, gender or class is not available.'); },
  get 'character-limit'() { return t('go.account.characterLimit', 'This account has reached its character limit.'); },
  get 'characters-over-cap'() { return t('go.account.charactersOverCap', 'This character stands past the number of online characters an account may hold. Delete one, or wait for the cap to rise.'); },   // ACCOUNT-1
  get 'rate-limited'() { return t('go.account.rateLimited', 'Too many accounts were made from this address. Try again later.'); },
  get 'no-such-character'() { return t('go.account.noSuchCharacter', 'That character does not exist.'); },
  get 'account-banned'() { return t('go.account.accountBanned', 'This account is banned.'); },
  get unauthorized() { return t('go.account.unauthorized', 'Your session has ended. Sign in again.'); },
  get 'invalid credentials'() { return t('go.account.invalidCredentials', 'The username or password is wrong.'); },
  get network() { return t('go.account.network', 'The account service could not be reached.'); },
});
export const goAccountText = (code) => GO_ACCOUNT_TEXT[code] ?? t('go.account.refused', 'The account service refused that.');

/** The one base with nothing stored: the build's, else the box's. */
export const BUILT_GO_ACCOUNT = accountBase(null);

const urlOf = (/** @type {unknown} */ u) => { try { const x = new URL(String(u)); return x.protocol === 'https:' || x.protocol === 'http:' ? { host: x.host.toLowerCase(), protocol: x.protocol, href: x.href.replace(/\/+$/, '') } : null; } catch { return null; } };
const pageHost = () => (typeof globalThis.location?.host === 'string' && globalThis.location.host ? globalThis.location.host.toLowerCase() : null);

// A `?goaccount=` link is handed the session secret (the ticket asks with it): only a service already trusted - this
// machine, the base this device dials, the page's host - and only on dev / qa, as trustedServer.js's `?server=`.
/** @param {unknown} asked @param {string} trusted @param {string | null} [page] @param {string} [channel] @returns {string | null} */
export function trustedAccountParam(asked, trusted, page = pageHost(), channel = BUILT_CHANNEL) {
  if (!serverOverrideAllowed(channel) || typeof asked !== 'string' || !asked) return null;
  const u = urlOf(asked);
  if (!u || (u.protocol === 'http:' && !LOOPBACK_HOST_RE.test(u.host))) return null;
  return LOOPBACK_HOST_RE.test(u.host) || u.host === urlOf(trusted)?.host || (page && u.host === page) ? u.href : null;
}

// a caller's own base is code's; a link's reaches here only through trustedAccountParam
function base(storage, override) {
  const o = String(override || '').replace(/\/+$/, '');
  return /^https?:\/\//.test(o) ? viaShell(o) : accountBase(storage);
}

/** @typedef {{storage?: any, fetchImpl?: typeof fetch, accountUrl?: string}} GoOpts */
/** @param {string} path @param {object} body @param {GoOpts} [o] */
async function call(path, body, { storage, fetchImpl = globalThis.fetch, accountUrl } = {}) {
  const b = base(storage, accountUrl);
  if (!b) return { ok: false, error: 'network', status: 0 };
  let res;
  try {
    res = await fetchImpl(`${b}${path}`, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch { return { ok: false, error: 'network', status: 0 }; }
  let j = null;
  try { j = res.status === 204 ? {} : await res.json(); } catch { j = null; }
  if (!res.ok) return { ok: false, error: typeof j?.error === 'string' ? j.error : 'refused', status: res.status };
  return { ok: true, status: res.status, ...(j ?? {}) };
}

// the old key is read so a device signed in before the doors were one stays signed in until it signs in or out again
export function goSession(storage) {
  const s = storedSession(storage);
  if (s) return { token: s.secret, username: s.name };
  try {
    const v = JSON.parse(storage?.getItem?.(GO_SESSION_KEY) ?? 'null');
    return typeof v?.token === 'string' && v.token ? v : null;
  } catch { return null; }
}
export const goCharacterId = (storage) => { try { return storage?.getItem?.(GO_CHARACTER_KEY) || ''; } catch { return ''; } };
export function setGoAccountUrl(storage, url) { storage?.setItem?.(SERVICE_KEY, String(url)); storage?.setItem?.(GO_ACCOUNT_URL_KEY, String(url)); }

/** Make an account, then sign it in. The two are one gesture for the player; the password is never stored. */
export async function goRegister(opts, username, password) {
  const r = await call('/v1/register', { username, password }, opts);
  if (!r.ok) return r;
  return goSignIn(opts, username, password);
}

export async function goSignIn(opts, username, password) {
  const r = await call('/v1/login', { username, password }, opts);
  if (!r.ok) return r;
  forgetSession(opts.storage);
  // the keeper writes every member of the session record; the ones this door does not know are left out of the JSON
  keepSession(opts.storage, { id: undefined, name: username, kind: 'linked', sessionId: undefined, secret: r.session_token, glyphs: undefined, nameAsAt: undefined });
  return { ok: true, username };
}

export function goSignOut(storage) {
  forgetSession(storage); storage?.removeItem?.(GO_CHARACTER_KEY);
}

const withToken = (opts) => ({ bearer_token: goSession(opts.storage)?.token ?? '' });

/** A 401 means the stored session is gone (expired, signed out elsewhere): forget it so the door asks again. */
async function authed(opts, path, body) {
  const r = await call(path, { ...withToken(opts), ...body }, opts);
  if (!r.ok && r.status === 401) forgetSession(opts.storage);
  return r;
}

export const goListCharacters = (opts) => authed(opts, '/v1/characters/list', {});
export async function goCreateCharacter(opts, { name, race, gender, classIndex, deathMode }) {
  // DEATH-MODES: the exact word 'ironman' is the one the server reads as permadeath; anything else - nothing, a held model - is
  // sent as nothing, so the server's own default (Classic) answers. The mode is fixed at creation and never sent again.
  const body = { name, race, gender, class: classIndex };
  if (deathMode === 'ironman') body.death_mode = 'ironman';
  const r = await authed(opts, '/v1/characters', body);
  if (r.ok) opts.storage?.setItem?.(GO_CHARACTER_KEY, r.character_id);
  return r;
}
export async function goDeleteCharacter(opts, characterId) {
  const r = await authed(opts, '/v1/characters/delete', { character_id: characterId });
  if (r.ok && goCharacterId(opts.storage) === characterId) opts.storage?.removeItem?.(GO_CHARACTER_KEY);
  return r;
}
export function goPickCharacter(storage, characterId) { storage?.setItem?.(GO_CHARACTER_KEY, characterId); }

// a realm-born character (realmSaves.js REALM_ID_SHAPE) has no Go character on this device: the page's realm id names
// it to the ticket door, which binds the ticket to the row the birth made (accountsvc/legacy_doors.go ticketCharacter)
const REALM_ID = /^r[0-9a-f]{20}$/;
const realmPlayed = (params) => { const id = params?.get?.('realm'); return typeof id === 'string' && REALM_ID.test(id) ? id : ''; };

/** For GoSession's accountTicketSource: the service URL, the bearer and the character, read at connect time: an
 *  explicit ?gochar, else the realm the page plays, else the device's Go character. */
export function goTicketInputs(storage, params) {
  const accountUrl = base(storage, trustedAccountParam(params?.get?.('goaccount'), accountBase(storage)));   // a stranger's link names no service the bearer goes to
  return {
    accountUrl,
    bearer: () => goSession(storage)?.token ?? '',
    characterId: params?.get?.('gochar') || realmPlayed(params) || goCharacterId(storage),
    ready: !!accountUrl && !!goSession(storage)?.token,
  };
}
