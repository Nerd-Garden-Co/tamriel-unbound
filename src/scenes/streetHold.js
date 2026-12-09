// @ts-check
import { nearestFirstFrom } from '../world/streamingWorld.js';

/** The exit lands at the entrance door in the player's own pixel, and its eight neighbours are what the first look
 *  outside reaches before the stream builds the rest; the street's other pixels held 1.4-1.5 GB of the desktop
 *  app's renderer under a dungeon that draws none of them. */
export const STREET_KEPT_RING = 1;

/**
 * Torn down as a rebuild tears a pixel down (`collectLoose: false`), so its loose objects, carried sites and foes stay
 * in their pools; kept on the stream's books, so no crossing lists or unloads it twice while it waits.
 * @param {{ state: { current: { x: number, y: number }, loaded: Map<string, any> }, built: Map<string, any>,
 *   destroyPixel: (px: number, py: number, opts?: { collectLoose?: boolean }) => void, queue: Array<{ px: number, py: number }>,
 *   keep?: number }} deps
 */
export function createStreetHold({ state, built, destroyPixel, queue, keep = STREET_KEPT_RING }) {
  /** @type {Map<string, { px: number, py: number }>} */
  const held = new Map();
  const outside = (px, py) => Math.max(Math.abs(px - state.current.x), Math.abs(py - state.current.y)) > keep;

  function release() {
    for (let i = queue.length - 1; i >= 0; i--) {
      const q = queue[i];
      if (!outside(q.px, q.py)) continue;
      queue.splice(i, 1);
      held.set(`${q.px},${q.py}`, { px: q.px, py: q.py });
    }
    for (const key of [...built.keys()]) {
      const [px, py] = key.split(',').map(Number);
      if (!outside(px, py)) continue;
      destroyPixel(px, py, { collectLoose: false });
      held.set(key, { px, py });
    }
    return held.size;
  }

  // A recall or a load moved the world meanwhile: a pixel no longer on the stream's books is not asked for again.
  function restore() {
    if (!held.size) return 0;
    const queued = new Set(queue.map((q) => `${q.px},${q.py}`));
    const back = [...held].filter(([k]) => state.loaded.has(k) && !built.has(k) && !queued.has(k)).map(([, p]) => p);
    held.clear();
    queue.push(...back.sort(nearestFirstFrom(state.current)));
    return back.length;
  }

  return { release, restore, held: () => held.size };
}
