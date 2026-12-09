#!/usr/bin/env node
// M2-13 (DIRECTIVE 41, HOUSING-DESIGN.md 5.5): vendor/housing/rw-palette.json - every hotspot family as a `kit` the
// house editor lays, every catalogue piece as a `fixture` it may stand on one (the asset files Rosy's Resources' and
// the decor index's own), written from the catalogue so a piece added or dropped moves the palette with it.
//
//   node tools/housingPalette.mjs [--write]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCatalogue, FAMILIES } from '../src/systems/housing/construction/catalogue.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT_FILE = 'vendor/housing/rw-palette.json';
const json = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

export function housingPalette() {
  const rosys = json('vendor/rosys-resources/rw-palette.json');
  const decor = json('vendor/decor-index/decor-index.json');
  const hotspots = json('vendor/housing/hotspots.json');
  const cat = buildCatalogue({ rosysPalette: rosys, decorIndex: decor });
  const rosysById = new Map(rosys.fixtures.map((f) => [f.record.model, f]));
  const kits = FAMILIES.map((family) => ({
    id: `housing.hotspot-${family}`, kind: 'kit', title: `Hotspot: ${family}`,
    law: 'src/systems/housing/construction/rooms.js layHotspots / build.js houseBuild (placed_by: player | rw)',
    assets: [], target: `a free cell of a room; the family's pieces build on it`, attach: ['floor', 'room'],
    settings: { family: { type: 'enum', choices: [...FAMILIES], default: family } },
    record: { hotspot: '<room>:<family>:<n>', family, anchor: '[x, y, z] (room frame)', placed_by: 'rw' },
  }));
  const fixtures = cat.pieces.map((p) => {
    const r = p.model != null ? rosysById.get(p.model) : null;
    const assets = r ? r.assets : [`ARENA2 ARCH3D.BSA model ${p.model}`];
    return {
      id: `housing.${p.id.slice('house:'.length)}`, kind: 'fixture', title: p.title,
      law: 'src/systems/housing/construction/build.js houseBuild - a built piece is a decor record on its hotspot with `tier`',
      assets, ...(r?.preview ? { preview: r.preview } : {}),
      target: `a hotspot of family ${p.family}`, attach: ['floor', 'point'],
      settings: { yaw: { type: 'float', min: 0, max: 360, default: 0 } },
      record: { pieceId: p.id, model: p.model, flat: p.flat, family: p.family, tier: p.tier, rank: p.rank, recipe: p.recipe, gold: p.gold, placed_by: 'rw' },
    };
  });
  return {
    format: 'tuo-rw-palette', pack: 'housing', version: '1',
    law: 'src/systems/housing/construction/ (M2-13): hotspot sets per building type (hotspots.json), the furniture catalogue, the build loop; one law two placers',
    record: { placed_by: 'rw', hotspot: '<id> (a kit)', pieceId: '<id> (a fixture)', at: '[x, y, z] (room frame)', settings: '{ per the entry }' },
    note: `The house editor lays hotspot kits over a shell's rooms (hotspots.json names the set a building type opens: ${hotspots.layouts} Residences layouts reduced) and stands catalogue pieces on them; a player's builder runs the same law. Pieces whose assets live under vendor/decor-index name their fixture model (ARENA2's); Rosy's pieces list their mesh and pictures.`,
    kits, fixtures,
  };
}

if (isMain(import.meta.url)) {
  const write = process.argv.includes('--write');
  const text = `${JSON.stringify(housingPalette(), null, 1)}\n`;
  const at = join(ROOT, OUT_FILE);
  if (write) { mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, text); console.log(`wrote ${OUT_FILE}`); }
  else if (!existsSync(at) || readFileSync(at, 'utf8') !== text) { console.error(`${OUT_FILE} differs from the catalogue`); process.exit(1); }
  else console.log(`${OUT_FILE} matches the catalogue`);
}
