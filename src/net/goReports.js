// @ts-check
// GO-REPORTS: private player reports and staff messages over the Go account service.
import { goSession, BUILT_GO_ACCOUNT, GO_ACCOUNT_URL_KEY } from './goAccount.js';
import { call as accountCall, storedBaseOk } from './accountClient.js';
import { dialable } from './builtServices.js';

/** Return the configured Go account base URL. @param {any} storage */
export function goAccountBase(storage) {
  let u = '';
  try { u = String(dialable(storage?.getItem?.(GO_ACCOUNT_URL_KEY)) || BUILT_GO_ACCOUNT || ''); } catch { u = String(BUILT_GO_ACCOUNT || ''); }
  u = u.replace(/\/+$/, '');
  return storedBaseOk(u) ? u : '';   // the bearer rides every call
}

/** Build accountClient-compatible io with the Go bearer. @param {any} storage @param {(u:string,i:any)=>Promise<any>} [fetchImpl] */
export function goReportIo(storage, fetchImpl = (u, i) => globalThis.fetch(u, i)) {
  const base = goAccountBase(storage);
  const secret = goSession(storage)?.token ?? '';
  if (!base || !secret) return null;
  const io = { fetch: (url, init = {}) => fetchImpl(url, { ...init, credentials: 'omit', headers: { ...init.headers, authorization: 'Bearer ' + secret } }), base, secret, storage };
  io.reportCall = (same, path, body) => goReportCall(same, path, body);
  return io;
}

/** Route a known Go error through the account client's localized refusals. @param {any} io @param {string} path @param {any} body */
export async function goReportCall(io, path, body = null) {
  const r = await accountCall(io, path, body);
  if (r.ok) return r;
  const aliases = { 'report-full': 'report-full', 'report-rate': 'report-rate', 'report-kind': 'report-kind', 'report-subject': 'report-subject', 'report-body': 'report-body', 'report-rid': 'report-rid', 'report-needs-account': 'report-needs-account', 'unauthorized': 'auth', 'not-report-reader': 'auth' };
  return { ...r, error: aliases[r.error] ?? r.error };
}
