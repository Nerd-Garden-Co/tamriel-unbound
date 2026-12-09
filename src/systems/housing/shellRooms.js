// @ts-check
// HOUSE-2 (HOUSING-DESIGN.md 5.2; M2-13's seam): THE ROOM REDUCTION - a shell's rooms as the construction law's
// `{ id, area, cells }` rows: the interior's floor walked on a grid of `housing.rooms.cellM`, each cell asked of the room
// finder (decorRooms.js `roomOf`, the finder that parts a Daggerfall interior by its walls) and kept as a FREE floor cell
// when no built-in piece stands within `housing.rooms.clearM` of it; the area is the cells' footprint. Deterministic
// over the finder's answers, so the same shell lays the same hotspots for every visitor (newHouseRecord seeds by id).
export const SHELL_ROOM_TUNABLES = Object.freeze({
  'housing.rooms.cellM': 1,        // the grid a room's free floor is counted on (decorRooms' DECOR_ROOM_CELL)
  'housing.rooms.clearM': 0.6,     // a cell within this of a built-in piece's foot is no place for a hotspot
  'housing.rooms.maxCells': 4096,  // the most cells one shell is walked for (a keep's hall is coarser, never slower)
});
let _over = null;
export function tune(key) {
  const v = _over?.[key] ?? SHELL_ROOM_TUNABLES[key];
  if (v === undefined) throw new Error(`housing.rooms: no tunable ${key}`);
  return v;
}
export function withTune(overrides, fn) {
  const prev = _over;
  _over = { ...(prev ?? {}), ...overrides };
  try { return fn(); } finally { _over = prev; }
}

/** The grid: the cell size grown by a quarter until the box fits the cap (decorRooms' own rule). */
export function roomGridOf(box) {
  const ok = box && [0, 1, 2].every((i) => Number.isFinite(box.min?.[i]) && Number.isFinite(box.max?.[i]) && box.max[i] >= box.min[i]);
  if (!ok) return { nx: 0, nz: 0, size: tune('housing.rooms.cellM'), x0: 0, z0: 0 };
  const spanX = box.max[0] - box.min[0], spanZ = box.max[2] - box.min[2];
  let size = tune('housing.rooms.cellM');
  while (Math.ceil(spanX / size) * Math.ceil(spanZ / size) > tune('housing.rooms.maxCells')) size *= 1.25;
  const nx = Math.max(1, Math.ceil(spanX / size)), nz = Math.max(1, Math.ceil(spanZ / size));
  return { nx, nz, size, x0: box.min[0] + (spanX - (nx - 1) * size) / 2, z0: box.min[2] + (spanZ - (nz - 1) * size) / 2 };
}

/**
 * THE ROOMS: `box` the interior's bounds; `rooms` the finder's rows `{ id, floor }`; `roomOf(point)` the finder's answer
 * (a row or null); `pieces` the built-in pieces' feet `[x, y, z]`. Answers `[{ id, area, cells }]` in the finder's order,
 * rooms with no free cell left out.
 */
/** @param {any} [o] */
export function roomsFromShell({ box, rooms = [], roomOf = () => null, pieces = [] } = {}) {
  const g = roomGridOf(box);
  const clear2 = tune('housing.rooms.clearM') ** 2;
  const byId = new Map(rooms.map((r) => [r.id, { id: String(r.id), floor: r.floor, cells: [] }]));
  for (let gz = 0; gz < g.nz; gz++) {
    for (let gx = 0; gx < g.nx; gx++) {
      const x = g.x0 + gx * g.size, z = g.z0 + gz * g.size;
      for (const r of rooms) {
        const room = roomOf([x, r.floor + 0.1, z]);
        if (!room || room.id !== r.id) continue;
        const near = pieces.some((p) => Math.abs(p[1] - r.floor) < 2 && (p[0] - x) ** 2 + (p[2] - z) ** 2 < clear2);
        if (!near) byId.get(r.id)?.cells.push([x, r.floor, z]);
        break;
      }
    }
  }
  return [...byId.values()].filter((r) => r.cells.length).map((r) => ({ id: r.id, area: Math.round(r.cells.length * g.size * g.size * 100) / 100, cells: r.cells }));
}
