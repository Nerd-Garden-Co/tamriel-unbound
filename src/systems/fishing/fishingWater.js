// @ts-check
// M2-6: the mod's water tests over the 3x3 terrains about the player [IL_0644, IL_0c8c] - a terrain is its corner and
// its 128x128 tile records (TileMap's `r / 4`, record 0 the water), handed in as the mod gathers them: the player's own
// first, then the eight around it, each once.
import { tune } from './fishingTunables.js';

export const TILES_PER_TERRAIN = 128;
export const WATER_RECORD = 0;

/**
 * @typedef {object} Terrain
 * @property {number} x        the terrain's west edge
 * @property {number} z        its south edge
 * @property {(ix: number, iy: number) => number} tile   the record at column ix, row iy (TileMap[iy * 128 + ix].r / 4)
 */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * IsPlayerNearWater: the feet on a water tile, or the nearest water tile's edge under the reach. Every tile of every
 * terrain is tried; the first tile the feet stand in answers at once.
 * @param {number[]} pos @param {readonly Terrain[]} terrains
 */
export function nearWater(pos, terrains, reach = tune('fishing.water.nearReach')) {
  const tile = tune('fishing.water.tileSize');
  let best = Infinity;
  for (const t of terrains ?? []) {
    if (typeof t?.tile !== 'function') continue;
    for (let iy = 0; iy < TILES_PER_TERRAIN; iy++) {
      for (let ix = 0; ix < TILES_PER_TERRAIN; ix++) {
        if (t.tile(ix, iy) !== WATER_RECORD) continue;
        const x0 = t.x + ix * tile, z0 = t.z + iy * tile;
        const cx = clamp(pos[0], x0, x0 + tile), cz = clamp(pos[2], z0, z0 + tile);
        if (cx === pos[0] && cz === pos[2]) return { near: true, inside: true, distance: 0 };
        const d = Math.hypot(pos[0] - cx, pos[2] - cz);
        if (d < best) best = d;
      }
    }
  }
  return { near: best < reach, inside: false, distance: best };
}

/** IsWaterTileAtPosition: the tile under a point, in whichever terrain holds it. */
export function waterTileAt(pos, terrains) {
  const tile = tune('fishing.water.tileSize');
  for (const t of terrains ?? []) {
    if (typeof t?.tile !== 'function') continue;
    const ix = Math.floor((pos[0] - t.x) / tile), iy = Math.floor((pos[2] - t.z) / tile);
    if (!(ix >= 0 && ix < TILES_PER_TERRAIN && iy >= 0 && iy < TILES_PER_TERRAIN)) continue;
    if (t.tile(ix, iy) === WATER_RECORD) return true;
  }
  return false;
}

/** A terrain over a flat record table, for the tests and the pins: rows of records, row 0 at the south edge. */
export function terrainOf(x, z, rows) {
  return Object.freeze({ x, z, tile: (ix, iy) => rows[iy]?.[ix] ?? 1 });
}
