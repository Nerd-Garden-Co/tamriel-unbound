// @ts-check
// A device's copy of play the realm never took, kept after the realm's record moved past it (systems/realmSaves.js
// strandUnsent). It is never played over the record and never sent by itself: the player recovers it as a new offline
// character or discards it (systems/online/strandedCopy.js). It is apart from the unsent copy's keys, because every
// session of the character writes those again.

export const REALM_STRANDED_PREFIX = 'dagger.realm.stranded.';
const textKey = (/** @type {string} */ id) => `${REALM_STRANDED_PREFIX}${id}`;
const atKey = (/** @type {string} */ id) => `${REALM_STRANDED_PREFIX}${id}.at`;

/**
 * Keeps the copy, one per character: a newer one replaces the older, since it carries this device's later play. The
 * record (`seq` the copy followed, `realmSeq` the record that moved past it, `player` the account) is written after the
 * text, so a page gone between the writes leaves no record over a missing text.
 * @param {any} storage @param {string} id @param {string} text the copy as the device held it (packed or not)
 * @param {{ seq: number, realmSeq: number, player?: string | null }} at
 * @returns {boolean} whether the device took it
 */
export function keepStranded(storage, id, text, { seq, realmSeq, player = null }) {
  if (!storage || typeof text !== 'string' || !text || !Number.isSafeInteger(seq)) return false;
  try {
    storage.removeItem(atKey(id));
    storage.setItem(textKey(id), text);
    storage.setItem(atKey(id), JSON.stringify({ seq, realmSeq, at: Date.now(), said: false, ...(player ? { player } : {}) }));
    return true;
  } catch {
    forgetStranded(storage, id);
    return false;
  }
}

/** `text` is as the device held it: a packed one opens with realmSaves.js unpackUnsent. */
export function readStranded(/** @type {any} */ storage, /** @type {string} */ id) {
  try {
    const at = JSON.parse(storage?.getItem?.(atKey(id)) ?? 'null');
    const text = storage?.getItem?.(textKey(id)) ?? null;
    if (!Number.isSafeInteger(at?.seq) || typeof text !== 'string' || !text) return null;
    return { seq: at.seq, realmSeq: Number.isSafeInteger(at.realmSeq) ? at.realmSeq : null, said: at.said === true, text };
  } catch { return null; }
}

/** The Online door says a kept copy once. */
export function markStrandedSaid(/** @type {any} */ storage, /** @type {string} */ id) {
  try {
    const at = JSON.parse(storage?.getItem?.(atKey(id)) ?? 'null');
    if (Number.isSafeInteger(at?.seq)) storage.setItem(atKey(id), JSON.stringify({ ...at, said: true }));
  } catch { /* storage away: it is said again at the next visit, which loses nothing */ }
}

/** The record goes first, so a page gone between the two leaves no record over a missing text. */
export function forgetStranded(/** @type {any} */ storage, /** @type {string} */ id) {
  try { storage?.removeItem?.(atKey(id)); storage?.removeItem?.(textKey(id)); } catch { /* storage away: nothing to drop */ }
}
