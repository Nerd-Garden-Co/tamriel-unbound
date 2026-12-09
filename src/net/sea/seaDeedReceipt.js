// @ts-check
// SEA-H2 (GUILD-SEA-C 3.1; server.csv S74's shape): THE DEED RECEIPT'S SIGNATURE - the relay signs a pirate's end by a
// captain's hand with its one key (GATE_SIGNING_KEY, net/gate/gateReceipt.js's family), and the account service honours
// a receipt whose `sig` verifies against the public half. The signed bytes are the receipt's OWN fields canonically
// written (`n1.<base64url({ k, p, s, a })>`: the kind, her seed, the holder's ACCOUNT, the second), so the `sig` column
// (seaEscortReceipts.js caps it at 128) carries the 86-char signature alone and the message is rebuilt at the verify.
// Three ends import it: the relay mints, the client carries, the account service verifies. Pure: `subtle` and the keys
// are arguments. An UNSIGNED receipt is a real answer - the claimant's word, which the service trusts until the relay's
// key stands (SEA_RECEIPTS_SIGNED_ONLY turns that trust off).
import { _b64url, SIG_BYTES } from '../identityToken.js';
import { deedReceiptOf } from './seaEscortReceipts.js';

export const DEED_RECEIPT_V = 'n1';
const enc = new TextEncoder();

/** The holder's account, the part before the character (`<account>:<character>`). */
export const deedAccountOf = (by) => String(by ?? '').split(':')[0];

/** The canonical message a receipt is signed over, or null for a malformed receipt. */
export function deedSignedBodyOf(raw) {
  const r = deedReceiptOf(raw);
  if (!r) return null;
  return `${DEED_RECEIPT_V}.${_b64url.encode(enc.encode(JSON.stringify({ k: r.kind, p: r.ship, s: deedAccountOf(r.by), a: r.at })))}`;
}

/**
 * MINT, the relay's half: the receipt's `sig` (base64url, 86 chars) under the Ed25519 private key; null with no key
 * (the receipt goes out unsigned) or for a malformed receipt.
 * @param {any} receipt @param {CryptoKey|null} privateKey @param {{ subtle: SubtleCrypto }} env
 */
export async function mintDeedSig(receipt, privateKey, { subtle }) {
  const body = deedSignedBodyOf(receipt);
  if (!body || !privateKey) return null;
  return _b64url.encode(new Uint8Array(await subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(body))));
}

/**
 * VERIFY, the account service's half: `{ ok: true }` for a receipt whose `sig` is the relay's over its own fields,
 * else `{ ok: false, why }` - never throws, never repairs (a wrong field is a wrong message is a bad signature).
 * @param {any} receipt @param {CryptoKey} publicKey @param {{ subtle: SubtleCrypto }} env
 */
export async function verifyDeedSig(receipt, publicKey, { subtle }) {
  const body = deedSignedBodyOf(receipt);
  if (!body) return { ok: false, why: 'shape' };
  const sig64 = typeof receipt?.sig === 'string' ? receipt.sig : '';
  if (!sig64) return { ok: false, why: 'unsigned' };
  const sig = _b64url.decode(sig64);
  if (!sig || sig.length !== SIG_BYTES) return { ok: false, why: 'sig-shape' };
  let good = false;
  try { good = await subtle.verify({ name: 'Ed25519' }, publicKey, sig, enc.encode(body)); } catch { return { ok: false, why: 'verify-threw' }; }
  return good ? { ok: true } : { ok: false, why: 'signature' };
}

/**
 * THE RECEIPTS A CLAIM MAY COUNT (the service's door): each read by the law with the holder stood in; a SIGNED one
 * kept only when its signature verifies (none verifies with no key), an unsigned one kept as the claimant's word
 * unless `signedOnly`. Answers the receipts kept, in order, at most `max`.
 * @param {any} raw @param {string} holder @param {{ publicKey: CryptoKey|null, subtle: SubtleCrypto, signedOnly?: boolean, max?: number }} o
 */
export async function receiptsHonoured(raw, holder, { publicKey, subtle, signedOnly = false, max = 32 }) {
  const out = [];
  for (const x of (Array.isArray(raw) ? raw : []).slice(0, max)) {
    const r = deedReceiptOf({ ...(x && typeof x === 'object' ? x : {}), by: holder });
    if (!r) continue;
    if (r.sig) { if (publicKey && (await verifyDeedSig(r, publicKey, { subtle })).ok) out.push(r); continue; }
    if (!signedOnly) out.push(r);
  }
  return out;
}
