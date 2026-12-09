#!/usr/bin/env node
// M2-13 (DIRECTIVE 42 d, HOUSING-DESIGN.md 5.2): THE HOTSPOT SETS, reduced from Rosy's Residences - the 4,277
// furnished interiors are the oracle for what a room of each building type holds. Every interior piece is read off
// the vendored WD3 pack (rebuilt through the runtime's own reader), sorted into a FAMILY (bed, storage, shelf, light,
// furniture, boxes, books, clothing, misc, arms, treasure, decor, and the pack's own pieces by size band), and the
// counts per layout are reduced per building type to the median, the upper quartile and the most seen. The medians
// are the hotspot set a shell of that type opens at tier 1; the upper quartile what tier 3 unlocks (5.1 d).
//
//   node tools/housingHotspots.mjs <arena2> [--write]
//
// Without --write the file is computed and compared with vendor/housing/hotspots.json; a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { openWorldDataPack } from '../src/formats/worldData/worldDataPack.js';
import { loadClassic } from './worldDataPackBuild.mjs';
import { modelKind, flatKind } from '../src/systems/decor/decorCatalogue.js';
import { isDoorModel } from '../src/systems/decor/decorDoorways.js';
import { ROSYS_BED_MODELS, ROSYS_FLAT_ARCHIVE } from '../src/world/rosysResources.js';
import { isNpcFlat } from '../src/world/npcFlatArchives.js';
import { EDITOR_FLATS_ARCHIVE } from '../src/world/rmbFlats.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PACK_FILE = 'vendor/rosys-residences/WorldDataPack/rosys-residences.pack.json.gz';
export const OUT_FILE = 'vendor/housing/hotspots.json';
export const FORMAT = 'tuo-housing-hotspots';
/** The families a hotspot is of (HOUSING-DESIGN 3: seat / table / bed / storage / shelf / light / hearth / rug / wall /
 *  station / display) as the tree can tell them apart today: the catalogue's model kinds and flat kinds, the pack's own
 *  pieces by size band. A seat and a table are one `furniture` family until a model table names them. */
export const FAMILIES = Object.freeze(['bed', 'storage', 'shelf', 'furniture', 'light', 'boxes', 'books', 'clothing', 'misc', 'arms', 'treasure', 'decor', 'rosy-small', 'rosy-medium', 'rosy-large', 'rosy-flat']);
/** The E&B and DET people archives the layouts stand: residents, not furniture. */
const PEOPLE_ARCHIVES = new Set([1300, 1301, 1302, 1303, 1304, 1305, 1306, 1307, 1308]);

/** The family of an interior model, or null for one that is no furnishing (a door, a wall, a floor). */
export function modelFamily(id, sizes) {
  if (isDoorModel(id)) return null;
  if (ROSYS_BED_MODELS.includes(id)) return 'bed';
  if (sizes.has(id)) return `rosy-${sizes.get(id)}`;
  if (id < 41000 || id > 43999) return null;
  return modelKind(id);
}
/** The family of an interior flat, or null for a marker, a person or a light-less editor flat. */
export function flatFamily(archive) {
  if (archive === EDITOR_FLATS_ARCHIVE || archive === 199) return null;
  if (archive === ROSYS_FLAT_ARCHIVE) return 'rosy-flat';
  if (PEOPLE_ARCHIVES.has(archive) || isNpcFlat(archive)) return null;
  if (archive > 511) return 'decor';
  return flatKind(archive);
}

const quantile = (sorted, q) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : 0);

/** The sets: per building type the layouts counted and per family the median, upper quartile and most seen. */
export function reduceLayouts(layouts) {
  const byType = new Map();
  for (const { type, counts } of layouts) {
    if (!byType.has(type)) byType.set(type, []);
    byType.get(type).push(counts);
  }
  const out = {};
  for (const [type, rows] of [...byType].sort(([a], [b]) => a - b)) {
    const families = {};
    for (const f of FAMILIES) {
      const sorted = rows.map((c) => c[f] ?? 0).sort((a, b) => a - b);
      const median = quantile(sorted, 0.5), upper = quantile(sorted, 0.75), max = sorted[sorted.length - 1] ?? 0;
      if (max > 0) families[f] = { median, upper, max };
    }
    out[String(type)] = { layouts: rows.length, families };
  }
  return out;
}

export function countsOf(record, sizes) {
  const counts = {};
  const add = (f) => { if (f) counts[f] = (counts[f] ?? 0) + 1; };
  const h = record.RmbSubRecord?.Interior ?? {};
  for (const m of h.Block3dObjectRecords ?? []) add(modelFamily(m.ModelIdNum, sizes));
  for (const f of h.BlockFlatObjectRecords ?? []) add(flatFamily(f.TextureArchive));
  return counts;
}

export function buildHotspots(arena2) {
  const { blocks, maps } = loadClassic(arena2);
  const pack = openWorldDataPack(JSON.parse(zlib.gunzipSync(readFileSync(join(ROOT, PACK_FILE))).toString('utf8')), { blocks });
  const palette = JSON.parse(readFileSync(join(ROOT, 'vendor/rosys-resources/rw-palette.json'), 'utf8'));
  const sizes = new Map(palette.fixtures.filter((f) => !ROSYS_BED_MODELS.includes(f.record.model)).map((f) => [f.record.model, f.housing.size]));
  const layouts = [];
  for (const name of pack.names().sort()) {
    const j = pack.rebuild(name, maps);
    layouts.push({ name, type: j.BuildingType, quality: j.Quality, counts: countsOf(j, sizes) });
  }
  const types = reduceLayouts(layouts);
  return {
    format: FORMAT, version: 1, lane: 'M2-13', oracle: PACK_FILE, layouts: layouts.length, families: FAMILIES,
    note: 'Per building type (DFU BuildingTypes): the furnishings of a Rosy\'s Residences interior by family - median = the hotspot set a shell opens at tier 1, upper = what tier 3 unlocks, max = the most any one layout holds. Seats and tables are one `furniture` family; the pack\'s own pieces are banded by size.',
    types,
  };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const arena2 = args.find((a) => !a.startsWith('--'));
  if (!arena2) { console.error('usage: node tools/housingHotspots.mjs <arena2> [--write]'); process.exit(2); }
  const data = buildHotspots(arena2);
  const text = `${JSON.stringify(data, null, 1)}\n`;
  console.log(`${data.layouts} layouts over ${Object.keys(data.types).length} building types: ${Object.entries(data.types).map(([t, v]) => `${t}: ${v.layouts}`).join(', ')}`);
  const at = join(ROOT, OUT_FILE);
  if (write) { mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, text); console.log(`wrote ${OUT_FILE}`); }
  else if (!existsSync(at) || readFileSync(at, 'utf8') !== text) { console.error(`${OUT_FILE} differs from the oracle`); process.exit(1); }
  else console.log(`${OUT_FILE} matches the oracle`);
}
