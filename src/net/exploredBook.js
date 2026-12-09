// @ts-check
// The explored map, synced: one character's seen pixels live in the save, and the account service keeps the union across devices.
// Both directions are idempotent unions, so an ask lost and sent again changes nothing.
import { snapshotExplored, unionExplored, exploredGeneration } from '../systems/explored.js';

export const PUSH_EVERY_MS = 30_000;

/** @type {{ flush: () => Promise<boolean> } | null} */
let live = null;   // the playing character's book: a travel word is judged by the explored set the server holds, so it flushes this first

/** The live book's flush, given up after `withinMs`: false when it did not land in time (the travel goes anyway).  @param {number} withinMs */
export function flushExplored(withinMs) {
  if (!live) return Promise.resolve(true);
  let timer = null;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(false), withinMs); });
  return Promise.race([live.flush(), late]).finally(() => clearTimeout(timer));
}

/**
 * @param {{ door: any, character: () => (string|null), now?: () => number, onUnion?: (n: number) => void }} deps
 *   `door` accountExplored's; `character` the one playing (an answer for another is dropped).
 */
export function createExploredBook({ door, character, now = () => Date.now(), onUnion = () => {} }) {
  let pushedGen = -1, pushedAt = 0, triedAt = -PUSH_EVERY_MS, busy = false, opened = null, flight = null;
  const claimed = new Set();
  // a pixel seen while a push was out is not in its snapshot: the push then counts as the generation it carried, so the next one takes it up
  const take = (c, r, gen = exploredGeneration()) => { if (r?.ok && character() === c) { const moved = exploredGeneration() !== gen; const n = unionExplored(r.data ?? null); pushedGen = moved ? gen : exploredGeneration(); if (n) onUnion(n); } };
  const push = (c) => {
    busy = true; pushedAt = now();
    const gen = exploredGeneration(), snap = snapshotExplored();
    const run = async () => { try { take(c, await door.union(c, snap.visited, snap.revealed), gen); } catch { /* the next frame */ } finally { busy = false; } };
    flight = run().finally(() => { flight = null; });
    return flight;
  };
  const book = {
    /** The service's copy folded in, once per character. */
    async open() {
      const c = character();
      if (!c || !door || opened === c || busy || now() - triedAt < PUSH_EVERY_MS) return false;
      busy = true; triedAt = now();
      try { const r = await door.state(c); if (r?.ok) { take(c, r); opened = c; } } catch { /* asked again after PUSH_EVERY_MS */ } finally { busy = false; }
      return opened === c;
    },
    /** Each frame: the store's new pixels up when its generation moved, not more often than PUSH_EVERY_MS. */
    async frame() {
      const c = character();
      if (!c || !door || busy || opened !== c || exploredGeneration() === pushedGen || now() - pushedAt < PUSH_EVERY_MS) return false;
      await push(c);
      return true;
    },
    /** Now, whatever the push clock says: true once the service holds every pixel the store has. */
    async flush() {
      const c = character();
      if (!c || !door || opened !== c) return false;
      if (flight) await flight;
      if (exploredGeneration() !== pushedGen) await push(c);
      return exploredGeneration() === pushedGen;
    },
    /** A region fully explored: claimed once a session; answers the service's word (`{ ok, data: { first, renown } }`) or null. */
    async complete(region) {
      const c = character();
      if (!c || !door || claimed.has(region)) return null;
      claimed.add(region);
      try { return await door.complete(c, region, `${c}:${region}:${now()}`); } catch { claimed.delete(region); return null; }
    },
    /** Tests: what was pushed last. */
    _pushedGen: () => pushedGen,
  };
  live = book;
  return book;
}
