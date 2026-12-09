// @ts-check
// REGION BOSSES B2: A REGION BOSS'S RECEIPT - the relay's signature on a kill, the gate's receipt's twin
// (net/gate/gateReceipt.js) under its own version:
//
//     b1.<base64url({ g, s, k, b, a, c, x, l, i, e })>.<base64url(64-byte Ed25519 signature)>
//         g the region   s the slot ('a' | 'b')   k the kill's instant (relay ms - the stand it was earned in)
//         b the boss's base MobileType   a the account (the identity sub)   c the spoils' seed (32 bits, the relay's CSPRNG)
//         x how it was earned ('dealt' | 'stood')   l the level the fight admitted the account at
//         m the relay's count of the account's body through the fight (net/bossBody.js bodyMeasure; optional)
//         i issued, epoch seconds   e expires (i + RB_RECEIPT_TTL_S)
//
// One key, five things, never confused: the version is inside the signed bytes, read first by every verifier (r1, l1,
// h1, w1 and v1 all refuse `b1` before a byte of the body is parsed, and this one refuses theirs); the claim shapes
// stay disjoint besides (the account rides `a` here, `s` the slot - no other receipt names `g`, `k` or `a`, and none
// of theirs - `d`, `n`, `o`, `w`, `y`, `h`, `r` - is admitted here, whatever key signed it). Unsigned is a real answer,
// as theirs is. Pure; all three ends import it.
import { _b64url, SIG_BYTES, SKEW_S, ID_RE } from '../identityToken.js';
import { bodyMeasureValid } from '../bossBody.js';

export const RB_RECEIPT_V = 'b1';
export const RB_RECEIPT_TTL_S = 7 * 24 * 3600;
export const RB_RECEIPT_MAX = 512;
export const RB_EARNED = Object.freeze(['dealt', 'stood']);
export const RB_RECEIPT_LV_MAX = 999;
export const RB_RECEIPT_REGION_MAX = 61;
export const RB_RECEIPT_BOSS_MAX = 999;

const enc = new TextEncoder();
const dec = new TextDecoder();

/** Everything a well-formed receipt's claims must be, before any signature is considered. @param {any} c */
export function rbReceiptValid(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  for (const k of ['d', 'n', 'o', 'w', 'y', 'h', 'r', 'j', 'f', 't']) if (c[k] !== undefined) return false;
  if (!Number.isSafeInteger(c.g) || c.g < 0 || c.g > RB_RECEIPT_REGION_MAX) return false;
  if (c.s !== 'a' && c.s !== 'b') return false;
  if (!Number.isSafeInteger(c.k) || c.k < 0) return false;
  if (!Number.isSafeInteger(c.b) || c.b < 0 || c.b > RB_RECEIPT_BOSS_MAX) return false;
  if (typeof c.a !== 'string' || !ID_RE.test(c.a)) return false;
  if (!Number.isSafeInteger(c.c) || c.c < 0 || c.c > 0xffffffff) return false;
  if (!RB_EARNED.includes(c.x)) return false;
  if (!Number.isSafeInteger(c.l) || c.l < 1 || c.l > RB_RECEIPT_LV_MAX) return false;
  if (c.m !== undefined && !bodyMeasureValid(c.m)) return false;
  if (!Number.isSafeInteger(c.i) || !Number.isSafeInteger(c.e)) return false;
  if (c.e <= c.i || c.e - c.i > RB_RECEIPT_TTL_S) return false;
  return true;
}

/**
 * MINT - the relay's half. With no key the receipt goes out unsigned (`b1.<body>.`).
 * @param {{g: number, s: 'a'|'b', k: number, b: number, a: string, c: number, x: string, l: number, m?: number[]}} what
 * @param {CryptoKey|null} privateKey @param {{subtle: SubtleCrypto, nowS: number}} env
 */
export async function mintRbReceipt({ g, s, k, b, a, c, x, l, m }, privateKey, { subtle, nowS }) {
  if (!Number.isSafeInteger(nowS)) throw new TypeError('mintRbReceipt needs an integer epoch-seconds clock');
  const claims = { g, s, k, b, a, c, x, l, ...(m !== undefined ? { m } : {}), i: nowS, e: nowS + RB_RECEIPT_TTL_S };
  if (!rbReceiptValid(claims)) throw new TypeError('mintRbReceipt refused a claim set it could not verify');
  const body = _b64url.encode(enc.encode(JSON.stringify(claims)));
  if (!privateKey) return `${RB_RECEIPT_V}.${body}.`;
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(`${RB_RECEIPT_V}.${body}`)));
  return `${RB_RECEIPT_V}.${body}.${_b64url.encode(sig)}`;
}

/** READ - the client's half: the claims, signed or not, never a verdict. Null for anything else. @param {unknown} r */
export function readRbReceipt(r) {
  if (typeof r !== 'string' || r.length > RB_RECEIPT_MAX) return null;
  const parts = r.split('.');
  if (parts.length !== 3 || parts[0] !== RB_RECEIPT_V) return null;
  const raw = _b64url.decode(parts[1]);
  if (!raw) return null;
  let c;
  try { c = JSON.parse(dec.decode(raw)); } catch { return null; }
  return rbReceiptValid(c) ? { ...c, signed: parts[2].length > 0 } : null;
}

/**
 * VERIFY - the account service's half: the gate's ladder, rung for rung.
 * @param {unknown} r @param {CryptoKey} publicKey @param {{subtle: SubtleCrypto, nowS: number, skewS?: number}} env
 * @returns {Promise<{ok: true, claims: any} | {ok: false, why: string}>}
 */
export async function verifyRbReceipt(r, publicKey, { subtle, nowS, skewS = SKEW_S }) {
  if (typeof r !== 'string' || r.length > RB_RECEIPT_MAX) return { ok: false, why: 'shape' };
  const parts = r.split('.');
  if (parts.length !== 3) return { ok: false, why: 'shape' };
  const [v, body, sig64] = parts;
  if (v !== RB_RECEIPT_V) return { ok: false, why: 'version' };
  if (!sig64) return { ok: false, why: 'unsigned' };
  const sig = _b64url.decode(sig64);
  if (!sig || sig.length !== SIG_BYTES) return { ok: false, why: 'sig-shape' };
  const raw = _b64url.decode(body);
  if (!raw) return { ok: false, why: 'body-shape' };
  let good = false;
  try { good = await subtle.verify({ name: 'Ed25519' }, publicKey, sig, enc.encode(`${v}.${body}`)); } catch { return { ok: false, why: 'verify-threw' }; }
  if (!good) return { ok: false, why: 'signature' };
  let claims;
  try { claims = JSON.parse(dec.decode(raw)); } catch { return { ok: false, why: 'json' }; }
  if (!rbReceiptValid(claims)) return { ok: false, why: 'claims' };
  if (!Number.isSafeInteger(nowS)) return { ok: false, why: 'clock' };
  if (nowS >= claims.e) return { ok: false, why: 'expired' };
  if (claims.i > nowS + skewS) return { ok: false, why: 'future' };
  return { ok: true, claims };
}
/** A receipt's stand - the key a kill is counted under: its region, slot and instant. */
export const rbStandKey = (c) => `${c.g}:${c.s}:${c.k}`;
