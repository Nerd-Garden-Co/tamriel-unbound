// @ts-check
// A sky is named by its numbers, not only its key list: SKY_TAG hashes the keys, so a star whose stat moved leaves the tag
// where it was. The digest below is sha-256 over every node's key, kind, ring and stats in key order, written into the
// server's dump by tools/dumpFirmamentSky.mjs, recomputed by the Go test over the embedded dump, and sent with the state so
// a client over another sky refuses it instead of drawing stars the server judges differently.

import { FIRM_NODES } from './firmamentTree.js';
import { SKY_TAG } from './firmamentLaw.js';

/** The canonical text a sky's digest is taken over: one line per node, nodes by key, stats by channel. */
export function skyCanon(nodes) {
  const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  return [...nodes].sort((a, b) => byKey(a.key, b.key)).map((n) => {
    const stats = Object.entries(n.stats ?? {}).sort(([a], [b]) => byKey(a, b)).map(([k, v]) => `${k}=${v}`).join(',');
    return `${n.key}|${n.kind}|${n.ring ?? ''}|${stats}\n`;
  }).join('');
}

/** Lowercase hex sha-256 of the sky's canonical text; null where the page has no subtle crypto to take it with. */
export async function skyDigest(nodes) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  const bytes = await subtle.digest('SHA-256', new TextEncoder().encode(skyCanon(nodes)));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Whether the sky a server names is not this tree's. A state with no `sky` is from a service older than the guard and
 * cannot be judged; a digest this page cannot take leaves the tag to speak alone.
 * @param {any} sky the state's `sky`: { tag, stats_sha256, head }
 * @param {Iterable<any>} nodes this tree's nodes
 */
export async function skyMoved(sky, nodes = FIRM_NODES.values()) {
  if (sky === undefined || sky === null) return false;
  if (typeof sky !== 'object' || sky.tag !== SKY_TAG) return true;
  const mine = await skyDigest([...nodes]);
  return mine !== null && sky.stats_sha256 !== mine;
}
