// @ts-check
// HOUSE-BAY (HOUSING-DESIGN.md 4.2, 15 "town steads on the Bay"): THE TOWN STEADS - on the wilderness pixel a town's main
// road leaves by, a strip of MARCH-1 plot rows sized by the town's blocks. The seed (vendor/housing/bay-steads.json, written
// by tools/baySteads.mjs off MAPS.BSA and Basic Roads) carries every town's row; this law turns a row into its plot rows,
// deterministically, so the service and the client mint the same ids and the service seeds a stead on its first read.
// A stead plot IS a march_plots row with `march = bay:<mapId>`: MARCH-1's claim, upkeep, ring and transfer laws apply
// unchanged; the held id they read is `bay-plots` (housingSwitch.js), never `land-plots`.
import SEED from '../../../vendor/housing/bay-steads.json' with { type: 'json' };
import { HOUSING_TUNABLES as T } from './housingTunables.js';
import { LOCATION_TYPES } from '../../formats/mapsFile.js';

/** The location types a stead is laid for (a tavern, a temple, a dungeon get none). */
export const STEAD_TOWN_TYPES = Object.freeze([LOCATION_TYPES.TownCity, LOCATION_TYPES.TownHamlet, LOCATION_TYPES.TownVillage, LOCATION_TYPES.HomeFarms, LOCATION_TYPES.HomeWealthy]);
/** A stead's size by its town's blocks: 1 block a hamlet / farm / manor, to 3 x 3 a village, to 5 x 5 a town, past it a city. */
export const STEAD_SIZES = Object.freeze(['hamlet', 'village', 'town', 'city']);
export function steadSizeOf(blocks) {
  const n = Number.isSafeInteger(blocks) && blocks > 0 ? blocks : 1;
  if (n <= 1) return 'hamlet';
  if (n <= 9) return 'village';
  if (n <= 25) return 'town';
  return 'city';
}
/** The plot counts of a stead size: player plots (1 block each) and guild plots (2 x 2). */
export function steadPlotsOf(size) {
  switch (size) {
    case 'hamlet': return { player: T['housing.stead.hamlet'], guild: 0 };
    case 'village': return { player: T['housing.stead.village'], guild: T['housing.stead.guildVillage'] };
    case 'town': return { player: T['housing.stead.town'], guild: T['housing.stead.guildTown'] };
    case 'city': return { player: T['housing.stead.city'], guild: T['housing.stead.guildCity'] };
    default: return { player: 0, guild: 0 };
  }
}
/** A town's `march` word: the Bay side of MARCH-1's any-string column. */
export const bayMarchOf = (mapId) => `bay:${Number(mapId) >>> 0}`;
export const isBayMarch = (march) => typeof march === 'string' && /^bay:\d{1,10}$/.test(march);
export const bayMapIdOf = (march) => (isBayMarch(march) ? Number(march.slice(4)) >>> 0 : 0);
/** A plot's id on the stead: `bay-<mapId>-p<n>` / `-g<n>`, the same at both ends. */
export const steadPlotId = (mapId, size, n) => `bay-${Number(mapId) >>> 0}-${size === 'guild' ? 'g' : 'p'}${n}`;
/**
 * THE PLOT ROWS of one seed row `{ mapId, type, w, h, exit: [x, y] }`: the player plots along the road from the exit pixel's
 * edge nearest the town, then the guild plots, each with its `slot` (its place along the strip, 0..) and the exit pixel; the
 * row's `march` is the town's. A row of a type no stead is laid for answers none.
 */
export function steadPlotRows(row) {
  if (!row || !STEAD_TOWN_TYPES.includes(row.type) || !Array.isArray(row.exit)) return [];
  const size = steadSizeOf((row.w ?? 1) * (row.h ?? 1));
  const n = steadPlotsOf(size);
  const march = bayMarchOf(row.mapId);
  const out = [];
  for (let i = 1; i <= n.player; i++) out.push({ id: steadPlotId(row.mapId, 'player', i), march, size: 'player', state: 'available', slot: i - 1, pixel: [row.exit[0], row.exit[1]] });
  for (let i = 1; i <= n.guild; i++) out.push({ id: steadPlotId(row.mapId, 'guild', i), march, size: 'guild', state: 'available', slot: n.player + (i - 1) * 4, pixel: [row.exit[0], row.exit[1]] });
  return out;
}
/** The seed as the file carries it: `rows` are `[mapId, type, w, h, exitX, exitY]` (-1, -1 for a town walled in). */
export const BAY_STEADS = /** @type {{ generated: string, towns: number, cols: string[], rows: number[][] }} */ (SEED);
/** A seed row as the law reads it. @param {number[]} a */
export const steadRowOf = (a) => ({ mapId: a[0] >>> 0, type: a[1], w: a[2], h: a[3], exit: a[4] >= 0 ? /** @type {[number, number]} */ ([a[4], a[5]]) : null });
let _byMap = /** @type {Map<number, number[]>|null} */ (null);
/** The seed row of a town by its unsigned map id, or null. */
export function baySteadRow(mapId) {
  if (!_byMap) { _byMap = new Map(); for (const r of BAY_STEADS.rows) _byMap.set(r[0] >>> 0, r); }
  const a = _byMap.get(Number(mapId) >>> 0);
  return a ? steadRowOf(a) : null;
}
/** A town's stead rows off the seed (none for a town the seed lacks). */
export const baySteadOf = (mapId) => steadPlotRows(baySteadRow(mapId));
/** How many plots the whole seed lays: the sum every town's rows would mint. */
export function baySteadTotals() {
  const t = { towns: 0, player: 0, guild: 0 };
  for (const a of BAY_STEADS.rows) {
    if (a[4] < 0) continue;
    const n = steadPlotsOf(steadSizeOf(a[2] * a[3]));
    t.towns += 1; t.player += n.player; t.guild += n.guild;
  }
  return t;
}
