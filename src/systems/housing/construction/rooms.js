// @ts-check
// M2-13 (HOUSING-DESIGN.md 5.2): THE HOTSPOTS OF A SHELL. A shell of a building type opens the hotspot set its type's
// Rosy's Residences interiors hold (vendor/housing/hotspots.json: per family the median, the upper quartile and the
// most seen) - the median at shell tier 1, the upper quartile at `housing.hotspot.unlock_tier`, the steps between in
// step (5.1 d: a tier unlocks hotspots) - laid over the shell's rooms by their floor's share, each hotspot anchored on
// a free cell of its room in a seeded order, so the same house lays the same ghosts for every visitor. Pure over the
// rooms handed in (decorRooms.js's: an id, an area and the free cells).
import { fnv1a } from '../../../formats/fnv1a.js';
import { tune } from './tunables.js';

const UTF8 = new TextEncoder();
/** The default set for a type the oracle never furnished: House2's (the commonest residence) stands for it. */
export const FALLBACK_TYPE = '18';

/** The count of a family's hotspots at a shell tier: median at 1, upper at the unlock tier, in step between. */
export function hotspotCount({ median, upper }, shellTier) {
  const unlock = tune('housing.hotspot.unlockTier');
  const t = Math.max(1, Math.min(unlock, Math.floor(Number(shellTier) || 1)));
  if (unlock <= 1) return upper;
  return Math.round(median + ((upper - median) * (t - 1)) / (unlock - 1));
}
/** The hotspot set `{ family: count }` a building type opens at a shell tier, families with none left out. */
export function hotspotSet(data, buildingType, shellTier = 1) {
  const row = data?.types?.[String(buildingType)] ?? data?.types?.[FALLBACK_TYPE];
  const out = {};
  for (const [family, q] of Object.entries(row?.families ?? {})) {
    const n = hotspotCount(q, shellTier);
    if (n > 0) out[family] = n;
  }
  return out;
}
/** mulberry32, the seeded order both trees walk. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/**
 * The hotspots laid over the rooms: each family's count split by the rooms' area share (the largest remainder takes
 * the odd one), each hotspot on a free cell of its room drawn in the seeded order, never two on one cell; a room with
 * no cell left takes none more. `rooms` is `[{ id, area, cells: [[x, y, z], ...] }]`; `seed` the house's own word.
 */
export function layHotspots({ data, buildingType, shellTier = 1, rooms, seed }) {
  const set = hotspotSet(data, buildingType, shellTier);
  const rng = seeded(fnv1a(UTF8.encode(String(seed ?? ''))));
  const total = rooms.reduce((a, r) => a + Math.max(0, Number(r.area) || 0), 0) || 1;
  const free = rooms.map((r) => [...(r.cells ?? [])]);
  const out = [];
  for (const family of Object.keys(set).sort()) {
    const n = set[family];
    const shares = rooms.map((r) => ((Math.max(0, Number(r.area) || 0) / total) * n));
    const counts = shares.map((s) => Math.floor(s));
    let left = n - counts.reduce((a, b) => a + b, 0);
    const order = shares.map((s, i) => [s - counts[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (let k = 0; left > 0 && k < order.length; k++, left--) counts[order[k][1]]++;
    rooms.forEach((room, ri) => {
      for (let j = 0; j < counts[ri]; j++) {
        if (!free[ri].length) return;
        const pick = Math.floor(rng() * free[ri].length);
        const [anchor] = free[ri].splice(pick, 1);
        out.push({ id: `${room.id}:${family}:${j}`, room: room.id, family, anchor, piece: null });
      }
    });
  }
  return out;
}
