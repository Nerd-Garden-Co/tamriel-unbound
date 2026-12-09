// @ts-check
// The way back for play a device kept after the realm's record moved past it (online/strandedStore.js): the Online door
// says it once, and its tile recovers it as a new offline character or discards it. The realm's record is never touched
// and nothing is sent: a recovered copy has a new id, so the realm takes it only through customs, which judges it.

import { realmFetch, landedAs, unpackUnsent, REALM_UNSENT_PACKED, REALM_ID_SHAPE } from '../realmSaves.js';
import { readStranded, markStrandedSaid, forgetStranded } from './strandedStore.js';
import { offlineCopyOf } from '../offlineCopy.js';
import { mintCharacterId } from '../characterId.js';
import { saveSlot } from '../save/saveSlots.js';

/**
 * The characters whose kept copy the player has not been told of, marked told. A copy one sequence behind the record
 * may be a put that landed with its answer lost: the realm's save is read first, and a copy it already holds goes
 * unsaid. One that cannot be read now waits for the next visit, so nothing is said that may be untrue.
 * @param {any} io realmIo's, or null @param {any[]} rows the realm's list of the account's characters
 * @returns {Promise<Array<{ id: string, name: string }>>}
 */
export async function strandedNews(io, rows) {
  const told = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (typeof row?.id !== 'string' || !REALM_ID_SHAPE.test(row.id)) continue;
    const kept = readStranded(io?.storage, row.id);
    if (!kept || kept.said) continue;
    if (kept.realmSeq === kept.seq + 1) {
      const got = await realmFetch(io, row.id).catch(() => null);
      if (!got?.ok) continue;
      if (await landedAs(kept, kept.realmSeq, got)) { forgetStranded(io.storage, row.id); continue; }
    }
    markStrandedSaid(io.storage, row.id);
    told.push({ id: row.id, name: typeof row.name === 'string' ? row.name : '' });
  }
  return told;
}

/** A copy shows on its tile once the player has been told of it. */
export const strandedOnTile = (/** @type {any} */ storage, /** @type {string} */ id) => readStranded(storage, id)?.said === true;

/**
 * The kept copy written as a new offline character, as Copy to offline writes one, then gone from the kept store.
 * @param {any} storage @param {string} id @param {string} name the character's name, for a save that names none
 * @param {string} saveName the slot's name
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function recoverStranded(storage, id, name, saveName) {
  const kept = readStranded(storage, id);
  if (!kept) return { ok: false, error: 'no-data' };
  const text = kept.text.startsWith(REALM_UNSENT_PACKED) ? await unpackUnsent(kept.text) : kept.text;
  let snap = null;
  try { snap = typeof text === 'string' ? JSON.parse(text) : null; } catch { snap = null; }
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) return { ok: false, error: 'no-data' };
  const copy = offlineCopyOf(snap);
  copy.characterId = mintCharacterId();
  if (!saveSlot(copy.name || name, saveName, copy, { storage }).ok) return { ok: false, error: 'no-room' };
  forgetStranded(storage, id);
  return { ok: true };
}

/** The kept copy deleted for good; the realm's record is untouched. */
export function discardStranded(/** @type {any} */ storage, /** @type {string} */ id) {
  forgetStranded(storage, id);
  return { ok: true };
}
