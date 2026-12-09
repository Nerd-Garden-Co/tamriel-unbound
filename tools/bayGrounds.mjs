// BAY-EVENTS (MARCHES-DESIGN 8.2 on the Bay map): THE BAY EVENT GROUNDS SEED - beside every town of the stead's `town`
// size and up, the 2 x 2-pixel squares of free, flat wilderness: no location, no stead exit, no road or track, no water
// (CLIMATE.PAK's ocean or WOODS.WLD at sea level - overworldModel.js's isWaterPixel), the WOODS height bytes within the
// rise cap, the flattest first, then the nearest, then the one touching a road; a city two, a town one, never two on
// one pixel. The ground rows are minted from these rows at both ends (src/systems/events/bayGrounds.js). It walks the
// player's own ARENA2 and the vendored road arrays; the servers hold none.
//
// Usage: ARENA2_PATH=/path/to/arena2 node tools/bayGrounds.mjs [--write]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/isMain.mjs';
import { MapsFile, longitudeLatitudeToMapPixel, CLIMATES } from '../src/formats/mapsFile.js';
import { WoodsFile, MAP_WIDTH, MAP_HEIGHT } from '../src/formats/woodsFile.js';
import { SCALED_OCEAN_ELEVATION, BASE_HEIGHT_SCALE } from '../src/world/terrain/terrainSampler.js';
import { EVENTS_TUNABLES as T } from '../src/systems/events/eventsTunables.js';
import { GROUND_TOWN_TYPES, groundSizeOf, groundsOf } from '../src/systems/events/bayGrounds.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const key = (x, y) => y * MAP_WIDTH + x;

/** A square's verdict over the maps: null when any pixel is taken, wet, roaded or out of the world; else its rise and road touch. */
export function squareOf(x, y, side, { taken, wet, roaded, used }) {
  let lo = 255, hi = 0, touch = false;
  for (let dy = 0; dy < side; dy++) for (let dx = 0; dx < side; dx++) {
    const px = x + dx, py = y + dy;
    if (px < 0 || py < 0 || px >= MAP_WIDTH || py >= MAP_HEIGHT) return null;
    const k = key(px, py);
    if (taken.has(k) || used.has(k) || roaded.has(k) || wet(px, py)) return null;
    const h = wet.height(px, py);
    if (h < lo) lo = h;
    if (h > hi) hi = h;
    for (let ny = -1; ny <= 1; ny++) for (let nx = -1; nx <= 1; nx++) if (roaded.has(key(px + nx, py + ny))) touch = true;
  }
  return { rise: hi - lo, touch };
}

/** The grounds of one town: the best `count` squares inside the ring, in the seed's order. */
export function townGrounds(px, count, maps) {
  const side = T['events.grounds.size.px'], R = T['events.grounds.search.px'], riseMax = T['events.grounds.rise.max'];
  const out = [];
  for (let n = 0; n < count; n++) {
    const found = [];
    for (let y = px.y - R; y <= px.y + R; y++) for (let x = px.x - R; x <= px.x + R; x++) {
      if (x <= px.x && px.x < x + side && y <= px.y && px.y < y + side) continue;   // never over the town itself
      const s = squareOf(x, y, side, maps);
      if (!s || s.rise > riseMax) continue;
      const dist = Math.max(Math.max(x - px.x, px.x - (x + side - 1), 0), Math.max(y - px.y, px.y - (y + side - 1), 0));
      found.push({ x, y, rise: s.rise, dist, touch: s.touch ? 0 : 1 });
    }
    found.sort((a, b) => a.rise - b.rise || a.dist - b.dist || a.touch - b.touch || a.y - b.y || a.x - b.x);
    const pick = found[0];
    if (!pick) break;
    for (let dy = 0; dy < side; dy++) for (let dx = 0; dx < side; dx++) maps.used.add(key(pick.x + dx, pick.y + dy));
    out.push([pick.x, pick.y]);
  }
  return out;
}

/** Every ground row of the Bay, in region then location then ground order. */
export function bayGroundRows(maps, woods, roads, tracks, steads) {
  const towns = [];
  const taken = new Set();
  for (let r = 0; r < maps.regionCount; r++) {
    const reg = maps.getRegion(r);
    if (!reg) continue;
    for (let i = 0; i < reg.locationCount; i++) {
      const e = reg.mapTable[i];
      const px = longitudeLatitudeToMapPixel(e.longitude, e.latitude);
      taken.add(key(px.x, px.y));
      if (GROUND_TOWN_TYPES.includes(e.locationType)) towns.push({ r, i, e, px, name: reg.mapNames[i] ?? '' });
    }
  }
  for (const s of steads) if (s[4] >= 0) taken.add(key(s[4], s[5]));   // a ground never sits on a stead
  const roaded = new Set();
  for (let k = 0; k < roads.length; k++) if (roads[k] || tracks[k]) roaded.add(k);
  const wet = (x, y) => maps.getClimateIndex(x, y) === CLIMATES.Ocean || woods.getHeightMapValue(x, y) * BASE_HEIGHT_SCALE <= SCALED_OCEAN_ELEVATION;
  wet.height = (x, y) => woods.getHeightMapValue(x, y);
  const ctx = { taken, wet, roaded, used: new Set() };
  const rows = [], short = [];
  for (const t of towns) {
    const loc = maps.getLocation(t.r, t.i);
    const ext = loc?.exterior?.exteriorData;
    const w = ext?.width ?? 1, h = ext?.height ?? 1;
    const size = groundSizeOf(w * h);
    if (!size) continue;
    const count = groundsOf(size);
    const at = townGrounds(t.px, count, ctx);
    if (at.length < count) short.push({ name: t.name, mapId: t.e.mapId >>> 0, laid: at.length, wanted: count });
    at.forEach(([x, y], n) => rows.push([t.e.mapId >>> 0, t.e.locationType, w, h, n + 1, x, y, t.name]));
  }
  return { rows, short };
}

if (isMain(import.meta.url)) {
  const A = process.env.ARENA2_PATH;
  if (!A) { console.error('set ARENA2_PATH'); process.exit(2); }
  const bytes = (f) => new Uint8Array(readFileSync(join(A, f)));
  const maps = new MapsFile();
  maps.load(bytes('MAPS.BSA'), bytes('CLIMATE.PAK'), bytes('POLITIC.PAK'));
  const woods = new WoodsFile();
  if (!woods.load(bytes('WOODS.WLD'))) { console.error('WOODS.WLD did not load'); process.exit(2); }
  const roads = new Uint8Array(readFileSync(join(ROOT, 'vendor/roads-hazelnut/roadData.bytes')));
  const tracks = new Uint8Array(readFileSync(join(ROOT, 'vendor/roads-hazelnut/trackData.bytes')));
  const steads = JSON.parse(readFileSync(join(ROOT, 'vendor/housing/bay-steads.json'), 'utf8')).rows;
  const { rows, short } = bayGroundRows(maps, woods, roads, tracks, steads);
  const towns = new Set(rows.map((r) => r[0])).size;
  const out = { generated: new Date().toISOString().slice(0, 10), source: 'MAPS.BSA + CLIMATE.PAK + WOODS.WLD + vendor/roads-hazelnut + vendor/housing/bay-steads.json (tools/bayGrounds.mjs)', towns, grounds: rows.length, cols: ['mapId', 'type', 'w', 'h', 'n', 'x', 'y', 'name'], rows };
  if (process.argv.includes('--write')) writeFileSync(join(ROOT, 'src/systems/events/bay-grounds.json'), JSON.stringify(out) + '\n');
  console.log(JSON.stringify({ towns, grounds: rows.length, cities: rows.filter((r) => r[2] * r[3] >= T['events.grounds.cityBlocks'] && r[4] === 1).length, short: short.length, shortList: short.slice(0, 12) }));
}
