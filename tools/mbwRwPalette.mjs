#!/usr/bin/env node
// MB-W (DIRECTIVE 41): write the four packs' vendor/<pack>/rw-palette.json - Dungeon Variety's from its rules through
// the law (dungeonVariety.js rwPalette), New Canon Locations' and Soldier's Luxury's from their WorldData listings, the
// Khajiit suit's from its Img listing (systems/packRwPalette.js). `node tools/mbwRwPalette.mjs [--write]`; without
// --write it checks every file against what it would write.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readReplacementRules, rwPalette, DUNGEON_VARIETY_VENDOR } from '../src/world/dungeon/dungeonVariety.js';
import { worldPackPalette, imgPackPalette } from '../src/systems/packRwPalette.js';
import { locationFromJson, buildingReplacementFromJson } from '../src/formats/worldData/worldDataReplacement.js';
import { longitudeLatitudeToMapPixel } from '../src/formats/mapsFile.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const version = (vendor) => JSON.parse(read(`vendor/${vendor}/pack.json`)).version;
const worldFiles = (vendor) => readdirSync(join(ROOT, 'vendor', vendor, 'WorldData')).filter((f) => f.endsWith('.json'));

/** The summaries the world palettes carry, read through the door's own converters. */
function worldSummaries(vendor) {
  const out = {};
  for (const f of worldFiles(vendor)) {
    const json = JSON.parse(read(`vendor/${vendor}/WorldData/${f}`));
    if (f.startsWith('locationnew-')) {
      const loc = locationFromJson(json, json.RegionIndex);
      const px = longitudeLatitudeToMapPixel(loc.mapTableData.longitude, loc.mapTableData.latitude);
      out[f] = { name: loc.name, regionName: loc.regionName, mapId: loc.mapTableData.mapId, locationId: loc.exterior.recordElement.header.locationId, locationType: json.MapTableData?.LocationType ?? null, dungeonType: json.MapTableData?.DungeonType ?? null, pixel: [px.x, px.y], grid: [loc.exterior.exteriorData.width, loc.exterior.exteriorData.height], buildings: loc.exterior.buildingCount, dungeonBlocks: loc.dungeon?.blocks?.length ?? 0 };
    } else {
      const b = buildingReplacementFromJson(json);
      out[f] = { factionId: b.factionId, buildingType: b.buildingType, quality: b.quality, interiorModels: b.rmbSubRecord.interior.block3dObjectRecords.length };
    }
  }
  return out;
}

/** Every palette as it would be written: `{ file, text }`. */
export function palettes() {
  const dv = rwPalette(readReplacementRules(JSON.parse(read(`vendor/${DUNGEON_VARIETY_VENDOR}/Generated/replacement_rules.json`))), version(DUNGEON_VARIETY_VENDOR));
  const ncl = worldPackPalette('new-canon-locations', version('new-canon-locations'), worldFiles('new-canon-locations'), worldSummaries('new-canon-locations'));
  const sl = worldPackPalette('soldiers-luxury', version('soldiers-luxury'), worldFiles('soldiers-luxury'), worldSummaries('soldiers-luxury'));
  const imgFiles = readdirSync(join(ROOT, 'vendor/khajiit-suit-paperdoll/Textures/Img'));
  const ks = imgPackPalette('khajiit-suit-paperdoll', version('khajiit-suit-paperdoll'), imgFiles, (name) => `${name} - the paperdoll body in the black suit`);
  return [[DUNGEON_VARIETY_VENDOR, dv], ['new-canon-locations', ncl], ['soldiers-luxury', sl], ['khajiit-suit-paperdoll', ks]].map(([vendor, json]) => ({ file: `vendor/${vendor}/rw-palette.json`, text: `${JSON.stringify(json, null, 2)}\n` }));
}

if (isMain(import.meta.url)) {
  let bad = 0;
  for (const { file, text } of palettes()) {
    const p = join(ROOT, file);
    if (process.argv.includes('--write')) { writeFileSync(p, text); console.log(`wrote ${file} (${text.length} bytes)`); }
    else if (!existsSync(p) || readFileSync(p, 'utf8') !== text) { console.error(`${file} differs - run with --write`); bad++; }
    else console.log(`${file} matches`);
  }
  if (bad) process.exit(1);
}
