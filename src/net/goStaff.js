// @ts-check
// Every builder's and approver's door on the Go account service wants a passkey-minted staff bearer beside the player
// session (backend-go cmd/tuo-account/mod.go staffCheck). It is held in this page's memory alone - never storage, so a
// copied disk or another tab never carries it - and only beside the session it was minted under.
import { readAccount } from './accountClient.js';
import { t } from '../systems/textManager.js';

export const STAFF_BEARER_HEADER = 'X-TUO-Staff-Bearer';
export const STAFF_STEP_UP_BEGIN = '/admin/v1/webauthn/login/begin';
export const STAFF_STEP_UP_FINISH = '/admin/v1/webauthn/login/finish';
// the Go authority's own lifetimes (internal/auth/accounts.go): let go a minute early, so a call is not refused at the edge
export const STAFF_BEARER_IDLE_MS = 30 * 60 * 1000;
export const STAFF_BEARER_ABSOLUTE_MS = 12 * 60 * 60 * 1000;
export const STAFF_BEARER_MARGIN_MS = 60 * 1000;
export const ACCOUNT_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * @typedef {{ fetch: (url: string, init?: any) => Promise<any>, base: string, secret: string | null,
 *   staffBase?: string | null, accountId?: string | null, ceremony?: ((options: any) => Promise<any>) | null,
 *   now?: () => number }} StaffIo
 */

/** @type {{ bearer: string, secret: string, mintedAt: number, usedAt: number } | null} */
let held = null;
// moves at every mint and every forget, so a refusal answered to an older bearer never costs a second ceremony
let gen = 0;
/** @type {{ secret: string, p: Promise<any> } | null} */
let minting = null;

export function _resetStaffForTests() { held = null; gen = 0; minting = null; }

export function forgetStaffBearer() {
  if (!held) return;
  held = null;
  gen += 1;
}

function liveFor(/** @type {string | null} */ secret, /** @type {number} */ now) {
  if (!held) return null;
  const spent = now >= held.mintedAt + STAFF_BEARER_ABSOLUTE_MS - STAFF_BEARER_MARGIN_MS
    || now >= held.usedAt + STAFF_BEARER_IDLE_MS - STAFF_BEARER_MARGIN_MS;
  if (spent || held.secret !== secret) { forgetStaffBearer(); return null; }
  return held;
}

// the same object back when no bearer is live, so a door's own headers reach the fetch untouched
export function withStaffBearer(/** @type {Record<string, string>} */ headers = {}, /** @type {string | null} */ secret = null, now = Date.now()) {
  const h = secret ? liveFor(secret, now) : null;
  if (!h) return headers;
  h.usedAt = now;
  return { ...headers, [STAFF_BEARER_HEADER]: h.bearer };
}

const b64url = (/** @type {ArrayBuffer} */ buf) => globalThis.btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function unb64url(/** @type {string} */ s) {
  const b = String(s).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(globalThis.atob(b + '='.repeat((4 - (b.length % 4)) % 4)), (c) => c.charCodeAt(0)).buffer;
}

// base64url both ways: the Go side reads every binary field so (internal/admin/webauthn.go parseLogin)
export function browserCeremony(credentials = globalThis.navigator?.credentials) {
  if (typeof credentials?.get !== 'function') return null;
  return async (/** @type {any} */ options) => {
    const publicKey = { ...options, challenge: unb64url(options.challenge),
      allowCredentials: (options.allowCredentials ?? []).map((/** @type {any} */ c) => ({ ...c, id: unb64url(c.id) })) };
    const cred = /** @type {any} */ (await credentials.get({ publicKey }));
    if (!cred) throw new Error('passkey: none presented');
    const r = cred.response;
    return { rawId: b64url(cred.rawId),
      response: { clientDataJSON: b64url(r.clientDataJSON), authenticatorData: b64url(r.authenticatorData), signature: b64url(r.signature) } };
  };
}

// the admin host says its refusals as plain text (http.Error) save one JSON word, so the status names the word
function refusedAt(/** @type {number} */ status, /** @type {any} */ data) {
  if (status === 501 || status === 503) return { error: 'staff-unavailable', status };
  if (status === 404 || status === 405) return { error: 'staff-unavailable', why: 'no-door', status };
  if (status === 429) return { error: 'rate', status };
  if (status >= 500) return { error: 'server', status };
  if (status < 300) return { error: 'offline', unknown: true, status };
  return { error: 'staff-step-up', why: typeof data?.error === 'string' ? data.error : 'refused', status };
}

async function post(/** @type {StaffIo} */ io, /** @type {string} */ base, /** @type {string} */ path, /** @type {any} */ body) {
  let res;
  try {
    res = await io.fetch(`${base}${path}`, { method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    return { ok: false, error: 'offline' };
  }
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (res.ok && data && typeof data === 'object') return { ok: true, data };
  return { ok: false, ...refusedAt(res.status, data) };
}

async function mintOnce(/** @type {StaffIo} */ io) {
  const base = io.staffBase ?? io.base;
  const ceremony = io.ceremony ?? browserCeremony();
  if (!base || !ceremony || !io.secret) return { ok: false, error: 'staff-unavailable', why: 'no-door' };
  let id = io.accountId ?? null;
  if (id == null) {
    const me = await readAccount(io);
    if (!me.ok) return me;
    id = me.data?.account?.id ?? null;
  }
  // the staff authority keys its rows by the account's UUID; an id of any other shape has no passkey there to assert with
  if (typeof id !== 'string' || !ACCOUNT_ID_RE.test(id)) return { ok: false, error: 'staff-unavailable', why: 'account-id' };
  const begin = await post(io, base, STAFF_STEP_UP_BEGIN, { account_id: id });
  if (!begin.ok) return begin;
  let assertion;
  try {
    assertion = await ceremony(begin.data);
  } catch {
    return { ok: false, error: 'staff-step-up', why: 'cancelled' };
  }
  const finish = await post(io, base, STAFF_STEP_UP_FINISH, { account_id: id, assertion });
  if (!finish.ok) return finish;
  if (typeof finish.data.bearer !== 'string' || !finish.data.bearer) return { ok: false, error: 'offline', unknown: true };
  const at = (io.now ?? Date.now)();
  held = { bearer: finish.data.bearer, secret: io.secret, mintedAt: at, usedAt: at };
  gen += 1;
  return { ok: true };
}

// one ceremony at a time per session: a second FinishLogin revokes the first bearer
export function mintStaffBearer(/** @type {StaffIo} */ io) {
  if (minting && minting.secret === io.secret) return minting.p;
  const entry = { secret: io.secret ?? '', p: mintOnce(io) };
  minting = entry;
  const done = () => { if (minting === entry) minting = null; };
  entry.p.then(done, done);
  return entry.p;
}

async function retryOnce(/** @type {StaffIo} */ io, /** @type {(io: StaffIo) => Promise<any>} */ send, /** @type {(answer: any) => Promise<string | null> | string | null} */ wordOf, /** @type {(first: any, refused: any) => any} */ onRefused) {
  let sent = -1;
  const through = { ...io, fetch: (/** @type {string} */ url, /** @type {any} */ init = {}) => {
    const given = init.headers ?? {};
    const headers = withStaffBearer(given, io.secret ?? null, (io.now ?? Date.now)());
    sent = gen;
    return io.fetch(url, headers === given ? init : { ...init, headers });
  } };
  const first = await send(through);
  const word = await wordOf(first);
  if (word === 'staff-bearer' && sent === gen) forgetStaffBearer();
  if (word !== 'staff-step-up') return first;
  if (sent === gen) {
    const m = await mintStaffBearer(io);
    if (!m.ok) return onRefused(first, m);
  }
  return send(through);
}

// a refused bearer is dead on the server and an absent authority is no step-up's to mend, so only staff-step-up asks again, once
export const staffCall = (/** @type {StaffIo} */ io, /** @type {(io: StaffIo) => Promise<any>} */ send) =>
  retryOnce(io, send, (a) => (a && !a.ok && typeof a.error === 'string' ? a.error : null), (_first, refused) => refused);

async function wordIn(/** @type {any} */ res) {
  if (!res || (res.status !== 401 && res.status !== 403)) return null;
  try {
    const d = await res.clone().json();
    return typeof d?.error === 'string' ? d.error : null;
  } catch {
    return null;
  }
}

// the caller reads only a refusal's status, so the first answer stands when no step-up can be made
export const staffFetch = (/** @type {StaffIo} */ io, /** @type {string} */ url, /** @type {any} */ init = {}) =>
  retryOnce(io, (s) => s.fetch(url, init), wordIn, (first) => first);

export function staffRefusalText(/** @type {string} */ word) {
  switch (word) {
    case 'staff-step-up': return t('account.refusal.staffStepUp', 'Confirm it is you with your staff passkey, then try again.');
    case 'staff-bearer': return t('account.refusal.staffBearer', 'Your staff passkey sign-in has lapsed. Try again to sign in with it.');
    case 'staff-unavailable': return t('account.refusal.staffUnavailable', 'Staff sign-in cannot be reached from here right now.');
    default: return null;
  }
}
