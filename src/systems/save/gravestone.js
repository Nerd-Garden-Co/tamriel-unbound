// @ts-check
// DEATH-MODES - IRONMAN'S GRAVESTONE : "its saves are locked: it stays on the load screen as a fallen
// character you can read but never load".
//
// A fallen IronMan character is recorded ONCE as a gravestone in the app's own storage, keyed by character id. Every door that
// RESTORES a save (systems/save/saveSlots.js loadSlot / restorableSlot, which the menu, F11, F9, the dungeon's quickload and the
// online door all reach) asks `isFallen(characterId)` and answers null for it, so the slot stays listed - its card still reads,
// its screenshot still draws - and can never be played. The tombstone is stamped BEFORE the death screen shows, so closing the
// tab under it, or pressing F11, cannot undo the death.
//
// WHAT THIS IS NOT. Browser storage belongs to the player: clearing it, or copying an older save in from another profile,
// removes a client-side tombstone. Offline that is the player's own business (it is their copy of a single-player game); online the
// server's record is the authority (backend-go: characters.fallen_at, the gateway refuses a fallen character) and this client
// copy only mirrors it. Do not read a client tombstone as proof of anything online.
import { appStorage } from '../appStorage.js';
import { isIronman } from '../deathModes.js';

export const GRAVE_KEY = 'dagger.fallen';
/** The most gravestones kept (a bound, so a long career of fallen characters cannot grow storage without limit). */
export const GRAVE_MAX = 200;

/** @typedef {{ at: number, name?: string, level?: number, minutes?: number, by?: string }} Grave */

/** @param {any} storage @returns {Record<string, Grave>} */
function readGraves(storage) {
  try {
    const raw = storage?.getItem(GRAVE_KEY);
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

/** Has this character fallen. An id that is not a non-empty string has not. @param {unknown} characterId */
export function isFallen(characterId, storage = appStorage()) {
  if (typeof characterId !== 'string' || !characterId) return false;
  return Object.hasOwn(readGraves(storage), characterId);
}

/** The gravestone, or null. @param {unknown} characterId @returns {Grave|null} */
export function graveOf(characterId, storage = appStorage()) {
  if (typeof characterId !== 'string' || !characterId) return null;
  const g = readGraves(storage);
  return Object.hasOwn(g, characterId) ? g[characterId] : null;
}

/** Every fallen character id, newest first. */
export function fallenIds(storage = appStorage()) {
  const g = readGraves(storage);
  return Object.keys(g).sort((a, b) => (g[b]?.at ?? 0) - (g[a]?.at ?? 0));
}

/** The one door that writes a gravestone: only an IronMan character, only once (a second death of the same id keeps the first's
 *  time). Answers whether the stone now stands. `now` is a test's clock.
 *  @param {{ characterId?: unknown, deathMode?: unknown, name?: string, level?: number }|null|undefined} entity */
export function entomb(entity, { storage = appStorage(), now = Date.now(), minutes = 0, by = undefined } = {}) {
  if (!entity || !isIronman(entity)) return false;
  const id = entity.characterId;
  if (typeof id !== 'string' || !id) return false;
  const g = readGraves(storage);
  if (Object.hasOwn(g, id)) return true;
  g[id] = { at: now, name: String(entity.name ?? ''), level: Number(entity.level) || 1, minutes: Math.floor(Number(minutes) || 0), ...(by ? { by: String(by) } : {}) };
  const keep = Object.keys(g).sort((a, b) => (g[b].at ?? 0) - (g[a].at ?? 0)).slice(0, GRAVE_MAX);
  const out = Object.fromEntries(keep.map((k) => [k, g[k]]));
  try { storage?.setItem(GRAVE_KEY, JSON.stringify(out)); } catch { return false; }
  return Object.hasOwn(out, id);
}

/** The server's word, mirrored: a character the realm says has fallen is entombed here too (never un-entombed by the client).
 *  @param {string} characterId @param {number} [at] */
export function mirrorFallen(characterId, at = Date.now(), storage = appStorage()) {
  if (typeof characterId !== 'string' || !characterId) return false;
  const g = readGraves(storage);
  if (Object.hasOwn(g, characterId)) return true;
  g[characterId] = { at };
  try { storage?.setItem(GRAVE_KEY, JSON.stringify(g)); } catch { return false; }
  return true;
}
