// @ts-check
// THE BAY EVENT GROUNDS - beside every town
// of the stead's `town` size and up, one or two 2 x 2-pixel squares of free, flat wilderness the seed tool found
// (src/systems/events/bay-grounds.json, written by tools/bayGrounds.mjs off MAPS.BSA, CLIMATE.PAK and WOODS.WLD). This
// law turns a seed row into its ground row, deterministically, so the service and the client mint the same ids and the
// service seeds a town's grounds on their first read (HOUSE-BAY's stead pattern). A ground IS a march_grounds row with
// `march = bay:<mapId>`: MARCH-1's booking, opening, clear-down and verdict laws apply unchanged.
import SEED from './bay-grounds.json' with { type: 'json' };
import { EVENTS_TUNABLES as T } from './eventsTunables.js';
import { LOCATION_TYPES } from '../../formats/mapsFile.js';
import { bayMarchOf } from '../housing/baySteads.js';

/** The location types a ground is laid for (the stead's towns: a tavern, a temple, a dungeon get none). */
export const GROUND_TOWN_TYPES = Object.freeze([LOCATION_TYPES.TownCity, LOCATION_TYPES.TownHamlet, LOCATION_TYPES.TownVillage, LOCATION_TYPES.HomeFarms, LOCATION_TYPES.HomeWealthy]);
export const GROUND_SIZES = Object.freeze(['town', 'city']);
/** A town's ground size by its blocks: none under the line, `town` to the city line, `city` past it. */
export function groundSizeOf(blocks) {
  const n = Number.isSafeInteger(blocks) && blocks > 0 ? blocks : 1;
  if (n < T['events.grounds.minBlocks']) return null;
  return n >= T['events.grounds.cityBlocks'] ? 'city' : 'town';
}
/** How many grounds a size is laid. */
export const groundsOf = (size) => (size === 'city' ? T['events.grounds.city.count'] : size === 'town' ? T['events.grounds.town.count'] : 0);
/** The ground row's capacity word by size. */
export const groundCapacityOf = (size) => (size === 'city' ? T['events.grounds.capacity.city'] : size === 'town' ? T['events.grounds.capacity.town'] : 0);
/** A ground's id beside its town: `bay-<mapId>-eg<n>`, the same at both ends. */
export const groundId = (mapId, n) => `bay-${Number(mapId) >>> 0}-eg${n}`;
export const isBayGround = (id) => typeof id === 'string' && /^bay-\d{1,10}-eg\d{1,2}$/.test(id);
export const groundMapIdOf = (id) => (isBayGround(id) ? Number(id.slice(4, id.indexOf('-', 4))) >>> 0 : 0);
/**
 * THE GROUND ROW of one seed row `{ mapId, type, w, h, n, at: [x, y], name }`: the town's `march`, the square's top-left
 * pixel and side, the capacity by the town's size. A row of a type no ground is laid for, or of a town under the line,
 * answers null (the tool never writes one, the law never trusts that).
 */
export function groundRowOf(row) {
  if (!row || !GROUND_TOWN_TYPES.includes(row.type) || !Array.isArray(row.at) || !(row.n >= 1)) return null;
  const size = groundSizeOf((row.w ?? 1) * (row.h ?? 1));
  if (!size || row.n > groundsOf(size)) return null;
  return { id: groundId(row.mapId, row.n), march: bayMarchOf(row.mapId), name: String(row.name ?? ''), capacity: groundCapacityOf(size), size, pixel: [row.at[0], row.at[1]], side: T['events.grounds.size.px'], n: row.n };
}
/** The seed as the file carries it: `rows` are `[mapId, type, w, h, n, x, y, name]`, one a ground. */
export const BAY_GROUNDS = /** @type {{ generated: string, towns: number, grounds: number, cols: string[], rows: any[][] }} */ (SEED);
/** A seed row as the law reads it. @param {any[]} a */
export const groundSeedRowOf = (a) => ({ mapId: a[0] >>> 0, type: a[1], w: a[2], h: a[3], n: a[4], at: /** @type {[number, number]} */ ([a[5], a[6]]), name: a[7] ?? '' });
let _byMap = /** @type {Map<number, any[][]>|null} */ (null);
/** The seed rows of a town by its unsigned map id (empty for a town the seed lacks). */
export function bayGroundSeedRows(mapId) {
  if (!_byMap) { _byMap = new Map(); for (const r of BAY_GROUNDS.rows) { const k = r[0] >>> 0; const l = _byMap.get(k); if (l) l.push(r); else _byMap.set(k, [r]); } }
  return (_byMap.get(Number(mapId) >>> 0) ?? []).map(groundSeedRowOf);
}
/** A town's ground rows off the seed, in ground order. */
export const bayGroundsOf = (mapId) => bayGroundSeedRows(mapId).map(groundRowOf).filter((r) => r != null);
/** How many grounds the whole seed lays, by size. */
export function bayGroundTotals() {
  const t = { towns: 0, grounds: 0, town: 0, city: 0 };
  const seen = new Set();
  for (const a of BAY_GROUNDS.rows) {
    const r = groundRowOf(groundSeedRowOf(a));
    if (!r) continue;
    t.grounds += 1; t[r.size] += 1;
    if (!seen.has(a[0] >>> 0)) { seen.add(a[0] >>> 0); t.towns += 1; }
  }
  return t;
}
