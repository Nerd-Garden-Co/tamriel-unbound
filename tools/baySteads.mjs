// HOUSE-BAY (HOUSING-DESIGN.md 4.2, 13 Q17): THE BAY STEADS SEED - every town of the Bay (cities, hamlets, villages, farms,
// manors) with the wilderness pixel its main road leaves by: the first road arm of its pixel's Basic Roads byte (then a
// track's) whose neighbour holds no location, else the first free neighbour, else none (an island town walled in by
// locations lays no stead). The plot rows are minted from these rows at both ends (src/systems/housing/baySteads.js).
// It walks MAPS.BSA and the vendored road arrays from the player's own ARENA2; the servers hold none.
//
// Usage: ARENA2_PATH=/path/to/arena2 node tools/baySteads.mjs [--write]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/isMain.mjs';
import { MapsFile, longitudeLatitudeToMapPixel } from '../src/formats/mapsFile.js';
import { DIR_DELTA, MAP_W, MAP_H } from '../src/world/road/roadNetwork.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const STEAD_TYPES = new Set([0, 1, 2, 3, 8]);

/** The exit pixel of a town: by its road arms, then its tracks, then any free neighbour; null walled in. */
export function exitPixelOf(px, roadByte, trackByte, taken) {
  const free = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H && !taken.has(y * 1000 + x);
  for (const byte of [roadByte, trackByte]) {
    for (const [bit, dx, dy] of DIR_DELTA) if ((byte & bit) && free(px.x + dx, px.y + dy)) return [px.x + dx, px.y + dy];
  }
  for (const [, dx, dy] of DIR_DELTA) if (free(px.x + dx, px.y + dy)) return [px.x + dx, px.y + dy];
  return null;
}

/** Every stead row of the Bay, in region then location order. */
export function baySteadRows(maps, roads, tracks) {
  const towns = [];
  const taken = new Set();
  for (let r = 0; r < maps.regionCount; r++) {
    const reg = maps.getRegion(r);
    if (!reg) continue;
    for (let i = 0; i < reg.locationCount; i++) {
      const e = reg.mapTable[i];
      const px = longitudeLatitudeToMapPixel(e.longitude, e.latitude);
      taken.add(px.y * 1000 + px.x);
      if (STEAD_TYPES.has(e.locationType)) towns.push({ r, i, e, px });
    }
  }
  const rows = [];
  for (const t of towns) {
    const loc = maps.getLocation(t.r, t.i);
    const ext = loc?.exterior?.exteriorData;
    const at = t.px.x + t.px.y * MAP_W;
    rows.push({ mapId: t.e.mapId >>> 0, type: t.e.locationType, w: ext?.width ?? 1, h: ext?.height ?? 1, px: [t.px.x, t.px.y], exit: exitPixelOf(t.px, roads[at] ?? 0, tracks[at] ?? 0, taken) });
  }
  return rows;
}

if (isMain(import.meta.url)) {
  const A = process.env.ARENA2_PATH;
  if (!A) { console.error('set ARENA2_PATH'); process.exit(2); }
  const bytes = (f) => new Uint8Array(readFileSync(join(A, f)));
  const maps = new MapsFile();
  maps.load(bytes('MAPS.BSA'), bytes('CLIMATE.PAK'), bytes('POLITIC.PAK'));
  const roads = new Uint8Array(readFileSync(join(ROOT, 'vendor/roads-hazelnut/roadData.bytes')));
  const tracks = new Uint8Array(readFileSync(join(ROOT, 'vendor/roads-hazelnut/trackData.bytes')));
  const rows = baySteadRows(maps, roads, tracks);
  // the compact shape the account Worker bundles: [mapId, type, w, h, exitX, exitY] a row (-1, -1 walled in)
  const out = { generated: new Date().toISOString().slice(0, 10), source: 'MAPS.BSA + vendor/roads-hazelnut (tools/baySteads.mjs)', towns: rows.length, cols: ['mapId', 'type', 'w', 'h', 'exitX', 'exitY'], rows: rows.map((r) => [r.mapId, r.type, r.w, r.h, r.exit?.[0] ?? -1, r.exit?.[1] ?? -1]) };
  if (process.argv.includes('--write')) writeFileSync(join(ROOT, 'vendor/housing/bay-steads.json'), JSON.stringify(out) + '\n');
  console.log(JSON.stringify({ towns: rows.length, walledIn: rows.filter((r) => !r.exit).length, byRoad: rows.filter((r) => r.exit && ((roads[r.px[0] + r.px[1] * MAP_W] | tracks[r.px[0] + r.px[1] * MAP_W]) !== 0)).length }));
}
